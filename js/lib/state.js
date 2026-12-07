// State global aplikasi
export const state = {
  session: null,
  profil: null,
  pengaturan: null,
  jenisBiaya: [],   // daftar jenis biaya selain SPP (uang masuk, seragam, ATK, ...)
  tarif: [],        // tarif SPP per tahun ajaran & semester (umum / per lembaga)
  lembaga: [],      // lembaga/unit (mis. KB & TK); kosong = satu lembaga
  kelompok: null,   // [{nama, tingkat, lulus, urutan}]; null = database lama (belum ada tabel kelompok)
  dbPerluUpdate: false,
};
export const isAdmin = () => state.profil?.peran === 'admin';
/** Kode singkat sekolah untuk NIS & nomor kwitansi (mis. SKL) */
export const kodeSekolah = () => state.pengaturan?.kode_sekolah || 'SKL';

export function navigasi(hash) {
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = hash;
}

/** Nama jenis biaya dari kodenya: 'uang_atk' -> 'Uang ATK' */
export function labelJenis(kode) {
  if (kode === 'spp') return 'SPP';
  return state.jenisBiaya.find((j) => j.kode === kode)?.nama
    || String(kode || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
