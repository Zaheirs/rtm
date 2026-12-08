/* pages.js — Halaman staf: Beranda, Siswa, Setoran, Ujian, Nilai Akademik, Tabel Nilai, Persetujuan, Rapor */
(function () {
  'use strict';
  const { ic, esc, $, $$, toast, modal, Tabel, debounce, opsi, inisial, tglPendek, pillStatus, busy } = UI;
  const H = App.halaman, S = App.state;

  /** Muat data dengan SWR: tampilkan cache seketika, kerangka bila belum ada, banner + "Coba lagi" bila gagal. */
  App.muat = function (el, key, action, data, render, ttl) {
    let tampil = false;
    const c = API.Store.get(key);
    if (!c) el.innerHTML = UI.skel(6);
    const jalan = () => API.swr(key, action, data, (d, dariCache) => { tampil = true; render(d, dariCache); }, ttl).catch(e => {
      if (tampil) { toast('Gagal menyegarkan: ' + e.message, 'warn'); return; }
      el.innerHTML = '<div class="card"><div class="empty"><div class="ill">' + ic('warn') + '</div><b>Data belum bisa dimuat</b><span>' + esc(e.message) + '</span><button class="btn pri" id="ulang">' + ic('refresh', 'sm') + 'Coba lagi</button></div></div>';
      $('#ulang', el).onclick = () => App.muat(el, key, action, data, render, ttl);
    });
    return jalan();
  };
  const head = (judul, sub, kanan) => '<div class="pagehead"><div><h1>' + esc(judul) + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (kanan ? '<div class="row">' + kanan + '</div>' : '') + '</div>';
  App.head = head;
  const pilihKelas = (id, val, daftar, kosong) => '<select class="inp" id="' + id + '" aria-label="Kelas">' + opsi((daftar || App.kelasSaya()).map(k => ({ v: k.id, l: 'Kelas ' + k.nama })), val, kosong) + '</select>';
  const tingkatKelas = (kid) => String((App.d.kelasById[kid] || {}).tingkat || '');
  const materiKelas = (kid) => App.d.materi.filter(m => String(m.kelas).split(',').map(s => s.trim()).indexOf(tingkatKelas(kid)) > -1);
  const jilidSet = (j) => { const s = String(j || '1').replace(/\s/g, ''); const m = s.match(/^(\d)-(\d)$/); if (m) { const a = []; for (let i = +m[1]; i <= +m[2]; i++) a.push(String(i)); return a; } return s.split(/[,;]/); };
  App.jilidSet = jilidSet;

  /* ================= BERANDA ================= */
  H.beranda = function (view) {
    const u = App.d.user;
    view.innerHTML = '<div id="dash"></div>';
    const el = $('#dash');
    App.muat(el, 'dash', 'dash.stats', {}, (d) => {
      const kartu = (lbl, val, sub, warna, ikon, ke) => '<a class="stat ' + warna + '" href="' + (ke || 'javascript:void 0') + '" style="color:inherit"><span class="lbl">' + lbl + '</span><span class="val">' + val + '</span><span class="sub">' + sub + '</span><span class="ic">' + ic(ikon) + '</span></a>';
      const st = (s) => pillStatus(s);
      el.innerHTML = '<div class="grid g4" style="margin-bottom:16px">' +
        kartu('Total Siswa', d.totalSiswa, ic('users', 'sm') + (App.admin() || App.kepala() ? 'Semua kelas' : 'Kelas Anda'), 't-mint', 'users', '#/siswa') +
        kartu('Nilai Terisi', d.nilaiTerisi + '%', ic('trend', 'sm') + 'Akademik semester ini', 't-cream', 'list', '#/tabel') +
        kartu('Menunggu Persetujuan', d.menunggu + ' <small>Rapor</small>', ic('clock', 'sm') + 'Perlu ditinjau', 't-navy', 'check', '#/persetujuan') +
        kartu('Setoran Hari Ini', d.setoranHariIni + ' <small>Setoran</small>', ic('ok', 'sm') + UI.tglPanjang(UI.hariIni()), 't-mint', 'book', '#/setoran') + '</div>' +
        '<div class="grid g-1-2" style="margin-bottom:16px"><div class="card"><div class="card-h"><h3>Tugas Saya</h3><span class="pill p-cream">' + d.tugas.length + ' tersisa</span></div><div class="list">' +
        (d.tugas.length ? d.tugas.map(t => '<a class="it" href="' + esc(t.ke) + '" style="color:inherit"><span class="avs" style="margin:0">' + ic('check', 'sm') + '</span><div style="flex:1;min-width:0"><div class="t1">' + esc(t.teks) + '</div><div class="t2">' + esc(t.ket) + '</div></div>' + ic('arrow', 'sm') + '</a>').join('') : UI.kosong('Semua beres', 'Tidak ada tugas yang menunggu.', '', 'ok')) +
        '</div></div><div class="card"><div class="card-h"><h3>Progres Pengisian per Kelas</h3><span class="small muted">Nilai akademik · ' + esc(App.d.sem) + '</span></div>' +
        (d.progres.length ? '<div class="tw"><table class="t"><thead><tr><th>Kelas</th><th class="hide-m">Wali Kelas</th><th>Progres</th><th class="hide-m">Akademik</th><th class="hide-m">Hafalan</th></tr></thead><tbody>' +
          d.progres.map(p => '<tr><td><b>' + esc(p.kelas) + '</b></td><td class="hide-m">' + esc(p.wali) + '</td><td><div class="row" style="flex-wrap:nowrap"><div class="bar" style="flex:1"><i style="width:' + p.persen + '%"></i></div><span class="num small" style="width:36px;text-align:right">' + p.persen + '%</span></div></td><td class="hide-m">' + st(p.akademik) + '</td><td class="hide-m">' + st(p.hafalan) + '</td></tr>').join('') + '</tbody></table></div>'
          : UI.kosong('Belum ada kelas', 'Atur kelas dan penugasan di menu Pengaturan.', App.admin() ? '<a class="btn pri" href="#/pengaturan/master">Buka Pengaturan</a>' : '', 'cap')) + '</div></div>' +
        ((App.admin() || App.kepala()) ? '<div class="grid g-2-1"><div class="card"><div class="card-h"><h3>Aktivitas Terbaru</h3>' + (App.admin() ? '<a href="#/pengaturan/log" class="small">Lihat semua →</a>' : '') + '</div>' +
          (d.aktivitas.length ? '<div class="tw"><table class="t"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th></tr></thead><tbody>' + d.aktivitas.map(a => '<tr><td class="num small">' + esc(tglPendek(a.waktu)) + '</td><td>' + esc(a.pengguna) + '</td><td>' + esc(labelAksi(a.aksi)) + '</td></tr>').join('') + '</tbody></table></div>' : UI.kosong('Belum ada aktivitas', '')) +
          '</div><div class="cta-dark"><span class="ic">' + ic('print') + '</span><h3>Rapor semester siap dicetak?</h3><p>' + (d.menunggu ? 'Ada ' + d.menunggu + ' rapor yang menunggu persetujuan kepala madrasah.' : 'Tinjau dan setujui nilai yang sudah dikunci wali kelas sebelum mencetak rapor resmi.') + '</p><a class="btn gold" href="#/persetujuan" style="justify-self:start">Buka Persetujuan ' + ic('arrow', 'sm') + '</a></div></div>' : '');
    }, 20000);
  };
  const AKSI = { 'login': 'Masuk', 'loginWali': 'Wali murid masuk', 'setoran.save': 'Mencatat setoran', 'ujian.save': 'Menilai ujian hafalan', 'akd.save': 'Menyimpan nilai', 'approval.lock': 'Mengunci nilai', 'approval.approve': 'Menyetujui rapor', 'approval.reject': 'Mengembalikan nilai', 'approval.unlock': 'Membuka kunci', 'token.generate': 'Membuat token wali', 'siswa.import': 'Impor siswa', 'setting.save': 'Ubah pengaturan' };
  const labelAksi = (a) => AKSI[a] || a.replace('master.save.', 'Simpan ').replace('master.delete.', 'Hapus ').replace('user.', 'Akun: ');
  App.labelAksi = labelAksi;

  /* ================= SISWA ================= */
  H.siswa = function (view) {
    const f = S.siswa = S.siswa || { q: '', kelas: '', jilid: '', status: 'aktif' };
    const admin = App.admin();
    view.innerHTML = head('Data Siswa', App.d.siswa.length + ' siswa terdaftar', admin ? '<button class="btn out" id="bImpor">' + ic('upload', 'sm') + 'Impor</button><button class="btn gold" id="bTambah">' + ic('plus', 'sm') + 'Tambah Siswa</button>' : '') +
      '<div class="card"><div class="filters" style="margin-bottom:14px"><div class="inp-ic grow">' + ic('search', 'sm') + '<input class="inp" id="q" placeholder="Cari nama, NIS, NISN, wali…" value="' + esc(f.q) + '"></div>' +
      pilihKelas('fk', f.kelas, App.d.kelas, 'Semua kelas') + '<select class="inp" id="fj">' + opsi([{ v: '1', l: 'Jilid 1' }, { v: '1-2', l: 'Jilid 1-2' }, { v: '2', l: 'Jilid 2' }], f.jilid, 'Semua jilid') + '</select>' +
      '<select class="inp" id="fs">' + opsi([{ v: 'aktif', l: 'Aktif' }, { v: 'nonaktif', l: 'Nonaktif' }], f.status, 'Semua status') + '</select></div><div id="tb"></div></div>';
    const t = Tabel($('#tb'), {
      kolom: [
        { k: 'nis', label: 'NIS', cls: 'num' },
        { k: 'nama', label: 'Nama', r: x => '<span class="nm"><span class="avs">' + esc(inisial(x.nama)) + '</span>' + esc(x.nama) + '</span>', td: 'full' },
        { k: 'kelas', label: 'Kelas', urut: x => (App.d.kelasById[x.kelasId] || {}).nama || '', r: x => esc((App.d.kelasById[x.kelasId] || {}).nama || '—') },
        { k: 'jilid', label: 'Jilid', r: x => '<span class="pill ' + (x.jilid === '1' ? 'p-mint' : 'p-cream') + '">Jilid ' + esc(x.jilid) + '</span>' },
        { k: 'namaWali', label: 'Wali Murid', cls: 'hide-m', r: x => esc(x.namaWali || '—') + (x.hpWali ? '<div class="t2">' + esc(x.hpWali) + '</div>' : '') },
        { k: 'status', label: 'Status', cls: 'hide-m', r: x => '<span class="pill ' + (x.status === 'nonaktif' ? 'p-bad' : 'p-ok') + '">' + (x.status === 'nonaktif' ? 'Nonaktif' : 'Aktif') + '</span>' },
        { k: 'aksi', label: '', sort: false, r: x => '<div class="acts"><button class="btn ghost ic sm" data-lihat="' + esc(x.nis) + '" title="Lihat">' + ic('eye', 'sm') + '</button>' + (admin ? '<button class="btn ghost ic sm" data-ubah="' + esc(x.nis) + '" title="Ubah">' + ic('edit', 'sm') + '</button>' : '') + '</div>' }
      ],
      cariKolom: x => [x.nis, x.nisn, x.nama, x.namaWali, x.hpWali].join(' '),
      filter: x => (!f.kelas || x.kelasId === f.kelas) && (!f.jilid || x.jilid === f.jilid) && (!f.status || (x.status || 'aktif') === f.status),
      sort: 'nama', kartuHP: true, selaluInfo: true,
      klik: x => detailSiswa(x),
      kosong: UI.kosong('Belum ada siswa', 'Tambahkan siswa satu per satu atau impor dari Excel / template RDM.', admin ? '<button class="btn pri" data-klik="#bImpor">Impor siswa</button>' : '', 'users'),
      setelah: (el) => {
        $$('[data-lihat]', el).forEach(b => b.onclick = () => detailSiswa(App.d.siswaByNis[b.dataset.lihat]));
        $$('[data-ubah]', el).forEach(b => b.onclick = () => formSiswa(App.d.siswaByNis[b.dataset.ubah]));
      }
    });
    t.st.q = f.q; t.data(App.d.siswa);
    $('#q').oninput = debounce(e => { f.q = e.target.value; t.cari(f.q); }, 200);
    $('#fk').onchange = e => { f.kelas = e.target.value; t.render(); };
    $('#fj').onchange = e => { f.jilid = e.target.value; t.render(); };
    $('#fs').onchange = e => { f.status = e.target.value; t.render(); };
    if (admin) { $('#bTambah').onclick = () => formSiswa(null); $('#bImpor').onclick = () => App.imporSiswa(); }
  };

  function detailSiswa(s) {
    if (!s) return;
    const k = App.d.kelasById[s.kelasId] || {};
    const db = UI.drawer(s.nama, '<div class="row" style="margin-bottom:14px"><div class="av lg">' + esc(inisial(s.nama)) + '</div><div><b>' + esc(s.nama) + '</b><div class="chips" style="margin-top:6px"><span class="pill p-mint">NIS ' + esc(s.nis) + '</span><span class="pill p-draf">Kelas ' + esc(k.nama || '-') + '</span><span class="pill p-cream">Jilid ' + esc(s.jilid) + '</span></div></div></div>' +
      '<dl class="kv"><dt>NISN</dt><dd>' + esc(s.nisn || '—') + '</dd><dt>Jenis kelamin</dt><dd>' + esc(s.jk === 'P' ? 'Perempuan' : s.jk === 'L' ? 'Laki-laki' : '—') + '</dd><dt>Wali murid</dt><dd>' + esc(s.namaWali || '—') + '</dd><dt>No. HP wali</dt><dd>' + esc(s.hpWali || '—') + '</dd><dt>Email wali</dt><dd>' + esc(s.emailWali || '—') + '</dd></dl>' +
      '<h3 style="margin:18px 0 10px">Riwayat setoran</h3><div id="riw">' + UI.skel(3) + '</div>');
    App.muat($('#riw', db), 'riw:' + s.nis, 'setoran.riwayat', { nis: s.nis }, (r) => { $('#riw', db).innerHTML = riwayatHTML(r); }, 15000);
  }
  const riwayatHTML = (r) => r.length ? '<div class="timeline">' + r.map(h => '<div class="ti"><div class="row between"><span class="small muted num">' + esc(tglPendek(h.tanggal)) + '</span><span class="pill ' + (h.status === 'Hafal' ? 'p-ok' : h.status === 'Mengulang' ? 'p-warn' : 'p-draf') + '">' + esc(h.status) + '</span></div><b>' + esc(h.butir) + '</b><span class="t2">' + esc(h.materi) + (h.catatan ? ' · ' + esc(h.catatan) : '') + (h.oleh ? ' · ' + esc(h.oleh) : '') + '</span></div>').join('') + '</div>' : UI.kosong('Belum ada setoran', 'Setoran yang dicatat guru akan tampil di sini.');
  App.riwayatHTML = riwayatHTML;

  function formSiswa(s) {
    const x = s || { jilid: '', status: 'aktif' };
    modal({
      judul: s ? 'Ubah Data Siswa' : 'Tambah Siswa', lebar: true,
      isi: '<h3>Data Siswa</h3><div class="grid g2"><div class="field"><label>NIS <span class="req">*</span></label><input class="inp" id="fNis" value="' + esc(x.nis || '') + '"' + (s ? ' readonly' : '') + ' inputmode="numeric"></div><div class="field"><label>NISN</label><input class="inp" id="fNisn" value="' + esc(x.nisn || '') + '" inputmode="numeric"></div>' +
        '<div class="field" style="grid-column:1/-1"><label>Nama lengkap <span class="req">*</span></label><input class="inp" id="fNama" value="' + esc(x.nama || '') + '"></div>' +
        '<div class="field"><label>Kelas</label>' + pilihKelas('fKelas', x.kelasId, App.d.kelas, '— pilih kelas —') + '</div><div class="field"><label>Jilid hafalan</label><select class="inp" id="fJilid">' + opsi([{ v: '1', l: 'Jilid 1' }, { v: '1-2', l: 'Jilid 1-2' }, { v: '2', l: 'Jilid 2' }], x.jilid, 'Otomatis (dari tingkat kelas)') + '</select></div>' +
        '<div class="field"><label>Jenis kelamin</label><select class="inp" id="fJk">' + opsi([{ v: 'L', l: 'Laki-laki' }, { v: 'P', l: 'Perempuan' }], x.jk, '—') + '</select></div><div class="field"><label>Status</label><select class="inp" id="fSt">' + opsi([{ v: 'aktif', l: 'Aktif' }, { v: 'nonaktif', l: 'Nonaktif (lulus/pindah)' }], x.status || 'aktif') + '</select></div></div>' +
        '<h3>Wali Murid</h3><div class="grid g3"><div class="field"><label>Nama wali</label><input class="inp" id="fWali" value="' + esc(x.namaWali || '') + '"></div><div class="field"><label>No. HP / WhatsApp</label><input class="inp" id="fHp" value="' + esc(x.hpWali || '') + '" inputmode="tel" placeholder="08…"></div><div class="field"><label>Email</label><input class="inp" id="fEmail" value="' + esc(x.emailWali || '') + '" inputmode="email"></div></div>',
      tombol: (s ? [{ label: ic('trash', 'sm') + 'Hapus', cls: 'danger-out', val: 'hapus' }] : []).concat([{ label: 'Batal', val: null }, { label: ic('save', 'sm') + 'Simpan', cls: 'gold', val: 'simpan' }]),
      sebelum: async (v, ov) => {
        if (v === 'hapus') {
          if (!(await UI.konfirmasi('Hapus siswa?', 'Data ' + esc(s.nama) + ' akan dihapus permanen. Untuk siswa lulus/pindah, sebaiknya ubah status menjadi Nonaktif.', 'Hapus', 'danger'))) return false;
          const j = await API.call('master.delete', { entitas: 'siswa', ids: [s.nis] }, { tulis: true });
          toast(j.message); await App.segarkanBoot(); return;
        }
        const row = { nis: $('#fNis', ov).value.trim(), nisn: $('#fNisn', ov).value.trim(), nama: $('#fNama', ov).value.trim(), kelasId: $('#fKelas', ov).value, jilid: $('#fJilid', ov).value, jk: $('#fJk', ov).value, status: $('#fSt', ov).value, namaWali: $('#fWali', ov).value.trim(), hpWali: $('#fHp', ov).value.trim(), emailWali: $('#fEmail', ov).value.trim() };
        if (!row.nis || !row.nama) throw new Error('NIS dan nama wajib diisi.');
        if (!s && App.d.siswaByNis[row.nis]) throw new Error('NIS ' + row.nis + ' sudah terdaftar.');
        if (row.emailWali && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.emailWali)) throw new Error('Format email wali tidak valid.');
        const j = await API.call('master.save', { entitas: 'siswa', row }, { tulis: true });
        toast(j.message); await App.segarkanBoot();
      }
    });
  }

  /* ================= SETORAN HARIAN ================= */
  H.setoran = function (view) {
    const kls = App.peran('guru') || App.admin() || App.kepala() ? App.d.kelas : App.kelasSaya();
    const f = S.setoran = S.setoran || { kelas: (App.d.user.waliKelas[0] || (kls[0] || {}).id || ''), tgl: UI.hariIni(), materi: '', butir: '' };
    if (!App.d.kelasById[f.kelas]) f.kelas = (kls[0] || {}).id || '';
    const mats = materiKelas(f.kelas);
    if (!mats.some(m => m.id === f.materi)) { f.materi = (mats[0] || {}).id || ''; f.butir = ''; }
    const butir = App.d.butirByMateri[f.materi] || [];
    if (!butir.some(b => b.id === f.butir)) f.butir = (butir[0] || {}).id || '';
    view.innerHTML = head('Setoran Hafalan Harian', 'Catat perkembangan hafalan siswa setiap hari. Status terakhir tersimpan sebagai progres.') +
      '<div class="card" style="margin-bottom:16px"><div class="grid g4"><div class="field"><label>Kelas</label>' + pilihKelas('sKelas', f.kelas, kls) + '</div>' +
      '<div class="field"><label>Tanggal</label><input class="inp" type="date" id="sTgl" value="' + esc(f.tgl) + '" max="' + UI.hariIni() + '"></div>' +
      '<div class="field"><label>Materi</label><select class="inp" id="sMat">' + opsi(mats.map(m => ({ v: m.id, l: m.nama + ' (Jilid ' + m.jilid + ')' })), f.materi) + '</select></div>' +
      '<div class="field"><label>Butir</label><select class="inp" id="sButir">' + opsi(butir.map(b => ({ v: b.id, l: b.no + '. ' + b.nama })), f.butir) + '</select></div></div>' +
      '<div class="row" style="margin-top:12px"><button class="btn ghost sm" id="bPrev">' + ic('back', 'sm') + 'Butir sebelumnya</button><button class="btn ghost sm" id="bNext">Butir berikutnya ' + ic('arrow', 'sm') + '</button></div></div>' +
      '<div class="card"><div class="card-h"><div class="row"><button class="btn out sm" id="bSemua">' + ic('check', 'sm') + 'Tandai semua Hafal</button><span class="small muted" id="info"></span></div></div><div id="tb"></div>' +
      '<div class="stickybar"><button class="btn" id="bBatal">Batal</button><span class="sp"></span><span class="saved" id="dirty"></span><button class="btn gold" id="bSimpan">' + ic('save', 'sm') + 'Simpan</button></div></div>';
    const ubah = {}; // nis → {status, catatan}
    let data = {};
    const siswa = App.siswaKelas(f.kelas);
    const mt = App.d.materiById[f.materi] || {};
    const berlaku = (s) => jilidSet(s.jilid).indexOf(String(mt.jilid || '1')) > -1;
    const kode = { H: 'Hafal', B: 'Belum', M: 'Mengulang' };
    function render() {
      const el = $('#tb');
      $('#info').textContent = siswa.length + ' siswa · Kelas ' + ((App.d.kelasById[f.kelas] || {}).nama || '');
      if (!siswa.length) { el.innerHTML = UI.kosong('Belum ada siswa di kelas ini', 'Tambahkan siswa di menu Siswa.', '', 'users'); return; }
      if (!f.butir) { el.innerHTML = UI.kosong('Belum ada materi untuk kelas ini', 'Atur materi hafalan di Pengaturan → Materi Hafalan.', '', 'book'); return; }
      el.innerHTML = '<div class="tw mcards"><table class="t"><thead><tr><th>Nama Siswa</th><th>Status</th><th>Catatan</th><th class="c">Progres</th></tr></thead><tbody>' + siswa.map(s => {
        const d = data[s.nis] || {}, u = ubah[s.nis];
        const cur = u ? u.status : (kode[d.s] || '');
        const pr = (d.m || {})[f.materi] || [0, (App.d.butirByMateri[f.materi] || []).length];
        if (!berlaku(s)) return '<tr><td class="full"><b>' + esc(s.nama) + '</b></td><td colspan="3" class="muted small full">Materi Jilid ' + esc(mt.jilid) + ' tidak berlaku (siswa Jilid ' + esc(s.jilid) + ')</td></tr>';
        return '<tr data-nis="' + esc(s.nis) + '" class="' + (u ? 'sel' : '') + '"><td class="full"><a href="javascript:void 0" data-riw="' + esc(s.nis) + '" style="color:inherit;font-weight:600">' + esc(s.nama) + '</a>' + (d.tg ? '<div class="t2">Terakhir: ' + esc(kode[d.s] || '-') + ' · ' + esc(tglPendek(d.tg)) + '</div>' : '') + '</td>' +
          '<td><div class="seg st sm" role="group" aria-label="Status ' + esc(s.nama) + '">' + ['Hafal', 'Belum', 'Mengulang'].map(v => '<button type="button" data-v="' + v + '" class="' + (cur === v ? 'on' : '') + '">' + v + '</button>').join('') + '</div></td>' +
          '<td class="full"><input class="txt" data-cat placeholder="Tambah catatan…" value="' + esc(u ? u.catatan : '') + '" maxlength="120"></td>' +
          '<td class="c num"><b>' + pr[0] + '/' + pr[1] + '</b><div class="bar" style="margin-top:4px"><i style="width:' + (pr[1] ? Math.round(pr[0] / pr[1] * 100) : 0) + '%"></i></div></td></tr>';
      }).join('') + '</tbody></table></div>';
      $$('tr[data-nis]', el).forEach(tr => {
        const nis = tr.dataset.nis;
        $$('.seg button', tr).forEach(b => b.onclick = () => { ubah[nis] = { status: b.dataset.v, catatan: $('[data-cat]', tr).value }; $$('.seg button', tr).forEach(x => x.classList.toggle('on', x === b)); tr.classList.add('sel'); hitung(); });
        $('[data-cat]', tr).oninput = (e) => { if (ubah[nis]) ubah[nis].catatan = e.target.value; else { const d = data[nis] || {}; if (d.s) { ubah[nis] = { status: kode[d.s], catatan: e.target.value }; tr.classList.add('sel'); } } hitung(); };
      });
      $$('[data-riw]', el).forEach(a => a.onclick = () => {
        const s = App.d.siswaByNis[a.dataset.riw];
        const db = UI.drawer('Riwayat Setoran: ' + s.nama, UI.skel(4));
        App.muat(db, 'riw:' + s.nis, 'setoran.riwayat', { nis: s.nis }, r => { db.innerHTML = riwayatHTML(r); }, 10000);
      });
      hitung();
    }
    function hitung() { const n = Object.keys(ubah).length; $('#dirty').innerHTML = n ? ic('edit', 'sm') + n + ' perubahan belum disimpan' : ic('ok', 'sm') + 'Tidak ada perubahan'; $('#bSimpan').disabled = !n; }
    const key = 'set:' + f.kelas + ':' + f.butir;
    if (f.butir) App.muat($('#tb'), key, 'setoran.get', { kelasId: f.kelas, butirId: f.butir }, (d) => { data = d; render(); }, 15000); else render();
    const pindah = (k, v) => { f[k] = v; if (k === 'kelas') { f.materi = ''; f.butir = ''; } if (k === 'materi') f.butir = ''; H.setoran(view); };
    $('#sKelas').onchange = e => pindah('kelas', e.target.value);
    $('#sMat').onchange = e => pindah('materi', e.target.value);
    $('#sButir').onchange = e => pindah('butir', e.target.value);
    $('#sTgl').onchange = e => { f.tgl = e.target.value; };
    const geser = (d) => { const i = butir.findIndex(b => b.id === f.butir) + d; if (butir[i]) pindah('butir', butir[i].id); };
    $('#bPrev').onclick = () => geser(-1); $('#bNext').onclick = () => geser(1);
    $('#bSemua').onclick = () => { siswa.filter(berlaku).forEach(s => { ubah[s.nis] = { status: 'Hafal', catatan: (ubah[s.nis] || {}).catatan || '' }; }); render(); };
    $('#bBatal').onclick = () => { Object.keys(ubah).forEach(k => delete ubah[k]); render(); };
    $('#bSimpan').onclick = (e) => busy(e.currentTarget, async () => {
      const entri = Object.keys(ubah).map(nis => ({ nis, status: ubah[nis].status, catatan: ubah[nis].catatan }));
      if (!entri.length) return;
      // Optimistic: perbarui tampilan & cache lokal seketika
      const rev = { Hafal: 'H', Belum: 'B', Mengulang: 'M' };
      entri.forEach(x => { const d = data[x.nis] = data[x.nis] || { m: {} }; const lama = d.s; d.s = rev[x.status]; d.tg = f.tgl; const pr = (d.m[f.materi] = d.m[f.materi] || [0, butir.length]); if (lama !== 'H' && d.s === 'H') pr[0]++; else if (lama === 'H' && d.s !== 'H') pr[0] = Math.max(0, pr[0] - 1); });
      try {
        const j = await API.call('setoran.save', { kelasId: f.kelas, butirId: f.butir, tanggal: f.tgl, entri }, { tulis: true, antre: true, label: 'Setoran ' + ((butir.find(b => b.id === f.butir) || {}).nama || '') });
        API.Store.set(key, data); Object.keys(ubah).forEach(k => delete ubah[k]); entri.forEach(x => API.Store.del('riw:' + x.nis));
        render(); toast(j.message, j.queued ? 'warn' : 'success');
        const i = butir.findIndex(b => b.id === f.butir);
        if (butir[i + 1]) toast('Lanjut ke butir berikutnya: ' + butir[i + 1].nama, 'info', 2500);
      } catch (err) { API.Store.del(key); toast(err.message, 'error'); }
    });
  };

  /* ================= UJIAN HAFALAN ================= */
  H.ujian = function (view, p) {
    const u = App.d.user;
    const semua = App.admin() || App.kepala();
    const grup = App.d.kelompok.filter(g => semua || g.pengujiId === u.id);
    const gid = p[0] || (S.ujian && S.ujian.gid) || (grup[0] || {}).id;
    S.ujian = { gid };
    view.innerHTML = head('Ujian Hafalan', 'Penilaian hafalan semester ' + esc(App.d.sem) + ' oleh guru penguji.', App.admin() ? '<a class="btn out" href="#/pengaturan/kelompok">' + ic('gear', 'sm') + 'Atur Kelompok Tes</a>' : '') +
      (grup.length ? '<select class="inp hide-d" id="gsel" aria-label="Kelompok tes" style="margin-bottom:12px">' + grup.map(g => '<option value="' + esc(g.id) + '"' + (g.id === gid ? ' selected' : '') + '>' + esc(g.nama) + ' · ' + esc(App.labelMateriKelompok(g)) + '</option>').join('') + '</select>' +
        '<div class="grid g-side"><div class="side-list hide-m">' + grup.map(g => {
        const m = App.d.materiById[g.materiId] || {}, n = App.anggotaKelompok(g).length;
        return '<a class="sel-card ' + (g.id === gid ? 'on' : '') + '" href="#/ujian/' + esc(g.id) + '" style="color:inherit"><div class="row between"><b>' + esc(g.nama) + '</b>' + (g.pengujiId === u.id ? '<span class="pill p-gold">Anda</span>' : '') + '</div><span class="t2">' + esc(App.labelMateriKelompok(g)) + (g.materiId ? ' · Jilid ' + esc(m.jilid || '') : '') + '</span><span class="t2">' + ic('users', 'sm') + ' ' + n + ' siswa · Penguji: ' + esc(App.namaUser(g.pengujiId)) + '</span></a>';
      }).join('') + '</div><div id="uj"></div></div>'
        : '<div class="card">' + UI.kosong('Belum ada kelompok tes', semua ? 'Buat kelompok tes dan tunjuk guru penguji di Pengaturan.' : 'Anda belum ditunjuk sebagai penguji pada semester ini.', App.admin() ? '<a class="btn pri" href="#/pengaturan/kelompok">Buat Kelompok Tes</a>' : '', 'badge') + '</div>');
    if (!gid || !App.d.kelompokById[gid]) return;
    $('#gsel').onchange = (e) => App.go('#/ujian/' + encodeURIComponent(e.target.value));
    const el = $('#uj');
    const mq = window.matchMedia('(max-width: 767px)');
    let modeHp = mq.matches;
    mq.onchange = () => { if (!document.body.contains(el) || !d) { mq.onchange = null; return; } if (mq.matches !== modeHp) { modeHp = mq.matches; render(); } };
    let d, mById = {}, nilai = {}, kotor = false;
    const mOf = (s) => (s.mids || []).map(id => mById[id]).filter(Boolean);
    const nH = (v, bl) => bl.filter(b => v.b[b.id] === 'H').length;
    const totalB = (s) => mOf(s).reduce((t, m) => t + m.butir.length, 0);
    const hafalS = (s) => mOf(s).reduce((t, m) => t + nH(nilai[s.nis], m.butir), 0);
    const pillP = (p) => p ? '<span class="pill ' + (p === 'Lancar' ? 'p-ok' : p === 'Cukup' ? 'p-gold' : 'p-draf') + '">' + esc(p) + '</span>' : '';
    const ringkasP = (s) => { const ms = mOf(s), v = nilai[s.nis]; if (ms.length === 1) return pillP(v.p[ms[0].id]); const n = ms.filter(m => v.p[m.id]).length; return '<span class="pill ' + (n === ms.length && n ? 'p-ok' : 'p-draf') + '">' + n + '/' + ms.length + ' materi</span>'; };

    /* ---- Kartu per siswa (HP, dan semua layar bila semua hafalan diuji): tanpa geser ke samping ---- */
    function isiMateri(s, m, boleh) {
      const v = nilai[s.nis], dis = boleh ? '' : ' disabled', singkat = m.butir.length > 25;
      return '<div class="ujk-alat">' + (boleh ? '<button type="button" class="btn sm out" data-all>' + ic('ok', 'sm') + 'Semua hafal</button><button type="button" class="btn sm ghost" data-none>Kosongkan</button>' : '') + '<span class="sp"></span>' + (boleh ? '<span class="small muted">Ketuk butir yang <b>hafal</b></span>' : '') + '</div>' +
        '<div class="ujk-bt ' + (singkat ? 'no' : 'nama') + '">' + m.butir.map(b => '<button type="button" class="bt' + (v.b[b.id] === 'H' ? ' on' : '') + '" data-b="' + esc(b.id) + '" aria-pressed="' + (v.b[b.id] === 'H') + '" title="' + esc(b.nama) + '"' + dis + '>' + (singkat ? esc(b.no) : '<span class="n">' + esc(b.no) + '</span>' + esc(b.nama)) + '</button>').join('') + '</div>' +
        (singkat ? '<details class="ujm-nama"><summary class="small muted">Lihat nama butir</summary><div class="chips">' + m.butir.map(b => '<span class="pill p-draf">' + esc(b.no) + '. ' + esc(b.nama) + '</span>').join('') + '</div></details>' : '') +
        '<span class="lbl">Predikat ' + esc(m.nama) + '</span><div class="seg ujk-p" role="radiogroup" aria-label="Predikat ' + esc(m.nama) + '">' + App.d.predikatHafalan.map(x => '<button type="button" data-p="' + esc(x) + '" class="' + (v.p[m.id] === x ? 'on' : '') + '" role="radio" aria-checked="' + (v.p[m.id] === x) + '"' + dis + '>' + esc(x) + '</button>').join('') + '</div>' +
        '<label class="lbl">Catatan penguji<input class="inp" data-c value="' + esc(v.c[m.id] || '') + '" maxlength="200" placeholder="Opsional"' + dis + '></label>';
    }
    function isiKartu(s, boleh) {
      const ms = mOf(s);
      if (!ms.length) return '<div class="empty small">Tidak ada materi hafalan untuk kelas/jilid siswa ini.</div>';
      if (boleh && s.status !== 'draf') boleh = false;
      return (s.status !== 'draf' ? '<div class="banner lock" style="margin-top:10px">' + ic('lock') + '<div>Nilai hafalan kelas siswa ini sudah dikunci — hanya bisa dilihat.</div></div>' : '') + ms.map((m, i) => ms.length === 1 ? '<div class="ujm" data-m="' + esc(m.id) + '">' + isiMateri(s, m, boleh) + '</div>' :
        '<details class="ujm" data-m="' + esc(m.id) + '"' + (i === 0 ? ' open' : '') + '><summary><span class="ujm-nm"><b>' + esc(m.nama) + '</b><span class="t2">Jilid ' + esc(m.jilid) + '</span></span><span class="ujk-sk"><b data-mn>' + nH(nilai[s.nis], m.butir) + '</b>/' + m.butir.length + '</span><span data-mp>' + pillP(nilai[s.nis].p[m.id]) + '</span></summary><div class="ujm-b">' + isiMateri(s, m, boleh) + '</div></details>').join('') +
        '<div class="ujk-alat" style="margin-top:12px"><span class="sp"></span><button type="button" class="btn sm pri" data-lanjut>Siswa berikutnya ' + ic('arrow', 'sm') + '</button></div>';
    }
    function htmlKartu(boleh) {
      if (!S.ujBuka || !nilai[S.ujBuka]) S.ujBuka = (d.siswa[0] || {}).nis;
      return '<div class="ujk-list">' + d.siswa.map((s, i) => {
        const buka = S.ujBuka === s.nis;
        return '<div class="ujk' + (buka ? ' open' : '') + '" data-nis="' + esc(s.nis) + '"><button type="button" class="ujk-h" aria-expanded="' + buka + '"><span class="ujk-no">' + (i + 1) + '</span><span class="ujk-nm"><b>' + esc(s.nama) + '</b><span class="t2">' + esc((App.d.kelasById[s.kelasId] || {}).nama || '') + '</span></span><span class="ujk-sk"><b data-n>' + hafalS(s) + '</b>/' + totalB(s) + '</span><span data-pp>' + ringkasP(s) + '</span></button><div class="ujk-b">' + (buka ? isiKartu(s, boleh) : '') + '</div></div>';
      }).join('') + '</div>';
    }
    function pasangKartu(boleh) {
      const tandai = () => App._ujTandai && App._ujTandai();
      const bukaKartu = (kk) => {
        $$('.ujk.open', el).forEach(o => { o.classList.remove('open'); $('.ujk-b', o).innerHTML = ''; $('.ujk-h', o).setAttribute('aria-expanded', 'false'); });
        if (!kk) return;
        S.ujBuka = kk.dataset.nis; kk.classList.add('open'); $('.ujk-h', kk).setAttribute('aria-expanded', 'true');
        $('.ujk-b', kk).innerHTML = isiKartu(d.siswa.find(x => x.nis === kk.dataset.nis), boleh); isiAksi(kk);
        kk.scrollIntoView({ block: 'start', behavior: 'smooth' });
      };
      function isiAksi(kk) {
        const ss = d.siswa.find(x => x.nis === kk.dataset.nis), vv = nilai[ss.nis];
        const lanjut = $('[data-lanjut]', kk); if (lanjut) lanjut.onclick = () => bukaKartu(kk.nextElementSibling);
        if (!boleh || ss.status !== 'draf') return;
        $$('.ujm', kk).forEach(sec => {
          const m = mById[sec.dataset.m];
          const sN = () => { const mn = $('[data-mn]', sec); if (mn) mn.textContent = nH(vv, m.butir); $('[data-n]', kk).textContent = hafalS(ss); tandai(); };
          const setB = (on) => { m.butir.forEach(b => vv.b[b.id] = on ? 'H' : 'B'); $$('.bt', sec).forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); sN(); };
          $$('.bt', sec).forEach(b => b.onclick = () => { const on = vv.b[b.dataset.b] !== 'H'; vv.b[b.dataset.b] = on ? 'H' : 'B'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); sN(); });
          $('[data-all]', sec).onclick = () => setB(true);
          $('[data-none]', sec).onclick = () => setB(false);
          $$('[data-p]', sec).forEach(b => b.onclick = () => {
            vv.p[m.id] = vv.p[m.id] === b.dataset.p ? '' : b.dataset.p;
            $$('[data-p]', sec).forEach(x => { x.classList.toggle('on', x.dataset.p === vv.p[m.id]); x.setAttribute('aria-checked', x.dataset.p === vv.p[m.id]); });
            const mp = $('[data-mp]', sec); if (mp) mp.innerHTML = pillP(vv.p[m.id]);
            $('[data-pp]', kk).innerHTML = ringkasP(ss); tandai();
          });
          $('[data-c]', sec).oninput = (e) => { vv.c[m.id] = e.target.value; tandai(); };
        });
      }
      $$('.ujk', el).forEach(k => {
        $('.ujk-h', k).onclick = () => k.classList.contains('open') ? bukaKartu(null) : bukaKartu(k);
        if (k.classList.contains('open')) isiAksi(k);
      });
    }
    function render() {
      const terkunci = d.siswa.length > 0 && d.siswa.every(s => s.status !== 'draf');
      const sebagian = !terkunci && d.siswa.some(s => s.status !== 'draf');
      const boleh = d.bolehUbah && !terkunci;
      const kartu = modeHp || d.semua || d.materi.length !== 1;
      const M = d.materi[0] || { id: '', butir: [] }, singkat = M.butir.length > 25;
      const ket = d.semua ? 'semua hafalan · ' + d.materi.length + ' materi' : M.butir.length + ' butir';
      el.innerHTML = '<div class="card">' +
        (terkunci ? '<div class="banner lock">' + ic('lock') + '<div>Nilai hafalan kelas sudah dikunci wali kelas / disetujui. Hanya bisa dilihat.</div></div>' : boleh ? '<div class="banner info">' + ic('badge') + '<div>Anda penguji untuk kelompok ini. ' + (d.semua ? 'Buka nama siswa, lalu nilai <b>setiap materi</b>: ketuk butir yang hafal dan pilih predikatnya.' : 'Centang butir yang <b>hafal</b>, lalu pilih predikat per siswa.') + '</div></div>' : '<div class="banner lock">' + ic('eye') + '<div>Mode lihat — hanya penguji yang dapat mengubah nilai.</div></div>') +
        (sebagian ? '<div class="banner lock">' + ic('lock') + '<div>Sebagian kelas sudah dikunci wali kelas / disetujui. Siswa kelas tersebut hanya bisa dilihat.</div></div>' : '') +
        '<div class="row" style="margin-bottom:12px;flex-wrap:wrap;gap:8px"><h3 style="flex:1 1 260px;min-width:0">' + esc(d.kelompok.nama) + ' <span class="muted small">· ' + ket + ' · ' + d.siswa.length + ' siswa</span></h3>' + (boleh ? '<button class="btn out sm" id="bSaran">' + ic('book', 'sm') + 'Isi dari data setoran</button>' : '') + '</div>' +
        (!d.siswa.length ? UI.kosong('Belum ada siswa', 'Kelompok ini belum berisi siswa aktif.', '', 'users') : kartu ? htmlKartu(boleh) : '<div class="tw"><table class="t"><thead><tr><th class="stick">Siswa</th>' + M.butir.map(b => '<th class="c" title="' + esc(b.nama) + '" style="padding:8px 4px;min-width:30px">' + (singkat ? esc(b.no) : esc(b.nama.length > 14 ? b.no : b.nama)) + '</th>').join('') + '<th>Hafal</th><th>Predikat</th><th>Catatan</th></tr></thead><tbody>' +
        d.siswa.map(s => {
          const v = nilai[s.nis], bs = boleh && s.status === 'draf';
          return '<tr data-nis="' + esc(s.nis) + '"' + (bs ? ' data-ok' : '') + '><td class="stick" style="white-space:nowrap"><b>' + esc(s.nama) + '</b><div class="t2">' + esc((App.d.kelasById[s.kelasId] || {}).nama || '') + (bs ? ' · <a href="javascript:void 0" data-all>semua</a> · <a href="javascript:void 0" data-none>kosongkan</a>' : '') + '</div></td>' +
            M.butir.map(b => '<td class="c" style="padding:4px"><input type="checkbox" class="chk-b" data-b="' + esc(b.id) + '" ' + (v.b[b.id] === 'H' ? 'checked' : '') + (bs ? '' : ' disabled') + ' aria-label="' + esc(s.nama + ' ' + b.nama) + '" style="width:18px;height:18px;accent-color:#1F7A63"></td>').join('') +
            '<td class="num c"><b data-n>' + nH(v, M.butir) + '</b>/' + M.butir.length + '</td>' +
            '<td><select class="inp" data-p style="height:34px;min-width:110px"' + (bs ? '' : ' disabled') + ' aria-label="Predikat ' + esc(s.nama) + '">' + opsi(App.d.predikatHafalan.map(x => ({ v: x, l: x })), v.p[M.id], '—') + '</select></td>' +
            '<td><input class="txt" data-c value="' + esc(v.c[M.id] || '') + '" maxlength="200"' + (bs ? '' : ' disabled') + ' placeholder="Catatan penguji" aria-label="Catatan ' + esc(s.nama) + '"></td></tr>';
        }).join('') + '</tbody></table></div>' +
        (singkat ? '<details style="margin-top:12px"><summary class="small muted" style="cursor:pointer">Daftar nama butir</summary><div class="chips" style="margin-top:8px">' + M.butir.map(b => '<span class="pill p-draf">' + esc(b.no) + '. ' + esc(b.nama) + '</span>').join('') + '</div></details>' : '')) +
        (boleh ? '<div class="stickybar"><span class="saved" id="dirty">' + ic('ok', 'sm') + 'Tersimpan</span><span class="sp"></span><button class="btn gold" id="bSimpan">' + ic('save', 'sm') + 'Simpan Nilai</button></div>' : '') + '</div>';
      if (kartu) pasangKartu(boleh);
      if (!boleh) return;
      const tandai = () => { kotor = true; $('#dirty').innerHTML = ic('edit', 'sm') + 'Ada perubahan belum disimpan'; };
      App._ujTandai = tandai;
      $$('tr[data-ok]', el).forEach(tr => {
        const v = nilai[tr.dataset.nis];
        const segarN = () => { $('[data-n]', tr).textContent = nH(v, M.butir); };
        $$('.chk-b', tr).forEach(c => c.onchange = () => { v.b[c.dataset.b] = c.checked ? 'H' : 'B'; segarN(); tandai(); });
        $('[data-all]', tr).onclick = () => { M.butir.forEach(b => v.b[b.id] = 'H'); $$('.chk-b', tr).forEach(c => c.checked = true); segarN(); tandai(); };
        $('[data-none]', tr).onclick = () => { M.butir.forEach(b => v.b[b.id] = 'B'); $$('.chk-b', tr).forEach(c => c.checked = false); segarN(); tandai(); };
        $('[data-p]', tr).onchange = (e) => { v.p[M.id] = e.target.value; tandai(); };
        $('[data-c]', tr).oninput = (e) => { v.c[M.id] = e.target.value; tandai(); };
      });
      $('#bSaran').onclick = () => { d.siswa.filter(s => s.status === 'draf').forEach(s => Object.keys(s.saran || {}).forEach(b => { if (!nilai[s.nis].b[b]) nilai[s.nis].b[b] = 'H'; })); render(); tandai(); toast('Butir yang tercatat "Hafal" di setoran harian sudah dicentang. Periksa lalu simpan.', 'info'); };
      $('#bSimpan').onclick = (e) => busy(e.currentTarget, async () => {
        try {
          const kirim = {}; d.siswa.forEach(s => { if (s.status === 'draf') kirim[s.nis] = nilai[s.nis]; });
          const j = await API.call('ujian.save', { kelompokId: gid, nilai: kirim }, { tulis: true, antre: true, label: 'Ujian ' + d.kelompok.nama });
          d.siswa.forEach(s => { const v = nilai[s.nis]; s.b = Object.assign({}, v.b); s.pm = Object.assign({}, v.p); s.cm = Object.assign({}, v.c); });
          API.Store.set('uj:' + gid, d); kotor = false; $('#dirty').innerHTML = ic('ok', 'sm') + (j.queued ? 'Disimpan di perangkat' : 'Tersimpan'); toast(j.message, j.queued ? 'warn' : 'success');
        } catch (err) { toast(err.message, 'error'); }
      });
    }
    // dimuat setelah semua fungsi tampilan siap (data cache dipanggil seketika)
    App.muat(el, 'uj:' + gid, 'ujian.get', { kelompokId: gid }, (x) => {
      d = x; nilai = {};
      if (!d.materi) { const g = d.kelompok; d.materi = [Object.assign({}, App.d.materiById[g.materiId] || { id: g.materiId }, { butir: d.butir || [] })]; d.siswa.forEach(s => { s.mids = [g.materiId]; s.pm = { [g.materiId]: s.p }; s.cm = { [g.materiId]: s.c }; }); } // server lama
      mById = {}; d.materi.forEach(m => mById[m.id] = m);
      d.siswa.forEach(s => { nilai[s.nis] = { b: Object.assign({}, s.b), p: Object.assign({}, s.pm), c: Object.assign({}, s.cm) }; });
      kotor = false; render();
    }, 15000);
  };

  /* ================= NILAI AKADEMIK ================= */
  H.nilai = function (view, p) {
    if (p[0] && p[1]) return lembarNilai(view, p[0], p[1]);
    const u = App.d.user, semua = App.admin() || App.kepala();
    const kartu = [];
    u.mengajar.forEach(x => kartu.push({ kelasId: x.kelasId, mapelId: x.mapelId, saya: true }));
    const kelasLihat = semua ? App.d.kelas.map(k => k.id) : u.waliKelas;
    App.d.penugasan.filter(pg => kelasLihat.indexOf(pg.kelasId) > -1 && !kartu.some(k => k.kelasId === pg.kelasId && k.mapelId === pg.mapelId)).forEach(pg => kartu.push({ kelasId: pg.kelasId, mapelId: pg.mapelId, guruId: pg.guruId }));
    const f = S.nilai = S.nilai || { kelas: '' };
    view.innerHTML = head('Nilai Akademik', 'Sumatif (SUM 1–15, nilai harian per lingkup materi) dan Sumatif Akhir Semester (SAS) — mengikuti template RDM.') +
      '<div class="card"><div class="filters" style="margin-bottom:14px">' + pilihKelas('fk', f.kelas, App.d.kelas.filter(k => kartu.some(x => x.kelasId === k.id)), 'Semua kelas') + '</div><div id="daftar"></div></div>';
    const render = () => {
      const list = kartu.filter(k => !f.kelas || k.kelasId === f.kelas).sort((a, b) => (b.saya ? 1 : 0) - (a.saya ? 1 : 0) || String((App.d.kelasById[a.kelasId] || {}).nama).localeCompare((App.d.kelasById[b.kelasId] || {}).nama));
      $('#daftar').innerHTML = list.length ? '<div class="grid g3">' + list.map(k => {
        const kl = App.d.kelasById[k.kelasId] || {}, mp = App.d.mapelById[k.mapelId] || {};
        return '<a class="sel-card" href="#/nilai/' + esc(k.kelasId) + '/' + esc(k.mapelId) + '" style="color:inherit"><div class="row between"><b>' + esc(mp.nama || '?') + '</b>' + pillStatus(App.status(k.kelasId, 'akademik')) + '</div><span class="t2">Kelas ' + esc(kl.nama || '?') + ' · ' + (k.saya ? '<b style="color:#1F7A63">Anda pengampu</b>' : 'Pengampu: ' + esc(App.namaUser(k.guruId))) + '</span></a>';
      }).join('') + '</div>' : UI.kosong('Belum ada mapel', semua ? 'Atur penugasan guru di Pengaturan → Data Master.' : 'Anda belum ditugaskan mengampu mapel.', App.admin() ? '<a class="btn pri" href="#/pengaturan/master">Atur Penugasan</a>' : '', 'list');
    };
    render();
    $('#fk').onchange = e => { f.kelas = e.target.value; render(); };
  };

  function lembarNilai(view, kelasId, mapelId) {
    const kl = App.d.kelasById[kelasId] || {}, mp = App.d.mapelById[mapelId] || {};
    App.judul((mp.nama || 'Mapel') + ' · ' + (kl.nama || ''), 'Nilai Akademik');
    view.innerHTML = '<div class="pagehead"><div><a href="#/nilai" class="small">' + ic('back', 'sm') + ' Kembali</a><h1>' + esc(mp.nama || '?') + '</h1><p>Kelas ' + esc(kl.nama || '?') + ' · KKTP mapel ' + esc(mp.kktp || '75') + ' · ' + esc(App.d.sem) + '</p></div></div><div id="lb"></div>';
    const el = $('#lb'), siswa = App.siswaKelas(kelasId);
    const key = 'akd:' + kelasId + ':' + mapelId;
    let d, defs, n, kotor = false;
    const bs = +App.d.pengaturan.BOBOT_SUMATIF || 50, ba = +App.d.pengaturan.BOBOT_SAS || 50;
    App.muat(el, key, 'akd.get', { kelasId, mapelId }, (x) => {
      if (kotor) return; // jangan menimpa ketikan guru
      d = x; defs = JSON.parse(JSON.stringify(d.lembar.defs || [])); if (!defs.length) defs = [{ ke: 1, materi: '', kktp: '' }];
      n = JSON.parse(JSON.stringify(d.lembar.n || {})); render();
    }, 20000);
    const na = (v) => { if (!v) return ''; const s = defs.map(df => v[df.ke]).filter(x => x !== undefined && x !== '' && x !== null).map(Number); if (!s.length || v.sas === undefined || v.sas === '') return ''; return Math.round(((s.reduce((a, b) => a + b, 0) / s.length) * bs + Number(v.sas) * ba) / (bs + ba)); };
    function render() {
      const boleh = d.bolehUbah;
      const kktp = (df) => +(df.kktp || mp.kktp || 75);
      el.innerHTML = (d.status !== 'draf' ? '<div class="banner lock">' + ic('lock') + '<div>Nilai kelas ini <b>' + (d.status === 'terkunci' ? 'dikunci wali kelas' : 'sudah disetujui kepala madrasah') + '</b>. Hanya bisa dilihat. Hubungi admin bila perlu revisi.</div></div>' : !boleh ? '<div class="banner lock">' + ic('eye') + '<div>Mode lihat. Pengampu: <b>' + esc(d.pengampu || '-') + '</b>.</div></div>' : '') +
        '<div class="card" style="margin-bottom:16px"><div class="card-h"><h3>Daftar Sumatif (lingkup materi)</h3>' + (boleh ? '<div class="row"><button class="btn sm out" id="bTambahSum" ' + (defs.length >= App.d.maksSumatif ? 'disabled' : '') + '>' + ic('plus', 'sm') + 'Tambah SUM</button>' + (defs.length > 1 ? '<button class="btn sm danger-out" id="bHapusSum">' + ic('trash', 'sm') + 'Hapus SUM ' + defs.length + '</button>' : '') + '</div>' : '') + '</div>' +
        '<p class="small muted" style="margin:-6px 0 12px">Minimal 1 sumatif wajib diisi. Nama materi & KKTP akan ikut ke template RDM (baris Materi & KKTP).</p>' +
        '<div class="tw"><table class="t"><thead><tr><th style="width:80px">SUM</th><th>Materi / Lingkup materi</th><th style="width:110px">KKTP</th></tr></thead><tbody>' + defs.map((df, i) => '<tr><td><span class="pill p-mint">SUM ' + (i + 1) + '</span></td><td><input class="txt" data-dm="' + i + '" value="' + esc(df.materi || '') + '" placeholder="mis. Surah Al-Ma\'un"' + (boleh ? '' : ' disabled') + '></td><td><input class="cell" data-dk="' + i + '" value="' + esc(df.kktp || '') + '" placeholder="' + esc(mp.kktp || 75) + '" inputmode="numeric"' + (boleh ? '' : ' disabled') + '></td></tr>').join('') + '</tbody></table></div></div>' +
        '<div class="card"><div class="card-h"><h3>Nilai Siswa</h3><span class="small muted">Nilai Akhir (perkiraan) = rata-rata SUM × ' + bs + '% + SAS × ' + ba + '%</span></div>' +
        (siswa.length ? '<div class="tw"><table class="t" id="tN"><thead><tr><th class="c">No</th><th class="stick">Nama</th>' + defs.map((df, i) => '<th class="c" title="' + esc(df.materi) + '">SUM ' + (i + 1) + '</th>').join('') + '<th class="c">SAS</th><th class="c">Nilai Akhir</th></tr></thead><tbody>' +
          siswa.map((s, r) => { const v = n[s.nis] || {}; const a = na(v); return '<tr data-nis="' + esc(s.nis) + '"><td class="c num muted">' + (r + 1) + '</td><td class="stick" style="white-space:nowrap"><b>' + esc(s.nama) + '</b></td>' + defs.map(df => '<td class="c"><input class="cell' + (v[df.ke] !== undefined && v[df.ke] !== '' && +v[df.ke] < kktp(df) ? ' low' : '') + '" data-k="' + df.ke + '" value="' + esc(v[df.ke] === undefined ? '' : v[df.ke]) + '" inputmode="numeric" maxlength="3"' + (boleh ? '' : ' disabled') + '></td>').join('') + '<td class="c"><input class="cell" data-k="sas" value="' + esc(v.sas === undefined ? '' : v.sas) + '" inputmode="numeric" maxlength="3"' + (boleh ? '' : ' disabled') + '></td><td class="c num"><b data-na>' + (a === '' ? '<span class="muted">—</span>' : a) + '</b></td></tr>'; }).join('') + '</tbody></table></div>'
          : UI.kosong('Belum ada siswa di kelas ini', '')) +
        (boleh ? '<div class="stickybar"><span class="saved" id="dirty">' + (d.diperbarui ? ic('ok', 'sm') + 'Terakhir disimpan ' + esc(tglPendek(d.diperbarui)) : '') + '</span><span class="sp"></span><button class="btn gold" id="bSimpan">' + ic('save', 'sm') + 'Simpan Nilai</button></div>' : '') + '</div>';
      if (!boleh) return;
      const tandai = () => { kotor = true; $('#dirty').innerHTML = ic('edit', 'sm') + 'Ada perubahan belum disimpan'; };
      $$('[data-dm]', el).forEach(i => i.oninput = () => { defs[+i.dataset.dm].materi = i.value; tandai(); });
      $$('[data-dk]', el).forEach(i => i.oninput = () => { defs[+i.dataset.dk].kktp = i.value.replace(/\D/g, ''); tandai(); });
      const inputs = $$('#tN input.cell', el);
      inputs.forEach(inp => {
        inp.oninput = () => {
          inp.value = inp.value.replace(/[^\d]/g, '').slice(0, 3);
          const tr = inp.closest('tr'), nis = tr.dataset.nis, v = n[nis] = n[nis] || {};
          const val = inp.value === '' ? '' : +inp.value;
          if (val === '') delete v[inp.dataset.k]; else v[inp.dataset.k] = val;
          const salah = val !== '' && val > 100;
          inp.classList.toggle('err', salah);
          const df = defs.find(x => String(x.ke) === inp.dataset.k);
          inp.classList.toggle('low', !salah && val !== '' && df && val < kktp(df));
          const a = na(v); $('[data-na]', tr).innerHTML = a === '' ? '<span class="muted">—</span>' : a;
          tandai();
        };
        inp.onkeydown = (e) => {
          if (e.key !== 'Enter' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          const kol = inp.dataset.k, rows = $$('#tN tbody tr', el), r = rows.indexOf(inp.closest('tr'));
          const tgt = rows[r + (e.key === 'ArrowUp' ? -1 : 1)];
          if (tgt) { const x = $('input[data-k="' + kol + '"]', tgt); x.focus(); x.select(); }
        };
        inp.onfocus = () => inp.select();
      });
      const ubahDefs = (fn) => { fn(); kotor = true; render(); tandai(); };
      if ($('#bTambahSum')) $('#bTambahSum').onclick = () => ubahDefs(() => defs.push({ ke: defs.length + 1, materi: '', kktp: '' }));
      if ($('#bHapusSum')) $('#bHapusSum').onclick = async () => {
        const k = defs.length;
        const ada = Object.keys(n).some(nis => n[nis][k] !== undefined && n[nis][k] !== '');
        if (ada && !(await UI.konfirmasi('Hapus SUM ' + k + '?', 'Nilai SUM ' + k + ' yang sudah diisi akan ikut terhapus.', 'Hapus', 'danger'))) return;
        ubahDefs(() => { defs.pop(); Object.keys(n).forEach(nis => delete n[nis][k]); });
      };
      $('#bSimpan').onclick = (e) => busy(e.currentTarget, async () => {
        if ($$('#tN input.err', el).length) { toast('Ada nilai di atas 100. Perbaiki sel yang berwarna merah.', 'error'); return; }
        const kosongSAS = siswa.filter(s => !n[s.nis] || n[s.nis].sas === undefined).length;
        try {
          const j = await API.call('akd.save', { kelasId, mapelId, defs, nilai: n }, { tulis: true, antre: true, label: 'Nilai ' + ((App.d.mapelById[mapelId] || {}).nama || '') + ' ' + ((App.d.kelasById[kelasId] || {}).nama || '') });
          d.lembar = j.queued ? Object.assign({}, d.lembar, { defs: JSON.parse(JSON.stringify(defs)), n: JSON.parse(JSON.stringify(n)) }) : j.data; d.diperbarui = new Date().toISOString(); API.Store.set(key, d); kotor = false;
          $('#dirty').innerHTML = ic('ok', 'sm') + (j.queued ? 'Disimpan di perangkat' : 'Tersimpan baru saja');
          toast(j.message + (kosongSAS ? ' ' + kosongSAS + ' siswa belum punya nilai SAS.' : ''), kosongSAS || j.queued ? 'warn' : 'success');
          API.Store.del('dash');
        } catch (err) { toast(err.message, 'error'); }
      });
    }
  }

  /* ================= TABEL NILAI ================= */
  H.tabel = function (view) {
    const f = S.tabel = S.tabel || { jenis: 'akademik', kelas: '', sub: '', q: '' };
    view.innerHTML = head('Tabel Nilai', 'Cari dan saring nilai per kelas, siswa, mapel, atau materi.', '<button class="btn out" id="bXls">' + ic('download', 'sm') + 'Ekspor tabel</button>') +
      '<div class="card"><div class="filters" style="margin-bottom:14px"><div class="seg" id="sj"><button data-v="akademik" class="' + (f.jenis === 'akademik' ? 'on' : '') + '">Akademik</button><button data-v="hafalan" class="' + (f.jenis === 'hafalan' ? 'on' : '') + '">Hafalan</button></div>' +
      '<div class="inp-ic grow">' + ic('search', 'sm') + '<input class="inp" id="q" placeholder="Cari nama / NIS…" value="' + esc(f.q) + '"></div>' + pilihKelas('fk', f.kelas, App.kelasSaya(), 'Semua kelas') + '<select class="inp" id="fsub"></select></div><div id="tb"></div></div>';
    let t;
    const subOpsi = () => f.jenis === 'akademik' ? App.d.mapel.map(m => ({ v: m.id, l: m.nama })) : App.d.materi.map(m => ({ v: m.id, l: m.nama + ' (kls ' + m.kelas + ')' }));
    function pasang(rows) {
      $('#fsub').innerHTML = opsi(subOpsi(), f.sub, f.jenis === 'akademik' ? 'Semua mapel' : 'Semua materi');
      const maxSum = Math.max(0, ...rows.map(r => (r.sumatif || []).length));
      const kolom = f.jenis === 'akademik' ? [
        { k: 'nis', label: 'NIS', cls: 'num hide-m' }, { k: 'nama', label: 'Nama', td: 'full' }, { k: 'kelas', label: 'Kelas' }, { k: 'mapel', label: 'Mapel' }
      ].concat(Array.from({ length: maxSum }, (_, i) => ({ k: 's' + i, label: 'SUM ' + (i + 1), cls: 'c num hide-m', urut: r => +((r.sumatif || [])[i]) || -1, r: r => esc((r.sumatif || [])[i] ?? '') }))).concat([
        { k: 'sas', label: 'SAS', cls: 'c num' }, { k: 'na', label: 'Akhir', cls: 'c num', urut: r => r.na ?? -1, r: r => r.na === null ? '<span class="muted">—</span>' : '<b style="color:' + (r.na < +r.kktp ? '#B91C1C' : 'inherit') + '">' + r.na + '</b>' },
        { k: 'status', label: 'Status', r: r => pillStatus(r.status) }])
        : [{ k: 'nis', label: 'NIS', cls: 'num hide-m' }, { k: 'nama', label: 'Nama', td: 'full' }, { k: 'kelas', label: 'Kelas' }, { k: 'materi', label: 'Materi' },
          { k: 'hafal', label: 'Hafal', cls: 'c num', urut: r => r.total ? r.hafal / r.total : 0, r: r => r.hafal + '/' + r.total },
          { k: 'pr', label: 'Progres', sort: false, cls: 'hide-m', r: r => '<div class="bar" style="width:100px"><i style="width:' + (r.total ? Math.round(r.hafal / r.total * 100) : 0) + '%"></i></div>' },
          { k: 'predikat', label: 'Predikat', r: r => r.predikat ? '<span class="pill ' + (r.predikat === 'Lancar' ? 'p-ok' : r.predikat === 'Cukup' ? 'p-cream' : 'p-bad') + '">' + esc(r.predikat) + '</span>' : '<span class="muted">—</span>' },
          { k: 'status', label: 'Status', r: r => pillStatus(r.status) }];
      t = Tabel($('#tb'), { kolom, sort: 'nama', per: 30, kartuHP: true, selaluInfo: true, cariKolom: r => r.nama + ' ' + r.nis, filter: r => (!f.kelas || r.kelasId === f.kelas) && (!f.sub || r.mapelId === f.sub || r.materiId === f.sub), kosong: UI.kosong('Belum ada nilai', 'Nilai yang diisi guru akan tampil di sini.', '', 'list') });
      t.st.q = f.q; t.data(rows);
    }
    App.muat($('#tb'), 'tabel:' + f.jenis, 'tabel.nilai', { jenis: f.jenis }, pasang, 20000);
    $$('#sj button').forEach(b => b.onclick = () => { f.jenis = b.dataset.v; f.sub = ''; H.tabel(view); });
    $('#q').oninput = debounce(e => { f.q = e.target.value; if (t) t.cari(f.q); }, 200);
    $('#fk').onchange = e => { f.kelas = e.target.value; if (t) t.render(); };
    $('#fsub').onchange = e => { f.sub = e.target.value; if (t) t.render(); };
    $('#bXls').onclick = (e) => busy(e.currentTarget, async () => {
      if (!t || !t.hasil.length) { toast('Tidak ada data untuk diekspor.', 'warn'); return; }
      await UI.muatSkrip('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
      const rows = t.hasil.map(r => f.jenis === 'akademik' ? Object.assign({ NIS: r.nis, Nama: r.nama, Kelas: r.kelas, Mapel: r.mapel }, Object.fromEntries((r.sumatif || []).map((v, i) => ['SUM ' + (i + 1), v])), { SAS: r.sas, 'Nilai Akhir': r.na, Status: r.status }) : { NIS: r.nis, Nama: r.nama, Kelas: r.kelas, Materi: r.materi, Hafal: r.hafal, Total: r.total, Predikat: r.predikat, Status: r.status });
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Nilai');
      XLSX.writeFile(wb, 'Tabel_Nilai_' + f.jenis + '_' + UI.hariIni() + '.xlsx');
    });
  };

  /* ================= PERSETUJUAN ================= */
  H.persetujuan = function (view, p) {
    if (p[0] && p[1]) return tinjau(view, p[0], p[1]);
    const f = S.setuju = S.setuju || { tab: App.kepala() ? 'terkunci' : 'draf' };
    view.innerHTML = head('Persetujuan Nilai', 'Alur: guru mengisi → wali kelas mengunci → kepala madrasah menyetujui → rapor dapat dicetak & dilihat wali murid.') + '<div class="card"><div class="tabs" id="tabs"></div><div id="tb"></div></div>';
    App.muat($('#tb'), 'appr', 'approval.list', {}, (rows) => {
      const n = (s) => rows.filter(r => r.status === s).length;
      $('#tabs').innerHTML = [['draf', 'Menunggu Kunci Wali Kelas'], ['terkunci', 'Menunggu Persetujuan Kepala'], ['disetujui', 'Disetujui']].map(t => '<a data-t="' + t[0] + '" class="' + (f.tab === t[0] ? 'on' : '') + '">' + t[1] + '<span class="pill ' + (t[0] === 'terkunci' && n(t[0]) ? 'p-gold' : 'p-draf') + '">' + n(t[0]) + '</span></a>').join('');
      $$('#tabs a').forEach(a => a.onclick = () => { f.tab = a.dataset.t; H.persetujuan(view, []); });
      const list = rows.filter(r => r.status === f.tab);
      Tabel($('#tb'), {
        kolom: [
          { k: 'kelas', label: 'Kelas', r: r => '<b>' + esc(r.kelas) + '</b><div class="t2">' + esc(r.waliKelas || 'Belum ada wali kelas') + '</div>', td: 'full' },
          { k: 'jenis', label: 'Jenis', r: r => '<span class="pill ' + (r.jenis === 'akademik' ? 'p-mint' : 'p-cream') + '">' + (r.jenis === 'akademik' ? 'Akademik' : 'Hafalan') + '</span>' },
          { k: 'lengkap', label: 'Kelengkapan', urut: r => r.total ? r.lengkap / r.total : 0, r: r => '<div class="row" style="flex-wrap:nowrap">' + (r.lengkap < r.total ? '<span title="Belum lengkap" style="color:#D97706">' + ic('warn', 'sm') + '</span>' : '') + '<div class="bar" style="width:110px"><i style="width:' + (r.total ? Math.round(r.lengkap / r.total * 100) : 0) + '%"></i></div><span class="num small">' + r.lengkap + '/' + r.total + '</span></div>' },
          { k: 'status', label: 'Status', r: r => pillStatus(r.status) + (r.catatan && r.status === 'draf' ? '<div class="t2" style="max-width:240px;white-space:normal">' + esc(r.catatan) + '</div>' : '') },
          { k: 'a', label: '', sort: false, r: r => '<a class="btn pri sm" href="#/persetujuan/' + esc(r.kelasId) + '/' + r.jenis + '">Tinjau</a>' }
        ], kartuHP: true, per: 40,
        kosong: UI.kosong(f.tab === 'terkunci' ? 'Tidak ada yang menunggu' : 'Tidak ada data', f.tab === 'terkunci' ? 'Semua rapor yang dikunci sudah diproses.' : '', '', 'check')
      }).data(list);
    }, 15000);
  };

  function tinjau(view, kelasId, jenis) {
    const kl = App.d.kelasById[kelasId] || {};
    App.judul('Kelas ' + (kl.nama || '') + ' · ' + (jenis === 'akademik' ? 'Akademik' : 'Hafalan'), 'Persetujuan');
    view.innerHTML = '<div class="pagehead"><div><a href="#/persetujuan" class="small">' + ic('back', 'sm') + ' Kembali</a><h1>Tinjau Nilai ' + (jenis === 'akademik' ? 'Akademik' : 'Hafalan') + '</h1><p>Kelas ' + esc(kl.nama || '?') + ' · ' + esc(App.d.sem) + '</p></div></div><div id="rv"></div>';
    const el = $('#rv');
    App.muat(el, 'rek:' + kelasId + ':' + jenis, 'rekap.kelas', { kelasId, jenis }, (d) => {
      let kiri, kurang = 0;
      if (jenis === 'akademik') {
        d.mapel.forEach(m => kurang += m.total - m.lengkap);
        kiri = d.mapel.length && d.siswa.length ? '<div class="tw"><table class="t"><thead><tr><th class="stick">Siswa</th>' + d.mapel.map(m => '<th class="c" title="' + esc(m.nama + ' · ' + m.guru) + '">' + esc(m.nama.length > 16 ? m.nama.slice(0, 15) + '…' : m.nama) + '<div class="t2" style="text-transform:none">' + m.lengkap + '/' + m.total + '</div></th>').join('') + '</tr></thead><tbody>' +
          d.siswa.map(s => { const miss = d.mapel.some(m => m.na[s.nis] === null); return '<tr class="' + (miss ? 'warnrow' : '') + '"><td class="stick" style="white-space:nowrap">' + esc(s.nama) + '</td>' + d.mapel.map(m => { const v = m.na[s.nis]; return '<td class="c num">' + (v === null ? '<span style="color:#D97706" title="SUM/SAS belum lengkap">—</span>' : '<span style="color:' + (v < +m.kktp ? '#B91C1C' : 'inherit') + '">' + v + '</span>') + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'
          : UI.kosong('Belum ada data nilai', 'Pastikan penugasan guru dan siswa kelas sudah diatur.');
      } else {
        kurang = d.total - d.lengkap;
        const mats = (d.baris[0] || { materi: [] }).materi;
        kiri = d.baris.length ? '<div class="tw"><table class="t"><thead><tr><th class="stick">Siswa</th>' + mats.map(m => '<th class="c">' + esc(m.nama) + '</th>').join('') + '</tr></thead><tbody>' +
          d.baris.map(b => '<tr class="' + (b.lengkap ? '' : 'warnrow') + '"><td class="stick" style="white-space:nowrap">' + esc(b.nama) + '</td>' + b.materi.map(m => '<td class="c small"><span class="num">' + m.hafal + '/' + m.total + '</span><br>' + (m.predikat ? '<span class="pill ' + (m.predikat === 'Lancar' ? 'p-ok' : m.predikat === 'Cukup' ? 'p-cream' : 'p-bad') + '">' + esc(m.predikat) + '</span>' : '<span style="color:#D97706">belum dinilai</span>') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'
          : UI.kosong('Belum ada siswa', '');
      }
      const st = d.status, step = (lbl, i) => { const urut = ['draf', 'terkunci', 'disetujui'].indexOf(st); return '<span class="st ' + (i < urut || (i === urut && st === 'disetujui') ? 'done' : i === urut ? 'cur' : '') + '"><i>' + (i < urut || (st === 'disetujui' && i === 2) ? '✓' : i + 1) + '</i>' + lbl + '</span>'; };
      const wali = App.waliKelas(kelasId) || App.admin(), kepala = App.kepala();
      el.innerHTML = '<div class="grid g-2-1"><div class="card"><div class="card-h"><h3>Hasil Kelas ' + esc(d.kelas) + '</h3>' + (kurang ? '<span class="pill p-warn">' + ic('warn', 'sm') + kurang + ' belum lengkap</span>' : '<span class="pill p-ok">Lengkap</span>') + '</div>' + kiri + '</div>' +
        '<div class="card" style="align-self:start;position:sticky;top:80px"><h3>Status Persetujuan</h3><div class="stepper">' + step('Draf', 0) + '<span class="ln"></span>' + step('Dikunci', 1) + '<span class="ln"></span>' + step('Disetujui', 2) + '</div>' +
        '<dl class="kv"><dt>Wali kelas</dt><dd>' + esc(d.waliKelas || '-') + '</dd><dt>Dikunci</dt><dd>' + esc(d.kunciOleh ? d.kunciOleh + ' · ' + tglPendek(d.kunciPada) : '-') + '</dd><dt>Disetujui</dt><dd>' + esc(d.setujuOleh ? d.setujuOleh + ' · ' + tglPendek(d.setujuPada) : '-') + '</dd></dl>' +
        (d.catatan ? '<div class="banner warn" style="margin-top:12px">' + ic('warn') + '<div>' + esc(d.catatan) + '</div></div>' : '') +
        '<div class="list" style="margin:10px 0 14px"><div class="it">' + (kurang ? '<span style="color:#D97706">' + ic('warn') + '</span><span>' + kurang + ' ' + (jenis === 'akademik' ? 'nilai siswa belum lengkap (SUM/SAS)' : 'siswa belum lengkap predikat') + '</span>' : '<span style="color:#16A34A">' + ic('ok') + '</span><span>Semua nilai terisi</span>') + '</div></div>' +
        '<div style="display:grid;gap:8px">' +
        (st === 'draf' && wali ? '<button class="btn pri block" id="bKunci">' + ic('lock', 'sm') + 'Kunci Nilai</button>' : '') +
        (st === 'terkunci' && kepala ? '<button class="btn gold block" id="bSetuju">' + ic('ok', 'sm') + 'Setujui</button><button class="btn danger-out block" id="bTolak">Kembalikan ke Wali Kelas</button>' : '') +
        (st === 'terkunci' && !kepala ? '<div class="banner lock" style="margin:0">' + ic('clock') + '<div>Menunggu persetujuan kepala madrasah.</div></div>' : '') +
        (st === 'disetujui' ? '<div class="banner ok" style="margin:0">' + ic('ok') + '<div>Rapor sudah disetujui.' + (jenis === 'hafalan' ? ' Siap dicetak di menu Rapor.' : ' Siap diekspor ke RDM.') + '</div></div>' + (jenis === 'hafalan' && (wali || kepala) ? '<a class="btn gold block" href="#/rapor/' + esc(kelasId) + '">' + ic('print', 'sm') + 'Cetak Rapor Hafalan</a>' : '') + (jenis === 'akademik' && App.admin() ? '<a class="btn gold block" href="#/ekspor">' + ic('download', 'sm') + 'Ekspor ke RDM</a>' : '') + (kepala || App.admin() ? '<button class="btn out block" id="bWa">' + ic('wa', 'sm') + 'Kirim pemberitahuan WhatsApp</button>' : '') : '') +
        (st !== 'draf' && App.admin() ? '<button class="btn ghost block" id="bBuka">' + ic('unlock', 'sm') + 'Buka kunci (admin)</button>' : '') + '</div></div></div>';
      const segar = async () => { ['appr', 'dash', 'rek:' + kelasId + ':' + jenis, 'tabel:' + jenis].forEach(k => API.Store.del(k)); await App.segarkanBoot(true); };
      const aksi = (id, fn) => { const b = $('#' + id, el); if (b) b.onclick = (e) => busy(e.currentTarget, fn); };
      aksi('bKunci', async () => {
        if (!(await UI.konfirmasi('Kunci nilai ' + jenis + '?', 'Setelah dikunci, guru tidak bisa lagi mengubah nilai ' + jenis + ' kelas ' + esc(d.kelas) + '. ' + (kurang ? '<b>Masih ada ' + kurang + ' data belum lengkap.</b>' : ''), 'Ya, Kunci', 'pri'))) return;
        try { const j = await API.call('approval.lock', { kelasId, jenis }, { tulis: true }); toast(j.message); await segar(); } catch (e) { toast(e.message, 'error'); }
      });
      aksi('bSetuju', async () => {
        if (!(await UI.konfirmasi('Setujui rapor ' + jenis + '?', 'Rapor kelas ' + esc(d.kelas) + ' akan dapat dicetak dan dilihat wali murid. Email pemberitahuan akan dikirim otomatis.', 'Setujui', 'gold'))) return;
        try { const j = await API.call('approval.approve', { kelasId, jenis }, { tulis: true }); toast(j.message); await segar(); kirimWa(j.data.penerima); } catch (e) { toast(e.message, 'error'); }
      });
      aksi('bTolak', async () => alasan('Kembalikan ke wali kelas', 'Tuliskan bagian yang perlu diperbaiki.', 'approval.reject', segar));
      aksi('bBuka', async () => alasan('Buka kunci nilai', 'Kunci dibuka agar guru bisa merevisi. Alasan dicatat di log.', 'approval.unlock', segar));
      aksi('bWa', async () => kirimWa(App.siswaKelas(kelasId).map(s => ({ nama: s.nama, namaWali: s.namaWali, hpWali: s.hpWali, pesan: pesanRapor(s, jenis) }))));
      function alasan(judul, teks, action, after) {
        return modal({ judul, isi: '<p style="margin:0" class="muted">' + teks + '</p><textarea class="inp" id="cat" placeholder="Catatan…"></textarea>', tombol: [{ label: 'Batal', val: null }, { label: 'Kirim', cls: 'danger', val: 1 }], sebelum: async (v, ov) => { const c = $('#cat', ov).value.trim(); if (!c) throw new Error('Catatan wajib diisi.'); const j = await API.call(action, { kelasId, jenis, catatan: c }, { tulis: true }); toast(j.message); await after(); } });
      }
    }, 10000);
  }
  function pesanRapor(s, jenis) {
    const st = App.d.pengaturan, k = App.d.kelasById[s.kelasId] || {};
    return String(st.PESAN_RAPOR || '').replace(/\{(\w+)\}/g, (m, x) => ({ wali: s.namaWali || 'Wali Murid', nama: s.nama, kelas: k.nama || '', nis: s.nis, jenis: jenis === 'hafalan' ? 'Hafalan' : 'Akademik', sem: App.d.sem, link: st.APP_URL || location.origin + location.pathname, madrasah: st.NAMA_MADRASAH }[x] ?? m));
  }
  App.pesanRapor = pesanRapor;
  /** Daftar tombol wa.me per wali murid (gratis, dikirim manual dari WhatsApp operator). */
  function kirimWa(list) {
    const ada = list.filter(x => x.hpWali);
    modal({
      judul: 'Kirim pemberitahuan WhatsApp', lebar: true,
      isi: '<div class="banner info" style="margin:0">' + ic('wa') + '<div>Klik <b>Kirim</b> pada tiap wali murid. WhatsApp akan terbuka dengan pesan siap kirim (gratis, tanpa layanan berbayar). ' + (list.length - ada.length) + ' wali belum punya nomor HP.</div></div>' +
        (ada.length ? '<div class="tw"><table class="t"><thead><tr><th>Siswa</th><th>Wali / No. HP</th><th></th></tr></thead><tbody>' + ada.map(x => '<tr><td>' + esc(x.nama) + '</td><td>' + esc(x.namaWali || '-') + '<div class="t2">' + esc(x.hpWali) + '</div></td><td><a class="btn sm pri" target="_blank" rel="noopener" href="' + esc(UI.waLink(x.hpWali, x.pesan)) + '" data-wa-buka>' + ic('wa', 'sm') + 'Kirim</a></td></tr>').join('') + '</tbody></table></div>' : UI.kosong('Belum ada nomor HP wali', 'Lengkapi nomor HP wali di menu Siswa.', '', 'wa'))
    });
  }
  App.kirimWa = kirimWa;

  /* ================= RAPOR (cetak hafalan) ================= */
  H.rapor = function (view, p) {
    const kls = App.d.kelas.filter(k => App.admin() || App.kepala() || App.waliKelas(k.id));
    const f = S.rapor = S.rapor || { kelas: '', nis: '', idx: 0 };
    if (p[0]) f.kelas = p[0];
    if (!kls.some(k => k.id === f.kelas)) f.kelas = (kls[0] || {}).id || '';
    view.innerHTML = head('Cetak Rapor Hafalan', 'Rapor akademik resmi dicetak dari RDM setelah nilai diekspor. Rapor hafalan dicetak di sini.') +
      '<div class="card" style="margin-bottom:16px"><div class="filters">' + pilihKelas('rk', f.kelas, kls) + '<select class="inp" id="rs"></select><span class="sp"></span><span id="rst"></span><button class="btn gold" id="bCetak">' + ic('print', 'sm') + 'Cetak / Simpan PDF</button></div></div><div class="paper-wrap" id="kertas">' + UI.skel(4) + '</div>';
    if (!f.kelas) { $('#kertas').innerHTML = UI.kosong('Belum ada kelas', ''); return; }
    let data;
    App.muat($('#kertas'), 'rap:' + f.kelas, 'rapor.hafalan', { kelasId: f.kelas }, (d) => { data = d; tampil(); }, 15000);
    function tampil() {
      $('#rs').innerHTML = opsi([{ v: '', l: 'Semua siswa (' + data.siswa.length + ')' }].concat(data.siswa.map(s => ({ v: s.nis, l: s.nama }))), f.nis);
      $('#rst').innerHTML = pillStatus(data.status);
      const ok = data.status === 'disetujui';
      $('#bCetak').disabled = !ok;
      $('#bCetak').title = ok ? '' : 'Menunggu persetujuan kepala madrasah';
      const daftar = f.nis ? data.siswa.filter(s => s.nis === f.nis) : data.siswa;
      $('#kertas').innerHTML = (ok ? '' : '<div class="banner warn">' + ic('warn') + '<div>Rapor belum disetujui kepala madrasah — tampilan ini hanya <b>pratinjau</b>; tombol cetak aktif setelah disetujui.</div></div>') +
        (daftar.length ? daftar.map(s => Rapor.halaman(s, App.d.pengaturan, data.waliKelas, !ok)).join('') : UI.kosong('Belum ada siswa', ''));
    }
    $('#rk').onchange = e => { f.kelas = e.target.value; f.nis = ''; H.rapor(view, []); };
    $('#rs').onchange = e => { f.nis = e.target.value; tampil(); };
    $('#bCetak').onclick = () => { if (data) Rapor.cetak(f.nis ? data.siswa.filter(s => s.nis === f.nis) : data.siswa, App.d.pengaturan, data.waliKelas); };
  };
})();
