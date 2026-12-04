// Koneksi Supabase + fungsi data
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
  if (/violates foreign key/i.test(m)) return 'Data masih dipakai di transaksi, tidak bisa dihapus.';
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
export async function buatTagihan(siswaId, jenis, total) {
  return cek(await sb.from('tagihan_lain').insert({ siswa_id: siswaId, jenis, total_tagihan: total }).select().single());
}
export async function ubahTagihan(id, total) {
  return cek(await sb.from('tagihan_lain').update({ total_tagihan: total }).eq('id', id).select().single());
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
export const bayarLain = (siswaId, jenis, nominal, tanggal, catatan) =>
  rpc('bayar_lain', { p_siswa_id: siswaId, p_jenis: jenis, p_nominal: nominal, p_tanggal: tanggal || null, p_catatan: catatan || null });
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

export async function logAktivitas(n = 100) {
  return cek(await sb.from('log_aktivitas').select('*').order('created_at', { ascending: false }).limit(n));
}

/** Untuk backup */
export async function semuaTabel() {
  const [siswa, spp, tagihan, lain, profil, pengaturan] = await Promise.all([
    daftarSiswa(),
    ambilSemua(() => sb.from('pembayaran_spp').select('*').order('tanggal_bayar')),
    semuaTagihan(),
    semuaBayarLain(),
    daftarProfil(),
    getPengaturan(),
  ]);
  return { siswa, pembayaran_spp: spp, tagihan_lain: tagihan, pembayaran_lain: lain, profil, pengaturan: [pengaturan] };
}
