// Banyak lembaga dalam satu aplikasi (mis. TK & KB satu yayasan).
// Siswa masuk lembaga sesuai kelompoknya. Jika belum ada lembaga, aplikasi berjalan sebagai satu lembaga.
import { state } from './state.js';

/** Ada lebih dari nol lembaga terdaftar → mode banyak lembaga */
export const multiLembaga = () => (state.lembaga || []).length > 0;

/** Kode lembaga dari nama kelompok (null = tidak termasuk lembaga mana pun) */
export function lembagaDari(kelompok) {
  if (!kelompok) return null;
  const l = (state.lembaga || []).find((x) => (x.kelompok || []).includes(kelompok));
  return l ? l.kode : null;
}
export const lembagaSiswa = (s) => lembagaDari(s?.kelompok);
export const dataLembaga = (kode) => (state.lembaga || []).find((x) => x.kode === kode) || null;

/** Nama singkat lembaga; tanpa lembaga → "Lainnya" */
export function namaLembaga(kode) {
  if (!kode) return 'Lainnya (tanpa lembaga)';
  return dataLembaga(kode)?.nama_singkat || kode;
}

/** Daftar kelompok milik satu lembaga (tanpa kode → semua kelompok) */
export function kelompokLembaga(kode, semua = state.pengaturan?.daftar_kelompok || []) {
  if (!kode) return semua;
  return dataLembaga(kode)?.kelompok || [];
}

const KOLOM_IDENTITAS = ['nama_lembaga', 'nama_singkat', 'alamat_1', 'alamat_2', 'telepon', 'email', 'tempat_ttd', 'kepala_sekolah', 'jabatan_kepala', 'bendahara', 'logo'];

/**
 * Identitas untuk kop, tanda tangan, kwitansi & kartu.
 * kode lembaga → identitas lembaga (kolom kosong mengikuti identitas umum); tanpa kode → identitas umum/yayasan.
 */
export function identitas(kode) {
  const p = state.pengaturan || {};
  const l = kode ? dataLembaga(kode) : null;
  if (!l) return p;
  const o = { ...p, lembaga: l.kode };
  KOLOM_IDENTITAS.forEach((k) => { if (l[k] !== null && l[k] !== undefined && String(l[k]).trim() !== '') o[k] = l[k]; });
  if (p.nomor_per_lembaga !== false) o.kode_sekolah = l.kode;
  return o;
}
export const identitasSiswa = (s) => identitas(lembagaSiswa(s));

/** Nominal satu jenis biaya untuk siswa (mengikuti nominal khusus lembaganya). 0 = tidak berlaku. */
export function nominalBiaya(jb, siswaAtauKelompok) {
  if (!jb) return 0;
  const kel = typeof siswaAtauKelompok === 'string' ? siswaAtauKelompok : siswaAtauKelompok?.kelompok;
  const lk = lembagaDari(kel);
  const map = jb.nominal_lembaga || {};
  if (lk && map[lk] !== undefined && map[lk] !== null && map[lk] !== '') return Number(map[lk]) || 0;
  return jb.nominal;
}

/**
 * Kelompokkan baris per lembaga, urut sesuai urutan lembaga; baris tanpa lembaga paling akhir.
 * @returns [{ kode, nama, items }]
 */
export function grupLembaga(items, kelompokDari) {
  const peta = new Map();
  items.forEach((x) => {
    const k = lembagaDari(kelompokDari(x));
    if (!peta.has(k)) peta.set(k, []);
    peta.get(k).push(x);
  });
  const urut = [...(state.lembaga || []).map((l) => l.kode), null];
  return urut.filter((k) => peta.has(k)).map((k) => ({ kode: k, nama: namaLembaga(k), items: peta.get(k) }));
}

/** Opsi <select> lembaga untuk filter. Kosong = semua. '-' = tanpa lembaga. */
export function opsiLembaga(pilih = '', { semua = 'Semua lembaga', tanpa = false } = {}) {
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<option value="">${esc(semua)}</option>`
    + (state.lembaga || []).map((l) => `<option value="${esc(l.kode)}" ${l.kode === pilih ? 'selected' : ''}>${esc(l.nama_singkat)}</option>`).join('')
    + (tanpa ? `<option value="-" ${pilih === '-' ? 'selected' : ''}>Tanpa lembaga</option>` : '');
}

/** Cocokkan siswa dengan filter lembaga ('' = semua, '-' = tanpa lembaga) */
export function cocokLembaga(s, filter) {
  if (!filter) return true;
  const k = lembagaSiswa(s);
  return filter === '-' ? !k : k === filter;
}
