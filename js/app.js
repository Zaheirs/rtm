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
  const pisah = (x) => String(x || '').split(',').map(t => t.trim()).filter(String);
  /** Anggota kelompok tes (sama dengan siswaKelompok_ di server): siswa aktif kelas terpilih − dikeluarkan + tambahan. */
  App.anggotaKelompok = function (g) {
    const kls = pisah(g.kelas), kec = {}, ada = {}, out = [];
    pisah(g.kecuali).forEach(n => kec[n] = 1);
    const tambah = (n) => { if (!ada[n]) { ada[n] = 1; out.push(n); } };
    if (kls.length) App.d.siswa.forEach(s => { if (kls.indexOf(s.kelasId) > -1 && s.status !== 'nonaktif' && !kec[s.nis]) tambah(s.nis); });
    pisah(g.siswa).forEach(tambah);
    return out;
  };
  App.labelMateriKelompok = (g) => g.materiId ? ((App.d.materiById[g.materiId] || {}).nama || '?') : 'Semua hafalan';
  /** Kelas yang relevan untuk pengguna (admin/kepala: semua). */
  App.kelasSaya = function () {
    const u = App.d.user;
    if (App.admin() || App.kepala()) return App.d.kelas;
    const ids = {}; u.waliKelas.forEach(i => ids[i] = 1); u.mengajar.forEach(x => ids[x.kelasId] = 1);
    App.d.kelompok.filter(g => g.pengujiId === u.id).forEach(g => App.anggotaKelompok(g).forEach(n => { const s = App.d.siswaByNis[n]; if (s) ids[s.kelasId] = 1; }));
    if (App.peran('guru') && !Object.keys(ids).length) return App.d.kelas;
    return App.d.kelas.filter(k => ids[k.id]);
  };

  /** Muat ulang boot dari server (hanya kirim data bila versinya berubah). */
  App.segarkanBoot = async function (paksa) {
    // Bundel boot baru sudah ikut di respons simpan barusan → cukup gambar ulang, tanpa ke server
    if (API.bootBaru && Date.now() - API.bootBaru < 8000) { API.bootBaru = 0; App.renderShell(true); return true; }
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
      '<button class="btn sm out pasang" id="bPasang" data-act="pasang"' + (App.installEvt ? '' : ' hidden') + '>' + ic('download', 'sm') + '<span class="hide-m">Pasang</span></button>' +
      '<span class="netdot ' + (navigator.onLine ? '' : 'off') + '" id="net" title="Status koneksi"><b id="antre" hidden></b></span>' +
      '<div class="me" data-act="me" role="button" tabindex="0"><div class="av">' + esc(inisial(u.nama)) + '</div><div><b>' + esc(u.nama) + '</b><small>' + esc(labelPeran()) + '</small></div></div>';
    const tabs = TAB_HP.filter(id => menu.some(m => m.id === id)).slice(0, 4);
    $('#tabbar').innerHTML = tabs.map(id => { const m = MENU.find(x => x.id === id); return '<a href="#/' + id + '" data-m="' + id + '">' + ic(m.ic) + '<span>' + m.label.split(' ')[0] + '</span></a>'; }).join('') + '<a data-act="lainnya" href="javascript:void 0">' + ic('more') + '<span>Lainnya</span></a>';
    $('#tabbar').style.gridTemplateColumns = 'repeat(' + (tabs.length + 1) + ',1fr)';
    tandaiMenu();
    API.Antre.lencana();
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
    else if (act === 'pasang') App.pasangAplikasi();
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
        '<div class="kv small"><dt>Versi aplikasi</dt><dd>1.0.4</dd><dt>Semester aktif</dt><dd>' + esc(App.d.sem) + '</dd></div>',
      tombol: [{ label: ic('refresh', 'sm') + 'Muat ulang data', val: 'muat' }].concat(App.mandiri() ? [] : [{ label: ic('download', 'sm') + 'Pasang aplikasi', val: 'pasang' }]).concat(u.darurat ? [] : [{ label: ic('key', 'sm') + 'Ganti sandi / PIN', val: 'sandi' }]).concat([{ label: ic('logout', 'sm') + 'Keluar', cls: 'danger-out', val: 'keluar' }])
    });
    if (v === 'muat') { API.Store.bersihLama(); await App.segarkanBoot(true); toast('Data dimuat ulang'); }
    if (v === 'pasang') App.pasangAplikasi();
    if (v === 'sandi') gantiSandi({});
    if (v === 'keluar') keluar();
  }
  /** Ganti sandi → PIN 6 angka (disarankan) atau kata sandi. lama: sandi yang baru saja dipakai masuk (bila ada). */
  async function gantiSandi(opsi) {
    opsi = opsi || {};
    let mode = 'pin';
    const isi = () => '<p style="margin:0" class="muted">' + (opsi.awal ? 'Anda masuk dengan <b>sandi bawaan</b> dari admin. Demi keamanan, buat <b>PIN 6 angka</b> pribadi yang mudah Anda ingat untuk masuk berikutnya.' : 'Pilih PIN 6 angka atau kata sandi baru.') + '</p>' +
      '<div class="seg" id="sMode"><button type="button" data-v="pin" class="' + (mode === 'pin' ? 'on' : '') + '">PIN 6 angka</button><button type="button" data-v="sandi" class="' + (mode === 'sandi' ? 'on' : '') + '">Kata sandi</button></div>' +
      (opsi.lama ? '' : '<div class="field"><label for="s1">Sandi lama</label><input class="inp" type="password" id="s1" autocomplete="current-password"></div>') +
      (mode === 'pin'
        ? '<div class="field"><label for="s2">PIN baru</label><input class="inp mono" type="password" id="s2" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" placeholder="••••••" style="font-size:20px;letter-spacing:.4em"><span class="hint">Tepat 6 angka. Hindari angka berulang/berurutan (111111, 123456) dan tanggal lahir.</span></div><div class="field"><label for="s3">Ulangi PIN</label><input class="inp mono" type="password" id="s3" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="new-password" placeholder="••••••" style="font-size:20px;letter-spacing:.4em"></div>'
        : '<div class="field"><label for="s2">Kata sandi baru</label><input class="inp" type="password" id="s2" autocomplete="new-password"><span class="hint">Minimal 8 karakter, berisi huruf dan angka.</span></div><div class="field"><label for="s3">Ulangi kata sandi</label><input class="inp" type="password" id="s3" autocomplete="new-password"></div>');
    const r = await modal({
      judul: opsi.awal ? 'Buat PIN Anda' : 'Ganti sandi / PIN',
      isi: '<div id="sandiBox" style="display:grid;gap:14px">' + isi() + '</div>',
      tombol: [{ label: opsi.awal ? 'Nanti saja' : 'Batal', val: null }, { label: ic('key', 'sm') + 'Simpan', cls: 'gold', val: 1 }],
      siap: (ov) => {
        const pasang = () => {
          $$('#sMode button', ov).forEach(b => b.onclick = () => { mode = b.dataset.v; $('#sandiBox', ov).innerHTML = isi(); pasang(); const f = $(opsi.lama ? '#s2' : '#s1', ov); if (f) f.focus(); });
          $$('input[inputmode=numeric]', ov).forEach(i => i.oninput = () => { i.value = i.value.replace(/\D/g, '').slice(0, 6); });
        };
        pasang();
      },
      sebelum: async (v, ov) => {
        const lama = opsi.lama || $('#s1', ov).value, b = $('#s2', ov).value;
        if (!lama) throw new Error('Isi sandi lama.');
        if (mode === 'pin' && !/^\d{6}$/.test(b)) throw new Error('PIN harus tepat 6 angka.');
        if (b !== $('#s3', ov).value) throw new Error(mode === 'pin' ? 'Ulangi PIN tidak sama.' : 'Ulangi kata sandi tidak sama.');
        const j = await API.call('sandi.ganti', { lama, baru: b }, { tulis: true });
        App.d.user.harusGanti = false;
        const c = API.Store.get('boot'); if (c && c.d) { c.d.user.harusGanti = false; API.Store.set('boot', c.d); }
        toast(j.message, 'success', 5000);
      }
    });
    if (r === null && opsi.awal) toast('Anda bisa membuat PIN kapan saja lewat foto profil → Ganti sandi / PIN.', 'info', 5000);
  }
  /** Tawarkan PIN sekali per sesi bila akun masih memakai sandi bawaan/hasil reset admin. */
  App.tawarkanPin = function (lama) {
    if (!App.d || !App.d.user || App.d.user.darurat || !App.d.user.harusGanti || App._pinDitawarkan) return;
    App._pinDitawarkan = true;
    setTimeout(() => gantiSandi({ awal: true, lama }), 300);
  };
  async function keluar() {
    await API.Antre.kirim();
    const n = API.Antre.daftar().length;
    if (!(await UI.konfirmasi('Keluar dari RTM?', n ? '<b>Masih ada ' + n + ' simpanan nilai yang belum terkirim</b> karena sinyal putus. Bila keluar sekarang, simpanan itu <b>hilang</b>. Sebaiknya sambungkan internet dulu.' : 'Data yang tersimpan di perangkat ini akan dihapus.', 'Keluar', 'danger'))) return;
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
      '<div class="field"><label for="pw">Kata sandi / PIN</label><div class="inp-ic">' + ic('lock', 'sm') + '<input class="inp" id="pw" type="password" autocomplete="current-password" placeholder="Masukkan kata sandi atau PIN" required><button type="button" class="btn ghost ic eye" id="eye" aria-label="Tampilkan sandi">' + ic('eye', 'sm') + '</button></div><span class="hint">Lupa sandi? Minta admin/operator membuat sandi baru.</span></div>' +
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
          App.tawarkanPin(pw);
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
    setTimeout(API.Antre.kirim, 2000);
  }

  /* ---------- PWA: service worker, pembaruan versi, tombol pasang ---------- */
  function pitaPwa(html, aksi) {
    const bar = $('#pwa-bar'); if (!bar) return;
    bar.innerHTML = html; bar.hidden = false;
    $$('[data-pwa]', bar).forEach(b => b.onclick = () => { if (b.dataset.pwa === 'tutup') bar.hidden = true; else aksi && aksi(b.dataset.pwa); });
  }
  function pasangPwa() {
    if ('serviceWorker' in navigator && window.isSecureContext) {
      const adaSebelumnya = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
        // cek versi baru setiap kali aplikasi dibuka lagi dari latar (PWA jarang dimuat ulang penuh)
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => { }); });
      }).catch(() => { });
      let muatUlang = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!adaSebelumnya || muatUlang) return;
        muatUlang = true;
        pitaPwa(ic('refresh', 'sm') + '<span>Versi baru RTM siap.</span><button class="btn sm pri" data-pwa="muat">Muat ulang</button><button class="btn sm ghost" data-pwa="tutup" aria-label="Nanti">' + ic('x', 'sm') + '</button>', () => location.reload());
      });
    }
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); App.installEvt = e; tombolPasang(); });
    window.addEventListener('appinstalled', () => { App.installEvt = null; tombolPasang(); toast('RTM terpasang di perangkat ini.'); });
  }
  function tombolPasang() { const b = $('#bPasang'); if (b) b.hidden = !App.installEvt; }
  App.pasangAplikasi = async function () {
    if (App.installEvt) { const e = App.installEvt; App.installEvt = null; tombolPasang(); e.prompt(); try { await e.userChoice; } catch (x) { } return; }
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    modal({ judul: 'Pasang RTM di HP', isi: ios ? '<p style="margin:0">Buka RTM di <b>Safari</b> → ketuk tombol <b>Bagikan</b> → <b>Tambahkan ke Layar Utama</b> → <b>Tambah</b>.</p>' : '<p style="margin:0">Di Chrome: ketuk menu <b>⋮</b> → <b>Instal aplikasi</b> / <b>Tambahkan ke layar utama</b>.</p>', tombol: [{ label: 'Mengerti', cls: 'pri', val: 1 }] });
  };
  App.mandiri = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  /* ---------- Mulai ---------- */
  App.mulai = function () {
    pasangPwa();
    const s = API.Sesi.get();
    if (s && s.peran === 'wali') return Portal.mulai();
    if (s && s.peran === 'staf') {
      const c = API.Store.get('boot');
      if (c && c.d) { mulaiStaf(c.d); App.segarkanBoot().then(() => App.tawarkanPin()); return; }
      $('#app').innerHTML = '<div class="auth"><div class="empty"><div class="ill">' + ic('refresh') + '</div><b>Memuat data…</b></div></div>';
      API.call('boot', {}).then(j => { API.Store.set('boot', j.data); mulaiStaf(j.data); App.tawarkanPin(); }).catch(e => { if (e.code !== 'AUTH') loginStaf(e.message); });
      return;
    }
    if (location.hash === '#wali') Portal.login(); else loginStaf();
  };
  document.addEventListener('DOMContentLoaded', App.mulai);
})();
