// Pengaturan → Lembaga / Unit (mis. KB & TK dalam satu yayasan)
import { tambahLembaga, ubahLembaga, hapusLembaga, simpanPengaturan } from '../lib/db.js';
import { state } from '../lib/state.js';
import { segarkanLayout } from '../app.js';
import { h, rupiah } from '../lib/format.js';
import { gagal, sukses, konfirmasi, denganLoading, modal } from '../lib/ui.js';
import { olahLogo, LOGO_BAWAAN } from '../lib/tema.js';

export function pasangLembaga(box) {
  const p = state.pengaturan;
  const daftar = state.lembaga || [];
  const dbLama = !('nomor_per_lembaga' in p);
  const dipakai = new Set(daftar.flatMap((l) => l.kelompok || []));
  const tanpa = p.daftar_kelompok.filter((k) => !dipakai.has(k));

  box.innerHTML = `
    <h2>Lembaga / Unit</h2>
    <p class="small muted" style="margin-top:0">Gunakan jika satu aplikasi dipakai <b>beberapa lembaga</b>, misalnya <b>KB</b> dan <b>TK</b> di bawah satu yayasan. Setiap lembaga bisa punya kop, kepala, kode NIS/kwitansi, SPP standar, dan daftar kelompok sendiri. Siswa otomatis masuk lembaga sesuai kelompoknya. Jika daftar ini kosong, aplikasi berjalan sebagai <b>satu lembaga</b> memakai Data Lembaga di atas.</p>
    ${dbLama ? '<div class="alert merah">Fitur ini membutuhkan database versi terbaru. Jalankan ulang <b>supabase/schema.sql</b> di Supabase → SQL Editor.</div>' : ''}
    ${daftar.length ? `
    <div class="table-wrap"><table class="tbl">
      <thead><tr><th>Kode</th><th>Lembaga</th><th>Kelompok</th><th class="num">SPP standar</th><th>Kepala</th><th></th></tr></thead>
      <tbody>${daftar.map((l) => `<tr>
        <td><b>${h(l.kode)}</b></td>
        <td><b>${h(l.nama_singkat)}</b><div class="small muted">${h(l.nama_lembaga)}</div></td>
        <td>${(l.kelompok || []).map((k) => `<span class="badge biru">${h(k)}</span>`).join(' ') || '<span class="badge merah">belum ada</span>'}</td>
        <td class="num">${l.nominal_spp === null || l.nominal_spp === undefined ? `<span class="muted">ikut umum (${rupiah(p.nominal_spp)})</span>` : rupiah(l.nominal_spp)}</td>
        <td>${h(l.kepala_sekolah || '-')}</td>
        <td class="right nowrap"><button class="btn kecil garis" data-ubah="${h(l.kode)}">✏️ Ubah</button> <button class="btn kecil polos" data-hapus="${h(l.kode)}">Hapus</button></td>
      </tr>`).join('')}</tbody></table></div>
    ${tanpa.length ? `<div class="alert mt">Kelompok <b>${tanpa.map(h).join(', ')}</b> belum masuk lembaga mana pun. Siswanya memakai identitas umum (Data Lembaga di atas).</div>` : ''}
    <label class="check mt"><input type="checkbox" id="lb-pisah" ${p.nomor_per_lembaga !== false ? 'checked' : ''} ${dbLama ? 'disabled' : ''} />
      <span><b>Nomor NIS & kwitansi terpisah per lembaga</b> (mis. KB-2026-001 dan KW/KB/2026/12/0001). Jika tidak dicentang, semua lembaga memakai satu urutan dengan kode sekolah umum.</span></label>
    <p class="small muted">Laporan bisa dipilih per lembaga (kop & tanda tangan lembaga itu) atau <b>Semua lembaga</b> (kop umum/yayasan beserta ringkasan per lembaga).</p>` : ''}
    <button class="btn ${daftar.length ? 'garis' : ''} mt" id="lb-tambah" ${dbLama ? 'disabled' : ''}>➕ Tambah Lembaga</button>`;

  box.querySelector('#lb-tambah').addEventListener('click', () => formLembaga(null));
  box.querySelectorAll('[data-ubah]').forEach((b) => b.addEventListener('click', () => formLembaga(daftar.find((l) => l.kode === b.dataset.ubah))));
  box.querySelectorAll('[data-hapus]').forEach((b) => b.addEventListener('click', async () => {
    const l = daftar.find((x) => x.kode === b.dataset.hapus);
    if (!(await konfirmasi('Hapus lembaga?', `<p>Lembaga <b>${h(l.nama_singkat)}</b> akan dihapus. Data siswa & pembayaran <b>tidak</b> ikut terhapus; siswa di kelompok ${h((l.kelompok || []).join(', ') || '-')} akan memakai identitas umum. Tarif SPP semester khusus lembaga ini ikut dihapus, dan akun petugas yang dibatasi ke lembaga ini menjadi bisa melihat semua.</p>`, { ya: 'Hapus', kelas: 'merah' }))) return;
    try { await hapusLembaga(l.kode); sukses('Lembaga dihapus.'); await segarkanLayout(); } catch (err) { gagal(err); }
  }));
  box.querySelector('#lb-pisah')?.addEventListener('change', async (e) => {
    try { await simpanPengaturan({ nomor_per_lembaga: e.target.checked }); sukses('Pengaturan nomor disimpan. Berlaku untuk NIS & kwitansi berikutnya.'); state.pengaturan.nomor_per_lembaga = e.target.checked; }
    catch (err) { gagal(err); e.target.checked = !e.target.checked; }
  });
}

function formLembaga(l) {
  const p = state.pengaturan;
  const milikLain = new Map((state.lembaga || []).filter((x) => x.kode !== l?.kode).flatMap((x) => (x.kelompok || []).map((k) => [k, x.nama_singkat])));
  let logo = l?.logo || null;
  const ph = (k) => (p[k] ? `kosong = ikut umum: ${p[k]}` : 'kosong = ikut identitas umum');
  const m = modal(`
    <h2>${l ? 'Ubah' : 'Tambah'} Lembaga</h2>
    <form novalidate>
      <div class="form-grid">
        <div class="field"><label class="req">Kode (untuk NIS & kwitansi)</label><input name="kode" value="${h(l?.kode || '')}" ${l ? 'disabled' : ''} maxlength="8" placeholder="mis. KB atau TK" style="text-transform:uppercase" />
          <div class="hint">${l ? 'Kode tidak bisa diubah.' : '2–8 huruf/angka tanpa spasi.'}</div></div>
        <div class="field"><label class="req">Nama Singkat</label><input name="nama_singkat" value="${h(l?.nama_singkat || '')}" placeholder="mis. TK AL-IKHLAS" /></div>
        <div class="field" style="grid-column:1/-1"><label class="req">Nama Lembaga (baris 1 kop)</label><input name="nama_lembaga" value="${h(l?.nama_lembaga || '')}" placeholder="mis. TAMAN KANAK-KANAK AL-IKHLAS" /></div>
        <div class="field" style="grid-column:1/-1"><label>Alamat baris 2</label><input name="alamat_1" value="${h(l?.alamat_1 || '')}" placeholder="${h(ph('alamat_1'))}" /></div>
        <div class="field" style="grid-column:1/-1"><label>Alamat baris 3</label><input name="alamat_2" value="${h(l?.alamat_2 || '')}" placeholder="${h(ph('alamat_2'))}" /></div>
        <div class="field"><label>Telepon</label><input name="telepon" value="${h(l?.telepon || '')}" placeholder="${h(ph('telepon'))}" /></div>
        <div class="field"><label>Email</label><input name="email" value="${h(l?.email || '')}" placeholder="${h(ph('email'))}" /></div>
        <div class="field"><label>Tempat tanda tangan</label><input name="tempat_ttd" value="${h(l?.tempat_ttd || '')}" placeholder="${h(ph('tempat_ttd'))}" /></div>
        <div class="field"><label>Jabatan penanda tangan</label><input name="jabatan_kepala" value="${h(l?.jabatan_kepala || 'Kepala')}" placeholder="Kepala" /></div>
        <div class="field"><label>Nama Kepala</label><input name="kepala_sekolah" value="${h(l?.kepala_sekolah || '')}" placeholder="${h(ph('kepala_sekolah'))}" /></div>
        <div class="field"><label>Nama Bendahara</label><input name="bendahara" value="${h(l?.bendahara || '')}" placeholder="${h(ph('bendahara'))}" /></div>
        <div class="field"><label>SPP standar per bulan (Rp)</label><input name="nominal_spp" type="number" min="0" step="1" value="${l?.nominal_spp ?? ''}" placeholder="kosong = ikut umum (${rupiah(p.nominal_spp)})" />
          <div class="hint">Tarif per semester khusus lembaga ini bisa diatur di <b>SPP per Semester</b>.</div></div>
        <div class="field"><label>Urutan tampil</label><input name="urutan" type="number" step="1" value="${l?.urutan ?? (state.lembaga || []).length + 1}" /></div>
      </div>
      <div class="field"><label class="req">Kelompok milik lembaga ini</label>
        <div class="row" style="gap:.3rem 1rem">${p.daftar_kelompok.map((k) => `<label class="check" style="margin:0"><input type="checkbox" name="kel" value="${h(k)}" ${(l?.kelompok || []).includes(k) ? 'checked' : ''} ${milikLain.has(k) ? 'disabled' : ''} /> <span>${h(k)}${milikLain.has(k) ? ` <span class="small muted">(${h(milikLain.get(k))})</span>` : ''}</span></label>`).join('')}</div>
        <div class="hint">Nama kelompok & tingkatnya diatur di kartu <b>Kelompok & Tingkat</b> (mis. <i>KB</i> tingkat 1, <i>TK A</i> tingkat 2, <i>TK B1</i> & <i>TK B2</i> tingkat 3), sehingga saat naik tahun ajaran anak KB naik ke TK A.</div></div>
      <div class="row" style="align-items:center">
        <img class="logo-pratinjau" id="lb-logo" alt="Logo" style="width:64px;height:64px" />
        <label class="btn garis kecil" style="cursor:pointer">📁 Logo khusus lembaga (opsional)<input type="file" accept="image/*" id="lb-file" hidden /></label>
        <button type="button" class="btn polos kecil" id="lb-logo-umum">Pakai logo umum</button>
      </div>
      <div class="aksi"><button type="button" class="btn polos" data-tutup>Batal</button><button class="btn">💾 Simpan</button></div>
    </form>`, { lebar: true });
  const f = m.el.querySelector('form');
  const gambarLogo = () => { m.el.querySelector('#lb-logo').src = logo || p.logo || LOGO_BAWAAN; };
  gambarLogo();
  m.el.querySelector('#lb-file').addEventListener('change', async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try { logo = await olahLogo(file); gambarLogo(); } catch (err) { gagal(err); }
  });
  m.el.querySelector('#lb-logo-umum').addEventListener('click', () => { logo = null; gambarLogo(); });
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = (n) => String(f[n].value || '').trim();
    const kode = (l ? l.kode : v('kode')).toUpperCase();
    const kel = [...f.querySelectorAll('[name=kel]:checked')].map((x) => x.value);
    const err = [];
    if (!/^[A-Z0-9]{2,8}$/.test(kode)) err.push('Kode harus 2–8 huruf/angka tanpa spasi');
    if (!l && (state.lembaga || []).some((x) => x.kode === kode)) err.push(`Kode ${kode} sudah dipakai`);
    if (!v('nama_singkat')) err.push('Nama singkat wajib diisi');
    if (!v('nama_lembaga')) err.push('Nama lembaga wajib diisi');
    if (!kel.length) err.push('Pilih minimal satu kelompok');
    const nom = v('nominal_spp') === '' ? null : parseInt(v('nominal_spp'), 10);
    if (nom !== null && !(nom >= 0)) err.push('SPP standar tidak valid');
    if (err.length) { gagal(err.join('. ') + '.'); return; }
    const data = {
      nama_singkat: v('nama_singkat'), nama_lembaga: v('nama_lembaga'), alamat_1: v('alamat_1'), alamat_2: v('alamat_2'),
      telepon: v('telepon'), email: v('email'), tempat_ttd: v('tempat_ttd'), jabatan_kepala: v('jabatan_kepala') || 'Kepala',
      kepala_sekolah: v('kepala_sekolah'), bendahara: v('bendahara'), nominal_spp: nom, urutan: parseInt(v('urutan'), 10) || 0,
      kelompok: kel, logo,
    };
    denganLoading(f.querySelector('button:not([type=button])'), async () => {
      try {
        if (l) await ubahLembaga(l.kode, data); else await tambahLembaga({ kode, ...data });
        sukses(`Lembaga ${data.nama_singkat} disimpan.`);
        m.tutup();
        await segarkanLayout();
      } catch (err2) { gagal(err2); }
    });
  });
}
