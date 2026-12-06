/* rdm.js — Baca & isi template Excel RDM (Nilai Sumatif SUM 1–15 / SAS) tanpa merusak isinya.
 * Hanya nilai sel yang diubah (B2 Nama, B3 Materi, C5 KKTP, F Nilai); ID Siswa, proteksi,
 * validasi, kolom tersembunyi, dan gaya tetap utuh sehingga bisa diimpor ke RDM localhost. */
(function (root) {
  'use strict';
  const JSZIP_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
  const dec = (s) => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const enc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const normNisn = (s) => String(s || '').replace(/\D/g, '').replace(/^0+/, '');
  const kolIdx = (ref) => { const m = /^([A-Z]+)/.exec(ref)[1]; let n = 0; for (const ch of m) n = n * 26 + ch.charCodeAt(0) - 64; return n; };

  async function zipLib() {
    if (root.JSZip) return root.JSZip;
    if (typeof require === 'function' && typeof window === 'undefined') return require('jszip');
    await UI.muatSkrip(JSZIP_URL);
    return root.JSZip;
  }

  function sharedStrings(xml) {
    if (!xml) return [];
    const out = [];
    const re = /<si>([\s\S]*?)<\/si>/g; let m;
    while ((m = re.exec(xml))) { let t = ''; const rt = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g; let x; while ((x = rt.exec(m[1]))) t += dec(x[1]); out.push(t); }
    return out;
  }
  function cellRe(ref) { return new RegExp('<c r="' + ref + '"(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</c>)'); }
  function getCell(xml, ref, ss) {
    const m = cellRe(ref).exec(xml);
    if (!m || !m[2]) return '';
    const attrs = m[1] || '';
    if (/t="inlineStr"/.test(attrs)) { const t = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/.exec(m[2]); return t ? dec(t[1]) : ''; }
    const v = /<v>([\s\S]*?)<\/v>/.exec(m[2]);
    if (!v) return '';
    return /t="s"/.test(attrs) ? (ss[+v[1]] || '') : dec(v[1]);
  }
  /** Tulis nilai ke satu sel; mempertahankan atribut gaya (s="…"). */
  function setCell(xml, ref, nilai) {
    const isNum = typeof nilai === 'number';
    const isi = isNum ? '<v>' + nilai + '</v>' : '<is><t xml:space="preserve">' + enc(nilai) + '</t></is>';
    const re = cellRe(ref);
    const m = re.exec(xml);
    if (m) {
      const attrs = (m[1] || '').replace(/\st="[^"]*"/g, '');
      return xml.slice(0, m.index) + '<c r="' + ref + '"' + attrs + (isNum ? '' : ' t="inlineStr"') + '>' + isi + '</c>' + xml.slice(m.index + m[0].length);
    }
    // Sel belum ada: sisipkan di baris yang benar sesuai urutan kolom
    const row = /\d+$/.exec(ref)[0];
    const rr = new RegExp('(<row r="' + row + '"[^>]*>)([\\s\\S]*?)(</row>)').exec(xml);
    if (!rr) return xml;
    const sel = '<c r="' + ref + '"' + (isNum ? '' : ' t="inlineStr"') + '>' + isi + '</c>';
    let body = rr[2], pos = body.length;
    const cr = /<c r="([A-Z]+\d+)"/g; let c;
    while ((c = cr.exec(body))) if (kolIdx(c[1]) > kolIdx(ref)) { pos = c.index; break; }
    body = body.slice(0, pos) + sel + body.slice(pos);
    return xml.slice(0, rr.index) + rr[1] + body + rr[3] + xml.slice(rr.index + rr[0].length);
  }

  /** Baca berkas template RDM → info kelas/mapel/jenis + daftar siswa (baris 7 dst). */
  async function baca(fileOrBuf, namaFile) {
    const JSZip = await zipLib();
    const zip = await JSZip.loadAsync(fileOrBuf instanceof ArrayBuffer || (typeof Buffer !== 'undefined' && Buffer.isBuffer(fileOrBuf)) ? fileOrBuf : await fileOrBuf.arrayBuffer());
    const wb = await zip.file('xl/workbook.xml').async('string');
    const rels = await zip.file('xl/_rels/workbook.xml.rels').async('string');
    const ssF = zip.file('xl/sharedStrings.xml');
    const ss = sharedStrings(ssF ? await ssF.async('string') : '');
    const target = {};
    (rels.match(/<Relationship [^>]+>/g) || []).forEach(r => { const id = /Id="([^"]+)"/.exec(r)[1], t = /Target="([^"]+)"/.exec(r)[1]; target[id] = t.replace(/^\/?xl\//, '').replace(/^\//, ''); });
    const sheets = (wb.match(/<sheet [^>]+>/g) || []).map(s => ({ nama: dec(/name="([^"]+)"/.exec(s)[1]), path: 'xl/' + target[/r:id="([^"]+)"/.exec(s)[1]] }));
    if (!sheets.length) throw new Error('Berkas ' + (namaFile || '') + ' bukan template RDM yang dikenal.');
    const x1 = await zip.file(sheets[0].path).async('string');
    const judul = getCell(x1, 'A1', ss);
    const km = getCell(x1, 'E2', ss);
    const jenis = /^SAS/i.test(sheets[0].nama) ? 'SAS' : /^SUM/i.test(sheets[0].nama) ? 'SUM' : '';
    if (!jenis || !/template/i.test(judul)) throw new Error('Berkas ' + (namaFile || '') + ' tidak dikenali sebagai Template Nilai Sumatif / SAS dari RDM.');
    const p = km.indexOf('/');
    const siswa = [];
    for (let r = 7; r < 1000; r++) {
      const nis = getCell(x1, 'C' + r, ss), nisn = getCell(x1, 'D' + r, ss), nama = getCell(x1, 'E' + r, ss);
      if (!nis && !nisn && !nama) break;
      siswa.push({ row: r, nis: String(nis).trim(), nisn: String(nisn).trim(), nama: String(nama).trim() });
    }
    return { namaFile: namaFile || fileOrBuf.name || 'template.xlsx', zip, sheets, ss, jenis, kelasRdm: p > -1 ? km.slice(0, p).trim() : km.trim(), mapelRdm: p > -1 ? km.slice(p + 1).trim() : '', siswa };
  }

  /** Cocokkan siswa template ↔ data RTM (NIS dulu, lalu NISN). */
  function cocokkan(t, data) {
    const byNis = {}, byNisn = {};
    data.siswa.forEach(s => { byNis[String(s.nis).trim()] = s; if (s.nisn) byNisn[normNisn(s.nisn)] = s; });
    const dipakai = {};
    const baris = t.siswa.map(r => { const s = byNis[r.nis] || (r.nisn ? byNisn[normNisn(r.nisn)] : null); if (s) dipakai[s.nis] = 1; return Object.assign({}, r, { rtm: s || null }); });
    return { baris, tidakAdaDiTemplate: data.siswa.filter(s => !dipakai[s.nis]) };
  }

  /** Isi template dengan nilai dari RTM; kembalikan berkas baru + laporan. */
  async function isi(t, data, kktpBawaan) {
    const { baris, tidakAdaDiTemplate } = cocokkan(t, data);
    const lap = { terisi: 0, kosong: [], tidakDikenal: baris.filter(b => !b.rtm).map(b => b.nama || b.nis), tidakAdaDiTemplate: tidakAdaDiTemplate.map(s => s.nama), sheet: [] };
    for (const sh of t.sheets) {
      let xml = await t.zip.file(sh.path).async('string');
      let kunci, def = null;
      const m = /^(SUM|SAS)\s*(\d+)$/i.exec(sh.nama.trim());
      if (!m) continue;
      if (m[1].toUpperCase() === 'SAS') kunci = 'sas';
      else { const k = +m[2]; def = data.defs.find(d => +d.ke === k); if (!def) continue; kunci = String(k); }
      xml = setCell(xml, 'B2', sh.nama.trim());
      if (def) {
        if (def.materi) xml = setCell(xml, 'B3', def.materi);
        const kk = def.kktp !== '' && def.kktp !== undefined ? +def.kktp : (kktpBawaan ? +kktpBawaan : null);
        if (kk !== null && !isNaN(kk)) xml = setCell(xml, 'C5', kk);
      }
      let n = 0;
      baris.forEach(b => {
        if (!b.rtm) return;
        const v = b.rtm.nilai[kunci];
        if (v === undefined || v === '' || v === null) { if (lap.kosong.indexOf(b.rtm.nama) < 0) lap.kosong.push(b.rtm.nama + ' (' + sh.nama + ')'); return; }
        xml = setCell(xml, 'F' + b.row, Math.round(+v)); n++;
      });
      lap.terisi += n; lap.sheet.push(sh.nama + ': ' + n + ' nilai');
      t.zip.file(sh.path, xml);
    }
    const tipe = typeof window === 'undefined' ? 'nodebuffer' : 'blob';
    const out = await t.zip.generateAsync({ type: tipe, compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    return { berkas: out, nama: t.namaFile.replace(/\.xlsx$/i, '') + '_TERISI.xlsx', laporan: lap };
  }

  const RDM = { baca, isi, cocokkan, norm, getCell, setCell, sharedStrings, zipLib };
  if (typeof module !== 'undefined' && module.exports) module.exports = RDM; else root.RDM = RDM;
})(typeof window !== 'undefined' ? window : globalThis);
