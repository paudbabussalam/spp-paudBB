// Memuat library dari CDN hanya saat dibutuhkan (agar aplikasi cepat terbuka)
const CDN = {
  qr: 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js',
  scanner: 'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js',
  xlsx: 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
  html2canvas: 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',
  jspdf: 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js',
};
const cache = {};

function muat(url) {
  if (!cache[url]) {
    cache[url] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = url;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => { delete cache[url]; reject(new Error('Gagal memuat library. Periksa koneksi internet.')); };
      document.head.appendChild(s);
    });
  }
  return cache[url];
}

export async function libQR() { await muat(CDN.qr); return window.qrcode; }
export async function libScanner() { await muat(CDN.scanner); return window.Html5Qrcode; }
export async function libXLSX() { await muat(CDN.xlsx); return window.XLSX; }
export async function libPDF() {
  await Promise.all([muat(CDN.html2canvas), muat(CDN.jspdf)]);
  return { html2canvas: window.html2canvas, jsPDF: window.jspdf.jsPDF };
}

/** Buat SVG QR code (tajam saat dicetak) */
export async function qrSVG(teks) {
  const qrcode = await libQR();
  const qr = qrcode(0, 'M');
  // Mode alfanumerik (huruf besar, angka, ':' '-') -> QR lebih kecil, titik lebih besar, lebih mudah di-scan
  qr.addData(teks, /^[0-9A-Z $%*+\-./:]*$/.test(teks) ? 'Alphanumeric' : 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const m = 2; // tepi putih (quiet zone)
  let path = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) path += `M${c + m} ${r + m}h1v1h-1z`;
    }
  }
  const w = n + m * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${w}" shape-rendering="crispEdges" role="img" aria-label="QR code"><rect width="${w}" height="${w}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}

/** Isi QR pada kartu SPP: "B:" + token (huruf besar) */
export const isiQRKartu = (siswa) => 'B:' + String(siswa.qr_token).toUpperCase();
