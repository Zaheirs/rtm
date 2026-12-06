/* portal.js — Rapor hafalan A4 (cetak/PDF) + Portal Wali Murid (NIS + token, tanpa tombol keluar) */
(function () {
  'use strict';
  const { ic, esc, $, $$, toast, inisial, tglPendek, tglPanjang } = UI;

  /* ================= Rapor hafalan (format mengikuti rapor Word madrasah) ================= */
  const Rapor = window.Rapor = {};
  const pendek = (nama) => { const m = String(nama).match(/^(?:Asma No\.?|Nadham ke-)\s*(\d+)$/i); return m ? m[1] : nama; };
  function tabelMateri(mt) {
    const n = mt.butir.length;
    if (n <= 20) {
      return '<table><colgroup><col style="width:7mm"><col><col style="width:16.5mm"></colgroup><thead><tr><th>No.</th><th>Nama ' + (/do.?a/i.test(mt.nama) ? "Do'a" : /juz|surat/i.test(mt.nama) ? 'Surat' : 'Bacaan') + '</th><th>Kompetensi</th></tr></thead><tbody>' +
        mt.butir.map(b => '<tr><td class="no">' + esc(b.no) + '.</td><td>' + esc(b.nama) + '</td><td class="c">' + (b.s === 'H' ? 'Hafal' : '') + '</td></tr>').join('') + '</tbody></table>';
    }
    const singkat = mt.butir.every(b => pendek(b.nama) !== b.nama);
    // Daftar bernomor (Asma/Nadham) dibuat 3–6 kolom pasangan agar 1 siswa = 1 lembar A4
    const pas = singkat ? Math.min(6, Math.max(2, Math.ceil(n / 12))) : Math.min(2, Math.ceil(n / 20)), baris = Math.ceil(n / pas);
    const lbl = singkat ? 'No' : 'Nama';
    let h = '<table><thead><tr>' + Array.from({ length: pas }, () => '<th>' + lbl + '</th><th style="width:' + (pas > 2 ? 6 : 13) + 'mm">' + (pas > 2 ? '✓' : 'Komp.') + '</th>').join('') + '</tr></thead><tbody>';
    for (let r = 0; r < baris; r++) {
      h += '<tr>';
      for (let p = 0; p < pas; p++) {
        const b = mt.butir[p * baris + r];
        h += b ? '<td' + (singkat ? ' class="c"' : '') + '>' + esc(singkat ? pendek(b.nama) : b.no + '. ' + b.nama) + '</td><td class="c">' + (b.s === 'H' ? (pas > 2 ? '✓' : 'Hafal') : '') + '</td>' : '<td></td><td></td>';
      }
      h += '</tr>';
    }
    return h + '</tbody></table>';
  }
  Rapor.halaman = function (s, st, waliKelas, pratinjau) {
    const semUp = String(st.SEMESTER || '').toUpperCase();
    const ta = String(st.TAHUN_AJARAN || '').replace('/', '-');
    const tgl = st.TANGGAL_RAPOR ? tglPanjang(st.TANGGAL_RAPOR) : tglPanjang(UI.hariIni());
    const pakaiCentang = s.materi.some(m => m.butir.every(b => pendek(b.nama) !== b.nama) && m.butir.length > 24);
    return '<div class="paper">' + (pratinjau ? '<span class="wm">PRATINJAU</span>' : '') +
      '<div class="kop">' + (st.LOGO ? '<img src="' + esc(st.LOGO) + '" alt="">' : '<span></span>') + '<div class="tx"><div class="y">' + esc(st.NAMA_YAYASAN || '') + '</div><div class="m">' + esc(st.NAMA_MADRASAH || '') + '</div><div class="a">' + esc(st.ALAMAT || '') + (st.NSM || st.NPSN ? ' · NSM ' + esc(st.NSM || '-') + ' / NPSN ' + esc(st.NPSN || '-') : '') + '</div></div><span></span></div>' +
      '<div class="jdl">LAPORAN HASIL HAFALAN SEMESTER ' + esc(semUp) + '<br>TAHUN AJARAN ' + esc(ta) + '</div>' +
      '<div class="idn"><div><span>Nama</span>: <b>' + esc(s.nama) + '</b></div><div><span>Jilid</span>: ' + esc(s.jilid) + '</div><div><span>Kelas</span>: ' + esc(s.kelas) + '</div><div><span>Guru Pengampu</span>: ' + esc((s.penguji || []).join(', ') || waliKelas || '') + '</div></div>' +
      '<div class="mats">' + s.materi.map(mt => '<div class="mat"><h5>MATERI : ' + esc(mt.nama.toUpperCase()) + '</h5>' + tabelMateri(mt) +
        '<div class="pred">Hafal <b>' + mt.hafal + '</b> dari ' + mt.total + (mt.predikat ? ' · Predikat: <b>' + esc(mt.predikat) + '</b>' : '') + (mt.catatan ? ' · ' + esc(mt.catatan) : '') + '</div></div>').join('') + '</div>' +
      (pakaiCentang ? '<div class="leg">Keterangan: ✓ = Hafal</div>' : '') +
      '<div class="ttd"><div>' + esc(st.TEMPAT_TTD || '') + ', ' + esc(tgl) + '<br>Kepala Madrasah<div class="sp-ttd"></div><b><u>' + esc(st.KEPALA || '') + '</u></b>' + (st.NIP_KEPALA ? '<br>NIP. ' + esc(st.NIP_KEPALA) : '') + '</div></div></div>';
  };
  Rapor.cetak = function (list, st, waliKelas) {
    let root = $('#print-root');
    if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
    root.innerHTML = list.map(s => Rapor.halaman(s, st, waliKelas, false)).join('');
    document.body.classList.add('cetak');
    const lama = document.title;
    document.title = list.length === 1 ? 'Rapor Hafalan ' + list[0].nama : 'Rapor Hafalan ' + (list[0] ? list[0].kelas : '');
    const selesai = () => { document.body.classList.remove('cetak'); root.innerHTML = ''; document.title = lama; window.removeEventListener('afterprint', selesai); };
    window.addEventListener('afterprint', selesai);
    setTimeout(() => window.print(), 60);
  };

  /* ================= Portal wali murid ================= */
  const Portal = window.Portal = {};
  Portal.login = function (pesan) {
    App.mode = 'wali-login';
    document.title = 'Portal Wali Murid · RTM';
    const logo = API.Store.get('logo');
    $('#app').innerHTML = '<div class="auth"><div><form class="auth-card" id="fW" novalidate><div class="gh"><div class="lg">' + (logo && logo.d ? '<img src="' + esc(logo.d) + '" alt="Logo">' : ic('cap')) + '</div><h2>Portal Wali Murid</h2><p>RTM MIMU 10 Sebaya</p></div><div class="ab">' +
      (pesan ? '<div class="banner warn" style="margin:0">' + ic('warn') + '<div>' + esc(pesan) + '</div></div>' : '') + App.cekKonfig() +
      '<div class="field"><label for="nis">NIS</label><div class="inp-ic">' + ic('id', 'sm') + '<input class="inp" id="nis" inputmode="numeric" autocomplete="username" placeholder="Masukkan Nomor Induk Siswa"></div></div>' +
      '<div class="field"><label for="tok">Token</label><div class="inp-ic">' + ic('key', 'sm') + '<input class="inp mono" id="tok" autocomplete="off" autocapitalize="characters" placeholder="Contoh: A1B2-C3D4"></div></div>' +
      '<button class="btn pri block" style="height:48px" id="bW">Lihat Rapor ' + ic('arrow', 'sm') + '</button><div class="sep"></div><p class="small muted" style="text-align:center;margin:0">Token hilang atau perlu diganti? Hubungi sekolah.</p>' +
      '<a href="#" class="small" style="text-align:center" id="keStaf">Masuk sebagai staf</a></div></form></div></div>';
    $('#keStaf').onclick = (e) => { e.preventDefault(); location.hash = ''; location.reload(); };
    $('#fW').onsubmit = async (e) => {
      e.preventDefault();
      const nis = $('#nis').value.trim(), token = $('#tok').value.trim();
      if (!nis || !token) { toast('Isi NIS dan token.', 'warn'); return; }
      await UI.busy($('#bW'), async () => {
        try {
          const j = await API.call('loginWali', { nis, token }, { tulis: true });
          API.Sesi.set({ token: j.data.token, uid: 'w' + nis, peran: 'wali' });
          API.Store.set('wali', j.data.boot);
          if (j.data.boot.pengaturan.LOGO) API.Store.set('logo', j.data.boot.pengaturan.LOGO);
          location.hash = '';
          Portal.render(j.data.boot);
        } catch (err) { toast(err.message, 'error'); }
      });
    };
  };
  Portal.mulai = function () {
    App.mode = 'wali';
    const c = API.Store.get('wali');
    if (c) Portal.render(c.d); else $('#app').innerHTML = '<div class="auth">' + UI.kosong('Memuat rapor…', '', '', 'refresh') + '</div>';
    API.swr('wali', 'wali.boot', {}, (d, dariCache) => { if (!dariCache) Portal.render(d); }, 60000).catch(e => { if (!c) $('#app').innerHTML = '<div class="auth"><div class="card">' + UI.kosong('Tidak bisa memuat', e.message, '<button class="btn pri" onclick="location.reload()">Coba lagi</button>', 'warn') + '</div></div>'; });
  };
  let tab = 'hafalan';
  Portal.render = function (d) {
    App.mode = 'wali';
    const st = d.pengaturan, s = d.siswa;
    document.title = 'Rapor ' + s.nama + ' · RTM';
    $('#app').innerHTML = '<div class="portal"><header class="portal-top"><div class="lg">' + (st.LOGO ? '<img src="' + esc(st.LOGO) + '" alt="">' : ic('cap')) + '</div><div style="flex:1;min-width:0"><b style="font-family:var(--f-h)">' + esc(st.SINGKATAN || 'MIMU 10 Sebaya') + '</b><div class="t2">' + esc(s.nama) + ' · Kelas ' + esc(s.kelas) + '</div></div><span class="semchip">' + esc(st.SEMESTER + ' ' + st.TAHUN_AJARAN) + '</span><button class="btn ghost ic" id="bSeg" aria-label="Perbarui">' + ic('refresh') + '</button></header>' +
      '<div class="wrap"><div class="hero"><div class="av lg">' + esc(inisial(s.nama)) + '</div><div><h2>' + esc(s.nama) + '</h2><div class="chips" style="margin-top:6px"><span class="pill" style="background:#fff">NIS ' + esc(s.nis) + '</span><span class="pill" style="background:#fff">Kelas ' + esc(s.kelas) + '</span><span class="pill p-gold" style="background:#1F7A63;color:#fff">Jilid ' + esc(s.jilid) + '</span></div></div></div>' +
      '<div class="tabs" id="pt">' + [['hafalan', 'Rapor Hafalan'], ['akademik', 'Nilai Akademik'], ['riwayat', 'Riwayat Setoran']].map(t => '<a data-t="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</a>').join('') + '</div><div id="pi"></div></div>' +
      (d.hafalan ? '<div class="bottom-cta"><button class="btn gold" id="bPdf">' + ic('download') + 'Unduh PDF Rapor Hafalan</button></div>' : '') + '</div>';
    $$('#pt a').forEach(a => a.onclick = () => { tab = a.dataset.t; Portal.render(d); });
    $('#bSeg').onclick = () => { API.Store.del('wali'); Portal.mulai(); toast('Memperbarui…', 'info', 1500); };
    if ($('#bPdf')) $('#bPdf').onclick = () => Rapor.cetak([d.hafalan], st, d.waliKelas);
    const el = $('#pi');
    if (tab === 'hafalan') {
      if (d.hafalan) {
        el.innerHTML = d.hafalan.materi.map(mt => '<div class="matcard"><div class="row between"><h3>' + esc(mt.nama) + '</h3><span class="pill p-mint">' + mt.hafal + '/' + mt.total + ' hafal</span></div><div class="bar"><i style="width:' + (mt.total ? Math.round(mt.hafal / mt.total * 100) : 0) + '%"></i></div>' +
          (mt.predikat ? '<div class="small">Predikat: <span class="pill ' + (mt.predikat === 'Lancar' ? 'p-ok' : mt.predikat === 'Cukup' ? 'p-cream' : 'p-bad') + '">' + esc(mt.predikat) + '</span>' + (mt.catatan ? ' <span class="muted">· ' + esc(mt.catatan) + '</span>' : '') + '</div>' : '') +
          '<details><summary class="small" style="cursor:pointer;color:#1F7A63;font-weight:600">Lihat rincian ' + mt.total + ' butir</summary><div style="margin-top:6px">' + mt.butir.map(b => '<div class="mi"><span>' + esc(b.no) + '. ' + esc(b.nama) + '</span><span class="pill ' + (b.s === 'H' ? 'p-ok' : 'p-draf') + '">' + (b.s === 'H' ? 'Hafal' : 'Belum') + '</span></div>').join('') + '</div></details></div>').join('');
      } else {
        el.innerHTML = '<div class="banner info">' + ic('clock') + '<div>Rapor hafalan semester ini belum disetujui kepala madrasah. Berikut perkembangan setoran harian ananda.</div></div>' +
          d.progres.map(p => '<div class="matcard"><div class="row between"><h3>' + esc(p.nama) + '</h3><span class="pill p-mint">' + p.hafal + '/' + p.total + '</span></div><div class="bar"><i style="width:' + (p.total ? Math.round(p.hafal / p.total * 100) : 0) + '%"></i></div></div>').join('');
      }
    } else if (tab === 'akademik') {
      el.innerHTML = d.akademik ? '<div class="matcard"><div class="tw"><table class="t"><thead><tr><th>Mapel</th><th class="c">Sumatif</th><th class="c">SAS</th><th class="c">Nilai Akhir</th></tr></thead><tbody>' +
        d.akademik.map(a => { const s2 = a.sumatif.filter(x => x.nilai !== ''); const rt = s2.length ? Math.round(s2.reduce((p, x) => p + +x.nilai, 0) / s2.length) : '—'; return '<tr><td><b>' + esc(a.mapel) + '</b><div class="t2">' + a.sumatif.map(x => 'SUM ' + x.ke + ': ' + (x.nilai === '' ? '-' : x.nilai)).join(' · ') + '</div></td><td class="c num">' + rt + '</td><td class="c num">' + (a.sas === '' ? '—' : a.sas) + '</td><td class="c num"><b style="color:' + (a.na !== null && a.na < +a.kktp ? '#B91C1C' : '#1F7A63') + '">' + (a.na === null ? '—' : a.na) + '</b></td></tr>'; }).join('') +
        '</tbody></table></div><p class="small muted" style="margin:0">Nilai akhir di atas adalah perkiraan. Nilai resmi tercantum di rapor akademik dari RDM Kemenag.</p></div>'
        : '<div class="matcard">' + UI.kosong('Nilai akademik belum tersedia', 'Nilai akan tampil setelah disetujui kepala madrasah.', '', 'list') + '</div>';
    } else {
      el.innerHTML = '<div class="matcard">' + App.riwayatHTML(d.riwayat || []) + '</div>';
    }
  };
})();
