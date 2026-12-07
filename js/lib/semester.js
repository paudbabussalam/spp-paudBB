// Logika tahun ajaran (Juli–Juni) & status SPP per bulan
import { NAMA_BULAN, hariIni, parseTgl } from './format.js';
import { state } from './state.js';
import { lembagaDari, dataLembaga } from './lembaga.js';

/** '2026/2027' -> { th1: 2026, th2: 2027 } */
export function parseTA(ta) {
  const [a, b] = String(ta || '').split('/').map(Number);
  return { th1: a, th2: b || a + 1 };
}
export function taDari(bulan, tahun) {
  return bulan >= 7 ? `${tahun}/${tahun + 1}` : `${tahun - 1}/${tahun}`;
}
export function semesterDari(bulan) { return bulan >= 7 ? 1 : 2; }
export function taSebelum(ta, n = 1) { const { th1 } = parseTA(ta); return `${th1 - n}/${th1 - n + 1}`; }
export function taSesudah(ta, n = 1) { const { th1 } = parseTA(ta); return `${th1 + n}/${th1 + n + 1}`; }
export function labelSemester(s) { return s === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)'; }

/** Daftar bulan satu semester: [{bulan, tahun, nama}] */
export function bulanSemester(ta, semester) {
  const { th1, th2 } = parseTA(ta);
  const out = [];
  if (semester === 1) for (let b = 7; b <= 12; b++) out.push({ bulan: b, tahun: th1, nama: NAMA_BULAN[b - 1] });
  else for (let b = 1; b <= 6; b++) out.push({ bulan: b, tahun: th2, nama: NAMA_BULAN[b - 1] });
  return out;
}
export function bulanTA(ta) { return [...bulanSemester(ta, 1), ...bulanSemester(ta, 2)]; }

/** Semester & TA berjalan berdasarkan tanggal hari ini */
export function semesterSekarang() {
  const t = parseTgl(hariIni());
  return { semester: semesterDari(t.m), ta: taDari(t.m, t.y), bulan: t.m, tahun: t.y };
}

export const kunciBulan = (bulan, tahun) => `${tahun}-${String(bulan).padStart(2, '0')}`;

/** Tarif SPP semester (null jika tidak diatur). lembaga '' = tarif umum. */
export function tarifSemester(ta, semester, lembaga = '') {
  const t = state.tarif.find((x) => x.tahun_ajaran === ta && x.semester === semester && (x.lembaga || '') === (lembaga || ''));
  return t ? t.nominal : null;
}
/**
 * Nominal SPP standar satu semester (tanpa keringanan siswa):
 * tarif semester lembaga -> SPP standar lembaga -> tarif semester umum -> SPP standar umum.
 */
export function nominalStandar(pengaturan, ta, semester, lembaga = null) {
  if (lembaga) {
    const t = tarifSemester(ta, semester, lembaga);
    if (t !== null) return t;
    const l = dataLembaga(lembaga);
    if (l && l.nominal_spp !== null && l.nominal_spp !== undefined) return l.nominal_spp;
  }
  return tarifSemester(ta, semester) ?? (state.pengaturan || pengaturan).nominal_spp;
}
/**
 * Nominal SPP seorang siswa. Urutan: keringanan siswa -> tarif/standar lembaganya -> tarif/standar umum.
 * Tanpa bulan/tahun: nominal untuk semester berjalan.
 */
export function nominalSPP(siswa, pengaturan, bulan, tahun) {
  if (siswa.nominal_spp_khusus !== null && siswa.nominal_spp_khusus !== undefined) return siswa.nominal_spp_khusus;
  if (!bulan) { const k = semesterSekarang(); bulan = k.bulan; tahun = k.tahun; }
  return nominalStandar(pengaturan, taDari(bulan, tahun), semesterDari(bulan), lembagaDari(siswa.kelompok));
}
/** Nominal SPP siswa untuk satu semester tertentu */
export const nominalSPPSemester = (siswa, pengaturan, ta, semester) =>
  nominalSPP(siswa, pengaturan, semester === 1 ? 7 : 1, semester === 1 ? parseTA(ta).th1 : parseTA(ta).th2);
/** Jumlah rupiah untuk daftar bulan [{bulan, tahun}] */
export const totalSPP = (siswa, pengaturan, daftar) =>
  daftar.reduce((a, b) => a + nominalSPP(siswa, pengaturan, b.bulan, b.tahun), 0);

/**
 * Status satu bulan untuk seorang siswa.
 * @param bayarMap Map kunciBulan -> baris pembayaran_spp
 * @returns 'lunas' | 'tidak_wajib' | 'bebas' | 'menunggak' | 'bulan_ini' | 'belum'
 */
export function statusBulan(siswa, bulan, tahun, bayarMap, pengaturan) {
  const k = kunciBulan(bulan, tahun);
  if (bayarMap && bayarMap.has(k)) return 'lunas';
  const masuk = parseTgl(siswa.tanggal_masuk);
  if (masuk && kunciBulan(bulan, tahun) < kunciBulan(masuk.m, masuk.y)) return 'tidak_wajib';
  if (nominalSPP(siswa, pengaturan, bulan, tahun) === 0) return 'bebas';
  if (siswa.status && siswa.status !== 'aktif') return 'tidak_wajib';
  const now = parseTgl(hariIni());
  const kNow = kunciBulan(now.m, now.y);
  if (k < kNow) return 'menunggak';
  if (k === kNow) return 'bulan_ini';
  return 'belum';
}

export const STATUS_INFO = {
  lunas:       { label: 'Lunas',           cls: 'lunas' },
  menunggak:   { label: 'Menunggak',       cls: 'menunggak' },
  bulan_ini:   { label: 'Bulan ini',       cls: 'bulan-ini' },
  belum:       { label: 'Belum jatuh tempo', cls: 'belum' },
  tidak_wajib: { label: 'Tidak wajib',     cls: 'tidak-wajib' },
  bebas:       { label: 'Bebas SPP',       cls: 'bebas' },
};

/** Bulan yang belum dibayar s.d. bulan ini (tunggakan) dalam satu TA */
export function tunggakanSiswa(siswa, ta, bayarMap, pengaturan) {
  return bulanTA(ta).filter((b) => {
    const s = statusBulan(siswa, b.bulan, b.tahun, bayarMap, pengaturan);
    return s === 'menunggak' || s === 'bulan_ini';
  });
}

/** Kelompokkan pembayaran_spp menjadi Map siswa_id -> Map kunciBulan -> row */
export function petaBayar(rows) {
  const m = new Map();
  for (const r of rows) {
    if (!m.has(r.siswa_id)) m.set(r.siswa_id, new Map());
    m.get(r.siswa_id).set(kunciBulan(r.bulan, r.tahun), r);
  }
  return m;
}
