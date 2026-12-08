// Koneksi Supabase + fungsi data
import { state } from './state.js';
const cfg = window.APP_CONFIG || {};
export const configOK = Boolean(
  window.supabase && cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes('xxxx')
);

export const sb = configOK
  ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'spp-babussalam-auth' },
    })
  : null;

/** Ubah error Supabase/Postgres menjadi pesan yang ramah */
export function pesanError(err) {
  if (!err) return 'Terjadi kesalahan.';
  const m = String(err.message || err.error_description || err);
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Koneksi internet terputus, coba lagi.';
  if (/Invalid login credentials/i.test(m)) return 'Email atau kata sandi salah.';
  if (/banned/i.test(m)) return 'Akun ini dinonaktifkan. Hubungi admin.';
  if (/Refresh Token|refresh_token/i.test(m)) return 'Sesi berakhir, silakan login ulang.';
  if (/Email not confirmed/i.test(m)) return 'Email belum dikonfirmasi. Konfirmasi di Supabase atau matikan "Confirm email".';
  if (/JWT expired|invalid JWT/i.test(m)) return 'Sesi berakhir, silakan login ulang.';
  if (/duplicate key.*nis/i.test(m)) return 'NIS sudah dipakai siswa lain.';
  if (/keringanan_wajib_keterangan/.test(m)) return 'Keterangan keringanan wajib diisi jika memakai nominal SPP khusus.';
  if (/row-level security|permission denied/i.test(m)) return 'Anda tidak punya izin untuk tindakan ini.';
  if (/tagihan_lain_jenis_fkey/i.test(m)) return 'Jenis biaya ini sudah pernah ditagihkan ke siswa, jadi tidak bisa dihapus. Gunakan Nonaktifkan.';
  if (/violates foreign key/i.test(m)) return 'Data masih dipakai di transaksi, tidak bisa dihapus.';
  if (/jenis_biaya_pkey/i.test(m)) return 'Kode jenis biaya sudah dipakai.';
  if (/Could not find the (function|table)|schema cache|does not exist/i.test(m)) return 'Database belum diperbarui. Admin perlu menjalankan ulang file supabase/schema.sql di Supabase SQL Editor.';
  return m;
}

function cek({ data, error }) {
  if (error) throw new Error(pesanError(error));
  return data;
}

/** Ambil semua baris (melewati batas 1000 baris Supabase) */
export async function ambilSemua(buat, ukuran = 1000) {
  let dari = 0;
  const hasil = [];
  for (;;) {
    // urutan tambahan berdasarkan id agar paginasi stabil (tanpa baris terlewat/ganda)
    const data = cek(await buat().order('id').range(dari, dari + ukuran - 1));
    hasil.push(...data);
    if (data.length < ukuran) break;
    dari += ukuran;
  }
  return hasil;
}

export async function rpc(nama, args) {
  return cek(await sb.rpc(nama, args));
}

// ---------- Pengaturan & profil ----------
export async function getPengaturan() {
  return cek(await sb.from('pengaturan').select('*').eq('id', 1).single());
}
export async function simpanPengaturan(data) {
  return cek(await sb.from('pengaturan').update({ ...data, updated_at: new Date().toISOString() }).eq('id', 1).select().single());
}
export async function getProfil(id) {
  return cek(await sb.from('profil').select('*').eq('id', id).maybeSingle());
}
export async function daftarProfil() {
  return cek(await sb.from('profil').select('*').order('created_at'));
}
export async function ubahProfil(id, data) {
  return cek(await sb.from('profil').update(data).eq('id', id).select().single());
}

// ---------- Siswa ----------
export async function daftarSiswa() {
  return ambilSemua(() => sb.from('siswa').select('*').order('nama_anak'));
}
export async function getSiswa(id) {
  return cek(await sb.from('siswa').select('*').eq('id', id).maybeSingle());
}
export async function cariSiswaToken(token) {
  return cek(await sb.from('siswa').select('*').eq('qr_token', token).maybeSingle());
}
export async function cariSiswaNIS(nis) {
  return cek(await sb.from('siswa').select('*').eq('nis', nis.trim()).maybeSingle());
}
export async function tambahSiswa(data) {
  return cek(await sb.from('siswa').insert(data).select().single());
}
export async function tambahBanyakSiswa(rows) {
  return cek(await sb.from('siswa').insert(rows).select());
}
export async function ubahBanyakSiswa(ids, data) {
  if (!ids.length) return [];
  // dikirim per 100 id agar alamat permintaan tidak terlalu panjang
  const hasil = [];
  for (let i = 0; i < ids.length; i += 100) {
    hasil.push(...cek(await sb.from('siswa').update(data).in('id', ids.slice(i, i + 100)).select('id')));
  }
  return hasil;
}
export async function ubahSiswa(id, data) {
  return cek(await sb.from('siswa').update(data).eq('id', id).select().single());
}
export async function hapusSiswa(id) {
  return cek(await sb.from('siswa').delete().eq('id', id));
}

// ---------- Pembayaran ----------
export async function sppSiswa(siswaId) {
  return cek(await sb.from('pembayaran_spp').select('*').eq('siswa_id', siswaId).order('tahun').order('bulan'));
}
export async function sppTA(ta) {
  return ambilSemua(() => sb.from('pembayaran_spp').select('*').eq('tahun_ajaran', ta).order('tanggal_bayar'));
}
export async function sppRentang(dari, sampai) {
  return ambilSemua(() => sb.from('pembayaran_spp').select('*').gte('tanggal_bayar', dari).lte('tanggal_bayar', sampai).order('tanggal_bayar'));
}
export async function lainRentang(dari, sampai) {
  return ambilSemua(() => sb.from('pembayaran_lain').select('*').gte('tanggal_bayar', dari).lte('tanggal_bayar', sampai).order('tanggal_bayar'));
}
export async function lainSiswa(siswaId) {
  return cek(await sb.from('pembayaran_lain').select('*').eq('siswa_id', siswaId).order('tanggal_bayar'));
}
export async function semuaTagihan() {
  return ambilSemua(() => sb.from('tagihan_lain').select('*'));
}
export async function semuaBayarLain() {
  return ambilSemua(() => sb.from('pembayaran_lain').select('*').order('tanggal_bayar'));
}
export async function tagihanSiswa(siswaId) {
  return cek(await sb.from('tagihan_lain').select('*').eq('siswa_id', siswaId));
}
export async function ubahTagihan(id, total) {
  return cek(await sb.from('tagihan_lain').update({ total_tagihan: total }).eq('id', id).select().single());
}
export async function hapusTagihan(id) {
  return cek(await sb.from('tagihan_lain').delete().eq('id', id));
}
/** Buat tagihan satu jenis biaya untuk satu siswa (nominal mengikuti jenis biaya; admin boleh mengubah) */
export const buatTagihan = (siswaId, jenis, tahunAjaran = null, total = null) =>
  rpc('buat_tagihan', { p_siswa_id: siswaId, p_jenis: jenis, p_tahun_ajaran: tahunAjaran, p_total: total });
/** Bayar beberapa tagihan sekaligus dalam satu kwitansi: items = [{ tagihan_id, nominal }] */
export const bayarTagihanBanyak = (items, tanggal, catatan) =>
  rpc('bayar_tagihan_banyak', { p_items: items, p_tanggal: tanggal || null, p_catatan: catatan || null });
export const bayarTagihan = (tagihanId, nominal, tanggal, catatan) =>
  rpc('bayar_tagihan', { p_tagihan_id: tagihanId, p_nominal: nominal, p_tanggal: tanggal || null, p_catatan: catatan || null });

// ---------- Jenis biaya & tarif SPP ----------
export async function daftarJenisBiaya() {
  return cek(await sb.from('jenis_biaya').select('*').order('urutan').order('nama'));
}
export async function tambahJenisBiaya(data) {
  return cek(await sb.from('jenis_biaya').insert(data).select().single());
}
export async function ubahJenisBiaya(kode, data) {
  return cek(await sb.from('jenis_biaya').update(data).eq('kode', kode).select().single());
}
export async function hapusJenisBiaya(kode) {
  return cek(await sb.from('jenis_biaya').delete().eq('kode', kode));
}
export const terapkanBiaya = (kode, kelompok = null, tahunAjaran = null, lembaga = null) =>
  rpc('terapkan_biaya', lembaga
    ? { p_jenis: kode, p_kelompok: kelompok, p_tahun_ajaran: tahunAjaran, p_lembaga: lembaga }
    : { p_jenis: kode, p_kelompok: kelompok, p_tahun_ajaran: tahunAjaran });
export async function daftarTarif() {
  return cek(await sb.from('tarif_spp').select('*').order('tahun_ajaran').order('semester'));
}
/** Simpan tarif SPP semester; nominal null = kembali ke nominal standar. lembaga '' = tarif umum. */
export async function simpanTarif(tahunAjaran, semester, nominal, lembaga = '') {
  let q = sb.from('tarif_spp').delete().eq('tahun_ajaran', tahunAjaran).eq('semester', semester);
  if (lembaga) q = q.eq('lembaga', lembaga); else if (state.lembaga.length) q = q.eq('lembaga', '');
  cek(await q);
  if (nominal !== null && nominal !== undefined) {
    const baris = { tahun_ajaran: tahunAjaran, semester, nominal };
    if (lembaga) baris.lembaga = lembaga;
    cek(await sb.from('tarif_spp').insert(baris).select());
  }
}

// ---------- Lembaga (unit, mis. TK & KB) ----------
export async function daftarLembaga() {
  return cek(await sb.from('lembaga').select('*').order('urutan').order('kode'));
}
export async function tambahLembaga(data) {
  return cek(await sb.from('lembaga').insert(data).select().single());
}
export async function ubahLembaga(kode, data) {
  return cek(await sb.from('lembaga').update(data).eq('kode', kode).select().single());
}
export async function hapusLembaga(kode) {
  cek(await sb.from('tarif_spp').delete().eq('lembaga', kode));
  return cek(await sb.from('lembaga').delete().eq('kode', kode));
}
// ---------- Kelompok & tingkat ----------
export async function daftarKelompok() {
  return cek(await sb.from('kelompok').select('*').order('tingkat').order('urutan').order('nama'));
}
/** data: [{ nama, nama_lama?, tingkat, lulus, lembaga? }] */
export const simpanKelompok = (data) => rpc('simpan_kelompok', { p_data: data });
/** Pindahkan semua siswa dari satu nama kelompok ke nama lain (mis. penulisan huruf besar hasil import) */
export async function samakanKelompok(dari, ke) {
  const r = cek(await sb.from('siswa').update({ kelompok: ke }).eq('kelompok', dari).select('id'));
  return r.length;
}
export const aturLembagaAkun = (id, lembaga) => rpc('atur_lembaga_akun', { p_user_id: id, p_lembaga: lembaga || null });
/** Cari nomor kwitansi lengkap dari nomor urut pendek (mis. 12) pada bulan tertentu */
export async function cariKwitansiPendek(tahun, bulan, urut) {
  const pola = `KW/%/${tahun}/${String(bulan).padStart(2, '0')}/${String(urut).padStart(4, '0')}`;
  const [a, b] = await Promise.all([
    sb.from('pembayaran_spp').select('no_kwitansi').like('no_kwitansi', pola).limit(50),
    sb.from('pembayaran_lain').select('no_kwitansi').like('no_kwitansi', pola).limit(50),
  ]);
  return [...new Set([...cek(a), ...cek(b)].map((r) => r.no_kwitansi))].sort();
}

export async function transaksiTerakhir(n = 10) {
  const [a, b] = await Promise.all([
    sb.from('pembayaran_spp').select('*').order('created_at', { ascending: false }).limit(n * 6),
    sb.from('pembayaran_lain').select('*').order('created_at', { ascending: false }).limit(n),
  ]);
  return { spp: cek(a), lain: cek(b) };
}
export async function kwitansi(no) {
  const [a, b] = await Promise.all([
    sb.from('pembayaran_spp').select('*').eq('no_kwitansi', no).order('tahun').order('bulan'),
    sb.from('pembayaran_lain').select('*').eq('no_kwitansi', no),
  ]);
  return { spp: cek(a), lain: cek(b) };
}

export const bayarSPP = (siswaId, bulan, tanggal, catatan) =>
  rpc('bayar_spp', { p_siswa_id: siswaId, p_bulan: bulan, p_tanggal: tanggal || null, p_catatan: catatan || null });
export const batalKwitansi = (no, alasan) => rpc('batal_kwitansi', { p_no_kwitansi: no, p_alasan: alasan });
export const naikTahunAjaran = () => rpc('naik_tahun_ajaran');
export const gantiQR = (siswaId) => rpc('ganti_qr', { p_siswa_id: siswaId });

// ---------- Akun (khusus admin) ----------
export const daftarAkun = () => rpc('daftar_akun');
export const buatAkun = (email, password, nama, peran) =>
  rpc('buat_akun', { p_email: email, p_password: password, p_nama: nama, p_peran: peran });
export const resetSandiAkun = (id, password) => rpc('reset_sandi_akun', { p_user_id: id, p_password: password });
export const aturStatusAkun = (id, aktif) => rpc('atur_status_akun', { p_user_id: id, p_aktif: aktif });
export const hapusAkun = (id) => rpc('hapus_akun', { p_user_id: id });
export const hapusData = (mode, konfirmasi, sandi) => rpc('hapus_data', { p_mode: mode, p_konfirmasi: konfirmasi, p_sandi: sandi });

/** Waktu terakhir database "diketuk" oleh jadwal GitHub Actions */
export async function getDetak() {
  return cek(await sb.from('detak').select('*').eq('id', 1).maybeSingle());
}

/** Riwayat backup otomatis ke Google Drive (null = fitur belum dipasang di database) */
export async function riwayatBackup(n = 6) {
  const { data, error } = await sb.from('riwayat_backup').select('*').order('waktu', { ascending: false }).limit(n);
  if (error) return null;
  return data;
}

export async function logAktivitas(n = 100) {
  return cek(await sb.from('log_aktivitas').select('*').order('created_at', { ascending: false }).limit(n));
}

/** Untuk backup */
export async function semuaTabel() {
  const [siswa, spp, tagihan, lain, profil, pengaturan, jenis_biaya, tarif_spp, lembaga] = await Promise.all([
    daftarSiswa(),
    ambilSemua(() => sb.from('pembayaran_spp').select('*').order('tanggal_bayar')),
    semuaTagihan(),
    semuaBayarLain(),
    daftarProfil(),
    getPengaturan(),
    daftarJenisBiaya().catch(() => []),
    daftarTarif().catch(() => []),
    daftarLembaga().catch(() => []),
  ]);
  return { siswa, pembayaran_spp: spp, tagihan_lain: tagihan, pembayaran_lain: lain, jenis_biaya, tarif_spp, lembaga, profil, pengaturan: [pengaturan] };
}
