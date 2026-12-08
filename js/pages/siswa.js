import { daftarSiswa, sppTA, tambahBanyakSiswa, ubahBanyakSiswa } from '../lib/db.js';
import { state } from '../lib/state.js';
import { h, tglIndo, debounce, hariIni } from '../lib/format.js';
import { petaBayar, bulanTA, statusBulan } from '../lib/semester.js';
import { modal, gagal, sukses, denganLoading, konfirmasi } from '../lib/ui.js';
import { libXLSX } from '../lib/libs.js';
import { eksporExcel } from '../lib/print.js';
import { nominalSPP } from '../lib/semester.js';
import { multiLembaga, opsiLembaga, cocokLembaga, lembagaSiswa, namaLembaga, kelompokLembaga } from '../lib/lembaga.js';

const KOLOM_IMPORT = [
  ['nama_anak', 'Nama Anak*'], ['nama_panggilan', 'Nama Panggilan'], ['jenis_kelamin', 'L/P'],
  ['tempat_lahir', 'Tempat Lahir'], ['tanggal_lahir', 'Tanggal Lahir (YYYY-MM-DD)'],
  ['nama_wali', 'Nama Wali*'], ['hubungan_wali', 'Hubungan Wali'], ['no_hp_wali', 'No HP Wali'],
  ['alamat', 'Alamat'], ['kelompok', 'Kelompok'], ['tanggal_masuk', 'Tanggal Masuk (YYYY-MM-DD)'], ['nis', 'NIS (kosongkan = otomatis)'],
];

export async function render(el, _p, query) {
  const p = state.pengaturan;
  const [siswa, spp] = await Promise.all([daftarSiswa(), sppTA(p.tahun_ajaran_aktif)]);
  const peta = petaBayar(spp);
  const blnTA = bulanTA(p.tahun_ajaran_aktif);
  // tunggakan = bulan yang sudah lewat & belum dibayar
  const tunggak = new Map(siswa.map((s) => [s.id, blnTA.filter((b) => statusBulan(s, b.bulan, b.tahun, peta.get(s.id), p) === 'menunggak')]));
  const kelompokAda = [...new Set([...p.daftar_kelompok, ...siswa.map((s) => s.kelompok).filter(Boolean)])];

  el.innerHTML = `
  <div class="page-head">
    <div><h1>Data Siswa</h1><p class="muted">${siswa.filter((s) => s.status === 'aktif').length} siswa aktif dari ${siswa.length} data</p></div>
    <div class="row">
      <a href="#/siswa/baru" class="btn">＋ Tambah Siswa</a>
      <button class="btn garis" id="b-import">⬆ Import Excel</button>
      <button class="btn polos" id="b-ekspor">⬇ Ekspor</button>
    </div>
  </div>
  <div class="card">
    <div class="row mb">
      <input id="cari" class="grow" type="search" placeholder="🔍 Cari nama anak, nama wali, atau NIS…" value="${h(query.q || '')}" style="min-width:220px" />
      ${multiLembaga() ? `<select id="f-lem" style="width:auto">${opsiLembaga(query.lembaga || '', { tanpa: siswa.some((s) => !lembagaSiswa(s)) })}</select>` : ''}
      <select id="f-kel" style="width:auto"><option value="">Semua kelompok</option>${kelompokAda.map((k) => `<option>${h(k)}</option>`).join('')}<option value="__kosong">— Belum ada kelompok —</option></select>
      <select id="f-st" style="width:auto">
        <option value="aktif">Aktif</option><option value="lulus">Lulus</option><option value="keluar">Keluar</option><option value="">Semua status</option>
      </select>
    </div>
    <div id="aksi-massal" class="alert biru row hidden" style="position:sticky;top:0;z-index:6;gap:.6rem">
      <b><span id="n-centang">0</span> siswa dipilih</b>
      <select id="m-aksi" style="width:auto;min-width:200px">
        <option value="">— Pilih tindakan —</option>
        <optgroup label="Pindahkan ke kelompok">${kelompokAda.map((k) => `<option value="kel:${h(k)}">${h(k)}</option>`).join('')}<option value="kel:">(Kosongkan kelompok)</option></optgroup>
        <optgroup label="Ubah status"><option value="st:aktif">Aktif</option><option value="st:lulus">Lulus</option><option value="st:keluar">Keluar</option></optgroup>
      </select>
      <button class="btn kecil" id="m-terapkan">Terapkan</button>
      <button class="btn kecil polos" id="m-batal">Batal pilih</button>
    </div>
    <div class="table-wrap"><table class="tbl">
      <thead><tr><th style="width:36px"><input type="checkbox" id="cek-semua" title="Pilih semua yang tampil" aria-label="Pilih semua" /></th><th>NIS</th><th>Nama Anak</th><th>Nama Wali</th><th>Kelompok</th><th>SPP</th><th>Status</th><th></th></tr></thead>
      <tbody id="tb"></tbody>
    </table></div>
  </div>`;

  const tb = el.querySelector('#tb');
  const dipilih = new Set();
  let tampilIds = [];
  const perbaruiAksi = () => {
    el.querySelector('#n-centang').textContent = dipilih.size;
    el.querySelector('#aksi-massal').classList.toggle('hidden', dipilih.size === 0);
    const semua = el.querySelector('#cek-semua');
    const nTampil = tampilIds.filter((id) => dipilih.has(id)).length;
    semua.checked = tampilIds.length > 0 && nTampil === tampilIds.length;
    semua.indeterminate = nTampil > 0 && nTampil < tampilIds.length;
  };
  const tampil = () => {
    const q = el.querySelector('#cari').value.trim().toLowerCase();
    const kel = el.querySelector('#f-kel').value;
    const st = el.querySelector('#f-st').value;
    const lem = el.querySelector('#f-lem')?.value || '';
    const list = siswa.filter((s) => cocokLembaga(s, lem) &&
      (!q || [s.nama_anak, s.nama_wali, s.nis, s.nama_panggilan].some((v) => String(v || '').toLowerCase().includes(q))) &&
      (!kel || (kel === '__kosong' ? !s.kelompok : s.kelompok === kel)) && (!st || s.status === st));
    tampilIds = list.map((s) => s.id);
    tb.innerHTML = list.length ? list.map((s) => {
      const t = tunggak.get(s.id);
      const sppBadge = s.status !== 'aktif' ? '<span class="badge abu">-</span>'
        : (s.nominal_spp_khusus === 0 ? '<span class="badge biru">Bebas</span>'
          : t.length ? `<span class="badge merah">Nunggak ${t.length} bln</span>` : '<span class="badge hijau">Lancar</span>');
      const stBadge = { aktif: 'hijau', lulus: 'biru', keluar: 'abu' }[s.status];
      return `<tr class="klik" data-id="${s.id}">
        <td data-stop><input type="checkbox" data-cek="${s.id}" ${dipilih.has(s.id) ? 'checked' : ''} aria-label="Pilih ${h(s.nama_anak)}" /></td>
        <td class="nowrap">${h(s.nis)}</td><td><b>${h(s.nama_anak)}</b>${s.nama_panggilan ? `<div class="small muted">${h(s.nama_panggilan)}</div>` : ''}</td>
        <td>${h(s.nama_wali)}</td><td>${h(s.kelompok || '-')}</td><td>${sppBadge}</td>
        <td><span class="badge ${stBadge}">${h(s.status)}</span></td>
        <td class="nowrap"><a class="btn kecil oranye" href="#/bayar/${s.id}" data-stop>Bayar</a></td></tr>`;
    }).join('') : '<tr><td colspan="8" class="empty">Tidak ada data. Tambahkan siswa atau ubah filter.</td></tr>';
    perbaruiAksi();
  };
  tampil();
  el.querySelector('#cari').addEventListener('input', debounce(tampil, 150));
  el.querySelector('#f-kel').addEventListener('change', tampil);
  el.querySelector('#f-st').addEventListener('change', tampil);
  el.querySelector('#f-lem')?.addEventListener('change', tampil);
  tb.addEventListener('change', (e) => {
    const c = e.target.closest('[data-cek]');
    if (!c) return;
    if (c.checked) dipilih.add(c.dataset.cek); else dipilih.delete(c.dataset.cek);
    perbaruiAksi();
  });
  el.querySelector('#cek-semua').addEventListener('change', (e) => {
    tampilIds.forEach((id) => (e.target.checked ? dipilih.add(id) : dipilih.delete(id)));
    tampil();
  });
  el.querySelector('#m-batal').addEventListener('click', () => { dipilih.clear(); tampil(); });
  el.querySelector('#m-terapkan').addEventListener('click', async (e) => {
    const btn = e.currentTarget; // simpan sekarang: setelah 'await', e.currentTarget menjadi null
    const aksi = el.querySelector('#m-aksi').value;
    if (!aksi) { gagal('Pilih tindakan terlebih dahulu.'); return; }
    const [jenis, nilai] = [aksi.slice(0, aksi.indexOf(':')), aksi.slice(aksi.indexOf(':') + 1)];
    const nama = siswa.filter((x) => dipilih.has(x.id)).map((x) => x.nama_anak);
    const teks = jenis === 'kel' ? (nilai ? `dipindahkan ke <b>${h(nilai)}</b>` : 'dikosongkan kelompoknya') : `diubah statusnya menjadi <b>${h(nilai)}</b>`;
    const ok = await konfirmasi('Ubah Sekaligus', `<p><b>${nama.length} siswa</b> akan ${teks}:</p>
      <p class="small muted" style="max-height:160px;overflow:auto">${nama.map(h).join(', ')}</p>`, { ya: 'Ya, Terapkan' });
    if (!ok) return;
    denganLoading(btn, async () => {
      try {
        const data = jenis === 'kel' ? { kelompok: nilai || null } : { status: nilai };
        const hasil = await ubahBanyakSiswa([...dipilih], data);
        sukses(`${hasil.length} siswa berhasil diubah.`);
        location.hash = '#/siswa?r=' + Date.now();
      } catch (err) { gagal(err); }
    });
  });
  tb.addEventListener('click', (e) => {
    if (e.target.closest('[data-stop]')) return;
    const tr = e.target.closest('tr[data-id]');
    if (tr) location.hash = '#/siswa/' + tr.dataset.id;
  });

  el.querySelector('#b-ekspor').addEventListener('click', () => eksporExcel({
    p, judul: 'Data Siswa', sub: `Tahun Ajaran ${p.tahun_ajaran_aktif}`, nama: `Data Siswa ${p.nama_singkat}`,
    header: ['No', 'NIS', 'Nama Anak', 'L/P', 'Tempat, Tgl Lahir', 'Nama Wali', 'Hubungan', 'No HP', 'Alamat', 'Kelompok', 'Tgl Masuk', 'SPP/Bulan', 'Status'],
    rows: siswa.map((s, i) => [i + 1, s.nis, s.nama_anak, s.jenis_kelamin || '', [s.tempat_lahir, s.tanggal_lahir ? tglIndo(s.tanggal_lahir) : ''].filter(Boolean).join(', '),
      s.nama_wali, s.hubungan_wali || '', s.no_hp_wali || '', s.alamat || '', s.kelompok || '', tglIndo(s.tanggal_masuk),
      nominalSPP(s, p), s.status]),
  }));

  el.querySelector('#b-import').addEventListener('click', () => bukaImport(p, siswa));
}

function tglValid(y, m, d) {
  const t = new Date(Date.UTC(y, m - 1, d));
  return y >= 1990 && y <= 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}
function normTanggal(v) {
  if (v === null || v === undefined || v === '') return null;
  const s = String(v).trim();
  let y, mo, d, m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) [y, mo, d] = [+m[3], +m[2], +m[1]];
  else if (/^\d{4,5}(\.\d+)?$/.test(s)) { // nomor seri tanggal Excel (dihitung dalam UTC agar tidak bergeser 1 hari)
    const t = new Date(Math.round((Math.floor(Number(s)) - 25569) * 86400000));
    [y, mo, d] = [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()];
  } else return 'INVALID';
  if (!tglValid(y, mo, d)) return 'INVALID';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** No HP dari Excel sering tersimpan sebagai angka sehingga angka 0 di depan hilang (81234… -> 081234…) */
function normHP(v) {
  if (!v) return null;
  let s = String(v).replace(/[^\d+]/g, '');
  if (/^8\d{7,12}$/.test(s)) s = '0' + s;
  return s || null;
}

function bukaImport(p, siswaAda = []) {
  const m = modal(`
    <h2>Import Siswa dari Excel</h2>
    <ol class="small">
      <li>Unduh template, isi data siswa (satu baris satu anak).</li>
      <li>Kolom bertanda * wajib diisi. Tanggal ditulis <b>YYYY-MM-DD</b> (mis. 2026-07-13).</li>
      <li>Pilih file yang sudah diisi, periksa pratinjau, lalu klik Simpan.</li>
    </ol>
    <div class="row mb"><button class="btn garis kecil" id="b-tpl">⬇ Unduh Template</button></div>
    <div class="field"><label>File Excel (.xlsx)</label><input type="file" id="file" accept=".xlsx,.xls,.csv" /></div>
    <div id="prev"></div>
    <div class="aksi"><button class="btn polos" data-tutup>Tutup</button><button class="btn" id="b-simpan" disabled>Simpan</button></div>`, { lebar: true });
  let valid = [];

  m.el.querySelector('#b-tpl').addEventListener('click', async () => {
    try {
      const XLSX = await libXLSX();
      const ws = XLSX.utils.aoa_to_sheet([KOLOM_IMPORT.map((k) => k[1]),
        ['Contoh Nama Anak', 'Contoh', 'L', 'Nama Kota', '2021-05-10', 'Contoh Nama Wali', 'Ayah', '081234567890', 'Alamat lengkap', p.daftar_kelompok[0] || 'Kelompok A', hariIni(), '']]);
      ws['!cols'] = KOLOM_IMPORT.map(() => ({ wch: 22 }));
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Siswa');
      XLSX.writeFile(wb, 'Template Import Siswa.xlsx');
    } catch (e) { gagal(e); }
  });

  m.el.querySelector('#file').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const XLSX = await libXLSX();
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
      const cari = (r, label) => {
        const key = Object.keys(r).find((k) => k.trim().toLowerCase().replace(/\*/g, '').startsWith(label.toLowerCase().replace(/\*/g, '').split(' (')[0]));
        return key ? r[key] : '';
      };
      const salah = [];
      const ganda = [];
      const kunci = (o) => `${String(o.nama_anak).trim().toLowerCase()}|${String(o.nama_wali).trim().toLowerCase()}`;
      const sudahAda = new Set(siswaAda.map(kunci));
      // nama kelompok di Excel dicocokkan tanpa membedakan huruf besar/kecil & spasi ganda
      const normKel = (t) => String(t || '').trim().replace(/\s+/g, ' ').toLowerCase();
      const petaKel = new Map((p.daftar_kelompok || []).map((k) => [normKel(k), k]));
      const batas = state.profil?.peran === 'petugas' ? state.profil?.lembaga : null;
      const bolehKel = batas ? new Set(kelompokLembaga(batas)) : null;
      valid = [];
      rows.forEach((r, i) => {
        const o = {};
        for (const [k, label] of KOLOM_IMPORT) {
          let v = cari(r, label);
          v = String(v ?? '').trim();
          o[k] = v === '' ? null : v;
        }
        if (!o.nama_anak && !o.nama_wali) return; // baris kosong
        o.no_hp_wali = normHP(o.no_hp_wali);
        o.tanggal_lahir = normTanggal(o.tanggal_lahir);
        o.tanggal_masuk = normTanggal(o.tanggal_masuk) || hariIni();
        if (o.jenis_kelamin) o.jenis_kelamin = String(o.jenis_kelamin).toUpperCase().startsWith('P') ? 'P' : 'L';
        const err = [];
        if (!o.nama_anak) err.push('Nama anak kosong');
        if (!o.nama_wali) err.push('Nama wali kosong');
        if (o.tanggal_lahir === 'INVALID') err.push('Tanggal lahir tidak valid');
        if (o.tanggal_masuk === 'INVALID') err.push('Tanggal masuk tidak valid');
        if (o.nama_anak && o.nama_anak === 'Contoh Nama Anak') err.push('Baris contoh');
        if (o.kelompok) {
          const resmi = petaKel.get(normKel(o.kelompok));
          if (resmi) o.kelompok = resmi;
          else err.push(`Kelompok "${o.kelompok}" belum terdaftar (tambahkan di Pengaturan → Kelompok & Tingkat, atau samakan penulisannya)`);
        } else if (batas) err.push('Kelompok wajib diisi');
        if (bolehKel && o.kelompok && !bolehKel.has(o.kelompok)) err.push(`Kelompok "${o.kelompok}" bukan milik lembaga Anda`);
        if (err.length) salah.push(`Baris ${i + 2}: ${err.join(', ')}`);
        else if (sudahAda.has(kunci(o))) ganda.push(`Baris ${i + 2}: ${o.nama_anak} (wali ${o.nama_wali}) sudah ada / dobel`);
        else { sudahAda.add(kunci(o)); valid.push(o); }
      });
      m.el.querySelector('#prev').innerHTML = `
        <div class="alert ${salah.length + ganda.length ? '' : 'biru'}">${valid.length} baris siap diimpor${salah.length ? `, ${salah.length} baris salah` : ''}${ganda.length ? `, ${ganda.length} baris dilewati karena sudah terdaftar/dobel` : ''}.</div>
        ${salah.length + ganda.length ? `<details class="small mb" open><summary>Lihat baris yang dilewati</summary><ul>${[...salah, ...ganda].map((s) => `<li>${h(s)}</li>`).join('')}</ul></details>` : ''}
        ${valid.length ? `<div class="table-wrap"><table class="tbl small"><thead><tr><th>Nama Anak</th><th>Wali</th><th>Kelompok</th><th>Tgl Masuk</th></tr></thead>
        <tbody>${valid.slice(0, 8).map((o) => `<tr><td>${h(o.nama_anak)}</td><td>${h(o.nama_wali)}</td><td>${h(o.kelompok || '-')}</td><td>${tglIndo(o.tanggal_masuk)}</td></tr>`).join('')}
        ${valid.length > 8 ? `<tr><td colspan="4" class="muted">… dan ${valid.length - 8} lainnya</td></tr>` : ''}</tbody></table></div>` : ''}`;
      m.el.querySelector('#b-simpan').disabled = !valid.length;
    } catch (err) { gagal('File tidak bisa dibaca: ' + err.message); }
  });

  m.el.querySelector('#b-simpan').addEventListener('click', (e) => denganLoading(e.currentTarget, async () => {
    try {
      const hasil = await tambahBanyakSiswa(valid);
      sukses(`${hasil.length} siswa berhasil diimpor.`);
      m.tutup();
      location.hash = '#/siswa?r=' + Date.now();
    } catch (err) { gagal(err); }
  }));
}

