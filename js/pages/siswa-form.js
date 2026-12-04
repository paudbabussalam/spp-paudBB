import { getSiswa, tambahSiswa, ubahSiswa, hapusSiswa, buatTagihan, daftarSiswa } from '../lib/db.js';
import { state, isAdmin } from '../lib/state.js';
import { h, rupiah, hariIni } from '../lib/format.js';
import { dataForm, gagal, sukses, konfirmasi, denganLoading } from '../lib/ui.js';

export async function render(el, params) {
  const p = state.pengaturan;
  const id = params[0];
  const s = id ? await getSiswa(id) : null;
  if (id && !s) { el.innerHTML = '<div class="card empty">Data siswa tidak ditemukan.</div>'; return; }
  const v = (k) => h(s?.[k] ?? '');
  const mode = !s || s.nominal_spp_khusus === null ? 'normal' : s.nominal_spp_khusus === 0 ? 'bebas' : 'khusus';
  const kelompok = [...new Set([...p.daftar_kelompok, s?.kelompok].filter(Boolean))];

  el.innerHTML = `
  <div class="page-head">
    <div><h1>${s ? 'Ubah Data Siswa' : 'Tambah Siswa Baru'}</h1>${s ? `<p class="muted">NIS ${h(s.nis)}</p>` : '<p class="muted">NIS dibuat otomatis jika dikosongkan.</p>'}</div>
    <a href="${s ? '#/siswa/' + s.id : '#/siswa'}" class="btn polos">← Kembali</a>
  </div>
  <form id="f" class="card" novalidate>
    <h2>Data Anak</h2>
    <div class="form-grid">
      <div class="field"><label class="req">Nama Lengkap Anak</label><input name="nama_anak" required value="${v('nama_anak')}" /></div>
      <div class="field"><label>Nama Panggilan</label><input name="nama_panggilan" value="${v('nama_panggilan')}" /></div>
      <div class="field"><label>Jenis Kelamin</label><select name="jenis_kelamin">
        <option value="">-</option><option value="L" ${s?.jenis_kelamin === 'L' ? 'selected' : ''}>Laki-laki</option><option value="P" ${s?.jenis_kelamin === 'P' ? 'selected' : ''}>Perempuan</option></select></div>
      <div class="field"><label>Tempat Lahir</label><input name="tempat_lahir" value="${v('tempat_lahir')}" /></div>
      <div class="field"><label>Tanggal Lahir</label><input type="date" name="tanggal_lahir" value="${v('tanggal_lahir')}" max="${hariIni()}" /></div>
      <div class="field"><label>Kelompok</label><select name="kelompok"><option value="">-</option>
        ${kelompok.map((k) => `<option ${s?.kelompok === k ? 'selected' : ''}>${h(k)}</option>`).join('')}</select></div>
      <div class="field"><label class="req">Tanggal Masuk</label><input type="date" name="tanggal_masuk" required value="${s ? v('tanggal_masuk') : hariIni()}" />
        <div class="hint">Bulan sebelum tanggal masuk tidak dihitung tunggakan.</div></div>
      <div class="field"><label>NIS</label><input name="nis" value="${v('nis')}" placeholder="Otomatis" /></div>
      ${s ? `<div class="field"><label>Status</label><select name="status">
        ${['aktif', 'lulus', 'keluar'].map((x) => `<option value="${x}" ${s.status === x ? 'selected' : ''}>${x[0].toUpperCase() + x.slice(1)}</option>`).join('')}</select></div>` : ''}
    </div>

    <h2 class="mt">Data Wali</h2>
    <div class="form-grid">
      <div class="field"><label class="req">Nama Wali</label><input name="nama_wali" required value="${v('nama_wali')}" /></div>
      <div class="field"><label>Hubungan</label><input name="hubungan_wali" list="hub" value="${v('hubungan_wali')}" placeholder="Ayah / Ibu / Kakek…" />
        <datalist id="hub"><option>Ayah</option><option>Ibu</option><option>Kakek</option><option>Nenek</option><option>Paman</option><option>Bibi</option><option>Kakak</option></datalist></div>
      <div class="field"><label>No. HP / WhatsApp Wali</label><input name="no_hp_wali" type="tel" inputmode="tel" value="${v('no_hp_wali')}" placeholder="08xxxxxxxxxx" /></div>
      <div class="field" style="grid-column:1/-1"><label>Alamat</label><input name="alamat" value="${v('alamat')}" /></div>
    </div>

    <h2 class="mt">SPP</h2>
    <div class="field">
      <label class="check"><input type="radio" name="mode_spp" value="normal" ${mode === 'normal' ? 'checked' : ''}/> Normal (${rupiah(p.nominal_spp)}/bulan)</label>
      <label class="check"><input type="radio" name="mode_spp" value="khusus" ${mode === 'khusus' ? 'checked' : ''}/> Keringanan (nominal khusus)</label>
      <label class="check"><input type="radio" name="mode_spp" value="bebas" ${mode === 'bebas' ? 'checked' : ''}/> Bebas SPP (gratis)</label>
    </div>
    <div class="form-grid" id="box-keringanan">
      <div class="field" id="box-nom"><label class="req">Nominal SPP Khusus / bulan</label><input name="nominal_khusus" type="number" min="1" step="1" value="${mode === 'khusus' ? s.nominal_spp_khusus : ''}" /></div>
      <div class="field"><label class="req">Keterangan Keringanan</label><input name="keterangan_keringanan" value="${v('keterangan_keringanan')}" placeholder="mis. Anak yatim, saudara kandung" /></div>
    </div>

    ${!s ? `
    <h2 class="mt">Uang Masuk & Seragam</h2>
    <label class="check"><input type="checkbox" name="buat_tagihan" ${p.nominal_uang_masuk || p.nominal_seragam ? 'checked' : 'disabled'} />
      Buat tagihan Uang Masuk (${rupiah(p.nominal_uang_masuk)}) dan Seragam (${rupiah(p.nominal_seragam)})</label>
    ${!p.nominal_uang_masuk && !p.nominal_seragam ? '<div class="hint">Nominal belum diatur. Admin dapat mengisinya di menu Pengaturan.</div>' : '<div class="hint">Matikan untuk siswa lama yang sudah melunasi sebelum memakai aplikasi ini.</div>'}` : ''}

    <div class="row mt between">
      <div>${s && isAdmin() ? '<button type="button" class="btn merah kecil" id="b-hapus">Hapus Siswa</button>' : ''}</div>
      <button class="btn besar" type="submit">💾 Simpan</button>
    </div>
  </form>`;

  const f = el.querySelector('#f');
  const sinkron = () => {
    const m = f.mode_spp.value;
    el.querySelector('#box-keringanan').classList.toggle('hidden', m === 'normal');
    el.querySelector('#box-nom').classList.toggle('hidden', m !== 'khusus');
  };
  f.querySelectorAll('[name=mode_spp]').forEach((r) => r.addEventListener('change', sinkron));
  sinkron();

  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = f.querySelector('button[type=submit]');
    denganLoading(btn, async () => {
      const d = dataForm(f);
      const err = [];
      if (!d.nama_anak) err.push('Nama anak wajib diisi');
      if (!d.nama_wali) err.push('Nama wali wajib diisi');
      if (!d.tanggal_masuk) err.push('Tanggal masuk wajib diisi');
      const modeSpp = d.mode_spp;
      let nominal = null;
      if (modeSpp === 'khusus') {
        nominal = parseInt(d.nominal_khusus, 10);
        if (!(nominal > 0)) err.push('Nominal SPP khusus harus lebih dari 0');
      } else if (modeSpp === 'bebas') nominal = 0;
      if (modeSpp !== 'normal' && !d.keterangan_keringanan) err.push('Keterangan keringanan wajib diisi');
      if (err.length) { gagal(err.join('. ')); return; }

      const data = {
        nama_anak: d.nama_anak, nama_panggilan: d.nama_panggilan, jenis_kelamin: d.jenis_kelamin,
        tempat_lahir: d.tempat_lahir, tanggal_lahir: d.tanggal_lahir, kelompok: d.kelompok,
        tanggal_masuk: d.tanggal_masuk, nama_wali: d.nama_wali, hubungan_wali: d.hubungan_wali,
        no_hp_wali: d.no_hp_wali, alamat: d.alamat, nis: d.nis,
        nominal_spp_khusus: nominal, keterangan_keringanan: modeSpp === 'normal' ? null : d.keterangan_keringanan,
      };
      try {
        if (s) {
          data.status = d.status;
          if (!data.nis) delete data.nis;
          await ubahSiswa(s.id, data);
          sukses('Data siswa disimpan.');
          location.hash = '#/siswa/' + s.id;
        } else {
          const sama = (await daftarSiswa()).find((x) => x.nama_anak.trim().toLowerCase() === data.nama_anak.toLowerCase()
            && x.nama_wali.trim().toLowerCase() === data.nama_wali.toLowerCase());
          if (sama && !(await konfirmasi('Data mungkin ganda', `<p>Sudah ada siswa <b>${h(sama.nama_anak)}</b> dengan wali <b>${h(sama.nama_wali)}</b> (NIS ${h(sama.nis)}, status ${h(sama.status)}).</p><p>Tetap tambahkan sebagai siswa baru?</p>`, { ya: 'Tetap Tambahkan' }))) return;
          const baru = await tambahSiswa(data);
          if (f.buat_tagihan?.checked) {
            if (p.nominal_uang_masuk) await buatTagihan(baru.id, 'uang_masuk', p.nominal_uang_masuk);
            if (p.nominal_seragam) await buatTagihan(baru.id, 'seragam', p.nominal_seragam);
          }
          sukses(`${baru.nama_anak} ditambahkan (NIS ${baru.nis}).`);
          const lanjut = f.buat_tagihan?.checked
            ? await konfirmasi('Siswa baru tersimpan', `<p>Catat pembayaran <b>uang masuk & seragam</b> untuk <b>${h(baru.nama_anak)}</b> sekarang?</p>`, { ya: 'Ya, Catat Sekarang', kelas: 'oranye' })
            : false;
          location.hash = lanjut ? `#/bayar/${baru.id}?tab=lain` : '#/siswa/' + baru.id;
        }
      } catch (e2) { gagal(e2); }
    });
  });

  el.querySelector('#b-hapus')?.addEventListener('click', async () => {
    if (!(await konfirmasi('Hapus siswa?', `<p>Data <b>${h(s.nama_anak)}</b> akan dihapus permanen. Siswa yang sudah punya transaksi tidak bisa dihapus; ubah statusnya menjadi <b>Keluar</b>.</p>`, { ya: 'Hapus', kelas: 'merah' }))) return;
    try {
      await hapusSiswa(s.id);
      sukses('Siswa dihapus.');
      location.hash = '#/siswa';
    } catch (e) { gagal(e); }
  });
}
