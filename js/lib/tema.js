// Identitas sekolah (nama, logo) & warna tema aplikasi.
// Disimpan di tabel pengaturan; salinannya disimpan di perangkat agar halaman login & layar muat
// langsung tampil dengan logo dan warna sekolah.
import { state } from './state.js';

export const LOGO_BAWAAN = 'assets/logo.png';
const KUNCI_CACHE = 'spp-identitas';

export const TEMA_BAWAAN = { warna_tema: '#1D4289', warna_aksen: '#F0A229' };

/** Pilihan tema siap pakai: [nama, warna utama, warna aksen] */
export const PRESET_TEMA = [
  ['Biru Klasik', '#1D4289', '#F0A229'],
  ['Hijau Daun', '#1B6B3A', '#F2C14E'],
  ['Hijau Tosca', '#0F766E', '#FBBF24'],
  ['Merah Marun', '#8B1E2D', '#F4B942'],
  ['Ungu', '#5B2A86', '#F6AD55'],
  ['Biru Langit', '#0B6AA2', '#FFB703'],
  ['Coklat Kayu', '#6B4226', '#E9B44C'],
  ['Merah Muda', '#A3245C', '#FFC857'],
  ['Abu Gelap', '#334155', '#38BDF8'],
];

// ---------- utilitas warna ----------
const hexKeRgb = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgbKeHex = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
/** campur dua warna: t = 0 → a, t = 1 → b */
const campur = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const PUTIH = [255, 255, 255];
const HITAM = [0, 0, 0];

function luminansi(rgb) {
  const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function kontras(a, b) {
  const [l1, l2] = [luminansi(a), luminansi(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
export const warnaValid = (hex) => Boolean(hexKeRgb(hex));

/** Gelapkan warna utama seperlunya agar tulisan putih di atasnya tetap terbaca */
function cukupGelap(rgb) {
  let c = rgb;
  for (let i = 0; i < 20 && kontras(c, PUTIH) < 4.5; i++) c = campur(c, HITAM, 0.08);
  return c;
}

/** Hitung seluruh variabel warna dari dua warna pilihan */
export function variabelTema(warnaTema, warnaAksen) {
  const utama = cukupGelap(hexKeRgb(warnaTema) || hexKeRgb(TEMA_BAWAAN.warna_tema));
  const aksen = hexKeRgb(warnaAksen) || hexKeRgb(TEMA_BAWAAN.warna_aksen);
  const tua = campur(utama, HITAM, 0.32);
  const teksAksen = kontras(aksen, tua) >= 3.5 ? tua : PUTIH;
  return {
    '--biru': rgbKeHex(utama),
    '--biru-tua': rgbKeHex(tua),
    '--biru-muda': rgbKeHex(campur(utama, PUTIH, 0.9)),
    '--latar': rgbKeHex(campur(utama, PUTIH, 0.96)),
    '--latar-2': rgbKeHex(campur(utama, PUTIH, 0.975)),
    '--fokus': `rgba(${utama.map(Math.round).join(',')}, .15)`,
    '--bayang': `0 2px 10px rgba(${tua.map(Math.round).join(',')}, .08)`,
    '--oranye': rgbKeHex(aksen),
    '--oranye-muda': rgbKeHex(campur(aksen, PUTIH, 0.84)),
    '--oranye-bayang': `rgba(${aksen.join(',')}, .55)`,
    '--coklat': rgbKeHex(cukupGelap(campur(aksen, HITAM, 0.45))),
    '--teks-aksen': rgbKeHex(teksAksen),
  };
}

export function terapkanTema(warnaTema, warnaAksen) {
  const v = variabelTema(warnaTema, warnaAksen);
  const root = document.documentElement.style;
  Object.entries(v).forEach(([k, val]) => root.setProperty(k, val));
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', v['--biru']);
}

// ---------- identitas ----------
export function bacaCache() {
  try { return JSON.parse(localStorage.getItem(KUNCI_CACHE) || 'null'); } catch { return null; }
}
function simpanCache(d) {
  try { localStorage.setItem(KUNCI_CACHE, JSON.stringify(d)); } catch { /* penyimpanan penuh/diblokir */ }
}

/** Alamat gambar logo sekolah (logo unggahan admin, atau file bawaan) */
export function logoSrc(p = state.pengaturan) {
  return p?.logo || (!p && bacaCache()?.logo) || LOGO_BAWAAN;
}

/** Terapkan nama, logo & warna sekolah ke halaman (judul tab, ikon, warna) dan simpan salinannya */
export function terapkanIdentitas(p, simpan = true) {
  if (!p) return;
  terapkanTema(p.warna_tema, p.warna_aksen);
  if (p.nama_singkat && !identitasBelumDiisi(p)) document.title = `SPP ${p.nama_singkat}`;
  const ikon = document.querySelector('link[rel=icon]');
  if (ikon) ikon.href = p.logo || 'assets/favicon.png';
  document.querySelectorAll('img[data-logo]').forEach((img) => { img.src = p.logo || LOGO_BAWAAN; });
  if (simpan) {
    simpanCache({
      nama_singkat: p.nama_singkat, nama_lembaga: p.nama_lembaga, alamat_1: p.alamat_1,
      logo: p.logo || null, warna_tema: p.warna_tema, warna_aksen: p.warna_aksen,
      vars: variabelTema(p.warna_tema, p.warna_aksen), // dipakai skrip kecil di index.html sebelum aplikasi dimuat
    });
  }
}

/** Identitas untuk halaman login (sebelum masuk). Gagal → pakai salinan di perangkat. */
export async function identitasPublik(sb) {
  try {
    const { data, error } = await sb.rpc('identitas_publik');
    if (error) throw error;
    if (data) { terapkanIdentitas(data); return data; }
  } catch { /* database lama / offline */ }
  return bacaCache();
}

/** Nama sekolah masih isian bawaan (instalasi baru yang belum diatur) */
export const identitasBelumDiisi = (p) => !p || p.nama_singkat === 'NAMA SEKOLAH';

/**
 * Perkecil gambar logo yang dipilih admin menjadi PNG persegi (maks. 256 px) dalam bentuk data URL.
 */
export function olahLogo(file, ukuran = 256) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) { reject(new Error('Pilih file gambar (PNG/JPG).')); return; }
    if (file.size > 8 * 1024 * 1024) { reject(new Error('Ukuran gambar terlalu besar (maks. 8 MB).')); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const skala = Math.min(1, ukuran / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * skala));
      const hh = Math.max(1, Math.round(img.naturalHeight * skala));
      const c = document.createElement('canvas');
      c.width = w; c.height = hh;
      const ctx = c.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, hh);
      URL.revokeObjectURL(url);
      let data = c.toDataURL('image/png');
      if (data.length > 380000) data = c.toDataURL('image/jpeg', 0.85); // foto besar → JPG
      resolve(data);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gambar tidak bisa dibaca.')); };
    img.src = url;
  });
}
