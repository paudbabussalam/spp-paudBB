import { sb, simpanPengaturan, daftarProfil, semuaTabel, naikTahunAjaran, logAktivitas, pesanError, hapusData } from '../lib/db.js';
import { pasangKelolaAkun } from './akun.js';
import { state, isAdmin } from '../lib/state.js';
import { segarkanLayout } from '../app.js';
import { h, rupiah, hariIni, tglIndo } from '../lib/format.js';
import { dataForm, gagal, sukses, konfirmasi, denganLoading, tanya, modal } from '../lib/ui.js';
import { eksporBanyakSheet, unduhTeks } from '../lib/print.js';
import { taSesudah, parseTA } from '../lib/semester.js';

export async function render(el) {
  const p = state.pengaturan;
  const admin = isAdmin();

  el.innerHTML = `
  <div class="page-head"><div><h1>⚙️ Pengaturan & Menu Lainnya</h1><p class="muted">Masuk sebagai <b>${h(state.profil.nama)}</b> (${admin ? 'Admin' : 'Petugas'})</p></div></div>

  <div class="grid grid-4">
    <a class="stat" href="#/bayar" style="text-decoration:none;color:inherit"><div class="value">💰</div><div class="label">Pembayaran</div></a>
    <a class="stat oranye" href="#/kartu" style="text-decoration:none;color:inherit"><div class="value">🪪</div><div class="label">Cetak Kartu SPP</div></a>
    <a class="stat hijau" href="#/siswa/baru" style="text-decoration:none;color:inherit"><div class="value">➕</div><div class="label">Tambah Siswa</div></a>
    <a class="stat merah" href="#/laporan?tab=tunggakan" style="text-decoration:none;color:inherit"><div class="value">⚠️</div><div class="label">Tunggakan</div></a>
  </div>

  <div class="card mt">
    <h2>Akun Saya</h2>
    <div class="row"><span class="muted">${h(state.session.user.email || '')}</span>
      <button class="btn kecil garis" id="b-pass">🔑 Ganti Kata Sandi</button>
      <button class="btn kecil oranye" id="b-out">Keluar</button></div>
  </div>

  ${!admin ? `
  <div class="card mt">
    <h2>Info Sekolah</h2>
    <dl class="kv"><dt>Tahun Ajaran</dt><dd>${h(p.tahun_ajaran_aktif)}</dd><dt>SPP / bulan</dt><dd>${rupiah(p.nominal_spp)}</dd>
      <dt>Uang Masuk</dt><dd>${rupiah(p.nominal_uang_masuk)}</dd><dt>Seragam</dt><dd>${rupiah(p.nominal_seragam)}</dd></dl>
    <p class="small muted">Pengaturan hanya dapat diubah oleh admin.</p>
  </div>` : `
  <form class="card mt" id="f-lembaga">
    <h2>Data Lembaga (Kop Surat)</h2>
    <div class="form-grid">
      <div class="field" style="grid-column:1/-1"><label>Nama Lembaga (baris 1 kop)</label><input name="nama_lembaga" value="${h(p.nama_lembaga)}" required /></div>
      <div class="field"><label>Nama Singkat</label><input name="nama_singkat" value="${h(p.nama_singkat)}" required /></div>
      <div class="field"><label>Tempat (untuk tanda tangan)</label><input name="tempat_ttd" value="${h(p.tempat_ttd)}" required /></div>
      <div class="field" style="grid-column:1/-1"><label>Alamat baris 2</label><input name="alamat_1" value="${h(p.alamat_1)}" required /></div>
      <div class="field" style="grid-column:1/-1"><label>Alamat baris 3</label><input name="alamat_2" value="${h(p.alamat_2)}" required /></div>
      <div class="field"><label>Telepon</label><input name="telepon" value="${h(p.telepon)}" required /></div>
      <div class="field"><label>Email</label><input name="email" type="email" value="${h(p.email)}" required /></div>
      <div class="field"><label>Nama Kepala PAUD</label><input name="kepala_sekolah" value="${h(p.kepala_sekolah)}" placeholder="untuk tanda tangan laporan" /></div>
      <div class="field"><label>Nama Bendahara</label><input name="bendahara" value="${h(p.bendahara)}" placeholder="untuk kartu & laporan" /></div>
    </div>
    <p class="small muted">Logo diambil dari file <code>assets/logo.png</code> di repository. Ganti file tersebut untuk mengubah logo.</p>
    <button class="btn">💾 Simpan Data Lembaga</button>
  </form>

  <form class="card mt" id="f-biaya">
    <h2>Biaya & Tahun Ajaran</h2>
    <div class="form-grid">
      <div class="field"><label>SPP per bulan (Rp)</label><input name="nominal_spp" type="number" min="0" step="1" value="${p.nominal_spp}" required /></div>
      <div class="field"><label>Uang Masuk (Rp)</label><input name="nominal_uang_masuk" type="number" min="0" step="1" value="${p.nominal_uang_masuk}" required /></div>
      <div class="field"><label>Seragam (Rp)</label><input name="nominal_seragam" type="number" min="0" step="1" value="${p.nominal_seragam}" required /></div>
      <div class="field"><label>Tahun Ajaran Aktif</label><input name="tahun_ajaran_aktif" value="${h(p.tahun_ajaran_aktif)}" pattern="\\d{4}/\\d{4}" required /></div>
      <div class="field" style="grid-column:1/-1"><label>Daftar Kelompok (urut dari terendah, pisahkan koma)</label>
        <input name="daftar_kelompok" value="${h(p.daftar_kelompok.join(', '))}" required />
        <div class="hint">Dipakai untuk naik kelompok: kelompok terakhir dianggap lulus.</div></div>
    </div>
    <div class="hint mb">Perubahan nominal SPP berlaku untuk pembayaran berikutnya; pembayaran yang sudah tercatat tidak berubah. Nominal uang masuk & seragam berlaku untuk siswa baru.</div>
    <button class="btn">💾 Simpan Biaya</button>
  </form>

  <div class="card mt" id="kelola-akun"></div>

  <div class="card mt">
    <h2>Backup Data</h2>
    <p class="small muted">Simpan salinan seluruh data secara berkala (misalnya setiap akhir bulan).</p>
    <div class="row"><button class="btn garis" id="b-bk-xls">⬇ Backup Excel</button><button class="btn polos" id="b-bk-json">⬇ Backup JSON</button></div>
  </div>

  <div class="card mt">
    <h2>Naik Tahun Ajaran</h2>
    <p class="small">Dilakukan sekali di awal tahun ajaran baru (Juli). Proses ini akan:</p>
    <ul class="small"><li>Mengubah tahun ajaran <b>${h(p.tahun_ajaran_aktif)}</b> → <b>${h(taSesudah(p.tahun_ajaran_aktif))}</b></li>
      <li>Siswa <b>${h(p.daftar_kelompok.at(-1) || '-')}</b> menjadi <b>Lulus</b></li>
      ${p.daftar_kelompok.slice(0, -1).map((k, i) => `<li>Siswa <b>${h(k)}</b> naik ke <b>${h(p.daftar_kelompok[i + 1])}</b></li>`).join('')}</ul>
    <button class="btn merah" id="b-naik">Naik Tahun Ajaran</button>
  </div>

  <details class="card mt zona-bahaya">
    <summary><b style="color:var(--merah)">⚠️ Zona Berbahaya — Hapus Data</b> <span class="small muted">(klik untuk membuka)</span></summary>
    <div class="mt">
      <p class="small">Gunakan hanya untuk membersihkan data contoh/uji coba sebelum memasukkan data asli. <b>Akun pengguna dan pengaturan tidak ikut terhapus.</b> Data yang sudah dihapus <b>tidak bisa dikembalikan</b> dari aplikasi.</p>
      <div class="field">
        <label class="check"><input type="radio" name="mode-hapus" value="transaksi" checked /> <span>Hapus semua <b>transaksi</b> saja (data siswa tetap)</span></label>
        <label class="check"><input type="radio" name="mode-hapus" value="semua" /> <span>Hapus semua <b>siswa + transaksi</b> (NIS & kwitansi mulai dari awal)</span></label>
      </div>
      <label class="check mb"><input type="checkbox" id="hapus-backup" checked /> <span>Unduh backup Excel otomatis sebelum menghapus (disarankan)</span></label>
      <button class="btn merah" id="b-hapus-lanjut">Lanjutkan…</button>
    </div>
  </details>

  <div class="card mt">
    <div class="row between"><h2>Log Aktivitas</h2><button class="btn kecil polos" id="b-log">Tampilkan 100 terakhir</button></div>
    <div id="log"></div>
  </div>`}`;

  el.querySelector('#b-out').addEventListener('click', () => document.querySelector('[data-keluar]').click());
  el.querySelector('#b-pass').addEventListener('click', async () => {
    const v = await tanya('Ganti Kata Sandi', 'Kata sandi baru (min. 6 karakter)', { tipe: 'password' });
    if (v === null) return;
    if (v.length < 6) { gagal('Kata sandi minimal 6 karakter.'); return; }
    const { error } = await sb.auth.updateUser({ password: v });
    if (error) gagal(pesanError(error)); else sukses('Kata sandi berhasil diganti.');
  });
  if (!admin) return;

  const simpan = (form, olah) => form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    denganLoading(form.querySelector('button.btn:last-of-type'), async () => {
      try {
        await simpanPengaturan(olah(dataForm(form)));
        sukses('Pengaturan disimpan.');
        await segarkanLayout();
      } catch (err) { gagal(err); }
    });
  });
  simpan(el.querySelector('#f-lembaga'), (d) => ({ ...d, kepala_sekolah: d.kepala_sekolah || '', bendahara: d.bendahara || '' }));
  simpan(el.querySelector('#f-biaya'), (d) => {
    const kel = String(d.daftar_kelompok || '').split(',').map((x) => x.trim()).filter(Boolean);
    if (!kel.length) throw new Error('Minimal satu kelompok.');
    const ta = parseTA(d.tahun_ajaran_aktif);
    if (!/^\d{4}\/\d{4}$/.test(d.tahun_ajaran_aktif || '') || ta.th2 !== ta.th1 + 1) throw new Error('Tahun ajaran harus seperti 2026/2027 (tahun kedua = tahun pertama + 1).');
    return {
      nominal_spp: parseInt(d.nominal_spp, 10) || 0,
      nominal_uang_masuk: parseInt(d.nominal_uang_masuk, 10) || 0,
      nominal_seragam: parseInt(d.nominal_seragam, 10) || 0,
      tahun_ajaran_aktif: d.tahun_ajaran_aktif,
      daftar_kelompok: [...new Set(kel)],
    };
  });

  pasangKelolaAkun(el.querySelector('#kelola-akun'));

  el.querySelector('#b-bk-xls').addEventListener('click', (e) => denganLoading(e.currentTarget, async () => {
    try { await eksporBanyakSheet(await semuaTabel(), `Backup SPP PAUD Babussalam ${hariIni()}`); }
    catch (err) { gagal(err); }
  }));
  el.querySelector('#b-bk-json').addEventListener('click', (e) => denganLoading(e.currentTarget, async () => {
    try { unduhTeks(JSON.stringify({ dibuat: new Date().toISOString(), ...(await semuaTabel()) }, null, 2), `Backup SPP PAUD Babussalam ${hariIni()}.json`); }
    catch (err) { gagal(err); }
  }));

  el.querySelector('#b-naik').addEventListener('click', async () => {
    const baru = taSesudah(p.tahun_ajaran_aktif);
    const v = await tanya('Naik Tahun Ajaran', `Ketik ${baru} untuk konfirmasi`, { ya: 'Proses', hint: 'Pastikan sudah membuat backup data. Proses ini tidak bisa dibatalkan otomatis.' });
    if (v === null) return;
    if (v.trim() !== baru) { gagal('Konfirmasi tidak sesuai. Proses dibatalkan.'); return; }
    try {
      const hasil = await naikTahunAjaran();
      sukses(`Tahun ajaran sekarang ${hasil}.`);
      await segarkanLayout();
      location.hash = '#/pengaturan';
    } catch (e) { gagal(e); }
  });

  el.querySelector('#b-hapus-lanjut').addEventListener('click', async (ev) => {
    const mode = el.querySelector('[name=mode-hapus]:checked').value;
    const semua = mode === 'semua';
    let data;
    try { data = await denganLoading(ev.currentTarget, () => semuaTabel()); }
    catch (e) { gagal(e); return; }
    const nSiswa = data.siswa.length;
    const nTrx = data.pembayaran_spp.length + data.pembayaran_lain.length;
    const m = modal(`
      <h2 style="color:var(--merah)">${semua ? 'Hapus Semua Siswa & Transaksi' : 'Hapus Semua Transaksi'}</h2>
      <div class="alert merah">Yang akan dihapus permanen:
        <ul style="margin:.4rem 0 0">${semua ? `<li><b>${nSiswa}</b> data siswa</li>` : ''}<li><b>${data.pembayaran_spp.length}</b> pembayaran SPP</li><li><b>${data.pembayaran_lain.length}</b> pembayaran uang masuk/seragam</li></ul></div>
      <form autocomplete="off">
        <div class="field"><label class="req">Ketik <b>HAPUS</b> (huruf besar)</label><input name="konf" autocomplete="off" autocapitalize="characters" /></div>
        <div class="field"><label class="req">Kata sandi login Anda</label><input name="sandi" type="password" autocomplete="current-password" />
          <div class="hint">Untuk memastikan yang menghapus benar-benar admin.</div></div>
        <div class="aksi"><button type="button" class="btn polos" data-tutup>Batal</button><button class="btn merah" disabled>Hapus Permanen</button></div>
      </form>`);
    const f = m.el.querySelector('form');
    const btn = f.querySelector('.btn.merah');
    const cekSiap = () => { btn.disabled = !(f.konf.value.trim() === 'HAPUS' && f.sandi.value.length > 0); };
    let sudahBackup = false; // backup cukup sekali walau kata sandi sempat salah
    f.addEventListener('input', cekSiap);
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      if (btn.disabled) return;
      denganLoading(btn, async () => {
        try {
          if (el.querySelector('#hapus-backup').checked && (nSiswa || nTrx) && !sudahBackup) {
            await eksporBanyakSheet(data, `Backup sebelum hapus ${hariIni()}`);
            sudahBackup = true;
          }
          const hasil = await hapusData(mode, 'HAPUS', f.sandi.value);
          m.tutup();
          sukses('Selesai: ' + hasil);
        } catch (err) { gagal(err); f.sandi.value = ''; cekSiap(); }
      });
    });
  });

  el.querySelector('#b-log').addEventListener('click', async () => {
    const box = el.querySelector('#log');
    try {
      const [log, profil] = await Promise.all([logAktivitas(100), daftarProfil()]);
      const users = new Map(profil.map((u) => [u.id, u.nama]));
      const ket = (l) => {
        if (l.keterangan) return l.keterangan;
        const d = l.data || {};
        if (l.tabel === 'pembayaran_spp') return `SPP ${d.bulan}/${d.tahun} · ${rupiah(d.nominal)} · ${d.no_kwitansi}`;
        if (l.tabel === 'pembayaran_lain') return `${d.jenis} · ${rupiah(d.nominal)} · ${d.no_kwitansi}`;
        if (l.tabel === 'siswa') return d.nama_anak || '';
        if (l.tabel === 'tagihan_lain') return `${d.jenis} · total ${rupiah(d.total_tagihan)}`;
        return '';
      };
      box.innerHTML = `<div class="table-wrap"><table class="tbl small"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Tabel</th><th>Keterangan</th></tr></thead>
        <tbody>${log.map((l) => `<tr><td class="nowrap">${tglIndo(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(new Date(l.created_at)))} ${new Date(l.created_at).toLocaleTimeString('id-ID', { timeZone: 'Asia/Makassar', hour: '2-digit', minute: '2-digit' })}</td>
          <td>${h(users.get(l.user_id) || '-')}</td><td><span class="badge ${['BATAL', 'DELETE', 'HAPUS_AKUN', 'NONAKTIFKAN_AKUN'].includes(l.aksi) ? 'merah' : l.aksi === 'INSERT' ? 'hijau' : 'biru'}">${h(l.aksi)}</span></td>
          <td>${h(l.tabel || '')}</td><td>${h(ket(l))}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">Belum ada aktivitas.</td></tr>'}</tbody></table></div>`;
    } catch (e) { gagal(e); }
  });
}
