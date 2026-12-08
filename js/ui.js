/* ui.js — Komponen antarmuka: ikon, toast, modal, drawer, tabel (cari/urut/halaman), format */
(function () {
  'use strict';
  // Font dimuat di latar (tidak menahan tampilan pertama saat sinyal lambat)
  (function () { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700&display=swap'; document.head.appendChild(l); })();
  const P = {
    home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
    users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
    book: 'M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z',
    badge: 'M12 2l2.4 2.1 3.2-.3.7 3.1 2.8 1.6-1.3 2.9 1.3 2.9-2.8 1.6-.7 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.7-3.1-2.8-1.6 1.3-2.9-1.3-2.9 2.8-1.6.7-3.1 3.2.3zM8.5 12l2.5 2.5 4.5-5',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
    check: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
    file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8',
    download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
    upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
    gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
    logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
    bell: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0',
    cal: 'M19 4H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM16 2v4M8 2v4M3 10h18',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35',
    plus: 'M12 5v14M5 12h14', x: 'M18 6 6 18M6 6l12 12', edit: 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z',
    trash: 'M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2',
    eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
    lock: 'M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zM7 11V7a5 5 0 0 1 10 0v4',
    unlock: 'M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zM7 11V7a5 5 0 0 1 9.9-1',
    print: 'M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z',
    mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6',
    key: 'M21 2l-2 2m-7.6 7.6a5.5 5.5 0 1 1-7.78 7.78 5.5 5.5 0 0 1 7.78-7.78zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4',
    id: 'M16 3H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 16h6',
    arrow: 'M5 12h14M12 5l7 7-7 7', back: 'M19 12H5M12 19l-7-7 7-7', menu: 'M3 12h18M3 6h18M3 18h18', more: 'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM19 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
    trend: 'M23 6l-9.5 9.5-5-5L1 18M17 6h6v6', clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2', ok: 'M22 11.08V12a10 10 0 1 1-5.93-9.14M22 4 12 14.01l-3-3',
    warn: 'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01',
    wa: 'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z',
    copy: 'M20 9h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
    refresh: 'M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15',
    cap: 'M22 10 12 5 2 10l10 5 10-5zM6 12v5c3 3 9 3 12 0v-5', bank: 'M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3',
    grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', save: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8'
  };
  const ic = (n, cls) => '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (P[n] || P.file) + '"/></svg>';
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const inisial = (n) => String(n || '?').replace(/[^A-Za-z ]/g, ' ').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?';
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const tglPanjang = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + ' ' + BULAN[+m[2] - 1] + ' ' + m[1] : (s || ''); };
  const tglPendek = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/); return m ? m[3] + '/' + m[2] + '/' + m[1] + (m[4] ? ' ' + m[4] + ':' + m[5] : '') : (s || '-'); };
  const hariIni = () => { const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000); return d.toISOString().slice(0, 10); };
  const STATUS = { draf: ['Draf', 'p-draf'], terkunci: ['Terkunci', 'p-lock'], disetujui: ['Disetujui', 'p-ok'] };
  const pillStatus = (s) => { const x = STATUS[s] || STATUS.draf; return '<span class="pill ' + x[1] + '">' + (s === 'terkunci' ? ic('lock', 'sm') : '') + x[0] + '</span>'; };

  function toast(msg, tipe, ms) {
    let box = $('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast ' + (tipe || 'success');
    t.innerHTML = ic({ error: 'warn', warn: 'warn', info: 'bell' }[tipe] || 'ok', 'sm') + '<div>' + esc(msg) + '</div>';
    box.appendChild(t);
    setTimeout(() => t.remove(), ms || (tipe === 'error' ? 6000 : 3200));
  }

  /** Modal umum. tombol: [{label, cls, val}] — mengembalikan Promise berisi val tombol yang diklik (null = tutup). */
  function modal(opt) {
    return new Promise((resolve) => {
      const ov = document.createElement('div');
      ov.className = 'ov';
      ov.innerHTML = '<div class="modal ' + (opt.lebar ? 'lg' : '') + '" role="dialog" aria-modal="true"><div class="mh"><h3></h3><button class="btn ghost ic" data-x aria-label="Tutup">' + ic('x') + '</button></div><div class="mb"></div><div class="mf"></div></div>';
      $('h3', ov).textContent = opt.judul || '';
      const mb = $('.mb', ov);
      if (typeof opt.isi === 'string') mb.innerHTML = opt.isi; else if (opt.isi) mb.appendChild(opt.isi);
      const mf = $('.mf', ov);
      (opt.tombol || [{ label: 'Tutup', cls: '', val: null }]).forEach(b => {
        const el = document.createElement('button');
        el.className = 'btn ' + (b.cls || ''); el.type = 'button'; el.innerHTML = b.label;
        el.onclick = async () => {
          if (b.val !== null && opt.sebelum) {
            el.classList.add('busy'); el.disabled = true;
            try { const r = await opt.sebelum(b.val, ov); if (r === false) { el.classList.remove('busy'); el.disabled = false; return; } }
            catch (e) { el.classList.remove('busy'); el.disabled = false; toast(e.message, 'error'); return; }
          }
          tutup(b.val);
        };
        mf.appendChild(el);
      });
      const tutup = (v) => { ov.remove(); document.removeEventListener('keydown', esc); resolve(v); };
      const esc = (e) => { if (e.key === 'Escape') tutup(null); };
      $('[data-x]', ov).onclick = () => tutup(null);
      ov.addEventListener('mousedown', (e) => { if (e.target === ov) tutup(null); });
      document.addEventListener('keydown', esc);
      document.body.appendChild(ov);
      const f = $('input:not([type=hidden]), select, textarea', mb); if (f) setTimeout(() => f.focus(), 30);
      if (opt.siap) opt.siap(ov);
    });
  }
  const konfirmasi = (judul, isi, label, cls) => modal({ judul, isi: '<p style="margin:0">' + isi + '</p>', tombol: [{ label: 'Batal', val: null }, { label: label || 'Ya, lanjutkan', cls: cls || 'pri', val: true }] });

  function drawer(judul, html) {
    tutupDrawer();
    const d = document.createElement('aside');
    d.className = 'drawer'; d.id = 'drawer';
    d.innerHTML = '<div class="dh"><h3></h3><button class="btn ghost ic" aria-label="Tutup">' + ic('x') + '</button></div><div class="db"></div>';
    $('h3', d).textContent = judul; $('.db', d).innerHTML = html;
    $('.dh button', d).onclick = tutupDrawer;
    document.body.appendChild(d);
    return $('.db', d);
  }
  function tutupDrawer() { const d = $('#drawer'); if (d) d.remove(); }

  /** Tabel data dengan cari, urut, halaman (semua di klien — tanpa panggilan server). */
  function Tabel(el, opt) {
    const st = { q: '', sort: opt.sort || null, dir: 1, page: 1, per: opt.per || 25, rows: [] };
    function saring() {
      const q = st.q.toLowerCase();
      let r = st.rows;
      if (q) r = r.filter(x => (opt.cariKolom ? opt.cariKolom(x) : JSON.stringify(x)).toLowerCase().indexOf(q) > -1);
      if (opt.filter) r = r.filter(opt.filter);
      if (st.sort) {
        const col = opt.kolom.find(c => c.k === st.sort);
        const v = col && col.urut ? col.urut : (x) => x[st.sort];
        r = r.slice().sort((a, b) => { const A = v(a), B = v(b); return (typeof A === 'number' && typeof B === 'number' ? A - B : String(A ?? '').localeCompare(String(B ?? ''), 'id', { numeric: true })) * st.dir; });
      }
      return r;
    }
    function render() {
      const r = saring();
      const pages = Math.max(1, Math.ceil(r.length / st.per));
      if (st.page > pages) st.page = pages;
      const slice = r.slice((st.page - 1) * st.per, st.page * st.per);
      if (!st.rows.length && opt.kosong) { el.innerHTML = opt.kosong; return; }
      el.innerHTML = '<div class="tw ' + (opt.kartuHP ? 'mcards' : '') + '"><table class="t"><thead><tr>' + opt.kolom.map(c => '<th class="' + (c.cls || '') + (c.sort === false ? '' : ' sort') + (st.sort === c.k ? (st.dir > 0 ? ' asc' : ' desc') : '') + '" data-k="' + c.k + '">' + esc(c.label) + '</th>').join('') + '</tr></thead><tbody>' +
        (slice.length ? slice.map((x, i) => '<tr data-i="' + ((st.page - 1) * st.per + i) + '"' + (opt.trAttr ? opt.trAttr(x) : '') + '>' + opt.kolom.map(c => '<td class="' + (c.cls || '') + (c.td ? ' ' + c.td : '') + '">' + (c.r ? c.r(x) : esc(x[c.k])) + '</td>').join('') + '</tr>').join('')
          : '<tr><td colspan="' + opt.kolom.length + '"><div class="empty">' + ic('search') + '<span>Tidak ada data yang cocok.</span></div></td></tr>') +
        '</tbody></table></div>' +
        (r.length > st.per || opt.selaluInfo ? '<div class="pager"><span>Menampilkan ' + (r.length ? (st.page - 1) * st.per + 1 : 0) + '–' + Math.min(r.length, st.page * st.per) + ' dari ' + r.length + '</span><div class="pg">' + nomorHal(pages).map(p => p === '…' ? '<span>…</span>' : '<button data-p="' + p + '" class="' + (p === st.page ? 'on' : '') + '">' + p + '</button>').join('') + '</div></div>' : '');
      $$('th.sort', el).forEach(th => th.onclick = () => { const k = th.dataset.k; if (st.sort === k) st.dir *= -1; else { st.sort = k; st.dir = 1; } render(); });
      $$('.pager button', el).forEach(b => b.onclick = () => { st.page = +b.dataset.p; render(); });
      if (opt.klik) $$('tbody tr[data-i]', el).forEach(tr => tr.addEventListener('click', (e) => { if (e.target.closest('button,a,input,select')) return; opt.klik(r[+tr.dataset.i], tr); }));
      if (opt.setelah) opt.setelah(el, r);
      api.hasil = r;
    }
    function nomorHal(n) { const c = st.page, a = []; for (let i = 1; i <= n; i++) if (i === 1 || i === n || Math.abs(i - c) <= 1) a.push(i); else if (a[a.length - 1] !== '…') a.push('…'); return a; }
    const api = {
      data(rows) { st.rows = rows || []; render(); return api; },
      cari(q) { st.q = q || ''; st.page = 1; render(); },
      render, hasil: [], st
    };
    return api;
  }

  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms || 250); }; };
  const skel = (n) => '<div class="card">' + Array.from({ length: n || 5 }, (_, i) => '<div class="sk sk-row" style="width:' + (90 - (i % 3) * 15) + '%"></div>').join('') + '</div>';
  const kosong = (judul, teks, tombol, ikon) => '<div class="empty"><div class="ill">' + ic(ikon || 'book') + '</div><b>' + esc(judul) + '</b><span>' + esc(teks || '') + '</span>' + (tombol || '') + '</div>';
  const muatSkrip = (() => { const ada = {}; return (src) => ada[src] || (ada[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete ada[src]; no(new Error('Gagal memuat pustaka. Periksa koneksi internet.')); }; document.head.appendChild(s); })); })();
  const salin = async (teks, label) => { try { await navigator.clipboard.writeText(teks); toast((label || 'Teks') + ' tersalin'); } catch (e) { modal({ judul: 'Salin manual', isi: '<textarea class="inp" style="min-height:160px" readonly>' + esc(teks) + '</textarea><span class="hint">Tekan Ctrl+C untuk menyalin.</span>', siap: (o) => $('textarea', o).select() }); } };
  const waLink = (hp, pesan) => { let n = String(hp || '').replace(/\D/g, ''); if (n.indexOf('0') === 0) n = '62' + n.slice(1); return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent(pesan) : ''; };
  const unduh = (blob, nama) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); };
  const opsi = (arr, val, kosongLbl) => (kosongLbl !== undefined ? '<option value="">' + esc(kosongLbl) + '</option>' : '') + arr.map(o => '<option value="' + esc(o.v) + '"' + (String(o.v) === String(val) ? ' selected' : '') + '>' + esc(o.l) + '</option>').join('');
  async function busy(btn, fn) { if (btn) { btn.classList.add('busy'); btn.disabled = true; } try { return await fn(); } finally { if (btn) { btn.classList.remove('busy'); btn.disabled = false; } } }

  /** Jadikan transparan piksel hampir-putih yang menyambung ke tepi gambar (latar logo hasil scan/JPG).
   *  Hanya berjalan bila keempat sudut putih & buram; mengembalikan true bila ada yang diubah. */
  function hapusLatarPutih(px, w, h) {
    const putih = (i) => px[i + 3] > 200 && px[i] > 235 && px[i + 1] > 235 && px[i + 2] > 235;
    const sudut = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + w - 1) * 4];
    if (!sudut.every(putih)) return false;
    const lihat = new Uint8Array(w * h), antre = [];
    for (let x = 0; x < w; x++) antre.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) antre.push(y * w, y * w + w - 1);
    let n = 0;
    while (antre.length) {
      const p = antre.pop();
      if (lihat[p]) continue;
      lihat[p] = 1;
      if (!putih(p * 4)) continue;
      px[p * 4 + 3] = 0; n++;
      const x = p % w, y = (p - x) / w;
      if (x > 0) antre.push(p - 1); if (x < w - 1) antre.push(p + 1);
      if (y > 0) antre.push(p - w); if (y < h - 1) antre.push(p + w);
    }
    return n > 0;
  }

  window.UI = { hapusLatarPutih, ic, esc, $, $$, inisial, tglPanjang, tglPendek, hariIni, pillStatus, toast, modal, konfirmasi, drawer, tutupDrawer, Tabel, debounce, skel, kosong, muatSkrip, salin, waLink, unduh, opsi, busy, BULAN };
  /* Tautan "javascript:void 0" hanya penampung klik: cegah navigasinya (CSP memblokir URL javascript:) */
  document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="javascript:"]'); if (a) e.preventDefault(); }, true);
  /* Aksi tombol tanpa atribut onclick (aman untuk Content-Security-Policy) */
  document.addEventListener('click', (e) => {
    const k = e.target.closest('[data-klik]'); if (k) { const t = document.querySelector(k.dataset.klik); if (t) t.click(); }
    const w = e.target.closest('[data-wa-buka]'); if (w) { w.classList.remove('pri'); w.textContent = 'Terbuka ✓'; }
    if (e.target.closest('[data-muat-ulang]')) location.reload();
  });
})();
