# Sistem Pencatatan SPP — PAUD Babussalam Dusun Mangsit

Aplikasi web untuk mencatat pembayaran **SPP bulanan (Rp 40.000)**, **uang masuk**, dan **seragam**. Aplikasi ini bisa mencetak **kartu SPP per semester ber-QR code** dan membuat **laporan berkop resmi** PAUD Babussalam.

- **Hosting gratis:** GitHub Pages
- **Database & login:** Supabase (gratis)
- **Tanpa instalasi/build:** cukup HTML + JavaScript; bisa dibuka di HP dan laptop

---

## ✨ Fitur

| Fitur | Keterangan |
|---|---|
| Data siswa | Tambah, ubah, cari, filter, ekspor Excel, **import dari Excel** (template tersedia) |
| **SPP per semester** | Nominal SPP bisa berbeda tiap semester (Pengaturan → SPP per Semester). Jika kosong, dipakai SPP standar |
| SPP bulanan | Grid 12 bulan (Semester 1: Juli–Desember, Semester 2: Januari–Juni); bisa bayar beberapa bulan sekaligus. Tiap bulan hanya bisa lunas sekali |
| Keringanan | Nominal SPP khusus atau **bebas SPP**, wajib dengan keterangan |
| **Jenis biaya bebas** | Uang masuk, seragam, dana pembangunan, ATK, daftar ulang, atau biaya lain buatan admin. Atur nominal dan kapan ditagihkan: saat siswa baru mendaftar, otomatis saat **daftar ulang** (naik ke kelompok tertentu), atau manual (tombol *Tagihkan* ke semua/satu kelompok). **Boleh dicicil** |
| Kwitansi | Nomor otomatis `KW/BBS/2026/12/0001`, terbilang, cetak A5 atau **printer thermal 58 mm**, **kirim bukti ke WhatsApp wali** |
| **Kartu SPP + QR** | Per anak per semester, berisi nama anak & wali. Cetak 2 kartu per A4 atau 1 per A5; versi kosong (diisi tangan) atau terisi (cap LUNAS) |
| **Scan QR** | Kamera HP memindai kartu, lalu halaman pembayaran anak langsung terbuka. Tersedia juga input NIS manual |
| Laporan berkop | Pemasukan (rentang tanggal), Rekap SPP per semester, Tunggakan (+ pengingat WA), Uang Masuk & Seragam, Laporan Tahunan. Bisa **Cetak / PDF / Excel** |
| Keamanan | Login wajib. **Petugas** hanya bisa mencatat pembayaran, tidak bisa mengubah/menghapus. **Admin** bisa membatalkan (wajib alasan) dan mengatur semuanya. Semua tindakan tercatat di log |
| **Kelola akun** | Admin membuat akun guru/petugas **langsung dari aplikasi** (Pengaturan → Pengguna Aplikasi): tambah, reset kata sandi, nonaktifkan/aktifkan, ubah peran, hapus. Info akun bisa dikirim lewat WA |
| Pasang di HP | Bisa ditambahkan ke layar utama HP seperti aplikasi (menu browser → *Tambahkan ke layar utama*) |
| Lainnya | Naik tahun ajaran otomatis, backup Excel/JSON, ganti QR jika kartu hilang |

---

## 🚀 Cara Pemasangan (sekali saja, ±20 menit)

### Langkah 1 — Buat database di Supabase
1. Daftar/masuk di <https://supabase.com>, lalu klik **New project**.
   Isi nama (misal `spp-babussalam`), buat password database, pilih region **Southeast Asia (Singapore)**.
2. Setelah project siap, buka menu **SQL Editor → New query**.
3. Buka file [`supabase/schema.sql`](supabase/schema.sql), salin **seluruh isinya**, tempel, lalu klik **Run**. Harus muncul *Success*.
4. *(Opsional, untuk uji coba)* Jalankan juga [`supabase/seed.sql`](supabase/seed.sql) untuk 5 siswa contoh.

### Langkah 2 — Atur login
1. Buka **Authentication → Sign In / Providers**, lalu **matikan** *Allow new users to sign up* (agar orang lain tidak bisa mendaftar sendiri).
2. Buka **Authentication → Users → Add user → Create new user**. Isi email & password, lalu **centang "Auto Confirm User"**.
3. **Akun pertama otomatis menjadi Admin.** Ini satu-satunya akun yang perlu dibuat di Supabase. Akun guru/petugas berikutnya dibuat admin **langsung dari aplikasi** (Pengaturan → Pengguna Aplikasi → Tambah Akun).

### Langkah 3 — Ambil kunci Supabase
Buka **Project Settings → API** (atau **Data API**), lalu catat:
- **Project URL**, contoh: `https://abcdxyz.supabase.co`
- **anon / public key** (bukan `service_role`!)

> Anon key memang aman dipasang di situs publik. Keamanan data dijaga oleh *Row Level Security* yang sudah diatur di `schema.sql`.

### Langkah 4 — Unggah ke GitHub
1. Buat repository baru di GitHub, misal `spp-paud-babussalam`.
2. Unggah semua file proyek ini (lewat tombol **Add file → Upload files**, atau `git push`).

### Langkah 5 — Isi Secrets
Di repository: **Settings → Secrets and variables → Actions → New repository secret**, lalu buat dua secret:

| Name | Value |
|---|---|
| `SUPABASE_URL` | Project URL dari Langkah 3 |
| `SUPABASE_ANON_KEY` | anon key dari Langkah 3 |

### Langkah 6 — Aktifkan GitHub Pages
1. **Settings → Pages → Build and deployment → Source:** pilih **GitHub Actions**.
2. Buka tab **Actions**, pilih *Deploy ke GitHub Pages*, lalu **Run workflow** (atau cukup push perubahan apa saja).
3. Setelah selesai (centang hijau), aplikasi bisa dibuka di `https://<username>.github.io/spp-paud-babussalam/`.

### Langkah 7 — Pengaturan awal di aplikasi
Login sebagai admin, lalu buka **Pengaturan**:
- Isi **nama Kepala PAUD** dan **Bendahara** (muncul di kartu, kwitansi, dan laporan).
- Isi **nominal Uang Masuk** dan **Seragam**.
- Periksa **Tahun Ajaran Aktif** dan **Daftar Kelompok** (misal `Kelompok A, Kelompok B`).

Selesai! 🎉

---

## 📖 Cara Pakai Sehari-hari

1. **Tambah siswa** (Data Siswa → Tambah, atau Import Excel). Untuk siswa baru, aplikasi menawarkan langsung mencatat uang masuk & seragam.
2. **Cetak kartu SPP** (menu Cetak Kartu SPP), lalu pilih semester dan kelompok, kemudian Cetak. Bagikan kartu ke wali.
3. **Saat wali membayar:** tekan **📷 SCAN KARTU SPP**, arahkan kamera ke QR, ketuk bulan yang dibayar, lalu **Simpan**. Kwitansi muncul dan bisa dicetak atau dikirim ke WA wali.
4. **Akhir bulan:** buka Laporan, lalu Cetak/PDF/Excel. Gunakan tab *Tunggakan* untuk mengirim pengingat WA.
5. **Awal tahun ajaran baru (Juli):** buat backup dulu, lalu Pengaturan → **Naik Tahun Ajaran**. Setelah itu cetak kartu semester baru.

---

## ❓ Pertanyaan Umum

**Kamera tidak menyala saat scan?**
Kamera hanya berfungsi di alamat `https://` (GitHub Pages sudah https). Izinkan akses kamera di browser. Jika tetap tidak bisa, ketik NIS di kolom bawah.

**Kartu SPP hilang?**
Buka Detail Siswa → **Buat Ulang QR** (admin), lalu cetak ulang kartunya. QR pada kartu lama otomatis tidak berlaku.

**Mengubah nominal biaya atau menambah jenis biaya baru?**
Pengaturan → **Jenis Biaya Selain SPP**. Klik ✏️ Ubah untuk mengganti nominal, atau ➕ Tambah Jenis Biaya. Pilih kapan ditagihkan:
- *Siswa baru*: muncul tercentang saat menambah siswa baru.
- *Daftar ulang*: ditagihkan otomatis saat **Naik Tahun Ajaran** ke siswa yang naik ke kelompok tujuan (misalnya Kelompok B).
- *Manual*: gunakan tombol **📋 Tagihkan** untuk menagih semua siswa atau satu kelompok. Siswa yang sudah punya tagihan otomatis dilewati.

Tagihan per siswa juga bisa ditambah di halaman Pembayaran → Biaya Lain → **➕ Tambah Tagihan**. Admin bisa mengubah total tagihan satu siswa (misalnya untuk potongan).

**SPP naik di semester tertentu?**
Pengaturan → **SPP per Semester**. Isi nominal pada semester yang berbeda, lalu Simpan. Pembayaran yang sudah tercatat tidak berubah.

**Database Supabase "paused" / tidak bisa dibuka setelah libur?**
Supabase paket gratis menjeda proyek yang tidak dipakai selama 7 hari. Aplikasi ini sudah punya penjaga otomatis: workflow **Jaga Database Tetap Aktif** (`.github/workflows/jaga-database.yml`) mengetuk database setiap **Senin & Kamis pukul 09.23 WITA**, memakai Secrets yang sama dengan deploy. Workflow ini juga membuat commit kecil jika repository 50 hari tanpa perubahan, supaya GitHub tidak mematikan jadwalnya.
- Cek statusnya di aplikasi: Pengaturan → **Penjagaan Database** (harus berlabel *Berjalan*).
- Jika ketukan gagal, GitHub mengirim email pemberitahuan ke akun Anda.
- Jika proyek terlanjur dijeda: buka dashboard Supabase → pilih proyek → **Resume project**. Data tetap utuh.

**Mencetak kwitansi ke printer thermal Bluetooth dari HP Android?**
Browser di Android tidak bisa mengirim langsung ke printer thermal Bluetooth (yang muncul hanya "Simpan sebagai PDF"). Aplikasi memakai aplikasi gratis **RawBT** sebagai penghubung:
1. Pasang **RawBT** dari Play Store, lalu sambungkan (pairing) printer di Pengaturan HP → Bluetooth.
2. Buka RawBT → Pengaturan → pilih printer Bluetooth Anda dan lebar kertas (58/80 mm), lalu tekan Tes.
3. Di halaman kwitansi, pilih **Thermal 58 mm** atau **80 mm**, lalu tekan **🖨️ Printer Bluetooth**. Jika Android bertanya "Buka dengan", pilih RawBT → Selalu.

Di laptop/PC, gunakan tombol **🖨️ Cetak** dan pilih printer thermal di jendela cetak (bukan "Save as PDF"), atur margin *None* dan skala 100%.

**Melihat semua tunggakan per anak (SPP + biaya lain) atau mencetak surat tagihan?**
- Laporan → **🧾 Rekap Tunggakan per Siswa**: satu tabel per anak berisi tunggakan SPP, setiap jenis biaya lain, dan total. Bisa difilter per kelompok, lalu dicetak/PDF/Excel.
- Laporan → **✉️ Surat Tagihan per Anak**: surat berkop untuk wali berisi rincian tunggakan dan total. Pilih satu anak atau semua anak yang menunggak; tata letak 2 surat per lembar A4 (hemat kertas, potong di garis putus-putus) atau 1 surat per lembar. Isi nomor surat bila perlu.

**Mengubah isi pesan pengingat tunggakan WhatsApp?**
Pengaturan → **Pesan Pengingat WhatsApp**. Ubah teksnya, lalu ketuk kode isian seperti `{nama_wali}`, `{nama_anak}`, `{daftar_bulan}`, `{total}`, atau `{biaya_lain}` untuk menyisipkan data tiap anak. Pratinjau di sebelah kanan menunjukkan hasilnya. Tekan **Simpan Pesan**. Tombol *Kembalikan ke pesan bawaan* mengembalikan teks awal.

**Menambah akun guru/petugas?**
Login sebagai admin, buka Pengaturan → Pengguna Aplikasi → **Tambah Akun**. Isi nama, email, kata sandi (atau tekan 🎲 Acak), lalu pilih peran. Info login bisa langsung dikirim lewat WhatsApp.

**Guru lupa kata sandi?**
Admin membuka Pengaturan → Pengguna Aplikasi, lalu menekan **🔑 Sandi** pada akun tersebut. Kata sandi baru akan muncul dan bisa dikirim lewat WA.

**Guru sudah tidak bertugas?**
Tekan **Nonaktifkan**. Akun tersebut tidak bisa login lagi, tetapi riwayat pembayaran yang pernah dicatatnya tetap tersimpan.

**Memperbarui aplikasi ke versi baru?**
Jika versi baru mengubah `supabase/schema.sql`, jalankan ulang **seluruh isi file itu** di Supabase SQL Editor. Proses ini aman: data yang sudah ada tidak hilang. Setelah itu buka aplikasi dan tekan **Ctrl+Shift+R** (atau muat ulang di HP).

**Menghapus data contoh sebelum memasukkan data asli?**
Login sebagai admin, buka Pengaturan, lalu klik **⚠️ Zona Berbahaya — Hapus Data** untuk membukanya. Pilih *Hapus semua transaksi saja* atau *Hapus semua siswa + transaksi*, klik **Lanjutkan…**, ketik `HAPUS`, lalu masukkan **kata sandi login Anda**. Backup Excel otomatis terunduh sebelum data dihapus. Akun pengguna dan pengaturan tidak ikut terhapus. Nomor NIS dan kwitansi dimulai lagi dari awal.

**Mengubah kelompok banyak siswa sekaligus?**
Buka Data Siswa, centang siswa yang ingin diubah (atau centang kotak di judul tabel untuk memilih semua yang tampil). Akan muncul bar biru: pilih kelompok tujuan atau status baru, lalu klik **Terapkan**. Gunakan filter **— Belum ada kelompok —** untuk menemukan siswa yang kelompoknya masih kosong.

**Salah input pembayaran?**
Admin membuka kwitansi atau Detail Siswa → **Batal**, lalu mengisi alasannya. Pembatalan tercatat di Log Aktivitas.

**Mengganti logo?**
Ganti file `assets/logo.png` (PNG persegi, latar putih), lalu push ke GitHub.

**SPP naik tahun depan?**
Ubah nominal SPP di Pengaturan. Pembayaran lama tidak berubah.

**Mencoba di komputer sendiri (tanpa GitHub)?**
Salin `config.example.js` menjadi `config.js` dan isi kuncinya. Jalankan `python3 -m http.server 8000` di folder proyek, lalu buka `http://localhost:8000`.

---

## 🗂️ Struktur Proyek

```
├── index.html              Halaman utama
├── config.example.js       Contoh konfigurasi (config.js dibuat otomatis saat deploy)
├── assets/                 Logo, favicon, CSS (warna dari logo PAUD)
├── js/
│   ├── app.js              Login, tata letak, navigasi
│   ├── lib/                Koneksi database, format Rupiah/tanggal, semester, cetak/PDF/Excel, template kartu & kwitansi
│   └── pages/              Beranda, Siswa, Pembayaran, Kwitansi, Scan, Kartu, Laporan, Pengaturan
├── supabase/
│   ├── schema.sql          Tabel, keamanan (RLS), fungsi transaksi, view laporan
│   └── seed.sql            Data contoh (opsional)
└── .github/workflows/
    ├── deploy.yml          Deploy otomatis ke GitHub Pages
    └── jaga-database.yml   Ketuk database 2x seminggu agar tidak dijeda Supabase
```

## 🔒 Catatan Keamanan

- Pembayaran hanya bisa ditambahkan lewat fungsi database (`bayar_spp`, `bayar_lain`). Nominalnya dihitung oleh server, jadi tidak bisa dimanipulasi dari browser.
- Petugas tidak bisa mengubah atau menghapus pembayaran. Pembatalan hanya oleh admin melalui `batal_kwitansi` dan wajib disertai alasan.
- QR kartu hanya berisi kode acak (`B:<token>`), **tanpa data pribadi anak**.
- Lakukan **backup** rutin dari menu Pengaturan.
