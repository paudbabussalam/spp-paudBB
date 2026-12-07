// Pengaturan → Kelompok & Tingkat
import { simpanKelompok, samakanKelompok } from '../lib/db.js';
import { state, isAdmin } from '../lib/state.js';
import { segarkanLayout } from '../app.js';
import { h } from '../lib/format.js';
import { gagal, sukses, denganLoading, konfirmasi } from '../lib/ui.js';
import { multiLembaga, lembagaDari, namaLembaga } from '../lib/lembaga.js';
import { daftarTingkat, alurTingkat, petaNaik } from '../lib/kelompok.js';

/**
 * @param box elemen kartu
 * @param siswa daftar siswa (untuk jumlah siswa aktif per kelompok)
 */
const norm = (t) => String(t || '').trim().replace(/\s+/g, ' ').toLowerCase();

export function pasangKelompok(box, siswa = []) {
  const admin = isAdmin();
  const multi = multiLembaga();
  const aktif = siswa.filter((s) => s.status === 'aktif');
  const jumlah = (nama) => aktif.filter((s) => s.kelompok === nama).length;
  // baris kerja (bisa diubah sebelum disimpan)
  let baris = daftarTingkat().map((k) => ({ nama: k.nama, lama: k.nama, tingkat: k.tingkat, lulus: k.lulus, lembaga: lembagaDari(k.nama) || '' }));
  const dikenal = new Set(baris.map((b) => b.nama));
  const yatim = [...new Set(aktif.map((s) => s.kelompok).filter((k) => k && !dikenal.has(k)))];

  const gambar = () => {
    const urut = [...baris].sort((a, b) => a.tingkat - b.tingkat);
    const alur = alurTingkat(urut.map((b, i) => ({ nama: b.nama || '(tanpa nama)', tingkat: b.tingkat, lulus: b.lulus, urutan: i })));
    const peta = petaNaik(urut.map((b, i) => ({ nama: b.nama || '(tanpa nama)', tingkat: b.tingkat, lulus: b.lulus, urutan: i })));
    const setara = alur.filter((a) => a.kelompok.length > 1);
    box.innerHTML = `
      <h2>Kelompok & Tingkat</h2>
      <p class="small muted" style="margin-top:0">Atur semua kelompok/kelas beserta <b>tingkat</b>nya. Kelompok yang <b>setara</b> (mis. <i>TK B1</i> dan <i>TK B2</i>) diberi <b>tingkat yang sama</b>. Saat Naik Tahun Ajaran, siswa naik ke tingkat berikutnya; kelompok bertanda <b>Lulus di sini</b> menjadi lulus.</p>
      <div class="table-wrap"><table class="tbl" id="kt-tabel">
        <thead><tr><th>Nama Kelompok</th><th style="width:96px">Tingkat</th>${multi ? '<th>Lembaga</th>' : ''}<th style="width:110px" class="c">Lulus di sini</th><th class="num" style="width:90px">Siswa aktif</th>${admin ? '<th style="width:70px"></th>' : ''}</tr></thead>
        <tbody>${baris.map((b, i) => `<tr data-i="${i}">
          <td>${admin ? `<input data-k="nama" value="${h(b.nama)}" placeholder="mis. TK B1" />${b.lama && b.nama.trim() !== b.lama ? `<div class="small muted">sebelumnya: ${h(b.lama)} (siswanya ikut pindah)</div>` : ''}` : `<b>${h(b.nama)}</b>`}</td>
          <td>${admin ? `<input data-k="tingkat" type="number" min="1" max="99" step="1" value="${b.tingkat}" />` : b.tingkat}</td>
          ${multi ? `<td>${admin ? `<select data-k="lembaga"><option value="">— tanpa lembaga —</option>${state.lembaga.map((l) => `<option value="${h(l.kode)}" ${b.lembaga === l.kode ? 'selected' : ''}>${h(l.nama_singkat)}</option>`).join('')}</select>` : h(namaLembaga(b.lembaga || null))}</td>` : ''}
          <td class="c">${admin ? `<input type="checkbox" data-k="lulus" ${b.lulus ? 'checked' : ''} aria-label="Lulus di kelompok ini" />` : (b.lulus ? '🎓' : '')}</td>
          <td class="num">${b.lama ? jumlah(b.lama) : 0}</td>
          ${admin ? `<td class="right"><button type="button" class="btn kecil polos" data-hapus="${i}" ${b.lama && jumlah(b.lama) ? 'disabled title="Masih ada siswa aktif. Pindahkan siswanya dulu."' : ''}>Hapus</button></td>` : ''}
        </tr>`).join('')}</tbody></table></div>
      ${admin ? '<button type="button" class="btn garis kecil mt" id="kt-tambah">➕ Tambah Kelompok</button>' : ''}
      ${yatim.length ? `<div class="alert mt">Ada siswa aktif di kelompok yang belum terdaftar: <b>${yatim.map(h).join(', ')}</b>. Siswa ini tidak ikut lembaga & tidak ikut naik kelas. Tambahkan kelompok dengan nama yang sama persis, atau pindahkan siswanya.
        ${admin ? yatim.map((y) => { const cocok = daftarTingkat().find((k) => norm(k.nama) === norm(y)); return cocok ? `<div class="row mt" style="gap:.5rem"><span class="small"><b>${h(y)}</b> (${aktif.filter((x) => x.kelompok === y).length} siswa) → <b>${h(cocok.nama)}</b></span><button type="button" class="btn kecil" data-samakan="${h(y)}" data-ke="${h(cocok.nama)}">Samakan</button></div>` : ''; }).join('') : ''}</div>` : ''}
      <div class="mt"><b class="small">Alur naik kelas:</b>
        <div class="alur-tingkat">${alur.map((a) => `<span class="alur-langkah"><small>Tingkat ${a.tingkat}</small>${a.kelompok.map((k) => `<b>${h(k.nama)}</b>${k.lulus ? ' 🎓' : ''}`).join('<span class="muted"> / </span>')}</span>`).join('<span class="alur-panah">→</span>')}<span class="alur-panah">→</span><span class="alur-langkah lulus">🎓 Lulus</span></div>
      </div>
      <details class="mt small"><summary>Rincian saat Naik Tahun Ajaran</summary>
        <ul>${peta.map((k) => `<li><b>${h(k.nama)}</b> → ${k.tujuan ? `<b>${h(k.tujuan)}</b>${k.setara.length ? ` <span class="muted">(pindahkan sebagian ke ${k.setara.map(h).join(', ')} lewat Data Siswa)</span>` : ''}` : '<b>Lulus</b>'}</li>`).join('')}</ul>
      </details>
      ${setara.length ? `<div class="alert small mt">Tingkat dengan kelompok setara: ${setara.map((a) => `<b>${a.kelompok.map((k) => h(k.nama)).join(' / ')}</b>`).join(', ')}. Saat naik, anak dari tingkat sebelumnya masuk ke kelompok <b>pertama</b> di tingkat itu; sebagian bisa dipindahkan ke kelompok setara lewat <b>Data Siswa → centang → Pindahkan ke kelompok</b>.</div>` : ''}
      ${admin ? '<button type="button" class="btn mt" id="kt-simpan">💾 Simpan Kelompok</button>' : ''}`;

    if (!admin) return;
    box.querySelectorAll('[data-samakan]').forEach((btn) => btn.addEventListener('click', (e) => denganLoading(e.currentTarget, async () => {
      const dari = btn.dataset.samakan; const ke = btn.dataset.ke;
      try {
        const n = await samakanKelompok(dari, ke);
        sukses(`${n} siswa dipindahkan dari "${dari}" ke "${ke}".`);
        await segarkanLayout();
      } catch (err) { gagal(err); }
    })));
    box.querySelectorAll('#kt-tabel tbody tr').forEach((tr) => {
      const b = baris[Number(tr.dataset.i)];
      tr.querySelectorAll('[data-k]').forEach((inp) => inp.addEventListener('change', () => {
        const k = inp.dataset.k;
        if (k === 'lulus') b.lulus = inp.checked;
        else if (k === 'tingkat') b.tingkat = Math.max(1, Math.min(99, parseInt(inp.value, 10) || 1));
        else b[k] = inp.value;
        gambar();
      }));
    });
    box.querySelectorAll('[data-hapus]').forEach((btn) => btn.addEventListener('click', () => { baris.splice(Number(btn.dataset.hapus), 1); gambar(); }));
    box.querySelector('#kt-tambah').addEventListener('click', () => {
      const maks = Math.max(0, ...baris.map((b) => b.tingkat));
      baris.push({ nama: '', lama: null, tingkat: maks || 1, lulus: false, lembaga: '' });
      gambar();
      box.querySelector('#kt-tabel tbody tr:last-child [data-k=nama]')?.focus();
    });
    box.querySelector('#kt-simpan').addEventListener('click', (e) => denganLoading(e.currentTarget, async () => {
      const nama = baris.map((b) => b.nama.trim());
      if (!baris.length) { gagal('Minimal satu kelompok.'); return; }
      if (nama.some((n) => !n)) { gagal('Nama kelompok tidak boleh kosong.'); return; }
      const ganda = nama.find((n, i) => nama.indexOf(n) !== i);
      if (ganda) { gagal(`Nama kelompok "${ganda}" dipakai dua kali.`); return; }
      if (!baris.some((b) => b.lulus) && !(await konfirmasi('Belum ada tanda lulus', '<p>Belum ada kelompok bertanda <b>Lulus di sini</b>. Siswa di tingkat tertinggi tetap akan lulus saat naik tahun ajaran. Lanjutkan menyimpan?</p>', { ya: 'Simpan' }))) return;
      const urut = baris.map((b, i) => ({ ...b, i })).sort((a, b) => a.tingkat - b.tingkat || a.i - b.i);
      try {
        await simpanKelompok(urut.map((b) => {
          const o = { nama: b.nama.trim(), tingkat: b.tingkat, lulus: b.lulus };
          if (b.lama) o.nama_lama = b.lama;
          if (multi) o.lembaga = b.lembaga || '';
          return o;
        }));
        sukses('Kelompok disimpan.');
        await segarkanLayout();
      } catch (err) { gagal(err); }
    }));
  };
  gambar();
}
