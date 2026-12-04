import { kwitansi, getSiswa, getProfil } from '../lib/db.js';
import { state, isAdmin } from '../lib/state.js';
import { h, waLink } from '../lib/format.js';
import { kwitansiHTML, pesanWAKwitansi } from '../lib/doc.js';
import { cetak, unduhPDF } from '../lib/print.js';
import { dialogBatal } from '../lib/batal.js';

export async function render(el, [no], query) {
  const p = state.pengaturan;
  const data = await kwitansi(no);
  const r0 = data.spp[0] || data.lain[0];
  if (!r0) { el.innerHTML = `<div class="card empty">Kwitansi <b>${h(no)}</b> tidak ditemukan (mungkin sudah dibatalkan).<br/><a href="#/">Beranda</a></div>`; return; }
  const [s, petugas] = await Promise.all([getSiswa(r0.siswa_id), r0.petugas_id ? getProfil(r0.petugas_id).catch(() => null) : null]);
  let ukuran = localStorage.getItem('ukuran-kwitansi') || 'a5k';

  el.innerHTML = `
  ${query.baru ? `<div class="alert biru">✅ Pembayaran berhasil disimpan untuk <b>${h(s.nama_anak)}</b>.</div>` : ''}
  <div class="page-head">
    <div><h1>Kwitansi</h1><p class="muted">${h(no)}</p></div>
    <div class="row">
      <select id="ukuran" style="width:auto">
        <option value="a5k">Kertas A5 / HVS</option><option value="thermal">Printer thermal 58 mm</option>
      </select>
      <button class="btn" id="b-cetak">🖨️ Cetak</button>
      <button class="btn garis" id="b-pdf">⬇ PDF</button>
      ${s.no_hp_wali ? `<a class="btn hijau" target="_blank" rel="noopener" href="${waLink(s.no_hp_wali, pesanWAKwitansi(p, s, data, no))}">📱 Kirim WA ke Wali</a>` : '<span class="small muted">No. HP wali belum diisi</span>'}
    </div>
  </div>
  <div class="preview-area" id="prev"></div>
  <div class="row mt">
    <a href="#/siswa/${s.id}" class="btn polos">Detail Siswa</a>
    <a href="#/bayar/${s.id}" class="btn polos">Bayar Lagi</a>
    <a href="#/scan" class="btn oranye">📷 Scan Kartu Berikutnya</a>
    ${isAdmin() ? '<button class="btn merah kecil" id="b-batal">Batalkan Transaksi</button>' : ''}
  </div>`;

  const prev = el.querySelector('#prev');
  const gambar = () => {
    prev.innerHTML = `<div class="paper ${ukuran}">${kwitansiHTML(p, s, data, no, petugas?.nama)}</div>`;
  };
  const sel = el.querySelector('#ukuran');
  sel.value = ukuran;
  sel.addEventListener('change', () => { ukuran = sel.value; localStorage.setItem('ukuran-kwitansi', ukuran); gambar(); });
  gambar();

  el.querySelector('#b-cetak').addEventListener('click', () => cetak(prev, ukuran === 'thermal' ? 'thermal' : 'A5 portrait', '0'));
  el.querySelector('#b-pdf').addEventListener('click', () => {
    const papr = prev.querySelector('.paper');
    const tinggi = Math.ceil(papr.getBoundingClientRect().height * 25.4 / 96);
    unduhPDF(prev, `Kwitansi ${s.nama_anak} ${no.replace(/\//g, '-')}`, { orientation: 'p', format: ukuran === 'thermal' ? [58, tinggi] : [148, Math.max(tinggi, 105)] });
  });
  el.querySelector('#b-batal')?.addEventListener('click', () => dialogBatal(no, () => { location.hash = '#/siswa/' + s.id; }));
}
