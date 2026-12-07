// Kelola akun pengguna (khusus admin) — tampil di halaman Pengaturan
import { daftarAkun, buatAkun, resetSandiAkun, aturStatusAkun, hapusAkun, ubahProfil, aturLembagaAkun } from '../lib/db.js';
import { state } from '../lib/state.js';
import { multiLembaga } from '../lib/lembaga.js';
import { h, tglIndo } from '../lib/format.js';
import { modal, gagal, sukses, konfirmasi, denganLoading, tanya, loadingHTML } from '../lib/ui.js';

/** Kata sandi acak yang mudah dibaca/diketik (tanpa huruf yang mirip: 0/O, 1/l) */
export function sandiAcak(n = 8) {
  const huruf = 'abcdefghijkmnpqrstuvwxyz';
  const angka = '23456789';
  const semua = huruf + angka;
  const acak = new Uint32Array(n);
  crypto.getRandomValues(acak);
  let s = '';
  for (let i = 0; i < n; i++) s += semua[acak[i] % semua.length];
  // pastikan ada minimal satu angka
  if (!/\d/.test(s)) s = s.slice(0, -1) + angka[acak[0] % angka.length];
  return s;
}

function waktuWITA(ts) {
  if (!ts) return '<span class="muted">Belum pernah</span>';
  const d = new Date(ts);
  const tgl = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(d);
  const jam = d.toLocaleTimeString('id-ID', { timeZone: 'Asia/Makassar', hour: '2-digit', minute: '2-digit' });
  return `${tglIndo(tgl)} ${jam}`;
}

/** Kartu info akun untuk diberikan ke pemilik akun */
function tampilKredensial(judul, nama, email, sandi) {
  const url = location.origin + location.pathname;
  const pesan = `Assalamu'alaikum ${nama},\n\nBerikut akun Anda untuk aplikasi SPP ${state.pengaturan?.nama_singkat || ''}:\nAlamat: ${url}\nEmail: ${email}\nKata sandi: ${sandi}\n\nSilakan login lalu ganti kata sandi di menu Pengaturan → Ganti Kata Sandi.`;
  const m = modal(`
    <h2>${h(judul)}</h2>
    <div class="alert biru">Berikan info ini kepada <b>${h(nama)}</b>. Kata sandi <b>tidak akan ditampilkan lagi</b>.</div>
    <dl class="kv" style="font-size:1rem">
      <dt>Alamat</dt><dd class="small">${h(url)}</dd>
      <dt>Email</dt><dd><b>${h(email)}</b></dd>
      <dt>Kata sandi</dt><dd><code style="font-size:1.25rem;background:var(--abu-muda);padding:.15rem .5rem;border-radius:6px">${h(sandi)}</code></dd>
    </dl>
    <div class="aksi">
      <button class="btn polos" id="b-salin">📋 Salin</button>
      <a class="btn hijau" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(pesan)}">📱 Kirim lewat WA</a>
      <button class="btn" data-tutup>Selesai</button>
    </div>`);
  m.el.querySelector('#b-salin').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(pesan); sukses('Info akun disalin.'); }
    catch { gagal('Tidak bisa menyalin otomatis. Catat secara manual.'); }
  });
}

export async function pasangKelolaAkun(box) {
  box.innerHTML = loadingHTML;
  let akun;
  try { akun = await daftarAkun(); }
  catch (e) {
    box.innerHTML = `<h2>Pengguna Aplikasi</h2><div class="alert merah">${h(e.message)}</div>
      <p class="small">Jika muncul pesan fungsi tidak ditemukan, jalankan ulang file <b>supabase/schema.sql</b> di Supabase SQL Editor.</p>`;
    return;
  }
  const saya = state.profil.id;
  const adminAktif = akun.filter((a) => a.peran === 'admin' && a.aktif).length;

  box.innerHTML = `
    <div class="row between"><h2 style="margin:0">Pengguna Aplikasi</h2>
      <button class="btn" id="b-akun-baru">➕ Tambah Akun</button></div>
    <p class="small muted">Admin bisa membuat akun guru/petugas langsung di sini, tanpa membuka Supabase. Petugas hanya bisa mencatat pembayaran; Admin bisa semua.${multiLembaga() ? ' Petugas bisa dibatasi ke satu lembaga: ia hanya melihat dan mencatat pembayaran siswa lembaga itu.' : ''}</p>
    <div class="table-wrap"><table class="tbl">
      <thead><tr><th>Nama</th><th>Email</th><th>Peran</th>${multiLembaga() ? '<th>Akses Lembaga</th>' : ''}<th>Status</th><th>Login Terakhir</th><th>Aksi</th></tr></thead>
      <tbody>${akun.map((a) => {
        const diriSendiri = a.id === saya;
        const adminTerakhir = a.peran === 'admin' && a.aktif && adminAktif <= 1;
        return `<tr data-id="${a.id}" class="${a.aktif ? '' : 'muted'}">
          <td><b>${h(a.nama)}</b>${diriSendiri ? ' <span class="badge biru">Anda</span>' : ''}</td>
          <td class="small">${h(a.email || '-')}</td>
          <td><select data-peran style="width:auto" ${diriSendiri || adminTerakhir ? 'disabled title="Harus ada minimal satu admin aktif"' : ''}>
            <option value="petugas" ${a.peran === 'petugas' ? 'selected' : ''}>Petugas</option>
            <option value="admin" ${a.peran === 'admin' ? 'selected' : ''}>Admin</option></select></td>
          ${multiLembaga() ? `<td>${a.peran === 'admin' ? '<span class="small muted">Semua (admin)</span>' : `<select data-lembaga style="width:auto">
            <option value="">Semua lembaga</option>${state.lembaga.map((l) => `<option value="${h(l.kode)}" ${a.lembaga === l.kode ? 'selected' : ''}>Hanya ${h(l.nama_singkat)}</option>`).join('')}</select>`}</td>` : ''}
          <td>${a.aktif ? '<span class="badge hijau">Aktif</span>' : '<span class="badge abu">Nonaktif</span>'}</td>
          <td class="small nowrap">${waktuWITA(a.login_terakhir)}</td>
          <td class="nowrap">
            <button class="btn kecil polos" data-aksi="nama" title="Ubah nama">✏️</button>
            <button class="btn kecil polos" data-aksi="sandi" title="Reset kata sandi">🔑 Sandi</button>
            ${diriSendiri ? '' : a.aktif
              ? `<button class="btn kecil polos" data-aksi="nonaktif" ${adminTerakhir ? 'disabled' : ''}>⏸ Nonaktifkan</button>`
              : '<button class="btn kecil hijau" data-aksi="aktif">▶ Aktifkan</button>'}
            ${diriSendiri ? '' : '<button class="btn kecil merah" data-aksi="hapus" title="Hapus akun">🗑</button>'}
          </td></tr>`;
      }).join('')}</tbody></table></div>`;

  const muatUlang = () => pasangKelolaAkun(box);
  const cari = (el) => akun.find((a) => a.id === el.closest('tr').dataset.id);

  box.querySelector('#b-akun-baru').addEventListener('click', () => {
    const m = modal(`
      <h2>Tambah Akun Baru</h2>
      <form novalidate>
        <div class="field"><label class="req">Nama</label><input name="nama" required placeholder="mis. Ustadzah Rina" /></div>
        <div class="field"><label class="req">Email</label><input name="email" type="email" required placeholder="nama@gmail.com" autocomplete="off" />
          <div class="hint">Dipakai untuk login. Tidak perlu email asli yang aktif, tapi harus berformat email.</div></div>
        <div class="field"><label class="req">Kata Sandi</label>
          <div class="row"><input name="sandi" class="grow" required minlength="6" value="${sandiAcak()}" autocomplete="new-password" style="min-width:150px" />
            <button type="button" class="btn polos kecil" id="b-acak">🎲 Acak</button></div>
          <div class="hint">Minimal 6 karakter. Pemilik akun bisa menggantinya setelah login.</div></div>
        <div class="field"><label>Peran</label><select name="peran">
          <option value="petugas">Petugas — hanya mencatat pembayaran</option>
          <option value="admin">Admin — semua akses</option></select></div>
        <div class="aksi"><button type="button" class="btn polos" data-tutup>Batal</button><button class="btn">Buat Akun</button></div>
      </form>`);
    const f = m.el.querySelector('form');
    m.el.querySelector('#b-acak').addEventListener('click', () => { f.sandi.value = sandiAcak(); });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const nama = f.nama.value.trim();
      const email = f.email.value.trim().toLowerCase();
      const sandi = f.sandi.value;
      if (!nama) return gagal('Nama wajib diisi.');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return gagal('Format email tidak valid.');
      if (sandi.length < 6) return gagal('Kata sandi minimal 6 karakter.');
      denganLoading(f.querySelector('button:not([type=button])'), async () => {
        try {
          await buatAkun(email, sandi, nama, f.peran.value);
          m.tutup();
          sukses(`Akun ${nama} dibuat.`);
          tampilKredensial('Akun Berhasil Dibuat', nama, email, sandi);
          muatUlang();
        } catch (err) { gagal(err); }
      });
    });
  });

  box.querySelectorAll('[data-peran]').forEach((s) => s.addEventListener('change', async () => {
    const a = cari(s);
    try { await ubahProfil(a.id, { peran: s.value }); sukses(`${a.nama} sekarang ${s.value === 'admin' ? 'Admin' : 'Petugas'}.`); }
    catch (e) { gagal(e); }
    muatUlang();
  }));

  box.querySelectorAll('[data-lembaga]').forEach((s) => s.addEventListener('change', async () => {
    const a = cari(s);
    try {
      await aturLembagaAkun(a.id, s.value || null);
      sukses(s.value ? `${a.nama} sekarang hanya bisa mengakses ${state.lembaga.find((l) => l.kode === s.value)?.nama_singkat}.` : `${a.nama} bisa mengakses semua lembaga.`);
    } catch (e) { gagal(e); }
    muatUlang();
  }));

  box.querySelectorAll('[data-aksi]').forEach((b) => b.addEventListener('click', async () => {
    const a = cari(b);
    try {
      if (b.dataset.aksi === 'nama') {
        const v = await tanya('Ubah Nama', 'Nama', { nilai: a.nama });
        if (!v || !v.trim()) return;
        await ubahProfil(a.id, { nama: v.trim() });
        if (a.id === saya) state.profil.nama = v.trim();
        sukses('Nama diperbarui.');
      } else if (b.dataset.aksi === 'sandi') {
        const sandi = sandiAcak();
        if (!(await konfirmasi('Reset Kata Sandi', `<p>Buat kata sandi baru untuk <b>${h(a.nama)}</b>?</p><p class="small muted">Kata sandi lama tidak bisa dipakai lagi.</p>`, { ya: 'Buat Sandi Baru' }))) return;
        await resetSandiAkun(a.id, sandi);
        tampilKredensial('Kata Sandi Baru', a.nama, a.email, sandi);
      } else if (b.dataset.aksi === 'nonaktif') {
        if (!(await konfirmasi('Nonaktifkan akun?', `<p><b>${h(a.nama)}</b> tidak akan bisa login atau membuka data. Riwayat transaksinya tetap tersimpan. Akun bisa diaktifkan lagi kapan saja.</p>`, { ya: 'Nonaktifkan', kelas: 'merah' }))) return;
        await aturStatusAkun(a.id, false);
        sukses(`Akun ${a.nama} dinonaktifkan.`);
      } else if (b.dataset.aksi === 'aktif') {
        await aturStatusAkun(a.id, true);
        sukses(`Akun ${a.nama} diaktifkan.`);
      } else if (b.dataset.aksi === 'hapus') {
        if (!(await konfirmasi('Hapus akun?', `<p>Akun <b>${h(a.nama)}</b> akan dihapus permanen.</p><p class="small muted">Akun yang sudah pernah mencatat pembayaran tidak bisa dihapus — gunakan Nonaktifkan.</p>`, { ya: 'Hapus', kelas: 'merah' }))) return;
        await hapusAkun(a.id);
        sukses(`Akun ${a.nama} dihapus.`);
      }
      muatUlang();
    } catch (e) { gagal(e); }
  }));
}

