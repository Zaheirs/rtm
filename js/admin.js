/* admin.js — Ekspor RDM, Pengaturan (identitas, data master, materi, kelompok tes, pengguna, token, notifikasi, log), impor siswa */
(function () {
  'use strict';
  const { ic, esc, $, $$, toast, modal, Tabel, opsi, pillStatus, tglPendek, busy, inisial } = UI;
  const H = App.halaman, S = App.state;
  const XLSX_URL = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
  const segar = async (...keys) => { keys.forEach(k => API.Store.del(k)); await App.segarkanBoot(true); };

  /* ================= EKSPOR RDM ================= */
  H.ekspor = function (view) {
    const st = S.ekspor = S.ekspor || { berkas: [] };
    view.innerHTML = App.head('Ekspor ke RDM', 'Isi template Excel dari RDM dengan nilai yang sudah <b>disetujui</b>, lalu impor ke RDM localhost/portable.') +
      '<div class="card" style="margin-bottom:16px"><div class="stepper"><span class="st ' + (st.berkas.length ? 'done' : 'cur') + '"><i>1</i>Unggah template RDM</span><span class="ln"></span><span class="st ' + (st.berkas.length ? 'cur' : '') + '"><i>2</i>Periksa kecocokan</span><span class="ln"></span><span class="st"><i>3</i>Unduh & impor ke RDM</span></div>' +
      '<label class="drop" id="drop"><input type="file" accept=".xlsx" multiple hidden id="fIn">' + ic('upload') + '<b>Pilih atau seret template RDM (.xlsx)</b><span>Template Nilai Sumatif (SUM 1–15) atau Template SAS — boleh banyak berkas sekaligus</span></label>' +
      '<div class="banner info" style="margin:14px 0 0">' + ic('book') + '<div><b>Cara mendapat template:</b> di RDM localhost buka menu nilai mapel → <i>Download Template</i> (Sumatif / SAS) per kelas & mapel. RTM hanya mengisi kolom Nilai, Materi, dan KKTP — kode ID Siswa dan isi lainnya tidak diubah.</div></div></div><div id="hasil"></div>';
    const drop = $('#drop'), inp = $('#fIn');
    inp.onchange = () => tambah(Array.from(inp.files));
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); tambah(Array.from(e.dataTransfer.files).filter(f => /\.xlsx$/i.test(f.name))); };
    async function tambah(files) {
      if (!files.length) return;
      $('#hasil').innerHTML = UI.skel(3);
      for (const f of files) {
        try {
          const t = await RDM.baca(f, f.name);
          const k = App.d.kelas.find(x => RDM.norm(x.namaRdm || x.nama) === RDM.norm(t.kelasRdm) || RDM.norm(x.nama) === RDM.norm(t.kelasRdm));
          const m = App.d.mapel.find(x => RDM.norm(x.namaRdm || x.nama) === RDM.norm(t.mapelRdm) || RDM.norm(x.nama) === RDM.norm(t.mapelRdm));
          st.berkas.push({ t, kelasId: k ? k.id : '', mapelId: m ? m.id : '', hasil: null });
        } catch (e) { toast(e.message, 'error'); }
      }
      inp.value = '';
      H.ekspor(view);
    }
    if (!st.berkas.length) return;
    $('#hasil').innerHTML = '<div class="card"><div class="card-h"><h3>' + st.berkas.length + ' template</h3><div class="row"><button class="btn ghost sm" id="bReset">' + ic('trash', 'sm') + 'Kosongkan</button><button class="btn gold" id="bIsi">' + ic('download', 'sm') + 'Isi & Unduh Semua</button></div></div><div class="tw"><table class="t"><thead><tr><th>Berkas</th><th>Jenis</th><th>Kelas (RDM → RTM)</th><th>Mapel (RDM → RTM)</th><th>Status RTM</th><th>Hasil</th></tr></thead><tbody>' +
      st.berkas.map((b, i) => '<tr data-i="' + i + '"><td class="small" style="max-width:220px;white-space:normal">' + esc(b.t.namaFile) + '<div class="t2">' + b.t.siswa.length + ' siswa di template</div></td><td><span class="pill ' + (b.t.jenis === 'SAS' ? 'p-cream' : 'p-mint') + '">' + (b.t.jenis === 'SAS' ? 'SAS' : 'Sumatif') + '</span></td>' +
        '<td><div class="t2">' + esc(b.t.kelasRdm) + '</div><select class="inp" data-k style="height:34px;min-width:110px">' + opsi(App.d.kelas.map(k => ({ v: k.id, l: k.nama })), b.kelasId, '— pilih —') + '</select></td>' +
        '<td><div class="t2">' + esc(b.t.mapelRdm) + '</div><select class="inp" data-m style="height:34px;min-width:160px">' + opsi(App.d.mapel.map(m => ({ v: m.id, l: m.nama })), b.mapelId, '— pilih —') + '</select></td>' +
        '<td>' + (b.kelasId ? pillStatus(App.status(b.kelasId, 'akademik')) : '—') + '</td><td class="small" style="white-space:normal;max-width:280px">' + laporanHTML(b) + '</td></tr>').join('') + '</tbody></table></div>' +
      '<p class="small muted" style="margin:12px 0 0">Tips: isi kolom "Nama di RDM" pada Pengaturan → Data Master agar kelas & mapel tercocokkan otomatis.</p></div>';
    $$('#hasil tr[data-i]').forEach(tr => {
      const b = st.berkas[+tr.dataset.i];
      $('[data-k]', tr).onchange = (e) => { b.kelasId = e.target.value; b.hasil = null; H.ekspor(view); };
      $('[data-m]', tr).onchange = (e) => { b.mapelId = e.target.value; b.hasil = null; };
    });
    $('#bReset').onclick = () => { st.berkas = []; H.ekspor(view); };
    $('#bIsi').onclick = (e) => busy(e.currentTarget, async () => {
      const JSZip = await RDM.zipLib();
      const keluar = [];
      for (const b of st.berkas) {
        if (!b.kelasId || !b.mapelId) { b.hasil = { error: 'Pilih kelas & mapel dulu.' }; continue; }
        try {
          const j = await API.call('ekspor.data', { kelasId: b.kelasId, mapelId: b.mapelId });
          const ulang = await RDM.baca(await b.t.zip.generateAsync({ type: 'arraybuffer' }), b.t.namaFile);
          const r = await RDM.isi(ulang, j.data, (App.d.mapelById[b.mapelId] || {}).kktp);
          b.hasil = r.laporan; keluar.push(r);
        } catch (err) { b.hasil = { error: err.message }; }
      }
      if (keluar.length === 1) UI.unduh(keluar[0].berkas, keluar[0].nama);
      else if (keluar.length > 1) { const z = new JSZip(); keluar.forEach(r => z.file(r.nama, r.berkas)); UI.unduh(await z.generateAsync({ type: 'blob' }), 'Ekspor_RDM_' + UI.hariIni() + '.zip'); }
      toast(keluar.length ? keluar.length + ' berkas terisi dan diunduh. Impor ke RDM localhost lewat menu Upload Nilai.' : 'Tidak ada berkas yang berhasil diisi.', keluar.length ? 'success' : 'error', 6000);
      H.ekspor(view);
    });
  };
  function laporanHTML(b) {
    const h = b.hasil;
    if (!h) return '<span class="muted">Belum diisi</span>';
    if (h.error) return '<span style="color:#B91C1C">' + esc(h.error) + '</span>';
    return '<span class="pill p-ok">' + h.terisi + ' nilai terisi</span>' +
      (h.kosong.length ? '<div class="t2" style="color:#92400E">Kosong: ' + esc(h.kosong.slice(0, 4).join(', ')) + (h.kosong.length > 4 ? ' +' + (h.kosong.length - 4) : '') + '</div>' : '') +
      (h.tidakDikenal.length ? '<div class="t2" style="color:#B91C1C">Tidak ada di RTM: ' + esc(h.tidakDikenal.join(', ')) + '</div>' : '') +
      (h.tidakAdaDiTemplate.length ? '<div class="t2">Tidak ada di template: ' + esc(h.tidakAdaDiTemplate.join(', ')) + '</div>' : '');
  }

  /* ================= IMPOR SISWA (Excel umum / template RDM) ================= */
  /** Baris Excel dengan kolom persis seperti yang dibaca impor (urut kelas lalu nama). Semua teks agar angka 0 di depan tetap. */
  App.siswaUntukTemplate = function () {
    const kls = (s) => App.d.kelasById[s.kelasId] || {};
    return App.d.siswa.slice().sort((a, b) => (+kls(a).urut || 99) - (+kls(b).urut || 99) || String(kls(a).nama || '').localeCompare(String(kls(b).nama || '')) || String(a.nama).localeCompare(String(b.nama)))
      .map(s => ({ NIS: String(s.nis), NISN: String(s.nisn || ''), Nama: s.nama, Kelas: kls(s).nama || '', JK: s.jk || '', Jilid: s.jilid || '', 'Nama Wali': s.namaWali || '', 'HP Wali': String(s.hpWali || ''), 'Email Wali': s.emailWali || '' }));
  };
  App.imporSiswa = function () {
    let rows = [];
    modal({
      judul: 'Impor Siswa', lebar: true,
      isi: '<div class="grid g2"><label class="drop" id="dx"><input type="file" accept=".xlsx,.xls,.csv" hidden id="fx">' + ic('upload') + '<b>Excel / CSV</b><span>Kolom: NIS, NISN, Nama, Kelas, JK, Jilid, Nama Wali, HP Wali, Email Wali</span></label>' +
        '<label class="drop" id="dr"><input type="file" accept=".xlsx" multiple hidden id="fr">' + ic('file') + '<b>Template RDM</b><span>Ambil NIS, NISN, Nama, dan kelas dari template nilai RDM</span></label></div>' +
        '<a href="javascript:void 0" id="tpl" class="small">' + ic('download', 'sm') + ' ' + (App.d.siswa.length ? 'Unduh format Excel berisi ' + App.d.siswa.length + ' siswa yang sudah ada (perbaiki lalu impor ulang)' : 'Unduh contoh format Excel') + '</a><div id="pv"></div>',
      tombol: [{ label: 'Batal', val: null }, { label: ic('upload', 'sm') + 'Impor', cls: 'gold', val: 1 }],
      sebelum: async () => {
        if (!rows.length) throw new Error('Pilih berkas dulu.');
        const j = await API.call('siswa.import', { rows }, { tulis: true });
        toast(j.message, 'success', 6000); await segar('dash');
      },
      siap: (ov) => {
        const pv = $('#pv', ov);
        const tampil = () => {
          pv.innerHTML = '<div class="banner info" style="margin:0">' + ic('users') + '<div><b>' + rows.length + ' siswa</b> siap diimpor. NIS yang sudah ada akan diperbarui.</div></div><div class="tw" style="max-height:260px;overflow:auto"><table class="t"><thead><tr><th>NIS</th><th>NISN</th><th>Nama</th><th>Kelas</th><th>Wali</th></tr></thead><tbody>' +
            rows.slice(0, 200).map(r => '<tr><td>' + esc(r.nis) + '</td><td>' + esc(r.nisn) + '</td><td>' + esc(r.nama) + '</td><td>' + esc(r.kelasNama || '') + (r.kelasNama && !App.d.kelas.some(k => RDM.norm(k.nama) === RDM.norm(r.kelasNama) || RDM.norm(k.namaRdm) === RDM.norm(r.kelasNama)) ? ' <span class="pill p-warn">kelas belum ada</span>' : '') + '</td><td>' + esc(r.namaWali || '') + '</td></tr>').join('') + '</tbody></table></div>';
        };
        $('#fx', ov).onchange = async (e) => {
          const f = e.target.files[0]; if (!f) return;
          try {
            await UI.muatSkrip(XLSX_URL);
            const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', raw: false });
            const data = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false });
            const ambil = (o, ...nm) => { const k = Object.keys(o).find(x => nm.some(n => RDM.norm(x) === RDM.norm(n))); return k ? String(o[k]).trim() : ''; };
            rows = data.map(o => ({ nis: ambil(o, 'nis'), nisn: ambil(o, 'nisn'), nama: ambil(o, 'nama', 'nama siswa', 'nama lengkap'), kelasNama: ambil(o, 'kelas', 'rombel'), jk: ambil(o, 'jk', 'jenis kelamin', 'l/p'), jilid: ambil(o, 'jilid'), namaWali: ambil(o, 'nama wali', 'wali', 'nama orang tua'), hpWali: ambil(o, 'hp wali', 'no hp', 'hp', 'whatsapp', 'no wa'), emailWali: ambil(o, 'email wali', 'email') })).filter(r => r.nis && r.nama);
            if (!rows.length) toast('Tidak ada baris dengan kolom NIS dan Nama.', 'error');
            tampil();
          } catch (err) { toast(err.message, 'error'); }
        };
        $('#fr', ov).onchange = async (e) => {
          rows = [];
          for (const f of Array.from(e.target.files)) {
            try { const t = await RDM.baca(f, f.name); t.siswa.forEach(s => { if (!rows.some(r => r.nis === s.nis)) rows.push({ nis: s.nis, nisn: s.nisn, nama: s.nama, kelasNama: t.kelasRdm }); }); } catch (err) { toast(err.message, 'error'); }
          }
          tampil();
        };
        $('#tpl', ov).onclick = async () => {
          await UI.muatSkrip(XLSX_URL);
          const wb = XLSX.utils.book_new();
          const ada = App.siswaUntukTemplate();
          const ws = XLSX.utils.json_to_sheet(ada.length ? ada : [{ NIS: '211103', NISN: '0159043516', Nama: 'ACHMAD HARIS', Kelas: 'VI.A', JK: 'L', Jilid: '1-2', 'Nama Wali': 'Bpk. Haris', 'HP Wali': '081234567890', 'Email Wali': 'wali@contoh.com' }]);
          ws['!cols'] = [10, 13, 30, 8, 5, 6, 24, 15, 26].map(w => ({ wch: w }));
          XLSX.utils.book_append_sheet(wb, ws, 'Siswa');
          XLSX.writeFile(wb, ada.length ? 'Data_Siswa_RTM_' + UI.hariIni() + '.xlsx' : 'Format_Impor_Siswa_RTM.xlsx');
        };
      }
    });
  };

  /* ================= PENGATURAN ================= */
  const TAB = [['identitas', 'Identitas Madrasah', 'bank'], ['master', 'Data Master', 'cap'], ['materi', 'Materi Hafalan', 'book'], ['kelompok', 'Kelompok Tes', 'badge'], ['pengguna', 'Pengguna', 'users'], ['token', 'Token Wali', 'key'], ['notif', 'Notifikasi', 'mail'], ['log', 'Log Aktivitas', 'clock']];
  H.pengaturan = function (view, p) {
    const tab = TAB.some(t => t[0] === p[0]) ? p[0] : 'identitas';
    App.judul(TAB.find(t => t[0] === tab)[1], 'Pengaturan');
    view.innerHTML = '<div class="tabs">' + TAB.map(t => '<a href="#/pengaturan/' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] + '</a>').join('') + '</div><div id="pg"></div>';
    P[tab]($('#pg'), p.slice(1));
  };
  const P = {};

  /* --- Identitas --- */
  P.identitas = function (el) {
    const s = Object.assign({}, App.d.pengaturan);
    const F = (k, lbl, attr) => '<div class="field"><label for="i' + k + '">' + lbl + '</label><input class="inp" id="i' + k + '" data-k="' + k + '" value="' + esc(s[k] || '') + '" ' + (attr || '') + '></div>';
    el.innerHTML = '<div class="pagehead"><div><h1>Identitas Madrasah</h1><p>Tampil pada kop rapor dan halaman masuk.</p></div></div><div class="grid g-2-1"><div class="card"><h3 style="margin-bottom:14px">' + ic('bank', 'sm') + ' Data Pokok Madrasah</h3><div class="grid g2">' +
      '<div class="field" style="grid-column:1/-1"><label>Logo madrasah</label><div class="row"><div class="lg" id="lgPrev" style="width:72px;height:72px;border-radius:14px;background:#F3F7FA;display:grid;place-items:center;overflow:hidden">' + (s.LOGO ? '<img src="' + esc(s.LOGO) + '" style="width:100%;height:100%;object-fit:contain">' : ic('cap')) + '</div><label class="drop" style="flex:1;padding:16px"><input type="file" accept="image/*" hidden id="fLogo"><b>Klik untuk unggah logo baru</b><span class="small">PNG/JPG, otomatis diperkecil (disarankan rasio 1:1)</span></label>' + (s.LOGO ? '<button class="btn ghost sm" id="bHapusLogo">Hapus</button>' : '') + '</div></div>' +
      F('NAMA_YAYASAN', 'Nama yayasan / baris atas kop') + F('SINGKATAN', 'Nama singkat aplikasi') + '<div style="grid-column:1/-1">' + F('NAMA_MADRASAH', 'Nama madrasah') + '</div><div style="grid-column:1/-1">' + F('ALAMAT', 'Alamat lengkap') + '</div>' +
      F('NSM', 'NSM', 'inputmode="numeric"') + F('NPSN', 'NPSN', 'inputmode="numeric"') + F('KEPALA', 'Nama kepala madrasah') + F('NIP_KEPALA', 'NIP kepala (opsional)') + F('TEMPAT_TTD', 'Tempat penandatanganan') + F('TANGGAL_RAPOR', 'Tanggal rapor', 'type="date"') +
      '<div class="field"><label>Tahun ajaran</label><input class="inp" data-k="TAHUN_AJARAN" value="' + esc(s.TAHUN_AJARAN) + '" placeholder="2025/2026"></div><div class="field"><label>Semester aktif</label><select class="inp" data-k="SEMESTER">' + opsi([{ v: 'Ganjil', l: 'Ganjil' }, { v: 'Genap', l: 'Genap' }], s.SEMESTER) + '</select></div>' +
      '<div style="grid-column:1/-1">' + F('APP_URL', 'Alamat aplikasi (untuk tautan di email/WA)', 'placeholder="https://rtm.domain-anda.sch.id/"') + '</div>' +
      '<div class="field" style="grid-column:1/-1"><label>Template pesan rapor (email & WhatsApp)</label><textarea class="inp" data-k="PESAN_RAPOR">' + esc(s.PESAN_RAPOR || '') + '</textarea><span class="hint">Penanda: {wali} {nama} {kelas} {nis} {jenis} {sem} {link} {madrasah}</span></div>' +
      '<div class="field"><label>Email otomatis ke wali murid</label><select class="inp" data-k="NOTIF_EMAIL_AKTIF">' + opsi([{ v: 'ya', l: 'Aktif' }, { v: 'tidak', l: 'Nonaktif' }], s.NOTIF_EMAIL_AKTIF) + '</select></div></div>' +
      '<div class="banner warn" style="margin-top:14px">' + ic('warn') + '<div>Mengganti <b>tahun ajaran / semester</b> memulai lembar nilai baru. Data semester lama tetap tersimpan.</div></div></div>' +
      '<div class="card" style="align-self:start;position:sticky;top:80px;overflow:hidden"><div class="row between" style="margin-bottom:12px"><h3>' + ic('eye', 'sm') + ' Pratinjau Kop</h3><span class="pill p-mint">Langsung</span></div><div style="height:300px;overflow:hidden;border-radius:10px;background:#E9EDF1"><div style="zoom:.5" id="kop"></div></div></div></div>' +
      '<div class="stickybar"><span class="sp"></span><button class="btn" id="bBatal">Batal</button><button class="btn gold" id="bSimpan">' + ic('save', 'sm') + 'Simpan</button></div>';
    const pratinjau = () => { $('#kop').innerHTML = Rapor.halaman({ nama: 'NAMA SISWA', kelas: 'VI.A', jilid: '1-2', penguji: ['Guru Penguji'], materi: [{ nama: 'Bacaan Sholat', butir: [{ no: 1, nama: 'Niat Wudlu', s: 'H' }, { no: 2, nama: 'Doa Sesudah Wudlu', s: 'H' }, { no: 3, nama: 'Niat Sholat Dhuhur', s: '' }], hafal: 2, total: 3, predikat: 'Lancar' }] }, s, '', false).replace('min-height', 'x'); };
    $$('[data-k]', el).forEach(i => i.oninput = () => { s[i.dataset.k] = i.value; pratinjau(); });
    pratinjau();
    $('#fLogo').onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { s.LOGO = await kecilkanGambar(f, 220); $('#lgPrev').innerHTML = '<img src="' + s.LOGO + '" style="width:100%;height:100%;object-fit:contain">'; pratinjau(); toast('Logo siap — klik Simpan.', 'info'); } catch (err) { toast(err.message, 'error'); }
    };
    if ($('#bHapusLogo')) $('#bHapusLogo').onclick = () => { s.LOGO = ''; $('#lgPrev').innerHTML = ic('cap'); pratinjau(); };
    $('#bBatal').onclick = () => P.identitas(el);
    $('#bSimpan').onclick = (e) => busy(e.currentTarget, async () => {
      const kunci = ['NAMA_YAYASAN', 'SINGKATAN', 'NAMA_MADRASAH', 'ALAMAT', 'NSM', 'NPSN', 'KEPALA', 'NIP_KEPALA', 'TEMPAT_TTD', 'TANGGAL_RAPOR', 'TAHUN_AJARAN', 'SEMESTER', 'APP_URL', 'PESAN_RAPOR', 'NOTIF_EMAIL_AKTIF', 'LOGO'];
      const nilai = {}; kunci.forEach(k => nilai[k] = s[k] || '');
      if (!/^\d{4}\/\d{4}$/.test(nilai.TAHUN_AJARAN)) { toast('Format tahun ajaran: 2025/2026', 'error'); return; }
      try { const j = await API.call('setting.save', { nilai }, { tulis: true }); toast(j.message); if (nilai.LOGO) API.Store.set('logo', nilai.LOGO); else API.Store.del('logo'); API.Store.bersihLama(); await App.segarkanBoot(true); } catch (err) { toast(err.message, 'error'); }
    });
  };
  /** Perkecil logo dengan tetap menjaga transparansi (PNG/WebP, tidak pernah JPEG).
   *  Latar putih polos yang menyambung ke tepi gambar dibuang otomatis; putih di dalam logo tetap. */
  function kecilkanGambar(file, maks) {
    return new Promise((ok, no) => {
      const img = new Image(), r = new FileReader();
      r.onload = () => { img.src = r.result; };
      img.onload = () => {
        for (const ukuran of [maks, 180, 150, 120]) {
          const k = Math.min(1, ukuran / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
          const g = c.getContext('2d');
          g.drawImage(img, 0, 0, c.width, c.height);
          const d = g.getImageData(0, 0, c.width, c.height);
          if (UI.hapusLatarPutih(d.data, c.width, c.height)) g.putImageData(d, 0, 0);
          for (const out of [c.toDataURL('image/png'), c.toDataURL('image/webp', 0.92)]) {
            if (out.indexOf('data:image/') === 0 && out.length <= 47000) return ok(out);
          }
        }
        no(new Error('Logo terlalu rumit. Gunakan gambar yang lebih sederhana.'));
      };
      img.onerror = () => no(new Error('Berkas bukan gambar.'));
      r.readAsDataURL(file);
    });
  }
  /* --- Data master: kelas, mapel, penugasan, bobot --- */
  P.master = function (el, p) {
    const sub = p[0] || S.masterSub || 'kelas'; S.masterSub = sub;
    const guru = App.d.pengguna.filter(u => String(u.aktif) !== 'tidak');
    el.innerHTML = '<div class="pagehead"><div><h1>Data Master</h1><p>Kelas, mata pelajaran, penugasan guru pengampu, dan bobot nilai.</p></div></div><div class="seg" style="margin-bottom:16px">' + [['kelas', 'Kelas'], ['mapel', 'Mapel'], ['penugasan', 'Penugasan Guru'], ['bobot', 'Bobot Nilai']].map(t => '<button data-s="' + t[0] + '" class="' + (sub === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div><div id="ms"></div>';
    $$('[data-s]', el).forEach(b => b.onclick = () => P.master(el, [b.dataset.s]));
    const ms = $('#ms');
    if (sub === 'kelas') {
      ms.innerHTML = '<div class="card"><div class="card-h"><h3>' + App.d.kelas.length + ' Kelas</h3><button class="btn gold" id="bAdd">' + ic('plus', 'sm') + 'Tambah Kelas</button></div><div id="tb"></div></div>';
      Tabel($('#tb'), { kolom: [{ k: 'nama', label: 'Kelas', r: k => '<b>' + esc(k.nama) + '</b>' }, { k: 'tingkat', label: 'Tingkat', cls: 'c' }, { k: 'waliId', label: 'Wali Kelas', r: k => esc(App.namaUser(k.waliId)) }, { k: 'namaRdm', label: 'Nama di RDM', r: k => esc(k.namaRdm || '—') }, { k: 'n', label: 'Siswa', cls: 'c num', urut: k => App.siswaKelas(k.id).length, r: k => App.siswaKelas(k.id).length }, { k: 'a', label: '', sort: false, r: k => '<div class="acts"><button class="btn ghost ic sm" data-e="' + esc(k.id) + '">' + ic('edit', 'sm') + '</button></div>' }],
        kosong: UI.kosong('Belum ada kelas', ''), setelah: (t) => $$('[data-e]', t).forEach(b => b.onclick = () => form(App.d.kelasById[b.dataset.e])) }).data(App.d.kelas);
      const form = (k) => modal({ judul: k ? 'Ubah Kelas' : 'Tambah Kelas', isi: '<div class="grid g2"><div class="field"><label>Nama kelas</label><input class="inp" id="n" value="' + esc(k ? k.nama : '') + '" placeholder="VI.A"></div><div class="field"><label>Tingkat</label><select class="inp" id="t">' + opsi([1, 2, 3, 4, 5, 6].map(x => ({ v: x, l: 'Kelas ' + x })), k ? k.tingkat : 1) + '</select></div><div class="field"><label>Wali kelas</label><select class="inp" id="w">' + opsi(guru.map(u => ({ v: u.id, l: u.nama })), k ? k.waliId : '', '— belum ada —') + '</select></div><div class="field"><label>Nama di RDM</label><input class="inp" id="r" value="' + esc(k ? k.namaRdm : '') + '" placeholder="sama persis dengan RDM, mis. VI.A"></div><div class="field"><label>Urutan</label><input class="inp" id="u" value="' + esc(k ? k.urut : '') + '" inputmode="numeric"></div></div>',
        tombol: (k ? [{ label: ic('trash', 'sm') + 'Hapus', cls: 'danger-out', val: 'del' }] : []).concat([{ label: 'Batal', val: null }, { label: 'Simpan', cls: 'gold', val: 1 }]),
        sebelum: async (v, ov) => {
          if (v === 'del') { if (!(await UI.konfirmasi('Hapus kelas ' + esc(k.nama) + '?', 'Kelas hanya bisa dihapus bila tidak berisi siswa aktif.', 'Hapus', 'danger'))) return false; const j = await API.call('master.delete', { entitas: 'kelas', ids: [k.id] }, { tulis: true }); toast(j.message); }
          else { const j = await API.call('master.save', { entitas: 'kelas', row: { id: k ? k.id : '', nama: $('#n', ov).value, tingkat: $('#t', ov).value, waliId: $('#w', ov).value, namaRdm: $('#r', ov).value || $('#n', ov).value, urut: $('#u', ov).value } }, { tulis: true }); toast(j.message); }
          await segar(); P.master(el, ['kelas']);
        } });
      $('#bAdd').onclick = () => form(null);
    } else if (sub === 'mapel') {
      ms.innerHTML = '<div class="card"><div class="card-h"><h3>' + App.d.mapel.length + ' Mata Pelajaran</h3><button class="btn gold" id="bAdd">' + ic('plus', 'sm') + 'Tambah Mapel</button></div><div id="tb"></div></div>';
      Tabel($('#tb'), { kolom: [{ k: 'urut', label: 'No', cls: 'c num', urut: m => +m.urut || 0 }, { k: 'nama', label: 'Mapel', r: m => '<b>' + esc(m.nama) + '</b>' }, { k: 'kelompok', label: 'Kelompok' }, { k: 'kktp', label: 'KKTP', cls: 'c num' }, { k: 'namaRdm', label: 'Nama di RDM' }, { k: 'a', label: '', sort: false, r: m => '<div class="acts"><button class="btn ghost ic sm" data-e="' + esc(m.id) + '">' + ic('edit', 'sm') + '</button></div>' }],
        sort: 'urut', per: 50, setelah: (t) => $$('[data-e]', t).forEach(b => b.onclick = () => form(App.d.mapelById[b.dataset.e])) }).data(App.d.mapel);
      const form = (m) => modal({ judul: m ? 'Ubah Mapel' : 'Tambah Mapel', isi: '<div class="grid g2"><div class="field" style="grid-column:1/-1"><label>Nama mapel</label><input class="inp" id="n" value="' + esc(m ? m.nama : '') + '"></div><div class="field"><label>Kelompok</label><input class="inp" id="k" value="' + esc(m ? m.kelompok : '') + '"></div><div class="field"><label>KKTP bawaan</label><input class="inp" id="kk" value="' + esc(m ? m.kktp : '75') + '" inputmode="numeric"></div><div class="field"><label>Nama di RDM</label><input class="inp" id="r" value="' + esc(m ? m.namaRdm : '') + '" placeholder="persis seperti di template RDM"></div><div class="field"><label>Urutan</label><input class="inp" id="u" value="' + esc(m ? m.urut : '') + '" inputmode="numeric"></div></div>',
        tombol: (m ? [{ label: ic('trash', 'sm') + 'Hapus', cls: 'danger-out', val: 'del' }] : []).concat([{ label: 'Batal', val: null }, { label: 'Simpan', cls: 'gold', val: 1 }]),
        sebelum: async (v, ov) => {
          if (v === 'del') { if (!(await UI.konfirmasi('Hapus mapel?', 'Nilai yang sudah ada untuk mapel ini tidak ikut terhapus, tetapi tidak akan tampil.', 'Hapus', 'danger'))) return false; await API.call('master.delete', { entitas: 'mapel', ids: [m.id] }, { tulis: true }); }
          else await API.call('master.save', { entitas: 'mapel', row: { id: m ? m.id : '', nama: $('#n', ov).value, kelompok: $('#k', ov).value, kktp: $('#kk', ov).value, namaRdm: $('#r', ov).value || $('#n', ov).value, urut: $('#u', ov).value } }, { tulis: true });
          toast('Tersimpan'); await segar(); P.master(el, ['mapel']);
        } });
      $('#bAdd').onclick = () => form(null);
    } else if (sub === 'penugasan') {
      const f = S.pen = S.pen || { kelas: (App.d.kelas[0] || {}).id || '' };
      ms.innerHTML = '<div class="card"><div class="card-h"><div class="row"><h3>Guru Pengampu</h3><select class="inp" id="pk" style="width:auto">' + opsi(App.d.kelas.map(k => ({ v: k.id, l: 'Kelas ' + k.nama })), f.kelas) + '</select></div><button class="btn out" id="bSalin">' + ic('copy', 'sm') + 'Salin dari kelas lain</button></div>' +
        '<p class="small muted" style="margin-top:-6px">Pilih guru untuk setiap mapel di kelas ini. Kosongkan bila mapel tidak diajarkan.</p><div class="tw"><table class="t"><thead><tr><th>Mapel</th><th>Guru pengampu</th></tr></thead><tbody>' +
        App.d.mapel.map(m => { const pg = App.d.penugasan.find(x => x.kelasId === f.kelas && x.mapelId === m.id); return '<tr><td>' + esc(m.nama) + '</td><td><select class="inp" data-m="' + esc(m.id) + '" data-id="' + esc(pg ? pg.id : '') + '" style="height:36px;max-width:320px">' + opsi(guru.map(u => ({ v: u.id, l: u.nama })), pg ? pg.guruId : '', '— tidak diajarkan —') + '</select></td></tr>'; }).join('') + '</tbody></table></div>' +
        '<div class="stickybar"><span class="sp"></span><button class="btn gold" id="bSimpan">' + ic('save', 'sm') + 'Simpan Penugasan</button></div></div>';
      $('#pk').onchange = (e) => { f.kelas = e.target.value; P.master(el, ['penugasan']); };
      $('#bSalin').onclick = async () => {
        const dari = await modal({ judul: 'Salin penugasan', isi: '<div class="field"><label>Salin dari kelas</label><select class="inp" id="dk">' + opsi(App.d.kelas.filter(k => k.id !== f.kelas).map(k => ({ v: k.id, l: k.nama }))) + '</select></div>', tombol: [{ label: 'Batal', val: null }, { label: 'Salin', cls: 'pri', val: 'ok' }], sebelum: (v, ov) => { S.salinDari = $('#dk', ov).value; } });
        if (!dari) return;
        $$('[data-m]', ms).forEach(sel => { const pg = App.d.penugasan.find(x => x.kelasId === S.salinDari && x.mapelId === sel.dataset.m); sel.value = pg ? pg.guruId : ''; });
        toast('Disalin. Periksa lalu Simpan.', 'info');
      };
      $('#bSimpan').onclick = (e) => busy(e.currentTarget, async () => {
        const simpan = [], hapus = [];
        $$('[data-m]', ms).forEach(sel => { if (sel.value) simpan.push({ id: sel.dataset.id, guruId: sel.value, kelasId: f.kelas, mapelId: sel.dataset.m }); else if (sel.dataset.id) hapus.push(sel.dataset.id); });
        try {
          if (simpan.length) await API.call('master.save', { entitas: 'penugasan', rows: simpan }, { tulis: true });
          if (hapus.length) await API.call('master.delete', { entitas: 'penugasan', ids: hapus }, { tulis: true });
          toast('Penugasan tersimpan.'); await segar('dash'); P.master(el, ['penugasan']);
        } catch (err) { toast(err.message, 'error'); }
      });
    } else {
      const s = App.d.pengaturan;
      ms.innerHTML = '<div class="card" style="max-width:560px"><h3>Bobot Nilai Akhir (perkiraan)</h3><p class="small muted">Dipakai RTM untuk menampilkan nilai akhir sementara. Nilai rapor resmi tetap dihitung RDM.</p><div class="grid g2"><div class="field"><label>Rata-rata Sumatif (%)</label><input class="inp" id="bs" value="' + esc(s.BOBOT_SUMATIF) + '" inputmode="numeric"></div><div class="field"><label>SAS (%)</label><input class="inp" id="ba" value="' + esc(s.BOBOT_SAS) + '" inputmode="numeric"></div></div><div class="row" style="margin-top:12px"><span id="tot"></span><span class="sp"></span><button class="btn gold" id="bSimpan">Simpan</button></div></div>';
      const tot = () => { const t = (+$('#bs').value || 0) + (+$('#ba').value || 0); $('#tot').innerHTML = '<span class="pill ' + (t === 100 ? 'p-ok' : 'p-warn') + '">Total ' + t + '%</span>'; return t; };
      $('#bs').oninput = tot; $('#ba').oninput = tot; tot();
      $('#bSimpan').onclick = (e) => busy(e.currentTarget, async () => { if (tot() !== 100) { toast('Total bobot harus 100%.', 'error'); return; } try { await API.call('setting.save', { nilai: { BOBOT_SUMATIF: $('#bs').value, BOBOT_SAS: $('#ba').value } }, { tulis: true }); toast('Bobot tersimpan.'); API.Store.bersihLama(); await segar(); } catch (err) { toast(err.message, 'error'); } });
    }
  };

  /** Baris hasil tempel → butir, dengan ID lama dipertahankan agar progres/nilai siswa tidak hilang:
   *  1) nama sama persis → ID butir itu; 2) sisanya → ID butir lama di posisi yang sama (dianggap perbaikan ketik). */
  function cocokkanButir(lama, baris) {
    const norm = (t) => String(t).toLowerCase().replace(/\s+/g, ' ').trim();
    const pakai = {}, hasil = baris.map(n => ({ nama: n }));
    hasil.forEach(b => { const x = lama.find(l => l.id && !pakai[l.id] && norm(l.nama) === norm(b.nama)); if (x) { b.id = x.id; pakai[x.id] = 1; } });
    hasil.forEach((b, i) => { const x = lama[i]; if (!b.id && x && x.id && !pakai[x.id]) { b.id = x.id; pakai[x.id] = 1; } });
    return hasil;
  }
  App._cocokkanButir = cocokkanButir;

  /* --- Materi hafalan --- */
  P.materi = function (el) {
    const f = S.materi = S.materi || { id: (App.d.materi[0] || {}).id || '' };
    let m = App.d.materiById[f.id] || null;
    let draf = m ? { id: m.id, nama: m.nama, jilid: m.jilid, kelas: String(m.kelas).split(',').map(x => x.trim()), urut: m.urut, butir: (App.d.butirByMateri[m.id] || []).map(b => ({ id: b.id, nama: b.nama })) } : { id: '', nama: '', jilid: '1', kelas: [], urut: '', butir: [] };
    el.innerHTML = '<div class="pagehead"><div><h1>Pengaturan Materi Hafalan</h1><p>Kelola daftar materi, kategori jilid, target kelas, dan urutan butir penilaian.</p></div></div><div class="grid g-side"><div class="card" style="align-self:start"><button class="btn gold block" id="bBaru">' + ic('plus', 'sm') + 'Tambah Materi</button><p class="small muted" style="margin:14px 0 8px">Daftar materi (' + App.d.materi.length + ')<span class="hide-m"> · seret untuk mengubah urutan</span></p><div class="side-list" id="ml">' +
      App.d.materi.map((x, i) => '<a class="sel-card ' + (x.id === f.id ? 'on' : '') + '" data-id="' + esc(x.id) + '" data-mi="' + i + '" draggable="true" href="javascript:void 0" style="color:inherit"><div class="row between"><span class="row" style="gap:6px;flex-wrap:nowrap;min-width:0"><span style="cursor:grab;color:#9AA3A8;display:inline-flex">' + ic('grip', 'sm') + '</span><b>' + esc(x.nama) + '</b></span><span class="pill ' + (x.jilid === '2' ? 'p-cream' : 'p-mint') + '">Jilid ' + esc(x.jilid) + '</span></div><span class="t2">' + (App.d.butirByMateri[x.id] || []).length + ' butir · Kelas ' + esc(x.kelas) + '</span></a>').join('') + '</div></div><div class="card" id="ed"></div></div>';
    $$('[data-id]', el).forEach(a => a.onclick = () => { f.id = a.dataset.id; P.materi(el); });
    // Seret materi → urutan baru tampil seketika, disimpan di latar (hanya kolom urut yang diubah)
    let dariM = null;
    $$('#ml [data-mi]', el).forEach(a => {
      a.ondragstart = (e) => { dariM = +a.dataset.mi; a.style.opacity = .4; try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', a.dataset.id); } catch (x) { } };
      a.ondragover = (e) => e.preventDefault();
      a.ondragend = () => { a.style.opacity = 1; };
      a.ondrop = async (e) => {
        e.preventDefault(); const ke = +a.dataset.mi;
        if (dariM === null || dariM === ke) return;
        const lama = App.d.materi.slice(), urutLama = lama.map(x => x.urut);
        const [x] = App.d.materi.splice(dariM, 1); App.d.materi.splice(ke, 0, x);
        const rows = App.d.materi.map((mm, i) => ({ id: mm.id, urut: i + 1 }));
        App.d.materi.forEach((mm, i) => { mm.urut = String(i + 1); });
        P.materi(el);
        try { await API.call('master.save', { entitas: 'urutMateri', rows }, { tulis: true }); toast('Urutan materi tersimpan.'); await segar(); }
        catch (err) { lama.forEach((mm, i) => { mm.urut = urutLama[i]; }); App.d.materi = lama; App.setBoot(App.d); P.materi(el); toast(err.message, 'error'); }
      };
    });
    $('#bBaru').onclick = () => { f.id = ''; draf = { id: '', nama: '', jilid: '1', kelas: [], urut: String(App.d.materi.length + 1), butir: [{ nama: '' }] }; editor(); };
    function editor() {
      const ed = $('#ed');
      ed.innerHTML = '<div class="field"><label>Nama materi</label><input class="inp" id="mn" value="' + esc(draf.nama) + '" placeholder="mis. Bacaan Sholat"></div>' +
        '<div class="grid g2" style="margin:14px 0"><div class="field"><span class="lbl-f">Kategori</span><div class="row"><label class="chk"><input type="radio" name="j" value="1" ' + (draf.jilid !== '2' ? 'checked' : '') + '> Jilid 1</label><label class="chk"><input type="radio" name="j" value="2" ' + (draf.jilid === '2' ? 'checked' : '') + '> Jilid 2</label></div></div>' +
        '<div class="field"><span class="lbl-f">Berlaku untuk kelas</span><div class="row">' + [1, 2, 3, 4, 5, 6].map(k => '<label class="chk"><input type="checkbox" data-kl="' + k + '" ' + (draf.kelas.indexOf(String(k)) > -1 ? 'checked' : '') + '> ' + k + '</label>').join('') + '</div></div></div>' +
        '<div class="row between" style="margin-bottom:8px"><h3>Daftar Butir Hafalan <span class="muted small">(' + draf.butir.length + ')</span></h3><div class="row"><button class="btn ghost sm" id="bMassal">' + ic('list', 'sm') + 'Tempel daftar</button><span class="small muted hide-m">Seret ikon untuk mengubah urutan</span></div></div>' +
        '<div class="tw" style="max-height:52vh;overflow:auto;border:1px solid var(--line)"><table class="t"><thead><tr><th style="width:36px"></th><th style="width:50px">No</th><th>Nama butir</th><th style="width:60px"></th></tr></thead><tbody id="bl">' +
        draf.butir.map((b, i) => '<tr draggable="true" data-i="' + i + '"><td style="cursor:grab;color:#9AA3A8">' + ic('grip', 'sm') + '</td><td class="num">' + (i + 1) + '</td><td><input class="txt" data-b="' + i + '" value="' + esc(b.nama) + '"></td><td><button class="btn ghost ic sm" data-del="' + i + '" aria-label="Hapus butir">' + ic('trash', 'sm') + '</button></td></tr>').join('') + '</tbody></table></div>' +
        '<div class="row" style="margin-top:14px"><button class="btn out" id="bAddB">' + ic('plus', 'sm') + 'Tambah Butir</button><span class="sp"></span>' + (draf.id ? '<button class="btn danger-out" id="bHapus">' + ic('trash', 'sm') + 'Hapus materi</button>' : '') + '<button class="btn gold" id="bSimpan">' + ic('save', 'sm') + 'Simpan</button></div>';
      const baca = () => { draf.nama = $('#mn').value; draf.jilid = ($('input[name=j]:checked', ed) || {}).value || '1'; draf.kelas = $$('[data-kl]', ed).filter(c => c.checked).map(c => c.dataset.kl); $$('[data-b]', ed).forEach(i => draf.butir[+i.dataset.b].nama = i.value); };
      $('#bAddB').onclick = () => { baca(); draf.butir.push({ nama: '' }); editor(); const x = $$('[data-b]', ed).pop(); x.focus(); };
      $$('[data-del]', ed).forEach(b => b.onclick = () => { baca(); draf.butir.splice(+b.dataset.del, 1); editor(); });
      let dari = null;
      $$('#bl tr', ed).forEach(tr => {
        tr.ondragstart = () => { baca(); dari = +tr.dataset.i; tr.style.opacity = .4; };
        tr.ondragover = (e) => e.preventDefault();
        tr.ondrop = (e) => { e.preventDefault(); const ke = +tr.dataset.i; if (dari === null || dari === ke) return; const [x] = draf.butir.splice(dari, 1); draf.butir.splice(ke, 0, x); editor(); };
        tr.ondragend = () => { tr.style.opacity = 1; };
      });
      $('#bMassal').onclick = async () => {
        let teks = '';
        baca();
        const ada = draf.butir.filter(b => b.nama.trim());
        const ok = await modal({ judul: 'Tempel daftar butir', isi: '<p class="small muted" style="margin:0">Satu butir per baris (bisa disalin dari Word/Excel). ' + (ada.length ? 'Kolom sudah berisi <b>' + ada.length + ' butir yang ada</b> — perbaiki, tambah, atau hapus barisnya lalu klik Pakai.' : 'Tempel daftar butir di bawah.') + '</p><textarea class="inp" id="tx" style="min-height:280px">' + esc(ada.map(b => b.nama).join('\n')) + '</textarea>', tombol: [{ label: 'Batal', val: null }, { label: 'Pakai daftar ini', cls: 'pri', val: 1 }], sebelum: (v, ov) => { teks = $('#tx', ov).value; } });
        if (!ok) return;
        draf.butir = cocokkanButir(ada, teks.split(/\r?\n/).map(s => s.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean)); editor();
      };
      if ($('#bHapus')) $('#bHapus').onclick = async () => {
        if (!(await UI.konfirmasi('Hapus materi ' + esc(draf.nama) + '?', 'Semua butir materi ini ikut terhapus. Nilai yang sudah tersimpan tidak akan tampil lagi.', 'Hapus', 'danger'))) return;
        try { await API.call('master.delete', { entitas: 'materi', ids: [draf.id] }, { tulis: true }); toast('Materi dihapus.'); f.id = ''; await segar(); P.materi(el); } catch (err) { toast(err.message, 'error'); }
      };
      $('#bSimpan').onclick = (e) => busy(e.currentTarget, async () => {
        baca();
        if (!draf.nama.trim()) { toast('Nama materi wajib diisi.', 'error'); return; }
        if (!draf.kelas.length) { toast('Pilih minimal satu kelas.', 'error'); return; }
        try {
          const j = await API.call('master.save', { entitas: 'materi', row: { id: draf.id, nama: draf.nama, jilid: draf.jilid, kelas: draf.kelas.join(','), urut: draf.urut }, butir: draf.butir }, { tulis: true });
          f.id = j.data[0].id; toast('Materi tersimpan.'); await segar(); P.materi(el);
        } catch (err) { toast(err.message, 'error'); }
      });
    }
    editor();
  };

  /* --- Kelompok tes --- */
  P.kelompok = function (el) {
    const guru = App.d.pengguna.filter(u => String(u.aktif) !== 'tidak');
    el.innerHTML = '<div class="pagehead"><div><h1>Kelompok Tes</h1><p>Tunjuk guru penguji per kelas atau kelompok siswa — untuk semua hafalan atau satu materi (' + esc(App.d.sem) + ').</p></div><button class="btn gold" id="bAdd">' + ic('plus', 'sm') + 'Buat Kelompok</button></div>' +
      (App.d.kelompok.length ? '<div class="grid g3">' + App.d.kelompok.map(g => { const kls = String(g.kelas || '').split(',').filter(String).map(k => (App.d.kelasById[k] || {}).nama).filter(Boolean); return '<div class="card"><div class="row between"><h3>' + esc(g.nama) + '</h3><button class="btn ghost ic sm" data-e="' + esc(g.id) + '" aria-label="Ubah kelompok">' + ic('edit', 'sm') + '</button></div><div class="chips" style="margin:8px 0"><span class="pill ' + (g.materiId ? 'p-mint' : 'p-gold') + '">' + esc(App.labelMateriKelompok(g)) + '</span>' + (kls.length ? '<span class="pill p-lock">Kelas ' + esc(kls.join(', ')) + '</span>' : '') + '<span class="pill p-draf">' + App.anggotaKelompok(g).length + ' siswa</span></div><div class="row small"><span class="avs">' + esc(inisial(App.namaUser(g.pengujiId))) + '</span>' + esc(App.namaUser(g.pengujiId)) + '</div>' + (g.tanggal ? '<div class="t2" style="margin-top:6px">' + ic('cal', 'sm') + ' ' + esc(UI.tglPanjang(g.tanggal)) + '</div>' : '') + '</div>'; }).join('') + '</div>'
        : '<div class="card">' + UI.kosong('Belum ada kelompok tes', 'Contoh: "Ujian Hafalan Kelas 4A" — semua hafalan siswa kelas 4A, penguji Ustadz Ahmad.', '', 'badge') + '</div>');
    $('#bAdd').onclick = () => form(null);
    $$('[data-e]', el).forEach(b => b.onclick = () => form(App.d.kelompokById[b.dataset.e]));
    function form(g) {
      const pisah = (x) => String(x || '').split(',').filter(String);
      const kelas = {}, kec = {}, extra = {};
      if (g) { pisah(g.kelas).forEach(k => kelas[k] = 1); pisah(g.kecuali).forEach(n => kec[n] = 1); pisah(g.siswa).forEach(n => extra[n] = 1); }
      const masuk = (s) => kelas[s.kelasId] ? !kec[s.nis] : !!extra[s.nis];
      let fk = '';
      modal({
        judul: g ? 'Ubah Kelompok Tes' : 'Buat Kelompok Tes', lebar: true,
        isi: '<div class="grid g2"><div class="field"><label for="gn">Nama kelompok</label><input class="inp" id="gn" value="' + esc(g ? g.nama : '') + '" placeholder="Ujian Hafalan Kelas 4A"></div><div class="field"><label for="gt">Tanggal tes</label><input class="inp" type="date" id="gt" value="' + esc(g ? g.tanggal : '') + '"></div>' +
          '<div class="field"><label for="gm">Materi yang diuji</label><select class="inp" id="gm"><option value="">Semua hafalan siswa (disarankan)</option>' + App.d.materi.map(m => '<option value="' + esc(m.id) + '"' + (g && g.materiId === m.id ? ' selected' : '') + '>Hanya: ' + esc(m.nama) + ' (Jilid ' + esc(m.jilid) + ', kls ' + esc(m.kelas) + ')</option>').join('') + '</select><small class="muted">Semua hafalan = setiap siswa diuji seluruh materi sesuai kelas & jilidnya.</small></div>' +
          '<div class="field"><label for="gp">Guru penguji</label><select class="inp" id="gp">' + opsi(guru.map(u => ({ v: u.id, l: u.nama })), g ? g.pengujiId : '', '— pilih —') + '</select><small class="muted">Satu guru boleh menguji beberapa kelompok/kelas.</small></div></div>' +
          '<span class="lbl-f">Kelas <span class="small muted">— seluruh siswanya otomatis masuk, termasuk siswa baru</span></span><div class="chips" id="gkls" style="margin:6px 0 12px">' + App.d.kelas.map(k => '<label class="chk pill-chk"><input type="checkbox" data-k="' + esc(k.id) + '"' + (kelas[k.id] ? ' checked' : '') + '> ' + esc(k.nama) + '</label>').join('') + '</div>' +
          '<div class="row between" style="flex-wrap:wrap;gap:8px"><span class="lbl-f">Anggota <span class="pill p-mint" id="gc">0 siswa</span></span><div class="row" style="flex-wrap:wrap;gap:6px"><select class="inp" id="gk" style="width:auto;height:36px">' + opsi(App.d.kelas.map(k => ({ v: k.id, l: 'Kelas ' + k.nama })), '', 'Semua kelas') + '</select><input class="inp" id="gq" placeholder="Cari siswa…" style="width:150px;height:36px"></div></div>' +
          '<p class="small muted" style="margin:4px 0 6px">Hilangkan centang untuk mengeluarkan siswa; centang siswa kelas lain untuk menambahkannya.</p><div id="gs" style="flex:none;min-height:160px;max-height:300px;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:6px 10px"></div>',
        tombol: (g ? [{ label: ic('trash', 'sm') + 'Hapus', cls: 'danger-out', val: 'del' }] : []).concat([{ label: 'Batal', val: null }, { label: 'Simpan', cls: 'gold', val: 1 }]),
        sebelum: async (v, ov) => {
          if (v === 'del') { if (!(await UI.konfirmasi('Hapus kelompok?', 'Nilai ujian yang sudah tersimpan tetap ada.', 'Hapus', 'danger'))) return false; await API.call('master.delete', { entitas: 'kelompok', ids: [g.id] }, { tulis: true }); }
          else {
            if (!$('#gp', ov).value) { toast('Pilih guru penguji.', 'error'); return false; }
            const row = { id: g ? g.id : '', nama: $('#gn', ov).value, tanggal: $('#gt', ov).value, materiId: $('#gm', ov).value, pengujiId: $('#gp', ov).value, kelas: Object.keys(kelas), kecuali: Object.keys(kec).filter(n => kelas[(App.d.siswaByNis[n] || {}).kelasId]), siswa: Object.keys(extra).filter(n => App.d.siswaByNis[n] && !kelas[App.d.siswaByNis[n].kelasId]) };
            await API.call('master.save', { entitas: 'kelompok', row }, { tulis: true });
          }
          toast('Tersimpan.'); await segar(); P.kelompok(el);
        },
        siap: (ov) => {
          const hitung = () => { $('#gc', ov).textContent = App.d.siswa.filter(s => s.status !== 'nonaktif' && masuk(s)).length + ' siswa'; };
          const daftar = () => {
            const q = $('#gq', ov).value.toLowerCase();
            const list = App.d.siswa.filter(s => s.status !== 'nonaktif' && (fk ? s.kelasId === fk : (kelas[s.kelasId] || extra[s.nis])) && (!q || s.nama.toLowerCase().indexOf(q) > -1));
            $('#gs', ov).innerHTML = list.length ? list.map(s => '<label class="chk" style="display:flex;padding:8px 0;border-bottom:1px solid #EEF1F4"><input type="checkbox" data-n="' + esc(s.nis) + '" ' + (masuk(s) ? 'checked' : '') + '> ' + esc(s.nama) + ' <span class="t2">· ' + esc((App.d.kelasById[s.kelasId] || {}).nama || '') + '</span></label>').join('') : '<div class="empty small">' + (fk || q ? 'Tidak ada siswa yang cocok.' : 'Centang kelas di atas, atau pilih kelas di kotak "Semua kelas" untuk menambah siswa satu per satu.') + '</div>';
            $$('[data-n]', ov).forEach(c => c.onchange = () => {
              const s = App.d.siswaByNis[c.dataset.n];
              if (kelas[s.kelasId]) { if (c.checked) delete kec[s.nis]; else kec[s.nis] = 1; } else { if (c.checked) extra[s.nis] = 1; else delete extra[s.nis]; }
              hitung();
            });
            hitung();
          };
          $$('[data-k]', ov).forEach(c => c.onchange = () => {
            const k = c.dataset.k;
            if (c.checked) { kelas[k] = 1; App.d.siswa.forEach(s => { if (s.kelasId === k) { delete kec[s.nis]; delete extra[s.nis]; } }); }
            else delete kelas[k];
            daftar();
          });
          $('#gk', ov).onchange = (e) => { fk = e.target.value; daftar(); }; $('#gq', ov).oninput = UI.debounce(daftar, 200);
          daftar();
        }
      });
    }
  };

  /* --- Pengguna --- */
  P.pengguna = function (el) {
    el.innerHTML = '<div class="pagehead"><div><h1>Pengguna</h1><p>Akun guru & staf. Wali kelas diatur di Data Master → Kelas, guru mapel di Penugasan, penguji di Kelompok Tes.</p></div><button class="btn gold" id="bAdd">' + ic('plus', 'sm') + 'Tambah Pengguna</button></div><div class="card"><div id="tb"></div></div>';
    const peranLbl = (p) => String(p || '').split(',').filter(Boolean).map(x => '<span class="pill ' + (x === 'admin' ? 'p-lock' : x === 'kepala' ? 'p-gold' : 'p-mint') + '">' + esc(App.d.peranList[x] || x) + '</span>').join(' ');
    Tabel($('#tb'), {
      kolom: [{ k: 'nama', label: 'Nama', r: u => '<span class="nm"><span class="avs">' + esc(inisial(u.nama)) + '</span><span><b>' + esc(u.nama) + '</b><div class="t2">' + esc(u.email) + '</div></span></span>', td: 'full' }, { k: 'peran', label: 'Peran', r: u => '<div class="chips">' + peranLbl(u.peran) + '</div>' },
        { k: 'tugas', label: 'Tugas', sort: false, cls: 'hide-m', r: u => { const w = App.d.kelas.filter(k => k.waliId === u.id).map(k => 'Wali ' + k.nama), m = App.d.penugasan.filter(x => x.guruId === u.id).length, g = App.d.kelompok.filter(x => x.pengujiId === u.id).length; return '<span class="t2">' + esc([w.join(', '), m ? m + ' mapel' : '', g ? g + ' kelompok tes' : ''].filter(Boolean).join(' · ') || '—') + '</span>'; } },
        { k: 'loginTerakhir', label: 'Login terakhir', cls: 'hide-m', r: u => '<span class="small num">' + esc(tglPendek(u.loginTerakhir)) + '</span>' },
        { k: 'aktif', label: 'Status', r: u => '<span class="pill ' + (u.aktif === 'tidak' ? 'p-bad' : 'p-ok') + '">' + (u.aktif === 'tidak' ? 'Nonaktif' : 'Aktif') + '</span>' },
        { k: 'a', label: '', sort: false, r: u => '<div class="acts"><button class="btn ghost sm" data-r="' + esc(u.id) + '">' + ic('key', 'sm') + 'Reset sandi</button><button class="btn ghost ic sm" data-e="' + esc(u.id) + '">' + ic('edit', 'sm') + '</button></div>' }],
      sort: 'nama', kartuHP: true, cariKolom: u => u.nama + u.email,
      kosong: UI.kosong('Belum ada pengguna', 'Tambahkan akun guru, kepala madrasah, dan operator.', '', 'users'),
      setelah: (t) => { $$('[data-e]', t).forEach(b => b.onclick = () => form(App.d.penggunaById[b.dataset.e])); $$('[data-r]', t).forEach(b => b.onclick = () => reset(App.d.penggunaById[b.dataset.r])); }
    }).data(App.d.pengguna);
    $('#bAdd').onclick = () => form(null);
    const tampilSandi = (nama, email, sandi) => modal({ judul: 'Kata sandi untuk ' + nama, isi: '<div class="banner warn" style="margin:0">' + ic('warn') + '<div>Sandi <b>hanya ditampilkan sekali</b>. Sampaikan ke yang bersangkutan dan minta segera menggantinya.</div></div><dl class="kv"><dt>Email</dt><dd>' + esc(email) + '</dd><dt>Kata sandi</dt><dd class="mono" style="font-size:18px">' + esc(sandi) + '</dd></dl>', tombol: [{ label: ic('copy', 'sm') + 'Salin', val: 'c', cls: 'out' }, { label: 'Selesai', cls: 'pri', val: null }], sebelum: () => { UI.salin('Email: ' + email + '\nSandi: ' + sandi, 'Akun'); return false; } });
    function form(u) {
      const pr = u ? String(u.peran).split(',') : ['guru'];
      modal({
        judul: u ? 'Ubah Pengguna' : 'Tambah Pengguna',
        isi: '<div class="field"><label>Nama lengkap</label><input class="inp" id="un" value="' + esc(u ? u.nama : '') + '" placeholder="Ustadzah Siti Aminah, S.Pd"></div><div class="field"><label>Email (untuk masuk)</label><input class="inp" id="ue" value="' + esc(u ? u.email : '') + '" inputmode="email"></div><div class="field"><label>No. HP</label><input class="inp" id="uh" value="' + esc(u ? u.hp : '') + '" inputmode="tel"></div>' +
          '<div class="field"><span class="lbl-f">Peran</span><div class="row">' + Object.keys(App.d.peranList).map(k => '<label class="chk"><input type="checkbox" data-p="' + k + '" ' + (pr.indexOf(k) > -1 ? 'checked' : '') + '> ' + esc(App.d.peranList[k]) + '</label>').join('') + '</div></div>' +
          (u ? '<label class="chk"><input type="checkbox" id="ua" ' + (u.aktif === 'tidak' ? '' : 'checked') + '> Akun aktif</label>' : '<p class="small muted" style="margin:0">Kata sandi awal dibuat otomatis dan ditampilkan sekali.</p>'),
        tombol: [{ label: 'Batal', val: null }, { label: 'Simpan', cls: 'gold', val: 1 }],
        sebelum: async (v, ov) => {
          const peran = $$('[data-p]', ov).filter(c => c.checked).map(c => c.dataset.p);
          const j = await API.call('user.save', { id: u ? u.id : '', nama: $('#un', ov).value, email: $('#ue', ov).value, hp: $('#uh', ov).value, peran, aktif: u ? ($('#ua', ov).checked ? 'ya' : 'tidak') : 'ya' }, { tulis: true });
          toast(j.message); await segar(); P.pengguna(el);
          if (j.data.sandi) setTimeout(() => tampilSandi($('#un', ov).value, $('#ue', ov).value.toLowerCase(), j.data.sandi), 50);
        }
      });
    }
    async function reset(u) {
      if (!(await UI.konfirmasi('Reset sandi ' + esc(u.nama) + '?', 'Sandi lama tidak berlaku dan semua sesi masuk akun ini berakhir.', 'Reset', 'pri'))) return;
      try { const j = await API.call('user.reset', { id: u.id }, { tulis: true }); tampilSandi(u.nama, u.email, j.data.sandi); } catch (err) { toast(err.message, 'error'); }
    }
  };

  /* --- Token wali murid --- */
  P.token = function (el) {
    const f = S.tok = S.tok || { kelas: (App.d.kelas[0] || {}).id || '' };
    el.innerHTML = '<div class="pagehead"><div><h1>Token Wali Murid</h1><p>Wali murid masuk portal dengan NIS + token. Token hanya ditampilkan sekali saat dibuat; membuat ulang membatalkan token lama.</p></div></div>' +
      '<div class="card"><div class="filters" style="margin-bottom:14px"><select class="inp" id="tk">' + opsi(App.d.kelas.map(k => ({ v: k.id, l: 'Kelas ' + k.nama })), f.kelas) + '</select><span class="sp"></span><button class="btn out" id="bPilih">' + ic('key', 'sm') + 'Buat token terpilih</button><button class="btn gold" id="bSemua">' + ic('key', 'sm') + 'Buat token sekelas</button></div><div id="tb">' + UI.skel(4) + '</div></div>';
    $('#tk').onchange = (e) => { f.kelas = e.target.value; P.token(el); };
    let status = {};
    App.muat($('#tb'), 'tokens', 'token.list', {}, (rows) => {
      status = {}; rows.forEach(r => status[r.nis] = r);
      const siswa = App.siswaKelas(f.kelas);
      $('#tb').innerHTML = siswa.length ? '<div class="tw"><table class="t"><thead><tr><th style="width:36px"><input type="checkbox" id="ca"></th><th>NIS</th><th>Nama siswa</th><th class="hide-m">Wali / HP</th><th>Token</th><th>Dibuat</th><th></th></tr></thead><tbody>' + siswa.map(s => { const t = status[s.nis]; return '<tr><td><input type="checkbox" data-n="' + esc(s.nis) + '"></td><td class="num">' + esc(s.nis) + '</td><td><b>' + esc(s.nama) + '</b></td><td class="hide-m">' + esc(s.namaWali || '—') + '<div class="t2">' + esc(s.hpWali || '') + '</div></td><td>' + (t ? '<span class="pill ' + (t.status === 'aktif' ? 'p-ok' : 'p-bad') + '">' + (t.status === 'aktif' ? 'Aktif' : 'Dicabut') + '</span>' : '<span class="pill p-draf">Belum ada</span>') + '</td><td class="small num">' + esc(t ? tglPendek(t.dibuat) : '—') + '</td><td>' + (t && t.status === 'aktif' ? '<button class="btn ghost sm" data-c="' + esc(s.nis) + '">Cabut</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : UI.kosong('Belum ada siswa di kelas ini', '');
      if ($('#ca')) $('#ca').onchange = (e) => $$('[data-n]').forEach(c => c.checked = e.target.checked);
      $$('[data-c]').forEach(b => b.onclick = async () => { if (!(await UI.konfirmasi('Cabut token?', 'Wali murid tidak bisa lagi membuka portal sampai dibuatkan token baru.', 'Cabut', 'danger'))) return; try { const j = await API.call('token.revoke', { nis: [b.dataset.c] }, { tulis: true }); toast(j.message); API.Store.del('tokens'); P.token(el); } catch (err) { toast(err.message, 'error'); } });
    }, 10000);
    const buat = async (data, n) => {
      const ada = Object.keys(status).length && (data.nis || App.siswaKelas(f.kelas).map(s => s.nis)).some(x => status[x] && status[x].status === 'aktif');
      if (!(await UI.konfirmasi('Buat ' + n + ' token baru?', ada ? '<b>Token lama siswa terpilih akan tidak berlaku.</b> Wali murid perlu token baru untuk masuk.' : 'Token akan ditampilkan sekali untuk dibagikan.', 'Buat token', 'gold'))) return;
      try { const j = await API.call('token.generate', data, { tulis: true }); API.Store.del('tokens'); hasilToken(j.data); P.token(el); } catch (err) { toast(err.message, 'error'); }
    };
    $('#bSemua').onclick = () => buat({ kelasId: f.kelas }, App.siswaKelas(f.kelas).length);
    $('#bPilih').onclick = () => { const nis = $$('[data-n]').filter(c => c.checked).map(c => c.dataset.n); if (!nis.length) { toast('Centang siswa dulu.', 'warn'); return; } buat({ nis }, nis.length); };
  };
  function hasilToken(list) {
    const st = App.d.pengaturan, url = st.APP_URL || (location.origin + location.pathname);
    const pesan = (t) => 'Assalamu\'alaikum ' + (t.namaWali || 'Bapak/Ibu') + ',\nBerikut akses Portal Wali Murid ' + (st.SINGKATAN || 'RTM') + ' untuk ananda ' + t.nama + ':\nAlamat: ' + url + '#wali\nNIS: ' + t.nis + '\nToken: ' + t.token + '\nMohon disimpan dan tidak dibagikan.';
    modal({
      judul: list.length + ' token dibuat', lebar: true,
      isi: '<div class="banner warn" style="margin:0">' + ic('warn') + '<div>Token <b>hanya tampil sekali</b>. Kirim lewat WhatsApp, salin, atau cetak kartu sekarang.</div></div><div class="tw"><table class="t"><thead><tr><th>Nama</th><th>NIS</th><th>Token</th><th></th></tr></thead><tbody>' +
        list.map(t => '<tr><td>' + esc(t.nama) + '</td><td class="num">' + esc(t.nis) + '</td><td class="mono" style="font-size:15px;font-weight:700">' + esc(t.token) + '</td><td>' + (t.hpWali ? '<a class="btn sm pri" target="_blank" rel="noopener" href="' + esc(UI.waLink(t.hpWali, pesan(t))) + '">' + ic('wa', 'sm') + 'WA</a>' : '<span class="t2">tanpa HP</span>') + '</td></tr>').join('') + '</tbody></table></div>',
      tombol: [{ label: ic('copy', 'sm') + 'Salin semua', val: 'c', cls: 'out' }, { label: ic('print', 'sm') + 'Cetak kartu', val: 'p', cls: 'out' }, { label: 'Selesai', cls: 'pri', val: null }],
      sebelum: (v) => {
        if (v === 'c') UI.salin(list.map(t => t.nama + '\tNIS ' + t.nis + '\tToken ' + t.token).join('\n'), 'Daftar token');
        if (v === 'p') cetakKartu(list, url, st);
        return false;
      }
    });
  }
  function cetakKartu(list, url, st) {
    let root = $('#print-root'); if (!root) { root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
    const per = 10;
    let h = '';
    for (let i = 0; i < list.length; i += per) h += '<div class="paper" style="display:grid;grid-template-columns:1fr 1fr;gap:6mm;align-content:start;font-family:Inter,sans-serif">' + list.slice(i, i + per).map(t => '<div style="border:1px dashed #999;border-radius:8px;padding:5mm;font-size:9.5pt;line-height:1.5"><b style="font-size:10.5pt">Portal Wali Murid ' + esc(st.SINGKATAN || '') + '</b><br>' + esc(t.nama) + '<br>NIS: <b>' + esc(t.nis) + '</b> · Token: <b style="font-family:monospace;font-size:12pt">' + esc(t.token) + '</b><br><span style="font-size:8pt">' + esc(url) + '#wali</span></div>').join('') + '</div>';
    root.innerHTML = h; document.body.classList.add('cetak');
    const s = () => { document.body.classList.remove('cetak'); root.innerHTML = ''; window.removeEventListener('afterprint', s); };
    window.addEventListener('afterprint', s); setTimeout(() => window.print(), 60);
  }

  /* --- Notifikasi --- */
  P.notif = function (el) {
    el.innerHTML = '<div class="pagehead"><div><h1>Notifikasi</h1><p>Email otomatis (gratis, lewat Gmail akun pemilik) dikirim bertahap setiap 5 menit. WhatsApp dikirim manual lewat tombol wa.me di halaman Persetujuan.</p></div><div class="row"><button class="btn out" id="bProses">' + ic('refresh', 'sm') + 'Proses antrean sekarang</button><button class="btn out" id="bUlang">Kirim ulang yang gagal</button></div></div><div class="card"><div id="tb">' + UI.skel(4) + '</div></div>';
    App.muat($('#tb'), 'notif', 'notif.log', {}, (d) => {
      $('#tb').innerHTML = '<div class="row" style="margin-bottom:12px"><span class="pill p-mint">Sisa kuota email hari ini: ' + (d.kuota === null ? '?' : d.kuota) + '</span></div><div id="tt"></div>';
      Tabel($('#tt'), { kolom: [{ k: 'dibuat', label: 'Waktu', r: r => '<span class="small num">' + esc(tglPendek(r.dibuat)) + '</span>' }, { k: 'tujuan', label: 'Penerima', r: r => esc(r.nama) + '<div class="t2">' + esc(r.tujuan) + '</div>' }, { k: 'subjek', label: 'Subjek', cls: 'hide-m' }, { k: 'status', label: 'Status', r: r => '<span class="pill ' + (r.status === 'Terkirim' ? 'p-ok' : r.status === 'Gagal' ? 'p-bad' : 'p-warn') + '">' + esc(r.status) + '</span>' + (r.status === 'Gagal' ? '<div class="t2">' + esc(r.respon) + '</div>' : '') }], kartuHP: true, kosong: UI.kosong('Belum ada email', 'Email terkirim saat kepala madrasah menyetujui rapor.', '', 'mail') }).data(d.rows);
    }, 10000);
    $('#bProses').onclick = (e) => busy(e.currentTarget, async () => { try { const j = await API.call('notif.proses', {}); toast(j.message); API.Store.del('notif'); P.notif(el); } catch (err) { toast(err.message, 'error'); } });
    $('#bUlang').onclick = (e) => busy(e.currentTarget, async () => { try { const j = await API.call('notif.retry', {}, { tulis: true }); toast(j.message); API.Store.del('notif'); P.notif(el); } catch (err) { toast(err.message, 'error'); } });
  };

  /* --- Log aktivitas --- */
  P.log = function (el) {
    el.innerHTML = '<div class="pagehead"><div><h1>Log Aktivitas</h1><p>200 aktivitas terakhir: perubahan nilai, kunci, persetujuan, dan pengaturan.</p></div></div><div class="card"><div class="filters" style="margin-bottom:12px"><div class="inp-ic grow">' + ic('search', 'sm') + '<input class="inp" id="q" placeholder="Cari pengguna atau aksi…"></div></div><div id="tb">' + UI.skel(6) + '</div></div>';
    let t;
    App.muat($('#tb'), 'audit', 'audit.list', { n: 200 }, (rows) => {
      t = Tabel($('#tb'), { kolom: [{ k: 'waktu', label: 'Waktu', r: r => '<span class="small num">' + esc(tglPendek(r.waktu)) + '</span>' }, { k: 'pengguna', label: 'Pengguna' }, { k: 'aksi', label: 'Aksi', r: r => esc(App.labelAksi(r.aksi)) }, { k: 'data', label: 'Rincian', cls: 'hide-m', r: r => '<span class="t2 mono" style="white-space:normal;word-break:break-all">' + esc(String(r.data).slice(0, 160)) + '</span>' }], per: 40, kartuHP: true }).data(rows);
    }, 10000);
    $('#q').oninput = UI.debounce(e => t && t.cari(e.target.value), 200);
  };
})();
