// Struk ESC/POS untuk printer thermal Bluetooth lewat aplikasi Android "RawBT"
// (alamat rawbt:base64,...). Teks saja (ASCII) agar cocok dengan hampir semua printer thermal murah.
import { rupiah, tglIndo, terbilang, NAMA_BULAN } from './format.js';
import { labelJenis } from './state.js';

export const RAWBT_PLAY_STORE = 'https://play.google.com/store/apps/details?id=ru.a402d.rawbtprinter';

const ESC = 0x1b, GS = 0x1d;
const PERINTAH = {
  awal: [ESC, 0x40],                 // reset printer
  kiri: [ESC, 0x61, 0], tengah: [ESC, 0x61, 1],
  tebal: [ESC, 0x45, 1], biasa: [ESC, 0x45, 0],
  besar: [GS, 0x21, 0x11], normal: [GS, 0x21, 0x00],   // huruf 2x lebar & tinggi
  potong: [GS, 0x56, 66, 0],          // potong kertas (diabaikan printer tanpa pemotong)
};

/** Hanya karakter ASCII yang aman dicetak */
function ascii(s) {
  return String(s ?? '')
    .replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/·/g, '-')
    .normalize('NFKD').replace(/[^\x20-\x7E]/g, '');
}

/** Pecah teks menjadi beberapa baris selebar n karakter (memotong per kata) */
export function bungkus(teks, n) {
  const kata = ascii(teks).split(/\s+/).filter(Boolean);
  const baris = [];
  let b = '';
  for (let k of kata) {
    while (k.length > n) { if (b) { baris.push(b); b = ''; } baris.push(k.slice(0, n)); k = k.slice(n); }
    if (!b) b = k;
    else if ((b + ' ' + k).length <= n) b += ' ' + k;
    else { baris.push(b); b = k; }
  }
  if (b) baris.push(b);
  return baris.length ? baris : [''];
}

/** Teks kiri & kanan dalam satu baris; jika tidak muat, kiri dibungkus dan nominal di baris terakhir */
export function kiriKanan(kiri, kanan, n) {
  kanan = ascii(kanan);
  const ruang = n - kanan.length - 1;
  const bk = bungkus(kiri, Math.max(ruang, 8));
  const akhir = bk.pop();
  return [...bk, akhir.padEnd(n - kanan.length) + kanan];
}

function labelNilai(label, nilai, n, lebarLabel) {
  const awal = (label.padEnd(lebarLabel) + ': ');
  const sisa = bungkus(nilai, n - awal.length);
  return sisa.map((s, i) => (i === 0 ? awal : ' '.repeat(awal.length)) + s);
}

/**
 * Susun struk kwitansi sebagai byte ESC/POS.
 * @param {number} kolom 32 (kertas 58 mm) atau 48 (kertas 80 mm)
 */
export function strukKwitansi(p, siswa, { spp = [], lain = [] }, no, petugas = '', kolom = 32) {
  const out = [];
  const cmd = (c) => out.push(...c);
  const teks = (t = '') => { for (const ch of ascii(t)) out.push(ch.charCodeAt(0)); out.push(0x0a); };
  const garis = (c = '-') => teks(c.repeat(kolom));

  const baris = [
    ...spp.map((r) => ({ ket: `SPP ${NAMA_BULAN[r.bulan - 1]} ${r.tahun}`, nominal: r.nominal })),
    ...lain.map((r) => ({ ket: `${labelJenis(r.jenis)}${r.catatan ? ' (' + r.catatan + ')' : ''}`, nominal: r.nominal })),
  ];
  const total = baris.reduce((a, b) => a + b.nominal, 0);
  const tgl = (spp[0] || lain[0] || {}).tanggal_bayar;

  cmd(PERINTAH.awal);
  cmd(PERINTAH.tengah); cmd(PERINTAH.tebal);
  bungkus(p.nama_singkat, kolom).forEach(teks);
  cmd(PERINTAH.biasa);
  [p.alamat_2, p.alamat_1].forEach((a) => bungkus(a, kolom).forEach(teks));
  garis('=');
  cmd(PERINTAH.besar); teks('KWITANSI'); cmd(PERINTAH.normal);
  bungkus('No: ' + no, kolom).forEach(teks);
  cmd(PERINTAH.kiri);
  teks();
  const lbl = 9;
  [['Tanggal', tglIndo(tgl)], ['NIS', siswa.nis], ['Nama Anak', siswa.nama_anak], ['Nama Wali', siswa.nama_wali], ['Kelompok', siswa.kelompok || '-']]
    .forEach(([l, v]) => labelNilai(l, v, kolom, lbl).forEach(teks));
  garis();
  baris.forEach((b) => kiriKanan(b.ket, rupiah(b.nominal), kolom).forEach(teks));
  garis();
  cmd(PERINTAH.tebal); kiriKanan('TOTAL', rupiah(total), kolom).forEach(teks); cmd(PERINTAH.biasa);
  bungkus('Terbilang: ' + terbilang(total), kolom).forEach(teks);
  teks();
  cmd(PERINTAH.tengah);
  bungkus(`${p.tempat_ttd}, ${tglIndo(tgl)}`, kolom).forEach(teks);
  teks('Penerima,');
  teks(); teks(); teks();
  cmd(PERINTAH.tebal); bungkus(petugas || p.bendahara || '(....................)', kolom).forEach(teks); cmd(PERINTAH.biasa);
  teks();
  bungkus('Terima kasih', kolom).forEach(teks);
  teks(); teks(); teks();
  cmd(PERINTAH.potong);
  return new Uint8Array(out);
}

/** Ubah byte menjadi alamat rawbt:base64,... */
export function alamatRawBT(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return 'rawbt:base64,' + btoa(bin);
}

export const diAndroid = () => /Android/i.test(navigator.userAgent);
