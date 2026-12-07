import { daftarSiswa } from '../lib/db.js';
import { kodeSekolah } from '../lib/state.js';
import { h, inisial, debounce, hariIni } from '../lib/format.js';

export async function render(el) {
  const siswa = (await daftarSiswa()).filter((s) => s.status === 'aktif');
  el.innerHTML = `
  <div class="page-head">
    <div><h1>Pembayaran</h1><p class="muted">Scan kartu SPP atau cari nama anak.</p></div>
    <a href="#/scan" class="btn oranye besar">📷 SCAN KARTU SPP</a>
  </div>
  <div class="card">
    <input id="cari" type="search" placeholder="🔍 Ketik nama anak / wali / NIS…" autofocus />
    <div id="hasil" class="mt"></div>
  </div>
  <form class="card mt row" id="f-kw">
    <label style="margin:0" for="no-kw">Cari kwitansi</label>
    <input id="no-kw" class="grow" placeholder="mis. KW/${kodeSekolah()}/2026/12/0001 atau cukup 0001" style="min-width:200px" />
    <button class="btn garis">Buka</button>
  </form>`;
  const hasil = el.querySelector('#hasil');
  const tampil = () => {
    const q = el.querySelector('#cari').value.trim().toLowerCase();
    const list = siswa.filter((s) => !q || [s.nama_anak, s.nama_wali, s.nis, s.nama_panggilan].some((v) => String(v || '').toLowerCase().includes(q))).slice(0, 30);
    hasil.innerHTML = list.length ? list.map((s) => `
      <div class="row" style="padding:.7rem 0;border-bottom:1px solid var(--garis)">
        <div class="avatar" style="width:42px;height:42px;font-size:1rem">${h(inisial(s.nama_anak))}</div>
        <div class="grow"><b>${h(s.nama_anak)}</b><div class="small muted">${h(s.nis)} · ${h(s.kelompok || '-')} · Wali: ${h(s.nama_wali)}</div></div>
        <a class="btn kecil oranye" href="#/bayar/${s.id}">Bayar SPP</a>
        <a class="btn kecil garis" href="#/bayar/${s.id}?tab=lain">Biaya Lain</a>
      </div>`).join('') : '<div class="empty">Tidak ditemukan.</div>';
  };
  tampil();
  el.querySelector('#cari').addEventListener('input', debounce(tampil, 120));
  el.querySelector('#f-kw').addEventListener('submit', (e) => {
    e.preventDefault();
    let no = el.querySelector('#no-kw').value.trim().toUpperCase();
    if (!no) return;
    // nomor pendek (mis. 12) -> nomor lengkap bulan ini
    if (/^\d{1,4}$/.test(no)) { const t = hariIni(); no = `KW/${kodeSekolah()}/${t.slice(0, 4)}/${t.slice(5, 7)}/${no.padStart(4, '0')}`; }
    location.hash = '#/kwitansi/' + encodeURIComponent(no);
  });
}
