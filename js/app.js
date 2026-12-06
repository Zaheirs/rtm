/* app.js — Kerangka SPA: sesi, boot data (SWR), router hash, menu per peran, halaman masuk */
(function () {
  'use strict';
  const { ic, esc, $, $$, toast, modal, inisial } = UI;
  const App = window.App = { d: null, halaman: {}, state: {}, installEvt: null };

  /* ---------- Data induk + indeks ---------- */
  App.setBoot = function (b) {
    const idx = (arr, k) => { const m = {}; (arr || []).forEach(x => m[x[k]] = x); return m; };
    b.kelasById = idx(b.kelas, 'id'); b.mapelById = idx(b.mapel, 'id'); b.siswaByNis = idx(b.siswa, 'nis');
    b.penggunaById = idx(b.pengguna, 'id'); b.materiById = idx(b.materi, 'id'); b.kelompokById = idx(b.kelompok, 'id');
    b.butirByMateri = {}; (b.butir || []).forEach(x => (b.butirByMateri[x.materiId] = b.butirByMateri[x.materiId] || []).push(x));
    b.persetujuanBy = {}; (b.persetujuan || []).forEach(p => b.persetujuanBy[p.kelasId + '|' + p.jenis] = p);
    App.d = b;
  };
  App.peran = (r) => { const u = App.d && App.d.user; return !!u && (u.darurat ? (r === 'admin' || r === 'kepala') : u.peran.indexOf(r) > -1); };
  App.admin = () => App.peran('admin');
  App.kepala = () => App.peran('kepala');
  App.waliKelas = (kid) => !!App.d && App.d.user.waliKelas.indexOf(kid) > -1;
  App.status = (kelasId, jenis) => ((App.d.persetujuanBy[kelasId + '|' + jenis] || {}).status) || 'draf';
  App.namaUser = (id) => ((App.d.penggunaById[id] || {}).nama) || '-';
  App.kelasOpsi = (filter) => App.d.kelas.filter(filter || (() => true)).map(k => ({ v: k.id, l: k.nama }));
  App.siswaKelas = (kid) => App.d.siswa.filter(s => s.kelasId === kid && s.status !== 'nonaktif');
  /** Kelas yang relevan untuk pengguna (admin/kepala: semua). */
  App.kelasSaya = function () {
    const u = App.d.user;
    if (App.admin() || App.kepala()) return App.d.kelas;
    const ids = {}; u.waliKelas.forEach(i => ids[i] = 1); u.mengajar.forEach(x => ids[x.kelasId] = 1);
    App.d.kelompok.filter(g => g.pengujiId === u.id).forEach(g => String(g.siswa).split(',').forEach(n => { const s = App.d.siswaByNis[n]; if (s) ids[s.kelasId] = 1; }));
    if (App.peran('guru') && !Object.keys(ids).length) return App.d.kelas;
    return App.d.kelas.filter(k => ids[k.id]);
  };

  /** Muat ulang boot dari server (hanya kirim data bila versinya berubah). */
  App.segarkanBoot = async function (paksa) {
    try {
      const j = await API.call('boot', { ver: paksa ? '' : (App.d && App.d.ver) });
      if (j.data && j.data.sama) return false;
      API.Store.set('boot', j.data);
      App.setBoot(j.data);
      App.renderShell(true);
      return true;
    } catch (e) { if (e.code !== 'AUTH') console.warn('boot', e.message); return false; }
  };

  /* ---------- Menu ---------- */
  const MENU = [
    { id: 'beranda', label: 'Beranda', ic: 'home', boleh: () => true },
    { id: 'siswa', label: 'Siswa', ic: 'users', boleh: () => true },
    { id: 'setoran', label: 'Setoran Harian', ic: 'book', boleh: () => App.peran('guru') || App.admin() || App.kepala() },
    { id: 'ujian', label: 'Ujian Hafalan', ic: 'badge', boleh: () => App.d.user.menguji.length || App.admin() || App.kepala() },
    { id: 'nilai', label: 'Nilai Akademik', ic: 'list', boleh: () => App.d.user.mengajar.length || App.d.user.waliKelas.length || App.admin() || App.kepala() },
    { id: 'tabel', label: 'Tabel Nilai', ic: 'search', boleh: () => true },
    { id: 'persetujuan', label: 'Persetujuan', ic: 'check', boleh: () => App.d.user.waliKelas.length || App.admin() || App.kepala(), badge: () => (App.d.persetujuan || []).filter(p => p.status === 'terkunci').length },
    { id: 'rapor', label: 'Rapor', ic: 'file', boleh: () => App.d.user.waliKelas.length || App.admin() || App.kepala() },
    { id: 'ekspor', label: 'Ekspor RDM', ic: 'download', boleh: () => App.admin() },
    { id: 'pengaturan', label: 'Pengaturan', ic: 'gear', boleh: () => App.admin() }
  ];
  const TAB_HP = ['beranda', 'siswa', 'setoran', 'nilai'];

  App.renderShell = function (diam) {
    const d = App.d, s = d.pengaturan, u = d.user;
    const menu = MENU.filter(m => m.boleh());
    const logo = s.LOGO ? '<img src="' + esc(s.LOGO) + '" alt="">' : ic('cap');
    let root = $('#app');
    if (!$('.shell', root)) {
      root.innerHTML = '<div class="shell"><aside class="side" id="side"></aside><div class="main"><header class="top" id="top"></header><main class="view" id="view" tabindex="-1"></main></div><nav class="tabbar" id="tabbar" aria-label="Menu utama"></nav></div>';
    }
    $('#side').innerHTML = '<div class="brand"><div class="logo">' + logo + '</div><div><b>RTM</b><small>' + esc(s.SINGKATAN || 'MIMU 10 Sebaya') + '</small></div></div>' +
      '<nav class="nav" aria-label="Menu">' + menu.map(m => { const b = m.badge ? m.badge() : 0; return '<a href="#/' + m.id + '" data-m="' + m.id + '">' + ic(m.ic) + '<span>' + m.label + '</span>' + (b ? '<span class="badge">' + b + '</span>' : '') + '</a>'; }).join('') + '</nav>' +
      '<div class="foot"><a data-act="keluar">' + ic('logout') + '<span>Keluar</span></a></div>';
    $('#top').innerHTML = '<button class="btn ghost ic hamb" data-act="menu" aria-label="Buka menu">' + ic('menu') + '</button><div class="ttl" id="ttl"></div>' +
      '<span class="semchip" title="Semester aktif">' + ic('cal', 'sm') + '<span class="txt">Semester ' + esc(d.pengaturan.SEMESTER) + ' ' + esc(d.pengaturan.TAHUN_AJARAN) + '</span></span>' +
      '<span class="netdot ' + (navigator.onLine ? '' : 'off') + '" id="net" title="Status koneksi"></span>' +
      '<div class="me" data-act="me" role="button" tabindex="0"><div class="av">' + esc(inisial(u.nama)) + '</div><div><b>' + esc(u.nama) + '</b><small>' + esc(labelPeran()) + '</small></div></div>';
    const tabs = TAB_HP.filter(id => menu.some(m => m.id === id)).slice(0, 4);
    $('#tabbar').innerHTML = tabs.map(id => { const m = MENU.find(x => x.id === id); return '<a href="#/' + id + '" data-m="' + id + '">' + ic(m.ic) + '<span>' + m.label.split(' ')[0] + '</span></a>'; }).join('') + '<a data-act="lainnya" href="javascript:void 0">' + ic('more') + '<span>Lainnya</span></a>';
    $('#tabbar').style.gridTemplateColumns = 'repeat(' + (tabs.length + 1) + ',1fr)';
    tandaiMenu();
    if (diam && App.rute) App.ulangRender();
  };
  function labelPeran() {
    const u = App.d.user, a = [];
    if (u.darurat) return 'Akses Darurat';
    if (App.admin()) a.push('Admin'); if (App.kepala()) a.push('Kepala Madrasah');
    if (u.waliKelas.length) a.push('Wali Kelas ' + u.waliKelas.map(k => (App.d.kelasById[k] || {}).nama).join(', '));
    else if (App.peran('guru')) a.push('Guru');
    return a.join(' · ');
  }
  function tandaiMenu() { const r = (App.rute || {}).nama; $$('[data-m]').forEach(a => a.classList.toggle('on', a.dataset.m === r)); }

  /* ---------- Router ---------- */
  App.judul = function (t, crumb) { const el = $('#ttl'); if (el) el.innerHTML = crumb ? '<span class="crumb">' + esc(crumb) + ' › </span>' + esc(t) : esc(t); document.title = t + ' · RTM'; };
  App.go = (h) => { if (location.hash === h) App.ulangRender(); else location.hash = h; };
  function urai() {
    const parts = (location.hash.replace(/^#\/?/, '') || 'beranda').split('/').map(decodeURIComponent);
    return { nama: parts[0], p: parts.slice(1) };
  }
  App.ulangRender = function () {
    const r = App.rute = urai();
    const m = MENU.find(x => x.id === r.nama);
    const fn = App.halaman[r.nama];
    tandaiMenu();
    $('#side').classList.remove('open');
    UI.tutupDrawer();
    const view = $('#view');
    if (!fn || (m && !m.boleh())) { view.innerHTML = UI.kosong('Halaman tidak tersedia', 'Anda tidak memiliki akses ke halaman ini.', '<a class="btn pri" href="#/beranda">Ke Beranda</a>', 'lock'); App.judul('Tidak tersedia'); return; }
    App.judul(m ? m.label : 'RTM');
    try { fn(view, r.p); } catch (e) { console.error(e); view.innerHTML = '<div class="banner bad">' + ic('warn') + '<div>Terjadi kesalahan tampilan: ' + esc(e.message) + '</div></div>'; }
  };
  window.addEventListener('hashchange', () => { if (App.d && App.mode === 'staf') { App.ulangRender(); window.scrollTo(0, 0); } });

  /* ---------- Aksi global (delegasi klik) ---------- */
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    const act = a.dataset.act;
    if (act === 'menu') $('#side').classList.toggle('open');
    else if (act === 'keluar') keluar();
    else if (act === 'me') menuSaya();
    else if (act === 'lainnya') menuLainnya();
  });
  document.addEventListener('mousedown', (e) => { const s = $('#side'); if (s && s.classList.contains('open') && !e.target.closest('#side') && !e.target.closest('[data-act=menu]')) s.classList.remove('open'); });
  window.addEventListener('online', () => { const n = $('#net'); if (n) n.classList.remove('off'); toast('Kembali online', 'info'); });
  window.addEventListener('offline', () => { const n = $('#net'); if (n) n.classList.add('off'); toast('Koneksi terputus — data tersimpan di perangkat tetap bisa dilihat', 'warn'); });

  function menuLainnya() {
    const menu = MENU.filter(m => m.boleh() && TAB_HP.indexOf(m.id) < 0);
    const ov = document.createElement('div'); ov.className = 'ov'; ov.style.alignItems = 'end'; ov.style.padding = '0';
    const sh = document.createElement('div'); sh.className = 'sheet-menu';
    sh.innerHTML = menu.map(m => '<a href="#/' + m.id + '">' + ic(m.ic) + m.label + '</a>').join('') + '<a data-act="me" href="javascript:void 0">' + ic('id') + 'Akun saya</a>';
    const tutup = () => { ov.remove(); sh.remove(); };
    ov.onclick = tutup; sh.onclick = (e) => { if (e.target.closest('a')) setTimeout(tutup, 10); };
    document.body.appendChild(ov); document.body.appendChild(sh);
  }

  async function menuSaya() {
    const u = App.d.user;
    const v = await modal({
      judul: 'Akun saya',
      isi: '<div class="row"><div class="av lg">' + esc(inisial(u.nama)) + '</div><div><h3>' + esc(u.nama) + '</h3><div class="muted">' + esc(u.email) + '</div><div class="small muted">' + esc(labelPeran()) + '</div></div></div>' +
        '<div class="kv small"><dt>Versi aplikasi</dt><dd>1.0.0</dd><dt>Semester aktif</dt><dd>' + esc(App.d.sem) + '</dd></div>',
      tombol: [{ label: ic('refresh', 'sm') + 'Muat ulang data', val: 'muat' }].concat(App.installEvt ? [{ label: ic('download', 'sm') + 'Pasang aplikasi', val: 'pasang' }] : []).concat(u.darurat ? [] : [{ label: ic('key', 'sm') + 'Ganti sandi', val: 'sandi' }]).concat([{ label: ic('logout', 'sm') + 'Keluar', cls: 'danger-out', val: 'keluar' }])
    });
    if (v === 'muat') { API.Store.bersihLama(); await App.segarkanBoot(true); toast('Data dimuat ulang'); }
    if (v === 'pasang' && App.installEvt) { App.installEvt.prompt(); App.installEvt = null; }
    if (v === 'sandi') gantiSandi();
    if (v === 'keluar') keluar();
  }
  async function gantiSandi() {
    await modal({
      judul: 'Ganti kata sandi',
      isi: '<div class="field"><label>Sandi lama</label><input class="inp" type="password" id="s1" autocomplete="current-password"></div><div class="field"><label>Sandi baru</label><input class="inp" type="password" id="s2" autocomplete="new-password"><span class="hint">Minimal 8 karakter, berisi huruf dan angka.</span></div><div class="field"><label>Ulangi sandi baru</label><input class="inp" type="password" id="s3" autocomplete="new-password"></div>',
      tombol: [{ label: 'Batal', val: null }, { label: 'Simpan', cls: 'gold', val: 1 }],
      sebelum: async (v, ov) => {
        const a = $('#s1', ov).value, b = $('#s2', ov).value;
        if (b !== $('#s3', ov).value) throw new Error('Ulangi sandi baru tidak sama.');
        const j = await API.call('sandi.ganti', { lama: a, baru: b }, { tulis: true });
        toast(j.message);
      }
    });
  }
  async function keluar() {
    if (!(await UI.konfirmasi('Keluar dari RTM?', 'Data yang tersimpan di perangkat ini akan dihapus.', 'Keluar', 'danger'))) return;
    API.Sesi.hapus(); API.Store.hapusSemua(); location.hash = ''; location.reload();
  }
  App.sesiHabis = function (msg) {
    const s = API.Sesi.get();
    if (s && s.peran === 'wali') { API.Sesi.hapus(); API.Store.hapusSemua(); Portal.login(msg); return; }
    API.Sesi.hapus();
    App.d = null; App.mode = null;
    loginStaf(msg || 'Sesi berakhir. Silakan masuk kembali.');
  };

  /* ---------- Halaman masuk ---------- */
  function logoAuth() { const c = API.Store.get('logo'); return c && c.d ? '<img src="' + esc(c.d) + '" alt="Logo">' : 'RTM'; }
  function loginStaf(pesan) {
    App.mode = 'login';
    document.title = 'Masuk Staf · RTM';
    $('#app').innerHTML = '<div class="auth"><div class="pat a"></div><div class="pat b"></div><div><form class="auth-card" id="fLogin" novalidate><div class="ab">' +
      '<div class="lg">' + logoAuth() + '</div><div class="hd"><h2>Masuk Staf</h2><p>Rapor Terpadu MIMU 10 Sebaya</p></div>' +
      (pesan ? '<div class="banner warn" style="margin:0">' + ic('warn') + '<div>' + esc(pesan) + '</div></div>' : '') +
      cekKonfig() +
      '<div class="field"><label for="em">Email</label><div class="inp-ic">' + ic('mail', 'sm') + '<input class="inp" id="em" type="text" inputmode="email" autocomplete="username" placeholder="nama@mimu10sebaya.sch.id" required></div></div>' +
      '<div class="field"><label for="pw">Kata sandi</label><div class="inp-ic">' + ic('lock', 'sm') + '<input class="inp" id="pw" type="password" autocomplete="current-password" placeholder="Masukkan kata sandi" required><button type="button" class="btn ghost ic eye" id="eye" aria-label="Tampilkan sandi">' + ic('eye', 'sm') + '</button></div><span class="hint">Lupa sandi? Minta admin/operator membuat sandi baru.</span></div>' +
      '<button class="btn gold block" style="height:46px" id="bMasuk">Masuk ' + ic('arrow', 'sm') + '</button>' +
      '<div class="sep"></div><a href="#wali" class="row" style="justify-content:center;font-weight:600" id="keWali">Wali murid? Masuk di sini ' + ic('arrow', 'sm') + '</a></div></form>' +
      '<div class="auth-foot">© ' + new Date().getFullYear() + ' MIMU 10 Sebaya · Sistem Rapor Terpadu</div></div></div>';
    $('#eye').onclick = () => { const p = $('#pw'); p.type = p.type === 'password' ? 'text' : 'password'; };
    $('#keWali').onclick = (e) => { e.preventDefault(); location.hash = 'wali'; Portal.login(); };
    $('#fLogin').onsubmit = async (e) => {
      e.preventDefault();
      const em = $('#em').value.trim(), pw = $('#pw').value;
      if (!em || !pw) { toast('Isi email dan kata sandi.', 'warn'); return; }
      await UI.busy($('#bMasuk'), async () => {
        try {
          const j = await API.call('login', { email: em, sandi: pw }, { tulis: true });
          API.Sesi.set({ token: j.data.token, uid: j.data.boot.user.id, peran: 'staf' });
          API.Store.set('boot', j.data.boot);
          if (j.data.boot.pengaturan.LOGO) API.Store.set('logo', j.data.boot.pengaturan.LOGO);
          mulaiStaf(j.data.boot);
          toast('Selamat datang, ' + j.data.boot.user.nama);
        } catch (err) { toast(err.message, 'error'); }
      });
    };
  }
  function cekKonfig() { return API.urlOk() ? '' : '<div class="banner bad" style="margin:0">' + ic('warn') + '<div><b>Konfigurasi belum lengkap.</b> Isi <code>GAS_URL</code> di <code>js/config.js</code> dengan URL /exec dari Apps Script.</div></div>'; }
  App.cekKonfig = cekKonfig;

  function mulaiStaf(boot) {
    App.mode = 'staf';
    App.setBoot(boot);
    $('#app').innerHTML = '';
    App.renderShell();
    if (!location.hash || location.hash === '#wali' || location.hash === '#') location.hash = '#/beranda';
    App.ulangRender();
  }

  /* ---------- Mulai ---------- */
  App.mulai = function () {
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => { });
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); App.installEvt = e; });
    const s = API.Sesi.get();
    if (s && s.peran === 'wali') return Portal.mulai();
    if (s && s.peran === 'staf') {
      const c = API.Store.get('boot');
      if (c && c.d) { mulaiStaf(c.d); App.segarkanBoot(); return; }
      $('#app').innerHTML = '<div class="auth"><div class="empty"><div class="ill">' + ic('refresh') + '</div><b>Memuat data…</b></div></div>';
      API.call('boot', {}).then(j => { API.Store.set('boot', j.data); mulaiStaf(j.data); }).catch(e => { if (e.code !== 'AUTH') loginStaf(e.message); });
      return;
    }
    if (location.hash === '#wali') Portal.login(); else loginStaf();
  };
  document.addEventListener('DOMContentLoaded', App.mulai);
})();
