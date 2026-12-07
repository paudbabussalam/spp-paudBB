// Kelompok & tingkat: kelompok setara (mis. TK B1 & TK B2) memakai tingkat yang sama.
import { state } from './state.js';

/** Daftar kelompok terurut tingkat (database lama: dibentuk dari daftar_kelompok, satu kelompok per tingkat) */
export function daftarTingkat() {
  if (Array.isArray(state.kelompok)) {
    return [...state.kelompok].sort((a, b) => a.tingkat - b.tingkat || a.urutan - b.urutan || a.nama.localeCompare(b.nama));
  }
  const d = state.pengaturan?.daftar_kelompok || [];
  return d.map((nama, i) => ({ nama, tingkat: i + 1, lulus: i === d.length - 1, urutan: i + 1 }));
}

/**
 * Rencana naik tahun ajaran, sama persis dengan fungsi naik_tahun_ajaran di database:
 * kelompok bertanda lulus (atau tanpa tingkat berikutnya) -> lulus; lainnya -> kelompok pertama di tingkat berikutnya.
 * @returns [{ nama, tingkat, tujuan: string|null (null = lulus), setara: string[] (kelompok lain di tingkat tujuan) }]
 */
export function petaNaik(daftar = daftarTingkat()) {
  return daftar.map((k) => {
    const atas = daftar.filter((x) => x.tingkat > k.tingkat);
    if (k.lulus || !atas.length) return { ...k, tujuan: null, setara: [] };
    const t = Math.min(...atas.map((x) => x.tingkat));
    const dt = daftar.filter((x) => x.tingkat === t);
    return { ...k, tujuan: dt[0].nama, setara: dt.slice(1).map((x) => x.nama) };
  });
}

/** Ringkasan alur, mis. "Kelompok A → Kelompok B → TK A → TK B1 / TK B2 → Lulus" */
export function alurTingkat(daftar = daftarTingkat()) {
  const per = new Map();
  daftar.forEach((k) => { if (!per.has(k.tingkat)) per.set(k.tingkat, []); per.get(k.tingkat).push(k); });
  return [...per.entries()].sort((a, b) => a[0] - b[0]).map(([t, ks]) => ({ tingkat: t, kelompok: ks }));
}
