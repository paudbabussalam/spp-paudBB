# Aplikasi Pencatatan SPP Sekolah (PAUD / TK / SD)

Aplikasi web untuk mencatat pembayaran **SPP bulanan** dan **biaya lain** (uang masuk, seragam, dana pembangunan, ATK, daftar ulang, dll.). Aplikasi ini bisa mencetak **kartu SPP per semester ber-QR code**, **kwitansi**, **surat tagihan**, dan **laporan berkop resmi** sekolah.

Satu aplikasi bisa dipakai banyak sekolah: **setiap sekolah memasang salinannya sendiri** (GitHub + Supabase milik sekolah, gratis), sehingga data tiap sekolah terpisah dan dimiliki sekolah itu sendiri. Nama, alamat, logo, kode sekolah, dan **warna tema** diatur dari menu Pengaturan tanpa mengubah kode.

> 📘 **Sekolah baru?** Ikuti **[PANDUAN-PEMASANGAN.md](PANDUAN-PEMASANGAN.md)**: langkah demi langkah untuk orang awam, sekitar 30 menit.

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
| **Banyak lembaga** | Satu yayasan dengan beberapa lembaga (mis. TK & KB): kop, kepala, kode NIS/kwitansi, SPP & biaya per lembaga; laporan per lembaga atau gabungan dengan ringkasan per lembaga; petugas bisa dibatasi ke satu lembaga |
| **Identitas & tema** | Nama, alamat (kop), **logo**, **kode sekolah** (untuk NIS & kwitansi), dan **warna tema aplikasi** (9 pilihan siap pakai atau warna sendiri) diatur di Pengaturan |
| Kwitansi | Nomor otomatis `KW/<kode>/2026/12/0001`, terbilang, cetak A5 atau **printer thermal 58 mm**, **kirim bukti ke WhatsApp wali** |
| **Kartu SPP + QR** | Per anak per semester, berisi nama anak & wali. Cetak 2 kartu per A4 atau 1 per A5; versi kosong (diisi tangan) atau terisi (cap LUNAS) |
| **Scan QR** | Kamera HP memindai kartu, lalu halaman pembayaran anak langsung terbuka. Tersedia juga input NIS manual |
| Laporan berkop | Pemasukan (rentang tanggal), Rekap SPP per semester, Tunggakan (+ pengingat WA), Uang Masuk & Seragam, Laporan Tahunan. Bisa **Cetak / PDF / Excel** |
| Keamanan | Login wajib. **Petugas** hanya bisa mencatat pembayaran, tidak bisa mengubah/menghapus. **Admin** bisa membatalkan (wajib alasan) dan mengatur semuanya. Semua tindakan tercatat di log |
| **Kelola akun** | Admin membuat akun guru/petugas **langsung dari aplikasi** (Pengaturan → Pengguna Aplikasi): tambah, reset kata sandi, nonaktifkan/aktifkan, ubah peran, hapus. Info akun bisa dikirim lewat WA |
| Pasang di HP | Bisa ditambahkan ke layar utama HP seperti aplikasi (menu browser → *Tambahkan ke layar utama*) |
| Lainnya | Naik tahun ajaran otomatis, backup Excel/JSON, ganti QR jika kartu hilang |

---

## 🚀 Cara Pemasangan

Lihat **[PANDUAN-PEMASANGAN.md](PANDUAN-PEMASANGAN.md)** (ringkasnya: buat proyek Supabase → jalankan `supabase/schema.sql` → buat akun admin → unggah file ke repository GitHub → isi 2 Secrets → aktifkan GitHub Pages → lengkapi identitas sekolah di Pengaturan).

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

**Satu yayasan dengan beberapa lembaga (misalnya TK dan KB)?**
Cukup satu aplikasi dan satu database. Login sebagai admin → Pengaturan:
1. **Kelompok & Tingkat**: daftarkan semua kelompok beserta tingkatnya, misalnya *KB* tingkat 1, *TK A* tingkat 2, *TK B* tingkat 3 (centang **Lulus di sini**). Saat naik tahun ajaran, anak KB otomatis naik ke TK A.
2. **Identitas Umum / Yayasan**: isi nama & alamat yayasan, jabatan penanda tangan (misalnya *Ketua*). Dipakai untuk laporan gabungan.
3. **Lembaga / Unit → ➕ Tambah Lembaga**: buat lembaga **KB** (kelompok *KB*) dan **TK** (kelompok *TK A, TK B*). Setiap lembaga punya kop, kepala, bendahara, logo, kode NIS/kwitansi, dan SPP standar sendiri. Kolom yang dikosongkan mengikuti identitas umum.
4. Pilihan **Nomor NIS & kwitansi terpisah per lembaga** (mis. `KB-2026-001`, `KW/TK/2026/12/0001`) bisa dimatikan agar semua memakai satu urutan.
5. **SPP per Semester**: pilih *Umum* atau *Khusus KB/TK* untuk tarif semester yang berbeda.
6. **Jenis Biaya → ✏️ Ubah**: isi *Nominal khusus per lembaga* jika nominalnya berbeda (isi 0 jika biaya tidak berlaku untuk lembaga itu). Tombol **Tagihkan** bisa ditujukan ke satu lembaga.
7. **Pengguna Aplikasi → Akses Lembaga**: petugas bisa dibatasi ke satu lembaga; ia hanya melihat dan mencatat pembayaran siswa lembaga itu (dijaga juga di database).

Hasilnya: kwitansi, kartu SPP, dan surat tagihan otomatis memakai kop lembaga anak masing-masing. Di **Laporan**, pilih **Lembaga**: satu lembaga (kop & tanda tangan lembaga itu) atau **Semua lembaga** (kop yayasan + tabel **Ringkasan per Lembaga** dan total keseluruhan, juga di Excel). Beranda menampilkan ringkasan per lembaga. Sekolah dengan satu lembaga tidak perlu mengisi apa pun di kartu Lembaga / Unit.

**Ada dua kelas setara dalam satu tingkat (misalnya TK B1 dan TK B2)?**
Pengaturan → **Kelompok & Tingkat**: beri keduanya **tingkat yang sama** dan centang **Lulus di sini** jika itu tingkat akhir. Tabel ini juga untuk menambah, menghapus, dan mengganti nama kelompok; saat nama diganti, semua siswanya ikut pindah otomatis. Kelompok yang masih punya siswa aktif tidak bisa dihapus. Saat Naik Tahun Ajaran:
- B1 dan B2 sama-sama **lulus**;
- anak dari tingkat sebelumnya masuk ke kelompok **pertama** di tingkat berikutnya, lalu sebagian bisa dipindahkan ke kelas setara lewat Data Siswa → centang → **Pindahkan ke kelompok**;
- kelompok di lembaga yang anaknya tidak lanjut (mis. PAUD yang lulus) cukup dicentang **Lulus di sini**.

**Mengganti logo, nama sekolah, atau warna tema?**
Login sebagai admin → Pengaturan:
- **Data Lembaga (Kop Surat)**: nama, alamat, telepon, email, kode sekolah, kepala sekolah & bendahara.
- **Logo Sekolah & Warna Tema**: pilih gambar logo (otomatis diperkecil), pilih tema siap pakai atau warna sendiri. Seluruh aplikasi langsung berubah sebagai pratinjau; tekan **Simpan Logo & Tema** agar tersimpan untuk semua pengguna. Warna juga dipakai di kartu SPP dan kop laporan.

File `assets/logo.png` hanya logo cadangan bila belum ada logo yang diunggah. Ikon aplikasi di layar utama HP diambil dari `assets/icon-192.png` dan `icon-512.png`; ganti file itu jika ingin ikon HP memakai logo sekolah.

**SPP naik tahun depan?**
Ubah nominal SPP di Pengaturan. Pembayaran lama tidak berubah.

**Mencoba di komputer sendiri (tanpa GitHub)?**
Salin `config.example.js` menjadi `config.js` dan isi kuncinya. Jalankan `python3 -m http.server 8000` di folder proyek, lalu buka `http://localhost:8000`.

---

## 🗂️ Struktur Proyek

```
├── index.html              Halaman utama
├── config.example.js       Contoh konfigurasi (config.js dibuat otomatis saat deploy)
├── PANDUAN-PEMASANGAN.md   Panduan pemasangan untuk sekolah baru
├── assets/                 Logo cadangan, ikon, CSS (warna tema diatur di Pengaturan)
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
