import { sb, simpanPengaturan, daftarProfil, semuaTabel, naikTahunAjaran, logAktivitas, pesanError, hapusData, simpanTarif, getDetak, daftarSiswa, riwayatBackup } from '../lib/db.js';
import { pasangKelolaAkun } from './akun.js';
import { pasangJenisBiaya } from './jenis-biaya.js';
import { pasangLembaga } from './lembaga-admin.js';
import { pasangKelompok } from './kelompok-admin.js';
import { tombolPasang, aktifkanPasang } from '../lib/pasang.js';
import { petaNaik } from '../lib/kelompok.js';
import { multiLembaga, namaLembaga } from '../lib/lembaga.js';
import { PENGINGAT_BAWAAN, KODE_ISIAN, isiPengingat } from '../lib/pengingat.js';
import { state, isAdmin } from '../lib/state.js';
import { segarkanLayout, muatJenisBiaya } from '../app.js';
import { h, rupiah, hariIni, tglIndo } from '../lib/format.js';
import { dataForm, gagal, sukses, konfirmasi, denganLoading, tanya, modal } from '../lib/ui.js';
import { eksporBanyakSheet, unduhTeks } from '../lib/print.js';
import { PRESET_TEMA, TEMA_BAWAAN, LOGO_BAWAAN, warnaValid, variabelTema, terapkanTema, olahLogo } from '../lib/tema.js';
import { taSesudah, parseTA, tarifSemester, labelSemester } from '../lib/semester.js';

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
      <button class="btn kecil oranye" id="b-out">Keluar</button>${tombolPasang()}</div>
  </div>

  ${!admin ? `
  <div class="card mt">
    <h2>Info Sekolah</h2>
    <dl class="kv"><dt>Tahun Ajaran</dt><dd>${h(p.tahun_ajaran_aktif)}</dd><dt>SPP standar / bulan</dt><dd>${rupiah(p.nominal_spp)}</dd></dl>
    <p class="small muted">Pengaturan hanya dapat diubah oleh admin.</p>
  </div>
  <div class="card mt" id="tarif-spp"></div>
  <div class="card mt" id="jenis-biaya"></div>` : `
  <form class="card mt" id="f-lembaga">
    <h2>${multiLembaga() ? 'Identitas Umum / Yayasan (kop laporan gabungan)' : 'Data Lembaga (Kop Surat)'}</h2>
    ${multiLembaga() ? '<p class="small muted" style="margin-top:0">Dipakai untuk laporan <b>Semua lembaga</b>, halaman login, dan sebagai isian bawaan bagi kolom lembaga yang dikosongkan. Kop masing-masing lembaga diatur di kartu <b>Lembaga / Unit</b>.</p>' : ''}
    <div class="form-grid">
      <div class="field" style="grid-column:1/-1"><label>Nama Lembaga (baris 1 kop)</label><input name="nama_lembaga" value="${h(p.nama_lembaga)}" required /></div>
      <div class="field"><label>Nama Singkat</label><input name="nama_singkat" value="${h(p.nama_singkat)}" required /></div>
      <div class="field"><label>Tempat (untuk tanda tangan)</label><input name="tempat_ttd" value="${h(p.tempat_ttd)}" required /></div>
      <div class="field" style="grid-column:1/-1"><label>Alamat baris 2</label><input name="alamat_1" value="${h(p.alamat_1)}" required /></div>
      <div class="field" style="grid-column:1/-1"><label>Alamat baris 3</label><input name="alamat_2" value="${h(p.alamat_2)}" required /></div>
      <div class="field"><label>Telepon</label><input name="telepon" value="${h(p.telepon)}" required /></div>
      <div class="field"><label>Email</label><input name="email" type="email" value="${h(p.email)}" required /></div>
      <div class="field"><label>Kode Sekolah (untuk NIS & kwitansi)</label><input name="kode_sekolah" value="${h(p.kode_sekolah || 'SKL')}" required pattern="[A-Za-z0-9]{2,8}" maxlength="8" style="text-transform:uppercase" />
        <div class="hint">2–8 huruf/angka, mis. <b>${h(p.kode_sekolah || 'SKL')}</b> → NIS ${h(p.kode_sekolah || 'SKL')}-2026-001, kwitansi KW/${h(p.kode_sekolah || 'SKL')}/2026/12/0001. Mengubahnya hanya berlaku untuk nomor baru.</div></div>
      <div class="field"><label>Jabatan penanda tangan</label><input name="jabatan_kepala" value="${h(p.jabatan_kepala || 'Kepala')}" placeholder="Kepala / Ketua" />
        <div class="hint">Tertulis di tanda tangan: "<i>${h(p.jabatan_kepala || 'Kepala')} ${h(p.nama_singkat)}</i>". Untuk yayasan bisa diisi <b>Ketua</b>.</div></div>
      <div class="field"><label>Nama Kepala Sekolah / Pimpinan</label><input name="kepala_sekolah" value="${h(p.kepala_sekolah)}" placeholder="untuk tanda tangan laporan" /></div>
      <div class="field"><label>Nama Bendahara</label><input name="bendahara" value="${h(p.bendahara)}" placeholder="untuk kartu & laporan" /></div>
    </div>
    <button class="btn">💾 Simpan Data Lembaga</button>
  </form>

  <div class="card mt" id="logo-tema"></div>

  <form class="card mt" id="f-biaya">
    <h2>SPP Standar & Tahun Ajaran</h2>
    <div class="form-grid">
      <div class="field"><label>SPP standar per bulan (Rp)</label><input name="nominal_spp" type="number" min="0" step="1" value="${p.nominal_spp}" required />
        <div class="hint">Dipakai jika tarif semester di bawah tidak diisi.</div></div>
      <div class="field"><label>Tahun Ajaran Aktif</label><input name="tahun_ajaran_aktif" value="${h(p.tahun_ajaran_aktif)}" pattern="\\d{4}/\\d{4}" required /></div>
      ${Array.isArray(state.kelompok) ? '' : `<div class="field" style="grid-column:1/-1"><label>Daftar Kelompok (urut dari terendah, pisahkan koma)</label>
        <input name="daftar_kelompok" value="${h(p.daftar_kelompok.join(', '))}" required />
        <div class="hint">Dipakai untuk naik kelompok: kelompok terakhir dianggap lulus.</div></div>`}
    </div>
    <div class="hint mb">Perubahan nominal SPP berlaku untuk pembayaran berikutnya; pembayaran yang sudah tercatat tidak berubah.</div>
    <button class="btn">💾 Simpan</button>
  </form>

  <div class="card mt" id="kelompok-tingkat"></div>

  <div class="card mt" id="lembaga-unit"></div>

  <div class="card mt" id="tarif-spp"></div>

  <div class="card mt" id="jenis-biaya"></div>

  <div class="card mt" id="pesan-pengingat"></div>

  <div class="card mt" id="kelola-akun"></div>

  <div class="card mt" id="jaga-db">
    <h2>Penjagaan Database</h2>
    <p class="small muted">Supabase gratis menjeda database yang tidak dipakai 7 hari. Jadwal otomatis di GitHub (Senin & Kamis pagi) mengetuk database agar tetap aktif, termasuk saat libur.</p>
    <div id="info-detak" class="small">Memeriksa…</div>
  </div>

  <div class="card mt">
    <h2>Backup Data</h2>
    <p class="small muted">Simpan salinan seluruh data secara berkala (misalnya setiap akhir bulan).</p>
    <div class="row"><button class="btn garis" id="b-bk-xls">⬇ Backup Excel</button><button class="btn polos" id="b-bk-json">⬇ Backup JSON</button></div>
    <div id="info-backup" class="mt" hidden></div>
  </div>

  <div class="card mt">
    <h2>Naik Tahun Ajaran</h2>
    <p class="small">Dilakukan sekali di awal tahun ajaran baru (Juli). Proses ini akan:</p>
    <ul class="small"><li>Mengubah tahun ajaran <b>${h(p.tahun_ajaran_aktif)}</b> → <b>${h(taSesudah(p.tahun_ajaran_aktif))}</b></li>
      ${petaNaik().map((k) => (k.tujuan
        ? `<li>Siswa <b>${h(k.nama)}</b> naik ke <b>${h(k.tujuan)}</b>${k.setara.length ? ` <span class="muted">(lalu pindahkan sebagian ke ${k.setara.map(h).join(', ')} lewat Data Siswa)</span>` : ''}</li>`
        : `<li>Siswa <b>${h(k.nama)}</b> menjadi <b>Lulus</b></li>`)).join('')}
      ${state.jenisBiaya.filter((j) => j.aktif && j.berlaku === 'daftar_ulang' && j.nominal > 0).map((j) => `<li>Tagihan <b>${h(j.nama)} ${rupiah(j.nominal)}</b> otomatis dibuat untuk siswa yang naik ke <b>${h(j.kelompok_tujuan)}</b></li>`).join('')}</ul>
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
  aktifkanPasang(el);

  el.querySelector('#b-out').addEventListener('click', () => document.querySelector('[data-keluar]').click());
  pasangTarif(el.querySelector('#tarif-spp'), p, admin);
  pasangJenisBiaya(el.querySelector('#jenis-biaya'));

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
  simpan(el.querySelector('#f-lembaga'), (d) => {
    const kode = String(d.kode_sekolah || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{2,8}$/.test(kode)) throw new Error('Kode sekolah harus 2–8 huruf/angka tanpa spasi.');
    const data = { ...d, kepala_sekolah: d.kepala_sekolah || '', bendahara: d.bendahara || '', kode_sekolah: kode };
    if (!('kode_sekolah' in p)) delete data.kode_sekolah; // database lama yang belum diperbarui
    if (!('jabatan_kepala' in p)) delete data.jabatan_kepala; else data.jabatan_kepala = data.jabatan_kepala || 'Kepala';
    return data;
  });
  pasangLogoTema(el.querySelector('#logo-tema'), p);
  pasangLembaga(el.querySelector('#lembaga-unit'));
  const boxKel = el.querySelector('#kelompok-tingkat');
  if (Array.isArray(state.kelompok)) {
    boxKel.innerHTML = '<p class="muted small">Memuat kelompok…</p>';
    daftarSiswa().then((sw) => pasangKelompok(boxKel, sw)).catch(() => pasangKelompok(boxKel, []));
  } else boxKel.remove();
  simpan(el.querySelector('#f-biaya'), (d) => {
    const lama = !Array.isArray(state.kelompok); // database lama: daftar kelompok masih diketik di sini
    const kel = String(d.daftar_kelompok || '').split(',').map((x) => x.trim()).filter(Boolean);
    if (lama && !kel.length) throw new Error('Minimal satu kelompok.');
    const ta = parseTA(d.tahun_ajaran_aktif);
    if (!/^\d{4}\/\d{4}$/.test(d.tahun_ajaran_aktif || '') || ta.th2 !== ta.th1 + 1) throw new Error('Tahun ajaran harus seperti 2026/2027 (tahun kedua = tahun pertama + 1).');
    return {
      nominal_spp: parseInt(d.nominal_spp, 10) || 0,
      tahun_ajaran_aktif: d.tahun_ajaran_aktif,
      ...(lama ? { daftar_kelompok: [...new Set(kel)] } : {}),
    };
  });

  pasangKelolaAkun(el.querySelector('#kelola-akun'));
  pasangPengingat(el.querySelector('#pesan-pengingat'), p);
  tampilDetak(el.querySelector('#info-detak'));
  tampilBackup(el.querySelector('#info-backup'));

  el.querySelector('#b-bk-xls').addEventListener('click', (e) => denganLoading(e.currentTarget, async () => {
    try { await eksporBanyakSheet(await semuaTabel(), `Backup SPP ${p.nama_singkat} ${hariIni()}`); }
    catch (err) { gagal(err); }
  }));
  el.querySelector('#b-bk-json').addEventListener('click', (e) => denganLoading(e.currentTarget, async () => {
    try { unduhTeks(JSON.stringify({ dibuat: new Date().toISOString(), ...(await semuaTabel()) }, null, 2), `Backup SPP ${p.nama_singkat} ${hariIni()}.json`); }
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
        <ul style="margin:.4rem 0 0">${semua ? `<li><b>${nSiswa}</b> data siswa</li>` : ''}<li><b>${data.pembayaran_spp.length}</b> pembayaran SPP</li><li><b>${data.pembayaran_lain.length}</b> pembayaran biaya lain</li></ul></div>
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
          await segarkanLayout();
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

/** Editor tarif SPP per semester (tahun ajaran aktif & berikutnya) */
function pasangTarif(box, p, admin, lembaga = '') {
  const daftarTA = [p.tahun_ajaran_aktif, taSesudah(p.tahun_ajaran_aktif)];
  const lainnya = [...new Set(state.tarif.filter((t) => (t.lembaga || '') === lembaga).map((t) => t.tahun_ajaran))].filter((t) => !daftarTA.includes(t)).sort().reverse();
  const l = lembaga ? (state.lembaga || []).find((x) => x.kode === lembaga) : null;
  // nominal bila tarif semester kosong: SPP standar lembaga -> tarif umum -> SPP standar umum
  const cadangan = (ta, sm) => (l && l.nominal_spp !== null && l.nominal_spp !== undefined ? l.nominal_spp : (lembaga ? tarifSemester(ta, sm) : null) ?? p.nominal_spp);
  const ketCadangan = l ? (l.nominal_spp !== null && l.nominal_spp !== undefined ? `SPP standar ${l.nama_singkat}` : 'tarif umum') : 'SPP standar';
  const sel = (ta, sm) => {
    const v = tarifSemester(ta, sm, lembaga);
    return admin
      ? `<input type="number" min="0" step="1" inputmode="numeric" data-ta="${ta}" data-sm="${sm}" value="${v ?? ''}" placeholder="${h(ketCadangan)} ${rupiah(cadangan(ta, sm))}" style="max-width:210px" />`
      : `<b>${rupiah(v ?? cadangan(ta, sm))}</b>${v === null ? ` <span class="small muted">(${h(ketCadangan)})</span>` : ''}`;
  };
  box.innerHTML = `
    <div class="row between"><h2>SPP per Semester</h2>
      ${multiLembaga() ? `<select id="tarif-lembaga" style="width:auto"><option value="">Umum (semua lembaga)</option>${state.lembaga.map((x) => `<option value="${h(x.kode)}" ${x.kode === lembaga ? 'selected' : ''}>Khusus ${h(x.nama_singkat)}</option>`).join('')}</select>` : ''}</div>
    <p class="small muted">Atur nominal SPP berbeda untuk tiap semester${l ? ` khusus <b>${h(l.nama_singkat)}</b>` : ''}. Kosongkan untuk memakai ${h(ketCadangan)}.${multiLembaga() && !lembaga ? ' Tarif umum berlaku untuk lembaga yang tidak punya SPP standar atau tarif semester sendiri.' : ''} Siswa dengan keringanan tetap memakai nominal khususnya. Pembayaran yang sudah tercatat tidak berubah.</p>
    <div class="table-wrap"><table class="tbl">
      <thead><tr><th>Tahun Ajaran</th><th>${labelSemester(1)}<div class="small muted" style="font-weight:600">Juli–Desember</div></th><th>${labelSemester(2)}<div class="small muted" style="font-weight:600">Januari–Juni</div></th></tr></thead>
      <tbody>
        ${daftarTA.map((ta) => `<tr><td><b>${h(ta)}</b>${ta === p.tahun_ajaran_aktif ? ' <span class="badge biru">aktif</span>' : ''}</td><td>${sel(ta, 1)}</td><td>${sel(ta, 2)}</td></tr>`).join('')}
        ${lainnya.map((ta) => `<tr class="muted"><td>${h(ta)}</td><td>${rupiah(tarifSemester(ta, 1, lembaga) ?? cadangan(ta, 1))}</td><td>${rupiah(tarifSemester(ta, 2, lembaga) ?? cadangan(ta, 2))}</td></tr>`).join('')}
      </tbody></table></div>
    ${admin ? '<button class="btn mt" id="b-tarif">💾 Simpan SPP per Semester</button>' : ''}`;
  box.querySelector('#tarif-lembaga')?.addEventListener('change', (e) => pasangTarif(box, p, admin, e.target.value));
  box.querySelector('#b-tarif')?.addEventListener('click', (e) => denganLoading(e.currentTarget, async () => {
    try {
      let n = 0;
      for (const inp of box.querySelectorAll('input[data-ta]')) {
        const ta = inp.dataset.ta; const sm = Number(inp.dataset.sm);
        const baru = inp.value.trim() === '' ? null : parseInt(inp.value, 10);
        if (baru !== null && !(baru >= 0)) throw new Error('Nominal SPP tidak valid.');
        if (baru !== tarifSemester(ta, sm, lembaga)) { await simpanTarif(ta, sm, baru, lembaga); n++; }
      }
      await muatJenisBiaya();
      sukses(n ? `SPP per semester${l ? ' ' + l.nama_singkat : ''} disimpan.` : 'Tidak ada perubahan.');
      pasangTarif(box, p, admin, lembaga);
    } catch (err) { gagal(err); }
  }));
}

/** Tampilkan kapan database terakhir diketuk oleh jadwal GitHub Actions */
async function tampilDetak(box) {
  try {
    const d = await getDetak();
    if (!d) {
      box.innerHTML = '<span class="badge oranye">Belum pernah</span> Jalankan sekali secara manual: GitHub → tab <b>Actions</b> → <b>Jaga Database Tetap Aktif</b> → <b>Run workflow</b>.';
      return;
    }
    const w = new Date(d.waktu);
    const hari = Math.floor((Date.now() - w.getTime()) / 86400000);
    const tgl = tglIndo(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(w));
    const jam = w.toLocaleTimeString('id-ID', { timeZone: 'Asia/Makassar', hour: '2-digit', minute: '2-digit' });
    const ok = hari <= 4;
    box.innerHTML = `<span class="badge ${ok ? 'hijau' : 'merah'}">${ok ? 'Berjalan' : 'Perlu dicek'}</span>
      Ketukan terakhir: <b>${tgl} ${jam} WITA</b> (${hari === 0 ? 'hari ini' : hari + ' hari lalu'}) · total ${d.jumlah} kali.
      ${ok ? '' : '<br/>Jadwal tidak berjalan lebih dari 4 hari. Buka GitHub → tab Actions → <b>Jaga Database Tetap Aktif</b>; jika ada tulisan "disabled", klik <b>Enable workflow</b>, lalu <b>Run workflow</b>.'}`;
  } catch {
    box.innerHTML = '<span class="badge abu">Belum tersedia</span> Jalankan ulang supabase/schema.sql agar fitur ini aktif.';
  }
}

function waktuWITA(iso) {
  const w = new Date(iso);
  const tgl = tglIndo(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(w));
  const jam = w.toLocaleTimeString('id-ID', { timeZone: 'Asia/Makassar', hour: '2-digit', minute: '2-digit' });
  return `${tgl} ${jam}`;
}

/** Status backup otomatis ke Google Drive (hanya tampil bila fitur dipasang) */
async function tampilBackup(box) {
  const r = await riwayatBackup();
  if (!r) return; // database belum punya fitur backup otomatis
  box.hidden = false;
  const judul = '<h3 style="margin:.2rem 0 .4rem">☁️ Backup Otomatis ke Google Drive</h3>';
  if (!r.length) {
    box.innerHTML = judul + '<p class="small"><span class="badge abu">Belum ada</span> Backup otomatis belum pernah berjalan. Berjalan setiap Minggu 21.17 WITA, atau jalankan manual: GitHub → tab <b>Actions</b> → <b>Backup ke Google Drive</b> → <b>Run workflow</b>.</p>';
    return;
  }
  const ok = r.find((x) => x.status === 'berhasil');
  const akhir = r[0];
  const hari = ok ? Math.floor((Date.now() - new Date(ok.waktu).getTime()) / 86400000) : null;
  let status;
  if (akhir.status === 'gagal') {
    status = `<span class="badge merah">Gagal</span> Percobaan terakhir <b>${waktuWITA(akhir.waktu)} WITA</b> gagal: ${h(akhir.pesan || '')}`;
  } else if (hari > 8) {
    status = `<span class="badge merah">Perlu dicek</span> Backup terakhir sudah <b>${hari} hari lalu</b>. Buka GitHub → tab Actions → <b>Backup ke Google Drive</b>; jika tertulis "disabled", klik <b>Enable workflow</b>.`;
  } else {
    status = `<span class="badge hijau">Berhasil</span> Backup terakhir: <b>${waktuWITA(ok.waktu)} WITA</b> (${hari === 0 ? 'hari ini' : hari + ' hari lalu'}).`;
  }
  const folder = (ok || akhir).folder;
  box.innerHTML = `${judul}
    <p class="small">${status}${ok && akhir.status === 'gagal' ? `<br/>Backup berhasil terakhir: ${waktuWITA(ok.waktu)} WITA.` : ''}</p>
    ${folder ? `<p class="small"><a href="${h(folder)}" target="_blank" rel="noopener">📁 Buka folder backup di Google Drive</a></p>` : ''}
    <div class="table-wrap"><table class="tbl small">
      <thead><tr><th>Waktu (WITA)</th><th>Status</th><th>Keterangan</th></tr></thead>
      <tbody>${r.map((x) => `<tr><td>${waktuWITA(x.waktu)}</td>
        <td><span class="badge ${x.status === 'berhasil' ? 'hijau' : 'merah'}">${x.status === 'berhasil' ? 'Berhasil' : 'Gagal'}</span></td>
        <td class="small">${x.status === 'berhasil' ? `${h(x.pesan || '')}${x.ukuran_kb ? ` · ${x.ukuran_kb} KB` : ''}` : h(x.pesan || '')}</td></tr>`).join('')}</tbody>
    </table></div>`;
}

/** Editor templat pesan pengingat tunggakan WhatsApp (admin) */
function pasangPengingat(box, p) {
  const contoh = {
    siswa: { nama_anak: 'Ahmad Fauzan', nama_wali: 'Lalu Hendra', kelompok: 'Kelompok A' },
    bulan: [{ bulan: 11, tahun: 2026 }, { bulan: 12, tahun: 2026 }],
    totalSPP: 80000,
    biayaLain: [{ label: 'Seragam', sisa: 200000 }],
  };
  const awal = p.template_pengingat || PENGINGAT_BAWAAN;
  box.innerHTML = `
    <h2>Pesan Pengingat WhatsApp</h2>
    <p class="small muted">Dipakai di Laporan → Tunggakan SPP → <b>Kirim Pengingat WA</b>. Ketuk kode isian untuk menyisipkannya; kode akan diganti otomatis dengan data tiap anak. Gunakan *teks* untuk huruf tebal di WhatsApp.</p>
    <div class="row mb" style="gap:.35rem">${KODE_ISIAN.map(([k, ket]) => `<button type="button" class="btn kecil polos" data-kode="${k}" title="${h(ket)}">${k}</button>`).join('')}</div>
    <div class="grid grid-2">
      <div class="field" style="margin:0"><label for="tpl-pengingat">Isi pesan</label>
        <textarea id="tpl-pengingat" rows="14" style="font-size:.95rem;line-height:1.45">${h(awal)}</textarea></div>
      <div><label>Pratinjau (contoh data)</label>
        <div id="pratinjau-pengingat" style="white-space:pre-wrap;background:#E7FFDB;border:1px solid #c5e8b7;border-radius:12px;padding:.8rem;font-size:.92rem;min-height:300px"></div>
        <div id="kode-salah" class="alert merah hidden" style="margin:.5rem 0 0"></div></div>
    </div>
    <div class="row mt">
      <button class="btn" id="b-simpan-pengingat">💾 Simpan Pesan</button>
      <button class="btn polos" id="b-bawaan-pengingat">↺ Kembalikan ke pesan bawaan</button>
    </div>`;
  const ta = box.querySelector('#tpl-pengingat');
  const prev = box.querySelector('#pratinjau-pengingat');
  const kodeSah = new Set(KODE_ISIAN.map(([k]) => k));
  const perbarui = () => {
    prev.textContent = isiPengingat(ta.value, p, contoh);
    const salah = [...new Set(ta.value.match(/\{\w+\}/g) || [])].filter((k) => !kodeSah.has(k));
    const box2 = box.querySelector('#kode-salah');
    box2.classList.toggle('hidden', !salah.length);
    box2.textContent = salah.length ? `Kode tidak dikenal (tidak akan diganti): ${salah.join(', ')}` : '';
  };
  ta.addEventListener('input', perbarui);
  perbarui();
  box.querySelectorAll('[data-kode]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.kode;
    const [a, z] = [ta.selectionStart ?? ta.value.length, ta.selectionEnd ?? ta.value.length];
    ta.value = ta.value.slice(0, a) + k + ta.value.slice(z);
    ta.focus();
    ta.selectionStart = ta.selectionEnd = a + k.length;
    perbarui();
  }));
  box.querySelector('#b-bawaan-pengingat').addEventListener('click', () => { ta.value = PENGINGAT_BAWAAN; perbarui(); });
  box.querySelector('#b-simpan-pengingat').addEventListener('click', (e) => denganLoading(e.currentTarget, async () => {
    const isi = ta.value.trim();
    if (!isi) { gagal('Pesan tidak boleh kosong.'); return; }
    try {
      // simpan null jika sama dengan bawaan, agar ikut pembaruan pesan bawaan di versi berikutnya
      const baru = await simpanPengaturan({ template_pengingat: isi === PENGINGAT_BAWAAN.trim() ? null : isi });
      state.pengaturan = baru;
      sukses('Pesan pengingat disimpan.');
    } catch (err) { gagal(err); }
  }));
}

/** Kartu Logo Sekolah & Warna Tema */
function pasangLogoTema(box, p) {
  const dbLama = !('warna_tema' in p);
  let logo = p.logo || null;
  let tema = p.warna_tema || TEMA_BAWAAN.warna_tema;
  let aksen = p.warna_aksen || TEMA_BAWAAN.warna_aksen;
  box.innerHTML = `
    <h2>Logo Sekolah & Warna Tema</h2>
    ${dbLama ? '<div class="alert merah">Fitur ini membutuhkan database versi terbaru. Jalankan ulang <b>supabase/schema.sql</b> di Supabase → SQL Editor.</div>' : ''}
    <div class="row" style="align-items:flex-start">
      <img class="logo-pratinjau" id="lt-logo" alt="Logo" />
      <div class="grow">
        <p class="small muted" style="margin-top:0">Logo tampil di halaman login, menu, kop surat, kwitansi, dan kartu SPP. Gunakan gambar persegi (PNG dengan latar transparan paling bagus); gambar akan diperkecil otomatis.</p>
        <div class="row">
          <label class="btn garis kecil" style="cursor:pointer">📁 Pilih Gambar Logo<input type="file" accept="image/*" id="lt-file" hidden /></label>
          <button type="button" class="btn polos kecil" id="lt-hapus-logo">Pakai logo bawaan</button>
        </div>
      </div>
    </div>
    <h3 class="mt">Pilihan Tema</h3>
    <div class="tema-pilihan" id="lt-preset">
      ${PRESET_TEMA.map(([nama, t, a]) => `<button type="button" data-t="${t}" data-a="${a}"><span class="swatch"><i style="background:${t}"></i><i style="background:${a}"></i></span>${h(nama)}</button>`).join('')}
    </div>
    <div class="form-grid mt">
      <div class="field"><label>Warna utama (menu, tombol, judul)</label>
        <div class="input-warna"><input type="color" id="lt-tema" /><input id="lt-tema-hex" maxlength="7" style="max-width:110px" /></div></div>
      <div class="field"><label>Warna aksen (tombol Scan, penanda)</label>
        <div class="input-warna"><input type="color" id="lt-aksen" /><input id="lt-aksen-hex" maxlength="7" style="max-width:110px" /></div></div>
    </div>
    <div class="hint mb">Warna utama yang terlalu terang akan digelapkan otomatis agar tulisan tetap terbaca.</div>
    <div class="tema-contoh mb" id="lt-contoh"></div>
    <div class="row"><button type="button" class="btn" id="lt-simpan" ${dbLama ? 'disabled' : ''}>💾 Simpan Logo & Tema</button>
      <button type="button" class="btn polos" id="lt-reset">Kembalikan warna bawaan</button></div>`;

  const $ = (s) => box.querySelector(s);
  const gambar = () => {
    $('#lt-logo').src = logo || LOGO_BAWAAN;
    $('#lt-tema').value = tema; $('#lt-tema-hex').value = tema;
    $('#lt-aksen').value = aksen; $('#lt-aksen-hex').value = aksen;
    box.querySelectorAll('#lt-preset button').forEach((b) => b.classList.toggle('dipilih',
      b.dataset.t.toLowerCase() === tema.toLowerCase() && b.dataset.a.toLowerCase() === aksen.toLowerCase()));
    const v = variabelTema(tema, aksen);
    $('#lt-contoh').innerHTML = `
      <div class="tc-side" style="background:${v['--biru']}">${h(p.nama_singkat)}
        <span style="background:${v['--oranye']};color:${v['--teks-aksen']}">📷 Scan</span></div>
      <div class="tc-main" style="background:${v['--latar']}"><b style="color:${v['--biru-tua']}">Contoh tampilan</b>
        <span class="tc-btn" style="background:${v['--biru']}">Simpan</span>
        <span class="tc-btn" style="background:${v['--oranye']};color:${v['--teks-aksen']}">Bayar</span>
        <div class="small" style="margin-top:.5rem;padding:.3rem .5rem;border-radius:8px;background:${v['--oranye-muda']};color:${v['--coklat']}">Pemberitahuan</div></div>`;
    terapkanTema(tema, aksen); // pratinjau langsung di seluruh aplikasi
  };
  gambar();

  box.querySelectorAll('#lt-preset button').forEach((b) => b.addEventListener('click', () => { tema = b.dataset.t; aksen = b.dataset.a; gambar(); }));
  const pasangWarna = (warna, hex, set) => {
    $(warna).addEventListener('input', (e) => { set(e.target.value.toUpperCase()); gambar(); });
    $(hex).addEventListener('change', (e) => {
      let v = e.target.value.trim(); if (!v.startsWith('#')) v = '#' + v;
      if (warnaValid(v)) set(v.toUpperCase()); else gagal('Kode warna harus seperti #1D4289.');
      gambar();
    });
  };
  pasangWarna('#lt-tema', '#lt-tema-hex', (v) => { tema = v; });
  pasangWarna('#lt-aksen', '#lt-aksen-hex', (v) => { aksen = v; });
  $('#lt-reset').addEventListener('click', () => { tema = TEMA_BAWAAN.warna_tema; aksen = TEMA_BAWAAN.warna_aksen; gambar(); });

  $('#lt-file').addEventListener('change', async (e) => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try { logo = await olahLogo(file); gambar(); sukses('Logo siap. Tekan "Simpan Logo & Tema" untuk menyimpan.'); }
    catch (err) { gagal(err); }
  });
  $('#lt-hapus-logo').addEventListener('click', () => { logo = null; gambar(); });

  $('#lt-simpan').addEventListener('click', (e) => denganLoading(e.currentTarget, async () => {
    try {
      await simpanPengaturan({ logo, warna_tema: tema, warna_aksen: aksen });
      sukses('Logo & tema disimpan.');
      await segarkanLayout();
    } catch (err) { gagal(err); }
  }));
  // Tinggalkan halaman tanpa menyimpan → kembalikan warna yang tersimpan
  const pulihkan = () => setTimeout(() => {
    if (box.isConnected) return;
    window.removeEventListener('hashchange', pulihkan);
    terapkanTema(state.pengaturan.warna_tema, state.pengaturan.warna_aksen);
  }, 0);
  window.addEventListener('hashchange', pulihkan);
}
