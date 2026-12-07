import { kwitansi, getSiswa, getProfil } from '../lib/db.js';
import { state, isAdmin } from '../lib/state.js';
import { h, waLink } from '../lib/format.js';
import { kwitansiHTML, pesanWAKwitansi } from '../lib/doc.js';
import { cetak, unduhPDF } from '../lib/print.js';
import { dialogBatal } from '../lib/batal.js';
import { modal } from '../lib/ui.js';
import { identitasSiswa } from '../lib/lembaga.js';
import { strukKwitansi, alamatRawBT, diAndroid, RAWBT_PLAY_STORE } from '../lib/escpos.js';

export async function render(el, [no], query) {
  const data = await kwitansi(no);
  const r0 = data.spp[0] || data.lain[0];
  if (!r0) { el.innerHTML = `<div class="card empty">Kwitansi <b>${h(no)}</b> tidak ditemukan (mungkin sudah dibatalkan).<br/><a href="#/">Beranda</a></div>`; return; }
  const [s, petugas] = await Promise.all([getSiswa(r0.siswa_id), r0.petugas_id ? getProfil(r0.petugas_id).catch(() => null) : null]);
  const p = identitasSiswa(s); // kop & nama lembaga anak ini (TK/KB/...)
  let ukuran = localStorage.getItem('ukuran-kwitansi') || 'a5k';

  el.innerHTML = `
  ${query.baru ? `<div class="alert biru">✅ Pembayaran berhasil disimpan untuk <b>${h(s.nama_anak)}</b>.</div>` : ''}
  <div class="page-head">
    <div><h1>Kwitansi</h1><p class="muted">${h(no)}</p></div>
    <div class="row">
      <select id="ukuran" style="width:auto">
        <option value="a5k">Kertas A5 / HVS</option><option value="thermal">Thermal 58 mm</option><option value="thermal80">Thermal 80 mm</option>
      </select>
      ${diAndroid() ? '<button class="btn oranye" id="b-bt" title="Cetak langsung ke printer thermal Bluetooth lewat aplikasi RawBT">🖨️ Printer Bluetooth</button>' : ''}
      <button class="btn ${diAndroid() ? 'garis' : ''}" id="b-cetak">🖨️ Cetak${diAndroid() ? ' (PDF/WiFi)' : ''}</button>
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
    prev.innerHTML = `<div class="paper ${ukuran === 'thermal80' ? 'thermal thermal80' : ukuran}">${kwitansiHTML(p, s, data, no, petugas?.nama)}</div>`;
  };
  const sel = el.querySelector('#ukuran');
  sel.value = ukuran;
  sel.addEventListener('change', () => { ukuran = sel.value; localStorage.setItem('ukuran-kwitansi', ukuran); gambar(); });
  gambar();

  el.querySelector('#b-cetak').addEventListener('click', () => cetak(prev, ukuran.startsWith('thermal') ? ukuran : 'A5 portrait', '0'));

  // Cetak langsung ke printer thermal Bluetooth (Android + aplikasi RawBT)
  const cetakBT = () => {
    const kolom = ukuran === 'thermal80' ? 48 : 32;
    location.href = alamatRawBT(strukKwitansi(p, s, data, no, petugas?.nama, kolom));
  };
  el.querySelector('#b-bt')?.addEventListener('click', () => {
    if (localStorage.getItem('rawbt-siap') === '1') { cetakBT(); return; }
    const m = modal(`
      <h2>🖨️ Cetak ke Printer Bluetooth</h2>
      <p class="small">HP Android tidak bisa mengirim struk langsung ke printer thermal Bluetooth dari browser. Kita memakai aplikasi gratis <b>RawBT</b> sebagai penghubung. Cukup diatur <b>sekali</b>:</p>
      <ol class="small" style="padding-left:1.2rem">
        <li>Pasang aplikasi <b>RawBT</b> dari Play Store (tombol di bawah).</li>
        <li>Nyalakan printer, lalu sambungkan (pairing) di <b>Pengaturan HP → Bluetooth</b>.</li>
        <li>Buka RawBT → <b>Pengaturan</b> → pilih <b>Bluetooth</b> → pilih nama printer Anda. Atur lebar kertas <b>58 mm</b> (atau 80 mm).</li>
        <li>Tekan <b>Tes</b> di RawBT untuk memastikan printer mencetak.</li>
        <li>Kembali ke sini, pilih ukuran <b>Thermal 58 mm</b> atau <b>80 mm</b>, lalu tekan <b>🖨️ Printer Bluetooth</b>. Jika Android bertanya "Buka dengan", pilih <b>RawBT</b> → <b>Selalu</b>.</li>
      </ol>
      <div class="aksi">
        <a class="btn garis" href="${RAWBT_PLAY_STORE}" target="_blank" rel="noopener">⬇ Pasang RawBT</a>
        <button class="btn oranye" id="b-bt-siap">Sudah, Cetak Sekarang</button>
      </div>`);
    m.el.querySelector('#b-bt-siap').addEventListener('click', () => {
      localStorage.setItem('rawbt-siap', '1');
      m.tutup();
      cetakBT();
    });
  });
  el.querySelector('#b-pdf').addEventListener('click', () => {
    const papr = prev.querySelector('.paper');
    const tinggi = Math.ceil(papr.getBoundingClientRect().height * 25.4 / 96);
    unduhPDF(prev, `Kwitansi ${s.nama_anak} ${no.replace(/\//g, '-')}`, { orientation: 'p', format: ukuran === 'thermal' ? [58, tinggi] : ukuran === 'thermal80' ? [80, tinggi] : [148, Math.max(tinggi, 105)] });
  });
  el.querySelector('#b-batal')?.addEventListener('click', () => dialogBatal(no, () => { location.hash = '#/siswa/' + s.id; }));
}
