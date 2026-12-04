// Format angka, tanggal, teks — semua dalam Bahasa Indonesia
export const NAMA_BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
export const BULAN_SINGKAT = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
export const ROMAWI = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
export const JENIS_LABEL = { spp: 'SPP', uang_masuk: 'Uang Masuk', seragam: 'Seragam' };

const fmtAngka = new Intl.NumberFormat('id-ID');
export const angka = (n) => fmtAngka.format(Math.round(Number(n) || 0));
export const rupiah = (n) => 'Rp ' + angka(n);

/** Escape HTML agar aman dari XSS */
export function h(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Tanggal hari ini di zona WITA (Asia/Makassar) -> 'YYYY-MM-DD' */
export function tanggalWITA(waktu = new Date()) {
  // formatToParts: tidak bergantung pada format bawaan locale browser
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Makassar', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(waktu).map((x) => [x.type, x.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export const hariIni = () => tanggalWITA();

/** Parse 'YYYY-MM-DD' tanpa geser zona waktu */
export function parseTgl(s) {
  if (!s) return null;
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return { y, m, d };
}

/** '2026-12-04' -> '4 Desember 2026' */
export function tglIndo(s) {
  const t = parseTgl(s);
  if (!t) return '-';
  return `${t.d} ${NAMA_BULAN[t.m - 1]} ${t.y}`;
}
/** '2026-12-04' -> '04/12/2026' */
export function tglPendek(s) {
  const t = parseTgl(s);
  if (!t) return '-';
  return `${String(t.d).padStart(2, '0')}/${String(t.m).padStart(2, '0')}/${t.y}`;
}

export function inisial(nama) {
  return String(nama || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

/** Nomor HP Indonesia -> format WhatsApp 62xxx */
export function noWA(no) {
  let d = String(no || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  return d;
}
export function waLink(no, pesan) {
  const n = noWA(no);
  return `https://wa.me/${n}?text=${encodeURIComponent(pesan)}`;
}

/** Terbilang Bahasa Indonesia: 40000 -> 'empat puluh ribu' */
export function terbilang(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  const s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  const f = (x) => {
    if (x < 12) return s[x];
    if (x < 20) return f(x - 10) + ' belas';
    if (x < 100) return f(Math.floor(x / 10)) + ' puluh' + (x % 10 ? ' ' + f(x % 10) : '');
    if (x < 200) return 'seratus' + (x - 100 ? ' ' + f(x - 100) : '');
    if (x < 1000) return f(Math.floor(x / 100)) + ' ratus' + (x % 100 ? ' ' + f(x % 100) : '');
    if (x < 2000) return 'seribu' + (x - 1000 ? ' ' + f(x - 1000) : '');
    if (x < 1e6) return f(Math.floor(x / 1000)) + ' ribu' + (x % 1000 ? ' ' + f(x % 1000) : '');
    if (x < 1e9) return f(Math.floor(x / 1e6)) + ' juta' + (x % 1e6 ? ' ' + f(x % 1e6) : '');
    return f(Math.floor(x / 1e9)) + ' miliar' + (x % 1e9 ? ' ' + f(x % 1e9) : '');
  };
  if (n === 0) return 'nol rupiah';
  const t = f(n).replace(/\s+/g, ' ').trim();
  return t.charAt(0).toUpperCase() + t.slice(1) + ' rupiah';
}

export function debounce(fn, ms = 250) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

/** Nama file aman */
export function namaFile(s) {
  return String(s).replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim();
}
