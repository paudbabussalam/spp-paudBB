// Templat pesan pengingat tunggakan (WhatsApp) — bisa diubah admin di Pengaturan
import { rupiah, NAMA_BULAN } from './format.js';

export const PENGINGAT_BAWAAN = `Assalamu'alaikum Bapak/Ibu {nama_wali},

Kami dari {sekolah} ingin menyampaikan dengan hormat bahwa pembayaran SPP ananda *{nama_anak}* untuk bulan {daftar_bulan} belum kami terima.

Total: *{total}* ({jumlah_bulan} bulan).
{biaya_lain}
Mohon dapat diselesaikan bila berkenan. Jika sudah membayar, mohon abaikan pesan ini. Terima kasih atas perhatian dan kerja samanya.

Hormat kami,
Bendahara {sekolah}`;

/** Kode isian yang bisa dipakai di templat */
export const KODE_ISIAN = [
  ['{nama_wali}', 'Nama wali'],
  ['{nama_anak}', 'Nama anak'],
  ['{kelompok}', 'Kelompok anak'],
  ['{daftar_bulan}', 'Bulan yang belum dibayar'],
  ['{jumlah_bulan}', 'Jumlah bulan'],
  ['{total}', 'Total tunggakan SPP'],
  ['{biaya_lain}', 'Rincian biaya lain yang belum lunas (kosong jika tidak ada)'],
  ['{total_semua}', 'Total SPP + biaya lain'],
  ['{sekolah}', 'Nama sekolah'],
  ['{bendahara}', 'Nama bendahara'],
  ['{telepon}', 'No. HP sekolah'],
];

/**
 * Isi templat untuk satu anak.
 * @param {object} d { siswa, bulan: [{bulan,tahun}], totalSPP, biayaLain: [{label, sisa}] }
 */
export function isiPengingat(templat, p, d) {
  const totalLain = d.biayaLain.reduce((a, b) => a + b.sisa, 0);
  const nilai = {
    nama_wali: d.siswa.nama_wali || '',
    nama_anak: d.siswa.nama_anak || '',
    kelompok: d.siswa.kelompok || '-',
    daftar_bulan: d.bulan.map((b) => `${NAMA_BULAN[b.bulan - 1]} ${b.tahun}`).join(', ') || '-',
    jumlah_bulan: String(d.bulan.length),
    total: rupiah(d.totalSPP),
    biaya_lain: d.biayaLain.length
      ? `\nBiaya lain yang belum lunas:\n${d.biayaLain.map((b) => `• ${b.label}: ${rupiah(b.sisa)}`).join('\n')}\n`
      : '',
    total_semua: rupiah(d.totalSPP + totalLain),
    sekolah: p.nama_singkat || '',
    bendahara: p.bendahara || '',
    telepon: p.telepon || '',
  };
  return String(templat || PENGINGAT_BAWAAN)
    .replace(/\{(\w+)\}/g, (m, k) => (k in nilai ? nilai[k] : m))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
