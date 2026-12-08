/* api.js — Klien REST ke GAS: timeout, retry aman, idempotensi (reqId), dedup, cache SWR lokal */
(function () {
  'use strict';
  const NS = 'rtm:v1:';
  const inflight = {};
  let writeEpoch = 0;

  const Sesi = {
    get() { try { return JSON.parse(localStorage.getItem(NS + 'sesi') || 'null'); } catch (e) { return null; } },
    set(s) { try { localStorage.setItem(NS + 'sesi', JSON.stringify(s)); } catch (e) { } },
    hapus() { try { localStorage.removeItem(NS + 'sesi'); } catch (e) { } }
  };

  /* Cache lokal per pengguna: { t: waktu simpan, d: data } */
  const Store = {
    k(key) { const s = Sesi.get(); return NS + (s ? (s.uid || 'x') : 'anon') + ':' + key; },
    get(key) { try { const v = localStorage.getItem(this.k(key)); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(key, d) { try { localStorage.setItem(this.k(key), JSON.stringify({ t: Date.now(), d: d })); } catch (e) { this.bersihLama(); } },
    del(key) { try { localStorage.removeItem(this.k(key)); } catch (e) { } },
    bersihLama() { try { Object.keys(localStorage).filter(k => k.indexOf(NS) === 0 && k.indexOf(':sesi') < 0 && !/:boot$/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) { } },
    hapusSemua() { try { Object.keys(localStorage).filter(k => k.indexOf(NS) === 0).forEach(k => localStorage.removeItem(k)); } catch (e) { } }
  };

  function reqId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  function urlOk() { const u = (window.APP_CONFIG || {}).GAS_URL || ''; return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u) ? u : ''; }

  async function kirim(action, data, opts) {
    const url = urlOk();
    if (!url) throw Object.assign(new Error('Konfigurasi belum lengkap: isi GAS_URL di js/config.js.'), { code: 'CONFIG' });
    if (navigator.onLine === false) throw Object.assign(new Error('Tidak ada koneksi internet.'), { code: 'NET' });
    const tulis = !!opts.tulis;
    const id = opts.reqId || (tulis ? reqId() : '');
    const sesi = Sesi.get();
    const body = JSON.stringify({ action, data: data || {}, token: sesi ? sesi.token : '', reqId: id });
    const maks = tulis ? 2 : 3;
    let terakhir;
    for (let i = 0; i < maks; i++) {
      const ac = new AbortController();
      const to = setTimeout(() => ac.abort(), opts.timeout || (tulis ? 90000 : 30000));
      try {
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, redirect: 'follow', signal: ac.signal });
        clearTimeout(to);
        if (res.status >= 500 || res.status === 429) throw new Error('Server sibuk (' + res.status + ')');
        let j;
        try { j = await res.json(); } catch (e) { throw Object.assign(new Error('Server membalas tidak valid. Periksa URL /exec dan akses "Siapa saja".'), { code: 'BADJSON' }); }
        if (window.Perf) window.Perf.catat(action, j.ms);
        if (!j.success) {
          const err = Object.assign(new Error(j.message || 'Gagal'), { code: j.code || 'ERR', server: true });
          if (j.code === 'BUSY' && i < maks - 1) { terakhir = err; await tunggu(1200 * (i + 1)); continue; }
          throw err;
        }
        return j;
      } catch (e) {
        clearTimeout(to);
        if (e.server || e.code === 'CONFIG' || e.code === 'BADJSON') throw e;
        terakhir = e.name === 'AbortError' ? new Error('Koneksi lambat — waktu habis.') : (navigator.onLine === false ? new Error('Tidak ada koneksi internet.') : e);
        terakhir.code = terakhir.code || 'NET';
        if (i < maks - 1) await tunggu(800 * Math.pow(2, i));
      }
    }
    throw terakhir;
  }
  function tunggu(ms) { return new Promise(r => setTimeout(r, ms)); }

  /** Panggil API. Aksi baca kembar yang sedang berjalan menumpang satu promise. */
  async function call(action, data, opts) {
    opts = opts || {};
    if (opts.tulis) {
      writeEpoch++;
      const App = window.App;
      // Kirim versi data induk: bila berubah, server membalas sekalian dengan bundel boot baru (tanpa panggilan 'boot' kedua)
      if (App && App.d && App.d.ver && data && typeof data === 'object' && !Array.isArray(data)) data = Object.assign({}, data, { __ver: App.d.ver });
      if (opts.antre && !opts.reqId) opts = Object.assign({}, opts, { reqId: reqId() }); // reqId tetap → aman dikirim ulang
      try {
        const j = await kirim(action, data, opts);
        if (j.boot && App && App.setBoot) { Store.set('boot', j.boot); App.setBoot(j.boot); API.bootBaru = Date.now(); delete j.boot; }
        return j;
      } catch (e) {
        if (opts.antre && e.code === 'NET') {
          const d = Object.assign({}, data); delete d.__ver;
          Antre.tambah({ action, data: d, reqId: opts.reqId, label: opts.label || action, t: Date.now() });
          return { success: true, queued: true, message: 'Sinyal putus — disimpan di perangkat, dikirim otomatis saat online.' };
        }
        tanganiAuth(e, action); throw e;
      }
    }
    const k = writeEpoch + '|' + action + '|' + JSON.stringify(data || {});
    if (inflight[k]) return inflight[k];
    const p = kirim(action, data, opts).catch(e => { tanganiAuth(e, action); throw e; });
    inflight[k] = p;
    p.then(() => delete inflight[k], () => delete inflight[k]);
    return p;
  }
  function tanganiAuth(e, action) { if (e && e.code === 'AUTH' && action !== 'login' && action !== 'loginWali' && window.App) window.App.sesiHabis(e.message); }

  /**
   * Stale-While-Revalidate: tampilkan cache seketika (onData), lalu segarkan dari server bila basi.
   * onData dipanggil lagi hanya jika data dari server berbeda.
   */
  async function swr(key, action, data, onData, ttlMs) {
    const c = Store.get(key);
    let hashLama = '';
    if (c) { hashLama = JSON.stringify(c.d); onData(c.d, true); if (Date.now() - c.t < (ttlMs || 30000)) return c.d; }
    try {
      const j = await call(action, data);
      const baru = JSON.stringify(j.data);
      Store.set(key, j.data);
      if (baru !== hashLama) onData(j.data, false);
      return j.data;
    } catch (e) {
      if (!c) throw e;
      return c.d;
    }
  }

  /** Antrean simpan luring (setoran/ujian/nilai). Urut sesuai waktu, idempoten lewat reqId. */
  const Antre = {
    sibuk: false,
    daftar() { const c = Store.get('antre'); return (c && c.d) || []; },
    atur(a) { if (a.length) Store.set('antre', a); else Store.del('antre'); Antre.lencana(); },
    tambah(x) { const a = Antre.daftar(); a.push(x); Antre.atur(a); },
    lencana() { const b = document.getElementById('antre'), n = Antre.daftar().length; if (b) { b.hidden = !n; b.textContent = n; b.parentNode.title = n ? n + ' simpanan menunggu dikirim' : 'Status koneksi'; } },
    async kirim() {
      if (Antre.sibuk || navigator.onLine === false || !Sesi.get()) return;
      let a = Antre.daftar(); if (!a.length) return;
      Antre.sibuk = true; let ok = 0;
      try {
        while (a.length) {
          const x = a[0];
          try { await kirim(x.action, x.data, { tulis: true, reqId: x.reqId }); ok++; }
          catch (e) {
            if (e.code === 'NET' || e.code === 'BUSY' || e.code === 'AUTH') break; // coba lagi nanti
            if (window.UI) UI.toast('Simpanan "' + x.label + '" ditolak server: ' + e.message, 'error', 8000);
          }
          a = Antre.daftar().slice(1); Antre.atur(a);
        }
      } finally { Antre.sibuk = false; }
      if (ok && window.UI) UI.toast(ok + ' simpanan dari perangkat berhasil dikirim.', 'success');
    }
  };
  window.addEventListener('online', () => setTimeout(Antre.kirim, 1500));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') Antre.kirim(); });
  setInterval(() => { if (Antre.daftar().length) Antre.kirim(); }, 30000);

  window.Perf = {
    log: [], catat(a, ms) { this.log.push({ a, ms, t: Date.now() }); if (this.log.length > 50) this.log.shift(); }
  };
  window.API = { call, swr, Store, Sesi, reqId, urlOk, Antre };
})();
