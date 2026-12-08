# Panduan Instalasi RTM — Rapor Terpadu MIMU 10 Sebaya

Versi 1.0.4 · MI Miftahul Ulum Ampel Semampir Surabaya

RTM terdiri dari dua bagian:

| Bagian | Tempat | Isi |
|---|---|---|
| **Backend** (server & database) | Google Apps Script + Google Sheets di akun Google madrasah | 13 berkas: `appsscript.json` + 12 berkas `.gs` |
| **Frontend** (tampilan) | GitHub + Cloudflare Pages (subdomain pribadi) — atau GitHub Pages | Isi `rtm-frontend-v1.0.3.zip` |

Biaya: **Rp 0**. Perkiraan waktu pasang: 45–60 menit.

> Gunakan **satu akun Google khusus madrasah** (bukan akun pribadi). Spreadsheet, folder Drive, dan email notifikasi akan memakai akun ini.

---

## A. Backend (Google Apps Script)

### A1. Buat proyek
1. Buka https://script.google.com → **Proyek baru**.
2. Ganti judul menjadi **RTM Backend**.
3. ⚙ **Setelan proyek** → centang **Tampilkan file manifes "appsscript.json"**.

### A2. Tempel 13 berkas (urutan disarankan)
| No | Nama di Apps Script | Cara |
|---|---|---|
| 1 | `appsscript.json` | Sudah ada → ganti seluruh isinya |
| 2 | `Config` | Ganti nama `Kode.gs` bawaan → `Config`, lalu ganti isinya |
| 3–13 | `Core`, `Db`, `Auth`, `Master`, `Hafalan`, `Akademik`, `Persetujuan`, `Notifikasi`, `Seed`, `Sistem`, `Migrasi` | **+** → **Skrip** → ketik nama (tanpa `.gs`) → tempel isi |

Setiap selesai menempel tekan **Ctrl+S**.

### A3. Jalankan `setupAppEnvironment` (sekali)
1. Buka berkas **Sistem** → pilih fungsi **setupAppEnvironment** → **▷ Jalankan**.
2. Izinkan akses: **Tinjau izin** → pilih akun → **Lanjutan** → **Buka RTM Backend (tidak aman)** → **Izinkan**. Peringatan ini wajar untuk aplikasi buatan sendiri.
3. Tunggu log **"✅ Setup selesai"**.
4. **Catat kata sandi akses darurat** yang tampil di log (hanya tampil sekali):
   ```
   🔐 AKSES DARURAT
      Email/Nama pengguna : darurat
      Kata sandi          : (acak 14 karakter)
   ```
   Lupa? Jalankan fungsi `resetAksesDarurat` untuk membuat sandi baru.

Setup membuat otomatis: folder Drive **📁 RTM**, spreadsheet **🗃️ Database RTM** (18 sheet), data awal (8 materi hafalan / 334 butir dari rapor Word, 13 mapel, kelas I.A–VI.A), dan 3 pemicu (email tiap 5 menit, pemanasan tiap 10 menit, cadangan setiap Minggu).

### A4. Deploy sebagai Aplikasi Web
1. **Deploy** → **Deployment baru** → roda gigi → **Aplikasi web**.
2. Jalankan sebagai: **Saya** · Yang memiliki akses: **Siapa saja**.
3. **Deploy** → salin **URL Aplikasi web** (berakhiran `/exec`).
4. Uji: buka `URL…/exec?ping` di browser → harus tampil `{"success":true,…`.

> "Siapa saja" diperlukan agar GitHub Pages bisa menghubungi server. Data tetap aman: setiap permintaan diperiksa token login, peran, dan kunci nilai di server.

---

## B. Frontend (GitHub + Cloudflare Pages)

### B1. Ekstrak ZIP
Ekstrak `rtm-frontend-v1.0.3.zip`. Folder **`rtm-frontend-v1.0.3`** itulah folder proyek; di dalamnya langsung ada `index.html`, `css/`, `js/`, `icons/`.

### B2. Isi alamat server
Buka `js/config.js` dengan Notepad, ganti isinya:
```js
window.APP_CONFIG = { GAS_URL: 'https://script.google.com/macros/s/XXXX/exec' };
```
Simpan.

### B3. Kirim ke GitHub (sekali)
1. Buat repository baru di https://github.com/new → nama **`rtm`** → **Public** → jangan centang README.
2. Buka folder `rtm-frontend-v1.0.3` di File Explorer → klik kolom alamat → ketik `powershell` → Enter.
3. Pastikan `dir` menampilkan `index.html`. Jalankan satu per satu:
   ```
   git init
   git add .
   git commit -m "RTM v1.0.3"
   git branch -M main
   git remote add origin https://github.com/Zaheirs/rtm.git
   git push -u origin main
   ```
   Bila diminta password, gunakan **Personal Access Token** (github.com/settings/tokens, centang `repo`).

### B4. Terbitkan di Cloudflare Pages
1. dash.cloudflare.com → **Workers & Pages** → **Create** → klik **Looking to deploy Pages? Get started** (bukan Workers) → **Import an existing Git repository**.
2. Pilih repository **`rtm`** → **Begin setup**. *Project name* unik (mis. `rtm-mimu`, tidak bisa diubah nanti). *Framework preset* **None**, build command & output dikosongkan → **Save and Deploy**.
3. Subdomain pribadi (opsional): tab **Custom domains** → **Set up a custom domain** → isi mis. `rtm.domain-anda.sch.id`. Bila DNS domain bukan di Cloudflare, tambahkan record **CNAME** `rtm` → `nama-proyek.pages.dev` di panel DNS penyedia domain → **Activate domain**.

Alternatif: GitHub Pages (Repository → Settings → Pages → Deploy from a branch → main / root). Alamatnya `https://zaheirs.github.io/rtm/`.

> Folder hasil ekstrak inilah folder kerja selamanya. Jangan pindah ke folder baru dengan menyalin isinya, karena folder tersembunyi `.git` tidak ikut tersalin.

Update kode frontend berikutnya cukup: `git add .` → `git commit -m "update"` → `git push`.

---

## C. Setelan awal (oleh admin, sekali)

1. Buka alamat situs Anda (subdomain / `…pages.dev`) → masuk dengan **darurat** + sandi dari A3.
2. **Pengaturan → Identitas Madrasah**: logo, nama, alamat, NSM/NPSN, kepala madrasah, tahun ajaran, semester, **Alamat aplikasi** (alamat situs Anda) → Simpan.
3. **Pengaturan → Pengguna**: tambahkan akun kepala madrasah (peran *Kepala Madrasah*), operator (*Admin*), dan semua guru (*Guru*). Sandi awal tampil sekali — bagikan ke masing-masing. Saat masuk pertama kali dengan sandi bawaan, mereka langsung ditawari membuat **PIN 6 angka** pribadi (bisa juga lewat foto profil → *Ganti sandi / PIN*).
4. **Pengaturan → Data Master → Kelas**: sesuaikan nama kelas, isi **Wali Kelas**, dan **Nama di RDM** (persis seperti di template RDM, mis. `VI.A`).
5. **Data Master → Mapel**: periksa daftar mapel & **Nama di RDM** (persis seperti template, mis. ``Al Qur`an Hadis``).
6. **Data Master → Penugasan Guru**: pilih guru pengampu tiap mapel per kelas.
7. **Siswa → Impor**: dari Excel (unduh contoh format) atau langsung dari **template RDM** (NIS, NISN, nama, kelas terbaca otomatis). Lengkapi nama/HP/email wali.
8. **Pengaturan → Materi Hafalan**: periksa materi & butir (sudah terisi dari rapor Word kelas 1–5). Atur jilid siswa di data siswa (`1` atau `1-2`).
9. **Pengaturan → Kelompok Tes**: buat kelompok, pilih **Materi: Semua hafalan siswa**, centang **kelas** (boleh lebih dari satu), lalu pilih **guru penguji**. Seluruh siswa kelas otomatis masuk, termasuk siswa baru; siswa bisa dikeluarkan atau ditambah satu per satu. Satu guru boleh menguji beberapa kelompok. Pilihan *Hanya: (nama materi)* tetap ada untuk ujian satu materi.
10. **Pengaturan → Token Wali**: buat token sekelas → kirim via tombol WA / cetak kartu.
11. Selesai — buat akun admin sendiri lalu simpan sandi darurat di tempat aman.

---

## C2. Pasang di HP (PWA)
RTM bisa dipasang seperti aplikasi, tanpa Play Store:
- **Android (Chrome):** buka alamat RTM → tombol **Pasang** di kanan atas (atau menu ⋮ → *Instal aplikasi*).
- **iPhone (Safari):** tombol **Bagikan** → *Tambahkan ke Layar Utama*. Di iPhone, aplikasi terpasang punya penyimpanan sendiri, jadi perlu **masuk sekali lagi** di dalamnya.
- Tahan ikon RTM untuk pintasan langsung ke **Setoran**, **Ujian**, atau **Nilai**.
- **Sinyal putus saat menyimpan** setoran/ujian/nilai: data disimpan di HP (angka kuning di titik status koneksi) dan **terkirim otomatis** saat online. Jangan keluar akun sebelum angka itu hilang.
- Saat ada versi baru, muncul pita **"Versi baru RTM siap → Muat ulang"**.

## D. Alur kerja harian & semester

| Peran | Yang dikerjakan | Menu |
|---|---|---|
| Guru | Catat setoran hafalan harian | Setoran Harian |
| Guru pengampu | Isi Sumatif SUM 1–15 (min. 1, dengan Materi & KKTP) + SAS | Nilai Akademik |
| Guru penguji | Centang butir hafal + predikat Lancar/Cukup/Kurang | Ujian Hafalan |
| Wali kelas | Tinjau kelengkapan → **Kunci Nilai** (akademik & hafalan) | Persetujuan |
| Kepala madrasah | **Setujui** atau kembalikan dengan catatan | Persetujuan |
| Wali kelas / kepala | Cetak rapor hafalan (Simpan sebagai PDF) | Rapor |
| Admin/operator | Ekspor nilai ke template RDM | Ekspor RDM |
| Wali murid | Lihat rapor & riwayat setoran (NIS + token) | Portal Wali (`…/rtm/#wali`) |

### Ekspor ke RDM
1. Nilai akademik kelas harus **Disetujui** kepala madrasah.
2. Di RDM localhost/portable unduh **Template Nilai Sumatif** dan **Template SAS** per kelas & mapel.
3. RTM → **Ekspor RDM** → seret semua template → periksa kecocokan kelas/mapel → **Isi & Unduh Semua**.
4. Impor berkas `…_TERISI.xlsx` ke RDM localhost lewat menu upload nilai, lalu kirim ke RDM pusat seperti biasa.

RTM hanya mengisi kolom **Nilai**, **Materi**, **KKTP**, dan **Nama (SUM n)**. Kode ID Siswa, proteksi sheet, dan daftar pilihan tidak diubah. Siswa dicocokkan lewat NIS, lalu NISN.

---

## E. Pemeliharaan

| Kebutuhan | Caranya |
|---|---|
| Kode backend diubah | Deploy → **Kelola deployment** → pensil → **Versi baru** → Deploy (URL tetap) |
| Data diubah langsung di spreadsheet | Jalankan `segarkanCache` di editor |
| Ganti semester | Pengaturan → Identitas → semester/tahun ajaran (data lama tetap tersimpan) |
| Upgrade versi | Tempel berkas baru → jalankan `pastikanSkema` (menambah kolom/sheet tanpa menghapus data) |
| Upgrade 1.0.0 → 1.0.1 | Ganti isi `Config.gs`, `Db.gs`, `Auth.gs` → Deploy → Kelola deployment → Versi baru. Kolom `harusGanti` di sheet Pengguna ditambahkan otomatis |
| Upgrade 1.0.1 → 1.0.2 | Ganti isi `Config.gs`, `Core.gs`, `Db.gs`, `Master.gs` → Deploy → Kelola deployment → Versi baru. Tidak ada kolom/sheet baru; data lama tidak disentuh. Ganti juga frontend (`js/api.js`, `js/app.js`, `js/admin.js`, `sw.js`) |
| Upgrade 1.0.2 → 1.0.3 | Backend: ganti `Config.gs`, `Db.gs` → Deploy → Kelola deployment → Versi baru. Frontend: timpa semua berkas kecuali `js/config.js` (ada berkas baru `_headers` dan `icons/apple-touch-icon.png`) → push. Tidak ada perubahan data |
| Upgrade 1.0.2/1.0.3 → 1.0.4 | Backend: ganti `Config.gs`, `Db.gs`, `Master.gs`, `Hafalan.gs`, `Persetujuan.gs` → Deploy → Kelola deployment → Versi baru. Frontend: timpa semua berkas kecuali `js/config.js` → push. Kolom `kelas` & `kecuali` di sheet KelompokTes ditambahkan otomatis; kelompok & nilai lama tidak berubah |
| PWA di HP menampilkan ERR_FAILED (dipasang saat v1.0.2) | Setelah v1.0.4 terpasang: buka ikon RTM, tutup penuh, buka lagi — HP memperbarui dirinya. Bila masih gagal: buka alamat situs sekali di tab Chrome biasa, lalu buka ikon lagi |
| Pindah dari spreadsheet lama | Isi `ID_LAMA` di **Migrasi** → `pindaiMigrasi` (cek) → `jalankanMigrasi` |
| Curiga kebocoran sesi | Jalankan `rotasiSecretSesi` (semua orang masuk ulang; buat token wali baru) |
| Cadangan | Otomatis setiap Minggu 02.00 ke folder **📂 Cadangan** (8 terakhir disimpan) |

### Batas layanan gratis yang perlu diketahui
- Email: akun Gmail biasa ±100 email/hari (Workspace lebih banyak). Sisa antrean dikirim otomatis hari berikutnya; WhatsApp lewat tombol wa.me tidak dibatasi.
- Satu proses server maksimal 6 menit — cetak rapor dilakukan di browser, jadi tidak terpengaruh.

---

## F. Jika ada masalah

| Gejala | Penyebab & solusi |
|---|---|
| "Konfigurasi belum lengkap" | `js/config.js` belum diisi URL /exec → isi, lalu push ulang |
| "Server membalas tidak valid" | URL bukan `/exec` atau akses deployment bukan "Siapa saja" |
| "…is not defined" saat Jalankan | Ada berkas yang belum ditempel/disimpan, atau nama berkas salah |
| Guru tidak bisa mengisi nilai | Belum ada di Penugasan Guru, atau nilai sudah dikunci wali kelas |
| Penguji tidak melihat kelompok | Kelompok tes dibuat untuk semester lain / penguji belum dipilih |
| Ekspor: "belum disetujui" | Nilai akademik kelas harus dikunci wali kelas lalu disetujui kepala |
| Ekspor: siswa "Tidak ada di RTM" | NIS/NISN berbeda dengan data RDM → samakan di menu Siswa |
| Wali murid: "Token tidak berlaku" | Token dibuat ulang/dicabut → buat token baru di Token Wali |
| Tampilan versi lama | Ctrl+Shift+R (laptop) atau tutup-buka aplikasi (HP); tunggu pita "Versi baru siap" |
| Aplikasi terpasang di HP tidak mau terbuka / tidak tersambung (versi ≤ 1.0.2) | Perbarui ke 1.0.3, buka RTM sekali di browser HP, lalu hapus ikon lama dan pasang ulang |
| Lupa sandi darurat | Jalankan `resetAksesDarurat` di editor |
