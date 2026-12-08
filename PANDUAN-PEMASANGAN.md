# 📘 Panduan Pemasangan Aplikasi SPP untuk Sekolah Baru

Panduan ini untuk sekolah yang ingin memakai aplikasi SPP ini. Tidak perlu keahlian pemrograman: cukup ikuti langkah demi langkah. Waktu yang dibutuhkan **sekitar 30 menit**, dan **semuanya gratis**.

Hasil akhirnya:
- Aplikasi bisa dibuka di HP/laptop lewat alamat seperti `https://namasekolah.github.io/spp/`
- Data tersimpan di database **milik sekolah sendiri** (tidak tercampur dengan sekolah lain)
- Nama, logo, alamat, dan warna aplikasi sesuai sekolah Anda

**Yang perlu disiapkan:**
1. Email sekolah (misalnya Gmail), dipakai untuk mendaftar GitHub dan Supabase
2. File **aplikasi-spp.zip** (sudah diekstrak / di-unzip)
3. Logo sekolah (gambar PNG/JPG), nama & alamat sekolah, nama kepala sekolah & bendahara
4. Laptop/komputer dengan browser Chrome (lebih mudah daripada HP untuk pemasangan)

> 💡 Simpan semua email, kata sandi, dan alamat yang dibuat di panduan ini di satu catatan yang aman.

---

## Bagian A — Database (Supabase)

### A1. Daftar dan buat proyek
1. Buka **https://supabase.com**, klik **Start your project**, lalu daftar dengan email sekolah (atau tombol *Continue with GitHub* setelah Bagian B1).
2. Klik **New project**.
   - **Name**: misalnya `spp-tk-alikhlas`
   - **Database Password**: klik *Generate a password*, lalu **simpan** kata sandinya
   - **Region**: pilih **Southeast Asia (Singapore)** agar cepat
3. Klik **Create new project** dan tunggu 1–2 menit sampai proyek siap.

### A2. Pasang struktur database
1. Di menu kiri Supabase, klik **SQL Editor**.
2. Di folder aplikasi yang sudah diekstrak, buka file **`supabase/schema.sql`** dengan Notepad, tekan **Ctrl+A** lalu **Ctrl+C** (salin semua isinya).
3. Kembali ke SQL Editor, tempel (**Ctrl+V**), lalu klik **Run**.
4. Harus muncul **Success. No rows returned**. Jika muncul tulisan merah, pastikan seluruh isi file ikut tersalin, lalu jalankan lagi (aman diulang).

> Data contoh tidak perlu. File `supabase/seed.sql` hanya untuk uji coba.

### A3. Buat akun admin pertama
1. Menu kiri: **Authentication → Users → Add user → Create new user**.
2. Isi **email** dan **kata sandi** untuk admin (misalnya bendahara/kepala sekolah).
3. **Centang "Auto Confirm User"**, lalu klik **Create user**.
4. Akun pertama ini **otomatis menjadi Admin**. Akun guru/petugas lain nanti dibuat dari dalam aplikasi.

### A4. Tutup pendaftaran umum
Menu **Authentication → Sign In / Providers** (atau *Providers → Email*), lalu **matikan "Allow new users to sign up"** dan simpan. Dengan begitu orang lain tidak bisa membuat akun sendiri.

### A5. Catat 2 kunci
Menu **Project Settings (ikon roda gigi) → Data API / API Keys**, lalu salin:
- **Project URL**, contoh `https://abcdefgh.supabase.co`
- **anon public** key (atau **Publishable key** yang diawali `sb_publishable_`)

> ⚠️ Jangan pernah memakai kunci **service_role / secret**. Kunci *anon/publishable* memang aman ditaruh di website; data dilindungi oleh aturan keamanan yang sudah dipasang di langkah A2.

---

## Bagian B — Website (GitHub)

### B1. Daftar GitHub
Buka **https://github.com**, klik **Sign up**, dan daftar dengan email sekolah. Nama akun (username) akan menjadi bagian alamat aplikasi, misalnya `tkalikhlas` → `https://tkalikhlas.github.io/...`

### B2. Buat repository
1. Klik tombol **+** (kanan atas) → **New repository**.
2. **Repository name**: misalnya `spp` (alamat aplikasi nanti: `https://<username>.github.io/spp/`).
3. Pilih **Public** (wajib untuk GitHub Pages gratis; data siswa **tidak** ada di sini, hanya kode aplikasi).
4. Klik **Create repository**.

### B3. Unggah file aplikasi
1. Di halaman repository yang masih kosong, klik tautan **uploading an existing file**.
2. Buka folder hasil ekstrak zip, **pilih semua isinya** (file `index.html`, folder `assets`, `js`, `supabase`, `.github`, dan lainnya), lalu **seret ke halaman GitHub**.
   - Yang diseret adalah **isi** folder, bukan folder luarnya, sehingga `index.html` berada paling atas.
3. Tunggu semua file terunggah, lalu klik **Commit changes**.
4. **Periksa:** di halaman repository harus terlihat folder **`.github`**. Jika tidak ada (Windows/Mac kadang menyembunyikan folder yang namanya diawali titik), lakukan langkah B3a.

#### B3a. (Hanya jika folder `.github` tidak ikut terunggah)
1. Di repository, klik **Add file → Create new file**.
2. Pada kolom nama file, ketik persis: `.github/workflows/deploy.yml`
3. Buka file `deploy.yml` dari folder aplikasi (di dalam `.github/workflows/`) dengan Notepad, salin semua isinya, lalu tempel ke GitHub. Klik **Commit changes**.
4. Ulangi untuk file `.github/workflows/jaga-database.yml`.
   > Jika di Windows folder `.github` tidak terlihat: buka File Explorer → tab **View/Tampilan** → centang **Hidden items**.

### B4. Isi 2 Secrets (kunci Supabase)
1. Di repository: **Settings → Secrets and variables → Actions → New repository secret**.
2. Buat secret pertama: **Name** `SUPABASE_URL`, **Secret** = Project URL dari A5. Klik **Add secret**.
3. Buat secret kedua: **Name** `SUPABASE_ANON_KEY`, **Secret** = anon/publishable key dari A5.

Nama secret harus **persis** seperti di atas (huruf besar semua).

### B5. Nyalakan GitHub Pages
1. **Settings → Pages**.
2. Di **Build and deployment → Source**, pilih **GitHub Actions**.
3. Buka tab **Actions**. Jika diminta, klik **I understand my workflows, go ahead and enable them**.
4. Pilih **Deploy ke GitHub Pages** → **Run workflow** → **Run workflow**.
5. Tunggu sampai muncul centang hijau ✅ (sekitar 1 menit). Alamat aplikasi tampil di **Settings → Pages** atau di hasil workflow.

---

## Bagian C — Pengaturan Awal di Aplikasi

1. Buka alamat aplikasi, lalu login dengan akun admin dari langkah A3.
2. Akan muncul pesan **"Selamat datang! … lengkapi identitas sekolah"**. Klik **Buka Pengaturan**.
3. **Data Lembaga (Kop Surat)**: isi nama lengkap lembaga (baris pertama kop), nama singkat, alamat, telepon, email, tempat tanda tangan, nama kepala sekolah & bendahara, serta **Kode Sekolah**.
   - Kode sekolah: 2–8 huruf/angka, misalnya `TKA`. Dipakai untuk NIS (`TKA-2026-001`) dan nomor kwitansi (`KW/TKA/2026/12/0001`). Sebaiknya ditetapkan sekali di awal.
   - Klik **Simpan Data Lembaga**.
4. **Logo Sekolah & Warna Tema**: klik **Pilih Gambar Logo**, pilih warna tema (atau tentukan warna sendiri), lalu klik **Simpan Logo & Tema**.
5. **SPP Standar & Tahun Ajaran**: isi nominal SPP per bulan dan tahun ajaran aktif. Lalu di **Kelompok & Tingkat**, daftarkan kelompok/kelas beserta tingkatnya (mis. `Kelompok A` tingkat 1, `Kelompok B` tingkat 2 dengan centang **Lulus di sini**). Kelas setara seperti `TK B1` dan `TK B2` diberi tingkat yang sama.
6. **Jenis Biaya Selain SPP**: sesuaikan nominal uang masuk, seragam, dll., hapus/nonaktifkan yang tidak dipakai, atau tambah biaya baru.
7. **Pengguna Aplikasi**: tambahkan akun untuk guru/petugas.
   > **Satu yayasan dengan beberapa lembaga (misalnya TK dan KB)?** Isi Data Lembaga dengan identitas yayasan, daftarkan semua kelompok di **Kelompok & Tingkat** (mis. `KB` tingkat 1, `TK A` tingkat 2, `TK B` tingkat 3), lalu buat setiap lembaga di kartu **Lembaga / Unit**. Langkah lengkapnya ada di README bagian *Satu yayasan dengan beberapa lembaga*.
8. Masukkan data siswa (Data Siswa → **Import Excel**, unduh templatenya dulu), lalu cetak kartu SPP.

Selesai! 🎉 Cara pakai sehari-hari ada di **README.md**.

---

## Pertanyaan yang Sering Muncul

**Halaman menampilkan "Konfigurasi Belum Diisi".**
Secrets di langkah B4 belum benar. Periksa nama (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) dan isinya, lalu jalankan ulang workflow **Deploy ke GitHub Pages** di tab Actions.

**Workflow gagal (tanda ❌ merah).**
Buka workflow yang gagal untuk melihat pesannya. Penyebab paling umum: Secrets belum diisi, atau Pages belum diatur ke *GitHub Actions* (langkah B5).

**Login gagal "Invalid login credentials".**
Periksa email/kata sandi. Pastikan saat membuat user di Supabase, *Auto Confirm User* dicentang.

**Muncul pesan "Database belum diperbarui".**
Jalankan ulang seluruh isi `supabase/schema.sql` di SQL Editor (langkah A2). Proses ini aman: data tidak hilang.

**Aplikasi lambat dibuka setelah libur panjang.**
Supabase gratis menjeda database yang tidak dipakai 7 hari. Aplikasi sudah punya penjaga otomatis (workflow *Jaga Database Tetap Aktif*, 2× seminggu). Jika sempat dijeda: buka Supabase → pilih proyek → **Resume project**. Data tetap aman.

**Ikon aplikasi di layar utama HP masih ikon bawaan.**
Ikon layar utama diambil dari file `assets/icon-192.png` dan `assets/icon-512.png`. Ganti kedua file itu dengan logo sekolah (ukuran 192×192 dan 512×512 piksel) lewat **Add file → Upload files** di GitHub.

**Bagaimana jika ada versi baru aplikasi?**
Unggah file versi baru ke repository (timpa file lama, tetapi **jangan hapus Secrets**), lalu jalankan ulang `supabase/schema.sql` di SQL Editor bila ada perubahan database. Data siswa dan pembayaran tidak terpengaruh.

**Apakah sekolah lain bisa melihat data kami?**
Tidak. Setiap sekolah punya database Supabase sendiri, dan hanya akun yang dibuat admin sekolah Anda yang bisa login.
