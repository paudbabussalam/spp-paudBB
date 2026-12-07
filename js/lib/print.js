// Cetak, unduh PDF, ekspor Excel
import { libPDF, libXLSX } from './libs.js';
import { gagal, toast } from './ui.js';
import { namaFile } from './format.js';

const PX_PER_MM = 96 / 25.4;

function tungguGambar(root) {
  const imgs = [...root.querySelectorAll('img')];
  return Promise.all(imgs.map((im) => (im.complete ? 1 : new Promise((r) => { im.onload = im.onerror = r; }))));
}

/**
 * Cetak elemen-elemen .paper
 * @param {Element} sumber elemen berisi .paper
 * @param {string} ukuran nilai CSS @page size, mis. 'A4 portrait'
 * @param {string} margin margin @page
 */
export async function cetak(sumber, ukuran = 'A4 portrait', margin = '12mm') {
  const root = document.getElementById('print-root');
  root.innerHTML = '';
  sumber.querySelectorAll('.paper').forEach((p) => root.appendChild(p.cloneNode(true)));
  if (ukuran === 'thermal' || ukuran === 'thermal80') {
    // tinggi kertas thermal mengikuti isi
    const p = sumber.querySelector('.paper');
    const tinggi = Math.ceil(p.getBoundingClientRect().height / PX_PER_MM) + 6;
    ukuran = `${ukuran === 'thermal80' ? 80 : 58}mm ${tinggi}mm`;
  }
  let st = document.getElementById('page-style');
  if (!st) { st = document.createElement('style'); st.id = 'page-style'; document.head.appendChild(st); }
  st.textContent = `@page { size: ${ukuran}; margin: ${margin}; }`;
  await tungguGambar(root);
  document.body.classList.add('mencetak');
  const bersih = () => {
    document.body.classList.remove('mencetak');
    root.innerHTML = '';
    window.removeEventListener('afterprint', bersih);
  };
  window.addEventListener('afterprint', bersih);
  setTimeout(() => window.print(), 50);
}

/**
 * Unduh PDF dari elemen-elemen .paper (tiap .paper = 1 halaman atau lebih)
 * @param {Element} sumber
 * @param {string} nama nama file tanpa .pdf
 * @param {{orientation?: 'p'|'l', format?: string|number[]}} opsi
 */
export async function unduhPDF(sumber, nama, { orientation = 'p', format = 'a4' } = {}) {
  toast('Menyiapkan PDF…');
  try {
    const { html2canvas, jsPDF } = await libPDF();
    const pdf = new jsPDF({ orientation, unit: 'mm', format });
    const W = pdf.internal.pageSize.getWidth();
    const H = pdf.internal.pageSize.getHeight();
    const papers = [...sumber.querySelectorAll('.paper')];
    await tungguGambar(sumber);
    for (let i = 0; i < papers.length; i++) {
      const canvas = await html2canvas(papers[i], { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false });
      const img = canvas.toDataURL('image/jpeg', 0.92);
      const imgH = (canvas.height * W) / canvas.width;
      if (i > 0) pdf.addPage(format, orientation);
      if (imgH <= H + 0.5) {
        pdf.addImage(img, 'JPEG', 0, 0, W, imgH);
      } else {
        let sisa = imgH; let y = 0; let first = true;
        while (sisa > 0.5) {
          if (!first) pdf.addPage(format, orientation);
          pdf.addImage(img, 'JPEG', 0, y, W, imgH);
          sisa -= H; y -= H; first = false;
        }
      }
    }
    pdf.save(namaFile(nama) + '.pdf');
  } catch (e) {
    gagal('Gagal membuat PDF: ' + e.message);
  }
}

/**
 * Ekspor Excel dengan kop di bagian atas
 * @param {object} o { p (pengaturan), judul, sub, header: [], rows: [[]], footer?: [], nama, lebar?: [] }
 */
export async function eksporExcel({ p, judul, sub = '', header, rows, footer, nama, lebar, tambahan }) {
  try {
    const XLSX = await libXLSX();
    const n = header.length;
    const aoa = [
      [p.nama_lembaga], [p.alamat_1], [p.alamat_2], ['email: ' + p.email], [],
      [judul.toUpperCase()], [sub], [],
      header, ...rows,
    ];
    if (footer) aoa.push(footer);
    if (tambahan && tambahan.length) aoa.push([], ...tambahan); // mis. ringkasan per lembaga
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!merges'] = [0, 1, 2, 3, 5, 6].map((r) => ({ s: { r, c: 0 }, e: { r, c: Math.max(n - 1, 0) } }));
    ws['!cols'] = (lebar || header.map((hd, i) => {
      const maks = Math.max(String(hd).length, ...rows.map((r) => String(r[i] ?? '').length));
      return Math.min(Math.max(maks + 2, 6), 45);
    })).map((w) => ({ wch: w }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Laporan');
    XLSX.writeFile(wb, namaFile(nama) + '.xlsx');
  } catch (e) {
    gagal('Gagal membuat Excel: ' + e.message);
  }
}

/** Ekspor beberapa sheet sekaligus (backup) */
export async function eksporBanyakSheet(sheets, nama) {
  const XLSX = await libXLSX();
  const wb = XLSX.utils.book_new();
  for (const [judul, rows] of Object.entries(sheets)) {
    const ws = XLSX.utils.json_to_sheet(rows.map((r) => {
      const o = {};
      for (const [k, v] of Object.entries(r)) o[k] = Array.isArray(v) ? v.join(', ') : (v && typeof v === 'object' ? JSON.stringify(v) : v);
      return o;
    }));
    XLSX.utils.book_append_sheet(wb, ws, judul.slice(0, 31));
  }
  XLSX.writeFile(wb, namaFile(nama) + '.xlsx');
}

export function unduhTeks(isi, nama, tipe = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([isi], { type: tipe }));
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
