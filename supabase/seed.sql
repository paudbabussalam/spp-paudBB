-- =====================================================================
--  DATA CONTOH (OPSIONAL) - 5 siswa dummy untuk uji coba.
--  Jalankan setelah schema.sql. Hapus data ini sebelum dipakai sungguhan:
--    delete from pembayaran_lain; delete from tagihan_lain;
--    delete from pembayaran_spp; delete from siswa;
-- =====================================================================
insert into public.siswa (nama_anak, nama_panggilan, jenis_kelamin, tempat_lahir, tanggal_lahir,
                          nama_wali, hubungan_wali, no_hp_wali, alamat, kelompok, tanggal_masuk)
values
 ('Ahmad Fauzan',      'Fauzan', 'L', 'Kota A', '2021-03-12', 'Lalu Hendra',    'Ayah', '081234567801', 'Desa Contoh', 'Kelompok A', '2026-07-13'),
 ('Baiq Nur Aisyah',   'Aisyah', 'P', 'Kota B','2020-11-02', 'Baiq Rahmawati', 'Ibu',  '081234567802', 'Desa Contoh', 'Kelompok B', '2025-07-14'),
 ('Muhammad Rizki',    'Rizki',  'L', 'Kota C', '2021-06-25', 'Saepul Anwar',   'Ayah', '081234567803', 'Desa Contoh 2', 'Kelompok A', '2026-07-13'),
 ('Siti Zahra',        'Zahra',  'P', 'Kota A', '2020-08-17', 'Hj. Munawarah',  'Nenek','081234567804', 'Desa Contoh', 'Kelompok B', '2025-07-14'),
 ('Lalu Ilham Pratama','Ilham',  'L', 'Kota B','2021-01-30', 'Lalu Wirajaya',  'Ayah', '081234567805', 'Desa Contoh 3', 'Kelompok A', '2026-09-01');
