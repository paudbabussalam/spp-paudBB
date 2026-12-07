// Pengaturan jenis biaya selain SPP (uang masuk, seragam, dana pembangunan, ATK, daftar ulang, dll.)
import { tambahJenisBiaya, ubahJenisBiaya, hapusJenisBiaya, terapkanBiaya, daftarSiswa } from '../lib/db.js';
import { state, isAdmin } from '../lib/state.js';
import { muatJenisBiaya } from '../app.js';
import { h, rupiah } from '../lib/format.js';
import { modal, gagal, sukses, konfirmasi, denganLoading } from '../lib/ui.js';
import { multiLembaga, nominalBiaya, lembagaSiswa, namaLembaga } from '../lib/lembaga.js';

/** Teks nominal per lembaga, mis. 'KB Rp 100.000 · TK Rp 150.000' */
function nominalPerLembaga(j) {
  if (!multiLembaga()) return rupiah(j.nominal);
  const map = j.nominal_lembaga || {};
  const beda = state.lembaga.filter((l) => map[l.kode] !== undefined && map[l.kode] !== null && map[l.kode] !== '');
  if (!beda.length) return rupiah(j.nominal);
  return `${rupiah(j.nominal)}<div class="small muted">${beda.map((l) => `${h(l.nama_singkat)}: ${Number(map[l.kode]) ? rupiah(map[l.kode]) : 'tidak berlaku'}`).join('<br/>')}</div>`;
}

const LABEL_BERLAKU = {
  baru: 'Siswa baru (saat didaftarkan)',
  daftar_ulang: 'Daftar ulang (saat naik kelompok)',
  manual: 'Ditagihkan manual',
};

export function keteranganBerlaku(j) {
  if (j.berlaku === 'daftar_ulang') return `Daftar ulang — saat naik ke <b>${h(j.kelompok_tujuan || '?')}</b>`;
  return h(LABEL_BERLAKU[j.berlaku] || j.berlaku);
}

/** 'Uang ATK' -> 'uang_atk' (unik) */
function buatKode(nama) {
  let k = nama.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'biaya';
  if (k === 'spp') k = 'biaya_spp';
  const ada = new Set(state.jenisBiaya.map((j) => j.kode));
  let hasil = k; let i = 2;
  while (ada.has(hasil)) hasil = `${k}_${i++}`;
  return hasil;
}

function formHTML(j, kelompok) {
  return `
  <form novalidate>
    <div class="field"><label class="req">Nama biaya</label><input name="nama" required value="${h(j?.nama || '')}" placeholder="mis. Uang ATK" /></div>
    <div class="field"><label class="req">Nominal (Rp)</label><input name="nominal" type="number" min="0" step="1" inputmode="numeric" required value="${j ? j.nominal : ''}" />
      ${j ? '<div class="hint">Perubahan nominal berlaku untuk tagihan berikutnya. Tagihan yang sudah dibuat tidak berubah (bisa diubah per siswa).</div>' : ''}</div>
    ${multiLembaga() ? `<div class="field"><label>Nominal khusus per lembaga</label>
      <div class="form-grid">${state.lembaga.map((l) => { const v = (j?.nominal_lembaga || {})[l.kode]; return `<div class="field" style="margin:0"><label class="small">${h(l.nama_singkat)}</label><input type="number" min="0" step="1" inputmode="numeric" data-nl="${h(l.kode)}" value="${v ?? ''}" placeholder="kosong = sama" /></div>`; }).join('')}</div>
      <div class="hint">Kosongkan bila sama dengan nominal di atas. Isi <b>0</b> jika biaya ini <b>tidak berlaku</b> untuk lembaga tersebut.</div></div>` : ''}
    <div class="field"><label>Ditagihkan kapan?</label><select name="berlaku">
      ${Object.entries(LABEL_BERLAKU).map(([k, l]) => `<option value="${k}" ${(j?.berlaku || 'baru') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <div class="hint" data-hint></div></div>
    <div class="field" data-box-tujuan><label class="req">Untuk siswa yang naik ke kelompok</label><select name="kelompok_tujuan">
      ${kelompok.map((k) => `<option ${j?.kelompok_tujuan === k ? 'selected' : ''}>${h(k)}</option>`).join('')}</select></div>
    <div class="aksi"><button type="button" class="btn polos" data-tutup>Batal</button><button class="btn">💾 Simpan</button></div>
  </form>`;
}

const HINT = {
  baru: 'Muncul sebagai pilihan (tercentang) saat menambah siswa baru.',
  daftar_ulang: 'Ditagihkan otomatis saat admin menjalankan "Naik Tahun Ajaran" untuk siswa yang naik ke kelompok yang dipilih. Untuk siswa yang sudah terlanjur naik, gunakan tombol "Tagihkan".',
  manual: 'Tidak ditagihkan otomatis. Gunakan tombol "Tagihkan" untuk menagihkan ke semua siswa / satu kelompok, atau tambahkan per siswa di halaman pembayaran.',
};

function bukaForm(j, selesai) {
  const p = state.pengaturan;
  const kelompok = p.daftar_kelompok.slice(1).length ? p.daftar_kelompok.slice(1) : p.daftar_kelompok;
  const m = modal(`<h2>${j ? 'Ubah' : 'Tambah'} Jenis Biaya</h2>${formHTML(j, kelompok)}`);
  const f = m.el.querySelector('form');
  const sinkron = () => {
    f.querySelector('[data-box-tujuan]').classList.toggle('hidden', f.berlaku.value !== 'daftar_ulang');
    f.querySelector('[data-hint]').textContent = HINT[f.berlaku.value];
  };
  f.berlaku.addEventListener('change', sinkron);
  sinkron();
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const nama = f.nama.value.trim();
    const nominal = parseInt(f.nominal.value, 10);
    if (!nama) return gagal('Nama biaya wajib diisi.');
    if (!(nominal >= 0)) return gagal('Nominal tidak valid.');
    if (state.jenisBiaya.some((x) => x.nama.trim().toLowerCase() === nama.toLowerCase() && x.kode !== j?.kode)) return gagal(`Biaya "${nama}" sudah ada.`);
    const data = { nama, nominal, berlaku: f.berlaku.value, kelompok_tujuan: f.berlaku.value === 'daftar_ulang' ? f.kelompok_tujuan.value : null };
    if (multiLembaga()) {
      const nl = {};
      for (const inp of f.querySelectorAll('[data-nl]')) {
        if (inp.value.trim() === '') continue;
        const v = parseInt(inp.value, 10);
        if (!(v >= 0)) return gagal('Nominal per lembaga tidak valid.');
        nl[inp.dataset.nl] = v;
      }
      // pertahankan isian lembaga yang sudah dihapus agar tidak hilang diam-diam
      Object.entries(j?.nominal_lembaga || {}).forEach(([k, v]) => { if (!state.lembaga.some((l) => l.kode === k)) nl[k] = v; });
      data.nominal_lembaga = nl;
    }
    denganLoading(f.querySelector('button:not([type=button])'), async () => {
      try {
        if (j) await ubahJenisBiaya(j.kode, data);
        else await tambahJenisBiaya({ ...data, kode: buatKode(nama), urutan: Math.max(0, ...state.jenisBiaya.map((x) => x.urutan)) + 1 });
        sukses(`Biaya ${nama} disimpan.`);
        m.tutup();
        selesai();
      } catch (err) { gagal(err); }
    });
  });
}

async function bukaTagihkan(j, selesai) {
  const p = state.pengaturan;
  let siswa;
  try { siswa = (await daftarSiswa()).filter((s) => s.status === 'aktif'); }
  catch (e) { gagal(e); return; }
  const berlaku = (s) => nominalBiaya(j, s) > 0;
  const hitung = (kel) => siswa.filter((s) => (!kel || s.kelompok === kel) && berlaku(s)).length;
  const hitungL = (kode) => siswa.filter((s) => lembagaSiswa(s) === kode && berlaku(s)).length;
  const pilihanAwal = j.berlaku === 'daftar_ulang' ? (j.kelompok_tujuan || '') : '';
  const m = modal(`
    <h2>Tagihkan ${h(j.nama)}</h2>
    <p>Buat tagihan <b>${h(j.nama)}</b> (${nominalPerLembaga(j)}) untuk:</p>
    <form>
      <div class="field"><select name="kel">
        <option value="">Semua siswa aktif (${hitung('')} anak)</option>
        ${multiLembaga() ? `<optgroup label="Per lembaga">${state.lembaga.map((l) => `<option value="L:${h(l.kode)}">${h(l.nama_singkat)} (${hitungL(l.kode)} anak)</option>`).join('')}</optgroup><optgroup label="Per kelompok">` : ''}
        ${p.daftar_kelompok.map((k) => `<option value="${h(k)}" ${k === pilihanAwal ? 'selected' : ''}>${h(k)} (${hitung(k)} anak)</option>`).join('')}
        ${multiLembaga() ? '</optgroup>' : ''}
      </select></div>
      ${multiLembaga() ? '<div class="hint mb">Nominal mengikuti lembaga masing-masing siswa. Lembaga yang nominalnya 0 dilewati.</div>' : ''}
      <div class="alert biru small">Siswa yang sudah punya tagihan ${h(j.nama)} otomatis dilewati, jadi aman jika tombol ini ditekan dua kali.</div>
      <div class="aksi"><button type="button" class="btn polos" data-tutup>Batal</button><button class="btn">Tagihkan</button></div>
    </form>`);
  const f = m.el.querySelector('form');
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    denganLoading(f.querySelector('button:not([type=button])'), async () => {
      try {
        const v = f.kel.value;
        const n = v.startsWith('L:') ? await terapkanBiaya(j.kode, null, null, v.slice(2)) : await terapkanBiaya(j.kode, v || null);
        sukses(n ? `${j.nama} ditagihkan ke ${n} siswa.` : `Tidak ada tagihan baru — semua siswa yang dipilih sudah punya tagihan ${j.nama}.`);
        m.tutup();
        selesai();
      } catch (err) { gagal(err); }
    });
  });
}

export async function pasangJenisBiaya(box) {
  const admin = isAdmin();
  const daftar = state.jenisBiaya;
  box.innerHTML = `
    <div class="row between"><h2 style="margin:0">Jenis Biaya Selain SPP</h2>
      ${admin ? '<button class="btn" id="b-jb-baru">➕ Tambah Jenis Biaya</button>' : ''}</div>
    <p class="small muted">Misalnya uang masuk, seragam, dana pembangunan, ATK, daftar ulang. Nominal dan kapan ditagihkan bisa disesuaikan kapan saja. Biaya yang sudah tidak dipakai cukup dinonaktifkan.</p>
    ${daftar.length ? `<div class="table-wrap"><table class="tbl">
      <thead><tr><th>Nama</th><th class="num">Nominal</th><th>Ditagihkan</th><th>Status</th>${admin ? '<th>Aksi</th>' : ''}</tr></thead>
      <tbody>${daftar.map((j) => `<tr data-kode="${h(j.kode)}" class="${j.aktif ? '' : 'muted'}">
        <td><b>${h(j.nama)}</b></td>
        <td class="num">${nominalPerLembaga(j)}</td>
        <td class="small">${keteranganBerlaku(j)}</td>
        <td>${j.aktif ? '<span class="badge hijau">Aktif</span>' : '<span class="badge abu">Nonaktif</span>'}</td>
        ${admin ? `<td class="nowrap">
          <button class="btn kecil polos" data-jb="ubah">✏️ Ubah</button>
          ${j.aktif ? '<button class="btn kecil garis" data-jb="tagih" title="Buat tagihan ke banyak siswa sekaligus">📋 Tagihkan</button>' : ''}
          <button class="btn kecil polos" data-jb="${j.aktif ? 'nonaktif' : 'aktif'}">${j.aktif ? '⏸ Nonaktifkan' : '▶ Aktifkan'}</button>
          <button class="btn kecil merah" data-jb="hapus" title="Hapus">🗑</button></td>` : ''}
      </tr>`).join('')}</tbody>
      <tfoot>${(multiLembaga() ? state.lembaga.map((l) => [`Total biaya siswa baru ${l.nama_singkat}`, l.kelompok[0] || null]) : [['Total biaya siswa baru', null]]).map(([lbl, kel]) => `<tr><td>${h(lbl)}</td><td class="num">${rupiah(daftar.filter((j) => j.aktif && j.berlaku === 'baru').reduce((a, j) => a + (kel ? nominalBiaya(j, kel) : j.nominal), 0))}</td><td colspan="${admin ? 3 : 2}"></td></tr>`).join('')}</tfoot>
    </table></div>` : '<div class="empty">Belum ada jenis biaya.</div>'}`;

  const muatUlang = async () => { await muatJenisBiaya(); pasangJenisBiaya(box); };
  box.querySelector('#b-jb-baru')?.addEventListener('click', () => bukaForm(null, muatUlang));
  box.querySelectorAll('[data-jb]').forEach((b) => b.addEventListener('click', async () => {
    const j = daftar.find((x) => x.kode === b.closest('tr').dataset.kode);
    const aksi = b.dataset.jb;
    try {
      if (aksi === 'ubah') return bukaForm(j, muatUlang);
      if (aksi === 'tagih') return bukaTagihkan(j, muatUlang);
      if (aksi === 'nonaktif' || aksi === 'aktif') {
        await ubahJenisBiaya(j.kode, { aktif: aksi === 'aktif' });
        sukses(`${j.nama} ${aksi === 'aktif' ? 'diaktifkan' : 'dinonaktifkan'}.`);
      } else if (aksi === 'hapus') {
        if (!(await konfirmasi('Hapus jenis biaya?', `<p>Hapus <b>${h(j.nama)}</b>?</p><p class="small muted">Biaya yang sudah pernah ditagihkan ke siswa tidak bisa dihapus — gunakan Nonaktifkan agar riwayatnya tetap ada.</p>`, { ya: 'Hapus', kelas: 'merah' }))) return;
        try { await hapusJenisBiaya(j.kode); }
        catch (e) {
          if (/dipakai|foreign key/i.test(e.message)) throw new Error(`${j.nama} sudah pernah ditagihkan ke siswa, jadi tidak bisa dihapus. Gunakan Nonaktifkan.`);
          throw e;
        }
        sukses(`${j.nama} dihapus.`);
      }
      muatUlang();
    } catch (e) { gagal(e); }
  }));
}
