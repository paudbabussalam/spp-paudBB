import { getSiswa, sppSiswa, lainSiswa, tagihanSiswa, gantiQR } from '../lib/db.js';
import { state, isAdmin, navigasi } from '../lib/state.js';
import { h, rupiah, tglIndo, waLink } from '../lib/format.js';
import { petaBayar, tunggakanSiswa, totalSPP } from '../lib/semester.js';
import { kepalaSiswaHTML, gridBulanHTML, LEGENDA, ringkasTagihan, badgeStatusTagihan, riwayatHTML } from '../lib/komponen.js';
import { dialogBatal } from '../lib/batal.js';
import { konfirmasi, gagal, sukses } from '../lib/ui.js';

export async function render(el, [id]) {
  const p = state.pengaturan;
  const ta = p.tahun_ajaran_aktif;
  const [s, spp, lain, tagihan] = await Promise.all([getSiswa(id), sppSiswa(id), lainSiswa(id), tagihanSiswa(id)]);
  if (!s) { el.innerHTML = '<div class="card empty">Data siswa tidak ditemukan. <a href="#/siswa">Kembali</a></div>'; return; }
  const peta = petaBayar(spp).get(s.id) || new Map();
  const tunggak = tunggakanSiswa(s, ta, peta, p);
  const tg = ringkasTagihan(tagihan, lain);

  el.innerHTML = `
  <div class="page-head">
    <a href="#/siswa" class="btn polos">← Data Siswa</a>
    <div class="row">
      <a class="btn oranye" href="#/bayar/${s.id}">💰 Bayar SPP</a>
      <a class="btn garis" href="#/bayar/${s.id}?tab=lain">🎒 Biaya Lain</a>
      <a class="btn garis" href="#/kartu?siswa=${s.id}">🪪 Cetak Kartu</a>
      <a class="btn polos" href="#/siswa/${s.id}/edit">✏️ Ubah</a>
    </div>
  </div>
  <div class="card">${kepalaSiswaHTML(s, p)}</div>

  <div class="grid grid-2 mt">
    <div class="card">
      <h2>Biodata</h2>
      <dl class="kv">
        <dt>Panggilan</dt><dd>${h(s.nama_panggilan || '-')}</dd>
        <dt>Jenis Kelamin</dt><dd>${s.jenis_kelamin === 'L' ? 'Laki-laki' : s.jenis_kelamin === 'P' ? 'Perempuan' : '-'}</dd>
        <dt>Tempat, Tgl Lahir</dt><dd>${h(s.tempat_lahir || '-')}, ${tglIndo(s.tanggal_lahir)}</dd>
        <dt>Tanggal Masuk</dt><dd>${tglIndo(s.tanggal_masuk)}</dd>
        <dt>Alamat</dt><dd>${h(s.alamat || '-')}</dd>
        <dt>No. HP Wali</dt><dd>${s.no_hp_wali ? `${h(s.no_hp_wali)} <a class="btn kecil hijau" target="_blank" rel="noopener" href="${waLink(s.no_hp_wali, `Assalamu'alaikum Bapak/Ibu ${s.nama_wali}, `)}">WhatsApp</a>` : '-'}</dd>
      </dl>
      ${isAdmin() ? '<button class="btn kecil polos mt" id="b-qr">🔄 Buat Ulang QR (kartu hilang)</button>' : ''}
    </div>
    <div class="card">
      <div class="row between"><h2 style="margin:0">Biaya Lain</h2><a class="small" href="#/bayar/${s.id}?tab=lain">Bayar / tambah tagihan →</a></div>
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>Jenis</th><th>TA</th><th class="num">Tagihan</th><th class="num">Dibayar</th><th class="num">Sisa</th><th>Status</th></tr></thead>
        <tbody>${tg.length ? tg.map((t) => `<tr><td>${h(t.label)}</td><td class="small nowrap">${h(t.ta)}</td><td class="num">${rupiah(t.total)}</td><td class="num">${rupiah(t.sudah)}</td><td class="num">${rupiah(t.sisa)}</td><td>${badgeStatusTagihan(t.status)}</td></tr>`).join('') : '<tr><td colspan="6" class="muted center">Belum ada tagihan biaya.</td></tr>'}</tbody>
      </table></div>
    </div>
  </div>

  <div class="card mt">
    <div class="row between"><h2>Status SPP · TA ${h(ta)}</h2>
      ${tunggak.length ? `<span class="badge merah">Belum bayar s.d. bulan ini: ${tunggak.length} bulan (${rupiah(totalSPP(s, p, tunggak))})</span>` : '<span class="badge hijau">Tidak ada tunggakan</span>'}</div>
    ${LEGENDA}
    ${gridBulanHTML(s, ta, peta, p)}
  </div>

  <div class="card mt">
    <h2>Riwayat Transaksi</h2>
    <div id="riwayat">${riwayatHTML(spp, lain)}</div>
  </div>`;

  el.querySelector('#riwayat').addEventListener('click', (e) => {
    const b = e.target.closest('[data-batal]');
    if (b) dialogBatal(b.dataset.batal, () => navigasi(location.hash));
  });
  el.querySelector('#b-qr')?.addEventListener('click', async () => {
    if (!(await konfirmasi('Buat ulang QR?', '<p>QR pada kartu lama <b>tidak akan berlaku lagi</b>. Setelah ini, cetak ulang kartu SPP untuk siswa ini.</p>', { ya: 'Buat Ulang QR' }))) return;
    try { await gantiQR(s.id); sukses('QR baru dibuat. Silakan cetak ulang kartu.'); location.hash = `#/kartu?siswa=${s.id}`; }
    catch (e) { gagal(e); }
  });
}
