import { daftarSiswa, sppTA } from '../lib/db.js';
import { state } from '../lib/state.js';
import { h } from '../lib/format.js';
import { semesterSekarang, taSesudah, taSebelum, petaBayar, labelSemester, bulanSemester, kunciBulan } from '../lib/semester.js';
import { kartuHTML } from '../lib/doc.js';
import { identitasSiswa, multiLembaga, opsiLembaga, cocokLembaga, lembagaSiswa, kelompokLembaga } from '../lib/lembaga.js';
import { qrSVG, isiQRKartu } from '../lib/libs.js';
import { cetak, unduhPDF } from '../lib/print.js';
import { gagal, loadingHTML } from '../lib/ui.js';

export async function render(el, _p, query) {
  const p = state.pengaturan;
  const semua = await daftarSiswa();
  const kini = semesterSekarang();
  const taAktif = p.tahun_ajaran_aktif;
  const opsiTA = [taSebelum(taAktif), taAktif, taSesudah(taAktif)];
  const pilih = new Set();
  const satu = query.siswa ? semua.find((s) => s.id === query.siswa) : null;
  const opsi = {
    ta: taAktif,
    semester: kini.ta === taAktif ? kini.semester : 1,
    kelompok: '',
    lembaga: '',
    mode: 'kosong',
    tata: 'dua',
  };
  const kelompok = [...new Set([...p.daftar_kelompok, ...semua.map((s) => s.kelompok).filter(Boolean)])];

  el.innerHTML = `
  <div class="page-head">
    <div><h1>🪪 Cetak Kartu SPP</h1><p class="muted">Kartu per anak per semester, lengkap dengan QR untuk scan pembayaran.</p></div>
    <div class="row"><button class="btn" id="b-cetak">🖨️ Cetak</button><button class="btn garis" id="b-pdf">⬇ Unduh PDF</button></div>
  </div>
  <div class="card">
    <div class="form-grid">
      <div class="field"><label>Tahun Ajaran</label><select id="o-ta">${opsiTA.map((t) => `<option ${t === opsi.ta ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label>Semester</label><select id="o-sem">
        <option value="1" ${opsi.semester === 1 ? 'selected' : ''}>${labelSemester(1)} · Juli–Desember</option>
        <option value="2" ${opsi.semester === 2 ? 'selected' : ''}>${labelSemester(2)} · Januari–Juni</option></select></div>
      <div class="field"><label>Isi Kartu</label><select id="o-mode">
        <option value="kosong">Kosong (diisi tangan)</option><option value="terisi">Terisi (bulan lunas diberi tanda)</option></select></div>
      <div class="field"><label>Tata Letak</label><select id="o-tata">
        <option value="dua">2 kartu per lembar A4</option><option value="satu">1 kartu per lembar A5</option></select></div>
      ${multiLembaga() ? `<div class="field"><label>Lembaga</label><select id="o-lem">${opsiLembaga('', { tanpa: semua.some((s) => !lembagaSiswa(s)) })}</select></div>` : ''}
      <div class="field"><label>Kelompok</label><select id="o-kel"><option value="">Semua kelompok</option>${kelompok.map((k) => `<option>${h(k)}</option>`).join('')}</select></div>
    </div>
    <details ${satu ? '' : 'open'}>
      <summary><b>Pilih siswa</b> (<span id="n-pilih">0</span> dipilih)</summary>
      <div class="row mt mb"><button class="btn kecil polos" id="b-all">Pilih semua</button><button class="btn kecil polos" id="b-none">Kosongkan</button></div>
      <div id="daftar" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:.3rem .8rem"></div>
    </details>
  </div>
  <div class="card mt">
    <div class="row between"><h2>Pratinjau</h2><span class="small muted" id="info"></span></div>
    <div id="catatan"></div>
    <div class="preview-area" id="prev"></div>
  </div>`;

  const daftarEl = el.querySelector('#daftar');
  const isiKel = () => {
    const ks = opsi.lembaga && opsi.lembaga !== '-' ? kelompok.filter((k) => kelompokLembaga(opsi.lembaga).includes(k)) : kelompok;
    el.querySelector('#o-kel').innerHTML = `<option value="">Semua kelompok</option>${ks.map((k) => `<option>${h(k)}</option>`).join('')}`;
  };
  const kandidat = () => semua.filter((s) => (s.status === 'aktif' || s.id === query.siswa) && cocokLembaga(s, opsi.lembaga) && (!opsi.kelompok || s.kelompok === opsi.kelompok));
  const isiDaftar = () => {
    daftarEl.innerHTML = kandidat().map((s) => `
      <label class="check" style="font-weight:600"><input type="checkbox" value="${s.id}" ${pilih.has(s.id) ? 'checked' : ''}/> ${h(s.nama_anak)} <span class="small muted">${h(s.kelompok || '')}</span></label>`).join('') || '<div class="muted">Tidak ada siswa aktif.</div>';
    el.querySelector('#n-pilih').textContent = pilih.size;
  };
  if (satu) pilih.add(satu.id); else kandidat().forEach((s) => pilih.add(s.id));
  isiDaftar();

  let petaCache = {};
  let token = 0;
  const prev = el.querySelector('#prev');
  async function pratinjau() {
    const id = ++token;
    const list = semua.filter((s) => pilih.has(s.id)).sort((a, b) => (a.kelompok || '').localeCompare(b.kelompok || '') || a.nama_anak.localeCompare(b.nama_anak));
    el.querySelector('#n-pilih').textContent = pilih.size;
    if (!list.length) { prev.innerHTML = '<div class="empty" style="background:#fff;border-radius:12px">Pilih minimal satu siswa.</div>'; el.querySelector('#info').textContent = ''; el.querySelector('#catatan').innerHTML = ''; return; }
    prev.innerHTML = loadingHTML;
    try {
      let peta = null;
      if (opsi.mode === 'terisi') {
        if (!petaCache[opsi.ta]) petaCache[opsi.ta] = petaBayar(await sppTA(opsi.ta));
        peta = petaCache[opsi.ta];
      }
      const kartu = [];
      for (const s of list) {
        const svg = await qrSVG(isiQRKartu(s));
        kartu.push(kartuHTML(identitasSiswa(s), s, opsi.ta, opsi.semester, svg, peta ? (peta.get(s.id) || new Map()) : null));
      }
      if (id !== token) return;
      const per = opsi.tata === 'dua' ? 2 : 1;
      let html = '';
      for (let i = 0; i < kartu.length; i += per) {
        html += `<div class="paper ${per === 2 ? 'sheet2' : 'sheet1'}">${kartu.slice(i, i + per).join('')}</div>`;
      }
      let catatan = '';
      if (peta) {
        // hitung bulan lunas pada semester ini untuk siswa yang dipilih
        const bln = bulanSemester(opsi.ta, opsi.semester).map((b) => kunciBulan(b.bulan, b.tahun));
        const nLunas = list.reduce((a, s) => a + bln.filter((k) => peta.get(s.id)?.has(k)).length, 0);
        catatan = nLunas
          ? `<div class="alert biru">✅ ${nLunas} bulan lunas diberi cap <b>LUNAS</b> beserta tanggal bayarnya.</div>`
          : `<div class="alert">Belum ada pembayaran SPP yang tercatat untuk siswa terpilih di ${labelSemester(opsi.semester)} TA ${h(opsi.ta)}, jadi kartu terisi masih sama dengan kartu kosong. Cap <b>LUNAS</b> akan muncul otomatis setelah pembayaran dicatat (menu Scan / Pembayaran).</div>`;
      }
      prev.innerHTML = html;
      el.querySelector('#catatan').innerHTML = catatan;
      el.querySelector('#info').textContent = `${list.length} kartu · ${Math.ceil(list.length / per)} lembar ${per === 2 ? 'A4' : 'A5'}`;
    } catch (e) {
      prev.innerHTML = '';
      gagal(e);
    }
  }

  const ubah = (sel, key, fn = (v) => v) => el.querySelector(sel).addEventListener('change', (e) => { opsi[key] = fn(e.target.value); if (key === 'lembaga') { opsi.kelompok = ''; isiKel(); }
    if (key === 'kelompok' || key === 'lembaga') { pilih.clear(); kandidat().forEach((s) => pilih.add(s.id)); isiDaftar(); } pratinjau(); });
  ubah('#o-ta', 'ta'); ubah('#o-sem', 'semester', Number); ubah('#o-mode', 'mode'); ubah('#o-tata', 'tata'); ubah('#o-kel', 'kelompok');
  if (el.querySelector('#o-lem')) ubah('#o-lem', 'lembaga');
  daftarEl.addEventListener('change', (e) => { if (e.target.checked) pilih.add(e.target.value); else pilih.delete(e.target.value); pratinjau(); });
  el.querySelector('#b-all').addEventListener('click', () => { kandidat().forEach((s) => pilih.add(s.id)); isiDaftar(); pratinjau(); });
  el.querySelector('#b-none').addEventListener('click', () => { pilih.clear(); isiDaftar(); pratinjau(); });

  const siap = () => { if (!prev.querySelector('.paper')) { gagal('Belum ada kartu untuk dicetak.'); return false; } return true; };
  el.querySelector('#b-cetak').addEventListener('click', () => {
    if (!siap()) return;
    cetak(prev, opsi.tata === 'dua' ? 'A4 portrait' : 'A5 landscape', '0');
  });
  el.querySelector('#b-pdf').addEventListener('click', () => {
    if (!siap()) return;
    const nama = satu ? `Kartu SPP ${satu.nama_anak}` : `Kartu SPP ${opsi.kelompok || 'Semua'}`;
    unduhPDF(prev, `${nama} Sem ${opsi.semester} ${opsi.ta.replace('/', '-')}`, opsi.tata === 'dua' ? { orientation: 'p', format: 'a4' } : { orientation: 'l', format: 'a5' });
  });

  await pratinjau();
}
