import { daftarSiswa, sppTA, sppRentang, lainRentang, semuaTagihan, semuaBayarLain, daftarProfil } from '../lib/db.js';
import { state, labelJenis, isAdmin } from '../lib/state.js';
import { isiPengingat } from '../lib/pengingat.js';
import { h, rupiah, angka, tglIndo, terbilang, tglPendek, hariIni, parseTgl, NAMA_BULAN, BULAN_SINGKAT, ROMAWI, waLink } from '../lib/format.js';
import { parseTA, taSebelum, bulanSemester, bulanTA, petaBayar, statusBulan, kunciBulan, labelSemester, semesterSekarang, totalSPP } from '../lib/semester.js';
import { kopHTML, ttdHTML } from '../lib/doc.js';
import { ringkasTagihan } from '../lib/komponen.js';
import { cetak, unduhPDF, eksporExcel } from '../lib/print.js';
import { multiLembaga, opsiLembaga, cocokLembaga, lembagaSiswa, namaLembaga, identitas, identitasSiswa, kelompokLembaga, grupLembaga } from '../lib/lembaga.js';
import { gagal, loadingHTML } from '../lib/ui.js';

const TABS = [
  ['pemasukan', '💵 Pemasukan'],
  ['rekap', '📋 Rekap SPP Semester'],
  ['tunggakan', '⚠️ Tunggakan SPP'],
  ['tagihan', '🎒 Tagihan Biaya Lain'],
  ['tahunan', '📅 Laporan Tahunan'],
  ['rekapsiswa', '🧾 Rekap Tunggakan per Siswa'],
  ['surat', '✉️ Surat Tagihan per Anak'],
];

export async function render(el, _p, query) {
  const p = state.pengaturan;
  const now = parseTgl(hariIni());
  const kini = semesterSekarang();
  let tab = TABS.some((t) => t[0] === query.tab) ? query.tab : 'pemasukan';
  const siswa = await daftarSiswa();
  const mapSiswa = new Map(siswa.map((s) => [s.id, s]));
  const kelompok = [...new Set([...p.daftar_kelompok, ...siswa.map((s) => s.kelompok).filter(Boolean)])];
  const opsiTA = [p.tahun_ajaran_aktif, taSebelum(p.tahun_ajaran_aktif), taSebelum(p.tahun_ajaran_aktif, 2)];
  const f = {
    dari: `${now.y}-${String(now.m).padStart(2, '0')}-01`, sampai: hariIni(), jenis: '',
    ta: p.tahun_ajaran_aktif, semester: kini.ta === p.tahun_ajaran_aktif ? kini.semester : 1,
    lembaga: (state.profil?.peran === 'petugas' && state.profil?.lembaga) || '', kelompok: '', bulanIni: true, nomor: '', tanggal: hariIni(), biaya: '', stTagihan: '', taTagihan: p.tahun_ajaran_aktif, siswaSurat: '', tataSurat: '2',
  };
  const multi = multiLembaga();
  const adaTanpaLembaga = multi && siswa.some((s) => !lembagaSiswa(s));
  // identitas kop & tanda tangan: lembaga terpilih, atau identitas umum/yayasan untuk laporan gabungan
  const pk = () => (f.lembaga && f.lembaga !== '-' ? identitas(f.lembaga) : p);
  const gabungan = () => multi && !f.lembaga;
  const nomorDefault = (urut = '...') => `${urut}/${pk().kode_sekolah || 'SKL'}/${ROMAWI[now.m - 1]}/${now.y}`;

  el.innerHTML = `
  <div class="page-head">
    <div><h1>📊 Laporan</h1><p class="muted">Semua laporan memakai kop resmi dan bisa dicetak, diunduh PDF, atau Excel.</p></div>
    <div class="row">
      <button class="btn" id="b-cetak">🖨️ Cetak</button>
      <button class="btn garis" id="b-pdf">⬇ PDF</button>
      <button class="btn hijau" id="b-xls">⬇ Excel</button>
    </div>
  </div>
  <div class="card">
    <div class="tabs">${TABS.map(([k, l]) => `<button data-tab="${k}">${l}</button>`).join('')}</div>
    <div id="filter" class="form-grid"></div>
  </div>
  <div class="card mt">
    <div class="preview-area" id="prev"></div>
    <div id="ekstra"></div>
  </div>`;

  const filterEl = el.querySelector('#filter');
  const prev = el.querySelector('#prev');
  const ekstra = el.querySelector('#ekstra');
  let hasil = null;
  let token = 0;

  const F = {
    rentang: () => `
      <div class="field"><label>Dari tanggal</label><input type="date" data-f="dari" value="${f.dari}" /></div>
      <div class="field"><label>Sampai tanggal</label><input type="date" data-f="sampai" value="${f.sampai}" /></div>
      <div class="field"><label>Jenis</label><select data-f="jenis"><option value="">Semua</option><option value="spp">SPP</option>${state.jenisBiaya.map((j) => `<option value="${h(j.kode)}">${h(j.nama)}</option>`).join('')}</select></div>`,
    biaya: () => `
      <div class="field"><label>Jenis Biaya</label><select data-f="biaya"><option value="">Semua</option>${state.jenisBiaya.map((j) => `<option value="${h(j.kode)}">${h(j.nama)}</option>`).join('')}</select></div>
      <div class="field"><label>Status</label><select data-f="stTagihan"><option value="">Semua</option><option value="belum">Belum lunas saja</option><option value="lunas">Lunas saja</option></select></div>`,
    taSemua: () => `<div class="field"><label>Tahun Ajaran</label><select data-f="taTagihan"><option value="">Semua</option>${opsiTA.map((t) => `<option>${t}</option>`).join('')}</select></div>`,
    ta: () => `<div class="field"><label>Tahun Ajaran</label><select data-f="ta">${opsiTA.map((t) => `<option ${t === f.ta ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`,
    sem: () => `<div class="field"><label>Semester</label><select data-f="semester"><option value="1">${labelSemester(1)}</option><option value="2">${labelSemester(2)}</option></select></div>`,
    siswaSurat: () => `<div class="field"><label>Anak</label><select data-f="siswaSurat"><option value="">Semua anak yang menunggak</option>${siswa.filter((x) => x.status === 'aktif' && filterKel(x)).sort((a, b) => a.nama_anak.localeCompare(b.nama_anak)).map((x) => `<option value="${x.id}">${h(x.nama_anak)}</option>`).join('')}</select></div>`,
    tataSurat: () => `<div class="field"><label>Tata Letak</label><select data-f="tataSurat"><option value="2">2 surat per lembar A4</option><option value="1">1 surat per lembar A4</option></select></div>`,
    lem: () => (multi ? `<div class="field"><label>Lembaga</label><select data-f="lembaga">${opsiLembaga(f.lembaga, { semua: 'Semua lembaga (gabungan)', tanpa: adaTanpaLembaga })}</select></div>` : ''),
    kel: () => `<div class="field"><label>Kelompok</label><select data-f="kelompok"><option value="">Semua</option>${kelompok.filter((k) => !f.lembaga || (f.lembaga === '-' ? !state.lembaga.some((l) => l.kelompok.includes(k)) : kelompokLembaga(f.lembaga).includes(k))).map((k) => `<option>${h(k)}</option>`).join('')}</select></div>`,
    bulanIni: () => `<div class="field"><label>&nbsp;</label><label class="check"><input type="checkbox" data-f="bulanIni" ${f.bulanIni ? 'checked' : ''}/> Termasuk bulan ${NAMA_BULAN[now.m - 1]}</label></div>`,
    surat: () => `
      <div class="field"><label>Nomor Surat (opsional)</label><input data-f="nomor" value="${h(f.nomor)}" placeholder="${nomorDefault()}" /></div>
      <div class="field"><label>Tanggal Laporan</label><input type="date" data-f="tanggal" value="${f.tanggal}" /></div>`,
  };
  const FILTER = {
    pemasukan: ['lem', 'rentang', 'kel', 'surat'],
    rekap: ['lem', 'ta', 'sem', 'kel', 'surat'],
    tunggakan: ['lem', 'ta', 'kel', 'bulanIni', 'surat'],
    tagihan: ['lem', 'taSemua', 'biaya', 'kel', 'surat'],
    rekapsiswa: ['lem', 'ta', 'kel', 'bulanIni', 'surat'],
    surat: ['lem', 'ta', 'kel', 'siswaSurat', 'bulanIni', 'tataSurat', 'surat'],
    tahunan: ['lem', 'ta', 'surat'],
  };

  function gambarFilter() {
    el.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    filterEl.innerHTML = FILTER[tab].map((k) => F[k]()).join('');
    filterEl.querySelectorAll('[data-f]').forEach((i) => {
      if (i.tagName === 'SELECT') i.value = String(f[i.dataset.f]);
      i.addEventListener('change', () => {
        const k = i.dataset.f;
        f[k] = i.type === 'checkbox' ? i.checked : k === 'semester' ? Number(i.value) : i.value;
        if (k === 'lembaga') { f.kelompok = ''; f.siswaSurat = ''; gambarFilter(); }
        else if (k === 'kelompok' && tab === 'surat') { f.siswaSurat = ''; gambarFilter(); }
        muat();
      });
    });
  }

  const meta = () => (f.nomor ? `<table class="meta-surat"><tr><td>Nomor</td><td>: ${h(f.nomor)}</td></tr><tr><td>Perihal</td><td>: ${h(hasil?.judul || '')}</td></tr></table>` : '');
  const kelLabel = () => (f.lembaga ? ` · ${f.lembaga === '-' ? 'Tanpa lembaga' : namaLembaga(f.lembaga)}` : multi ? ' · Semua lembaga' : '') + (f.kelompok ? ` · ${f.kelompok}` : '');
  const filterKel = (s) => cocokLembaga(s, f.lembaga) && (!f.kelompok || s.kelompok === f.kelompok);

  /**
   * Tabel ringkasan per lembaga untuk laporan gabungan.
   * @param kolom judul kolom angka; @param baris [{ nama, v: [angka...] }]; @param fmt format angka (default rupiah)
   */
  function ringkasanLembaga(kolom, baris, fmt = []) {
    if (!gabungan() || !baris.length) return { html: '', excel: [] };
    const tot = kolom.map((_, j) => baris.reduce((a, b) => a + (b.v[j] || 0), 0));
    const tampil = (v, j) => (fmt[j] ? fmt[j](v) : angka(v));
    return {
      html: `<table class="doc" style="width:auto;min-width:60%;margin-top:10px"><thead><tr><th>Ringkasan per Lembaga</th>${kolom.map((k) => `<th>${h(k)}</th>`).join('')}</tr></thead>
        <tbody>${baris.map((b) => `<tr><td>${h(b.nama)}</td>${b.v.map((v, j) => `<td class="num">${tampil(v, j)}</td>`).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><td>TOTAL SEMUA LEMBAGA</td>${tot.map((v, j) => `<td class="num">${tampil(v, j)}</td>`).join('')}</tr></tfoot></table>`,
      excel: [['RINGKASAN PER LEMBAGA'], ['Lembaga', ...kolom], ...baris.map((b) => [b.nama, ...b.v]), ['TOTAL SEMUA LEMBAGA', ...tot]],
    };
  }
  const perLembaga = (items, kelompokDari, hitung) => grupLembaga(items, kelompokDari).map((g) => ({ nama: g.nama, v: hitung(g.items) }));

  // ---------- 1. Pemasukan ----------
  async function lapPemasukan() {
    if (f.dari > f.sampai) throw new Error('Tanggal "dari" tidak boleh setelah "sampai".');
    const [spp, lain, profil] = await Promise.all([
      f.jenis && f.jenis !== 'spp' ? [] : sppRentang(f.dari, f.sampai),
      f.jenis === 'spp' ? [] : lainRentang(f.dari, f.sampai),
      daftarProfil(),
    ]);
    const namaPetugas = new Map(profil.map((u) => [u.id, u.nama]));
    const grup = new Map();
    for (const r of spp) {
      const g = grup.get(r.no_kwitansi + '|spp') || { ...r, jenis: 'spp', nominal: 0, ket: [] };
      g.nominal += r.nominal; g.ket.push(`${BULAN_SINGKAT[r.bulan - 1]} ${r.tahun}`);
      grup.set(r.no_kwitansi + '|spp', g);
    }
    for (const r of lain.filter((x) => !f.jenis || x.jenis === f.jenis)) grup.set(r.id, { ...r, ket: [r.catatan || ''] });
    const rows = [...grup.values()].filter((r) => filterKel(mapSiswa.get(r.siswa_id) || {}))
      .sort((a, b) => (a.tanggal_bayar + a.no_kwitansi).localeCompare(b.tanggal_bayar + b.no_kwitansi));
    const tot = new Map();
    const perPetugas = new Map();
    rows.forEach((r) => {
      tot.set(r.jenis, (tot.get(r.jenis) || 0) + r.nominal);
      const nm = namaPetugas.get(r.petugas_id) || '-';
      perPetugas.set(nm, (perPetugas.get(nm) || 0) + r.nominal);
    });
    const total = [...tot.values()].reduce((a, v) => a + v, 0);
    const rl = ringkasanLembaga(['SPP (Rp)', 'Biaya Lain (Rp)', 'Total (Rp)'],
      perLembaga(rows, (r) => mapSiswa.get(r.siswa_id)?.kelompok, (it) => {
        const a = it.filter((r) => r.jenis === 'spp').reduce((x, r) => x + r.nominal, 0);
        const b = it.filter((r) => r.jenis !== 'spp').reduce((x, r) => x + r.nominal, 0);
        return [a, b, a + b];
      }));
    const urutJenis = [...tot.keys()].sort((a, b) => (a === 'spp' ? -1 : b === 'spp' ? 1 : (state.jenisBiaya.find((j) => j.kode === a)?.urutan ?? 99) - (state.jenisBiaya.find((j) => j.kode === b)?.urutan ?? 99)));
    const sub = `Periode ${tglIndo(f.dari)} s.d. ${tglIndo(f.sampai)}${f.jenis ? ' · ' + labelJenis(f.jenis) : ''}${kelLabel()}`;
    const data = rows.map((r, i) => {
      const s = mapSiswa.get(r.siswa_id) || {};
      return [i + 1, tglPendek(r.tanggal_bayar), r.no_kwitansi, s.nama_anak || '-', s.kelompok || '-', labelJenis(r.jenis), r.ket.filter(Boolean).join(', '), namaPetugas.get(r.petugas_id) || '-', r.nominal];
    });
    return {
      judul: 'Laporan Pemasukan', sub, orient: 'p',
      html: `
        <table class="doc kecil"><thead><tr><th>No</th><th>Tanggal</th><th>No. Kwitansi</th><th>Nama Anak</th><th>Kelompok</th><th>Jenis</th><th>Keterangan</th><th>Petugas</th><th>Jumlah (Rp)</th></tr></thead>
        <tbody>${data.map((d) => `<tr><td class="c">${d[0]}</td><td class="c">${d[1]}</td><td>${h(d[2])}</td><td>${h(d[3])}</td><td>${h(d[4])}</td><td>${d[5]}</td><td>${h(d[6])}</td><td>${h(d[7])}</td><td class="num">${angka(d[8])}</td></tr>`).join('') || '<tr><td colspan="9" class="c">Tidak ada transaksi pada periode ini.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="8">TOTAL PEMASUKAN</td><td class="num">${angka(total)}</td></tr></tfoot></table>
        <div style="display:flex;gap:14px;margin-top:10px;align-items:flex-start">
        <table class="doc" style="width:48%"><thead><tr><th colspan="2">Ringkasan per Jenis</th></tr></thead><tbody>
          ${urutJenis.map((k) => `<tr><td>${h(labelJenis(k))}</td><td class="num">${rupiah(tot.get(k))}</td></tr>`).join('') || '<tr><td colspan="2" class="c">-</td></tr>'}</tbody>
          <tfoot><tr><td>Total</td><td class="num">${rupiah(total)}</td></tr></tfoot></table>
        <table class="doc" style="width:48%"><thead><tr><th colspan="2">Uang Diterima per Petugas</th></tr></thead><tbody>
          ${[...perPetugas.entries()].sort((a, b) => b[1] - a[1]).map(([nm, v]) => `<tr><td>${h(nm)}</td><td class="num">${rupiah(v)}</td></tr>`).join('') || '<tr><td colspan="2" class="c">-</td></tr>'}</tbody></table>
        </div>${rl.html}`,
      excel: { header: ['No', 'Tanggal', 'No. Kwitansi', 'Nama Anak', 'Kelompok', 'Jenis', 'Keterangan', 'Petugas', 'Jumlah (Rp)'], rows: data, footer: ['', '', '', '', '', '', '', 'TOTAL', total], tambahan: rl.excel },
    };
  }

  // ---------- 2. Rekap SPP per semester ----------
  async function lapRekap() {
    const peta = petaBayar(await sppTA(f.ta));
    const bulan = bulanSemester(f.ta, f.semester);
    const list = siswa.filter((s) => s.status === 'aktif' && filterKel(s));
    const totBulan = bulan.map(() => 0);
    const data = list.map((s, i) => {
      const m = peta.get(s.id) || new Map();
      let jml = 0; let nunggak = 0;
      const sel = bulan.map((b, j) => {
        const st = statusBulan(s, b.bulan, b.tahun, m, p);
        const r = m.get(kunciBulan(b.bulan, b.tahun));
        if (r) { jml += r.nominal; totBulan[j] += r.nominal; return tglPendek(r.tanggal_bayar).slice(0, 5); }
        if (st === 'menunggak' || (st === 'bulan_ini' && f.bulanIni)) nunggak++;
        return { tidak_wajib: '–', bebas: 'Bebas', menunggak: '✗', bulan_ini: '', belum: '' }[st];
      });
      return [i + 1, s.nis, s.nama_anak, s.kelompok || '-', ...sel, jml, nunggak];
    });
    const total = totBulan.reduce((a, b) => a + b, 0);
    const rl = ringkasanLembaga(['Siswa Aktif', 'SPP Dibayar (Rp)', 'Anak Menunggak'],
      perLembaga(data.map((d, i) => ({ d, s: list[i] })), (x) => x.s.kelompok, (it) => [it.length, it.reduce((a, x) => a + x.d[10], 0), it.filter((x) => x.d[11] > 0).length]),
      [(v) => angka(v), null, (v) => angka(v)]);
    return {
      judul: 'Rekap Pembayaran SPP', sub: `${labelSemester(f.semester)} · Tahun Ajaran ${f.ta}${kelLabel()}`, orient: 'l',
      html: `
        <table class="doc kecil"><thead><tr><th>No</th><th>NIS</th><th>Nama Anak</th><th>Kelompok</th>${bulan.map((b) => `<th>${b.nama.slice(0, 3)} ${String(b.tahun).slice(2)}</th>`).join('')}<th>Jumlah (Rp)</th><th>Nunggak</th></tr></thead>
        <tbody>${data.map((d) => `<tr>${d.map((v, j) => `<td class="${j === 0 || (j >= 4 && j < 10) || j === 11 ? 'c' : j === 10 ? 'num' : ''}"${v === '✗' ? ' style="color:#C62828;font-weight:bold"' : ''}>${j === 10 ? angka(v) : j === 11 ? (v ? v + ' bln' : '-') : h(v)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="12" class="c">Tidak ada siswa aktif.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="4">TOTAL</td>${totBulan.map((t) => `<td class="num">${angka(t)}</td>`).join('')}<td class="num">${angka(total)}</td><td></td></tr></tfoot></table>
        <p style="font-size:9pt;margin-top:4px">Keterangan: tanggal = tanggal bayar (dd/mm) · ✗ = belum bayar (lewat bulan) · – = tidak wajib (sebelum masuk) · kosong = belum jatuh tempo</p>${rl.html}`,
      excel: { header: ['No', 'NIS', 'Nama Anak', 'Kelompok', ...bulan.map((b) => `${b.nama} ${b.tahun}`), 'Jumlah (Rp)', 'Bulan Nunggak'], rows: data, footer: ['', '', 'TOTAL', '', ...totBulan, total, ''], tambahan: rl.excel },
    };
  }

  // ---------- 3. Tunggakan ----------
  async function lapTunggakan() {
    const peta = petaBayar(await sppTA(f.ta));
    const daftarBulan = bulanTA(f.ta);
    const list = siswa.filter((s) => s.status === 'aktif' && filterKel(s)).map((s) => {
      const m = peta.get(s.id) || new Map();
      const bln = daftarBulan.filter((b) => { const st = statusBulan(s, b.bulan, b.tahun, m, p); return st === 'menunggak' || (f.bulanIni && st === 'bulan_ini'); });
      return { s, bln, jumlah: totalSPP(s, p, bln) };
    }).filter((x) => x.bln.length).sort((a, b) => b.bln.length - a.bln.length || a.s.nama_anak.localeCompare(b.s.nama_anak));
    const total = list.reduce((a, x) => a + x.jumlah, 0);
    const rlT = ringkasanLembaga(['Anak Menunggak', 'Total Tunggakan (Rp)'], perLembaga(list, (x) => x.s.kelompok, (it) => [it.length, it.reduce((a, x) => a + x.jumlah, 0)]), [(v) => angka(v)]);
    const data = list.map((x, i) => [i + 1, x.s.nama_anak, x.s.kelompok || '-', x.s.nama_wali, x.s.no_hp_wali || '-', x.bln.map((b) => `${BULAN_SINGKAT[b.bulan - 1]} ${String(b.tahun).slice(2)}`).join(', '), x.bln.length, x.jumlah]);
    // biaya lain yang belum lunas (untuk {biaya_lain} di templat pengingat)
    const [tagihan, lain] = await Promise.all([semuaTagihan(), semuaBayarLain()]);
    const biayaLain = (sid) => ringkasTagihan(tagihan.filter((t) => t.siswa_id === sid), lain.filter((x) => x.siswa_id === sid))
      .filter((t) => t.sisa > 0).map((t) => ({ label: t.label, sisa: t.sisa }));
    const pesan = (x) => isiPengingat(p.template_pengingat, identitasSiswa(x.s), { siswa: x.s, bulan: x.bln, totalSPP: x.jumlah, biayaLain: biayaLain(x.s.id) });
    return {
      judul: 'Daftar Tunggakan SPP', sub: `Tahun Ajaran ${f.ta} · s.d. ${f.bulanIni ? 'bulan' : 'sebelum bulan'} ${NAMA_BULAN[now.m - 1]} ${now.y}${kelLabel()}`, orient: 'p',
      html: `
        <table class="doc kecil"><thead><tr><th>No</th><th>Nama Anak</th><th>Kelompok</th><th>Nama Wali</th><th>No. HP</th><th>Bulan Belum Dibayar</th><th>Jml</th><th>Total (Rp)</th></tr></thead>
        <tbody>${data.map((d) => `<tr><td class="c">${d[0]}</td><td>${h(d[1])}</td><td>${h(d[2])}</td><td>${h(d[3])}</td><td>${h(d[4])}</td><td>${h(d[5])}</td><td class="c">${d[6]}</td><td class="num">${angka(d[7])}</td></tr>`).join('') || '<tr><td colspan="8" class="c">Alhamdulillah, tidak ada tunggakan.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="7">TOTAL TUNGGAKAN (${list.length} anak)</td><td class="num">${angka(total)}</td></tr></tfoot></table>${rlT.html}`,
      excel: { header: ['No', 'Nama Anak', 'Kelompok', 'Nama Wali', 'No HP', 'Bulan Belum Dibayar', 'Jumlah Bulan', 'Total (Rp)'], rows: data, footer: ['', '', '', '', '', '', 'TOTAL', total], tambahan: rlT.excel },
      ekstra: list.length ? `
        <h2 class="mt">📱 Kirim Pengingat WhatsApp</h2>
        <p class="small muted">Pesan sudah terisi otomatis. Ketuk tombol untuk membuka WhatsApp.${isAdmin() ? ' Isi pesan bisa diubah di <a href="#/pengaturan">Pengaturan → Pesan Pengingat WhatsApp</a>.' : ''}</p>
        <div class="table-wrap"><table class="tbl"><tbody>${list.map((x) => `<tr><td><b>${h(x.s.nama_anak)}</b><div class="small muted">${h(x.s.nama_wali)} · ${x.bln.length} bulan · ${rupiah(x.jumlah)}</div></td>
          <td class="right">${x.s.no_hp_wali ? `<a class="btn kecil hijau" target="_blank" rel="noopener" href="${waLink(x.s.no_hp_wali, pesan(x))}">Kirim Pengingat WA</a>` : '<span class="small muted">No. HP kosong</span>'}</td></tr>`).join('')}</tbody></table></div>` : '',
    };
  }

  // ---------- 4. Tagihan biaya lain (uang masuk, seragam, ATK, daftar ulang, ...) ----------
  async function lapTagihan() {
    const [tagihan, lain] = await Promise.all([semuaTagihan(), semuaBayarLain()]);
    const pilihTA = f.taTagihan;
    const baris = [];
    for (const s of siswa.filter((x) => x.status === 'aktif' && filterKel(x)).sort((a, b) => a.nama_anak.localeCompare(b.nama_anak))) {
      const tg = ringkasTagihan(tagihan.filter((t) => t.siswa_id === s.id), lain.filter((x) => x.siswa_id === s.id))
        .filter((t) => (!pilihTA || t.ta === pilihTA) && (!f.biaya || t.jenis === f.biaya)
          && (!f.stTagihan || (f.stTagihan === 'lunas' ? t.sisa === 0 : t.sisa > 0)));
      tg.forEach((t) => baris.push({ s, t }));
    }
    const tot = [0, 0, 0];
    const data = baris.map(({ s, t }, i) => {
      tot[0] += t.total; tot[1] += t.sudah; tot[2] += t.sisa;
      return [i + 1, s.nama_anak, s.kelompok || '-', t.label, t.ta, t.total, t.sudah, t.sisa, t.status];
    });
    // ringkasan per jenis biaya
    const perJenis = new Map();
    baris.forEach(({ t }) => {
      const o = perJenis.get(t.label) || { n: 0, lunas: 0, total: 0, sudah: 0, sisa: 0 };
      o.n++; if (t.sisa === 0) o.lunas++; o.total += t.total; o.sudah += t.sudah; o.sisa += t.sisa;
      perJenis.set(t.label, o);
    });
    const rlG = ringkasanLembaga(['Tagihan (Rp)', 'Dibayar (Rp)', 'Sisa (Rp)'],
      perLembaga(baris, (x) => x.s.kelompok, (it) => [it.reduce((a, x) => a + x.t.total, 0), it.reduce((a, x) => a + x.t.sudah, 0), it.reduce((a, x) => a + x.t.sisa, 0)]));
    const subBagian = [pilihTA ? `TA ${pilihTA}` : 'Semua tahun ajaran', f.biaya ? labelJenis(f.biaya) : '', f.stTagihan === 'belum' ? 'belum lunas' : f.stTagihan === 'lunas' ? 'lunas' : ''].filter(Boolean).join(' · ');
    return {
      judul: 'Rekap Tagihan Biaya', sub: `Siswa aktif · ${subBagian}${kelLabel()} · per ${tglIndo(hariIni())}`, orient: 'p',
      html: `
        <table class="doc kecil"><thead><tr><th>No</th><th>Nama Anak</th><th>Kelompok</th><th>Jenis Biaya</th><th>TA</th><th>Tagihan</th><th>Dibayar</th><th>Sisa</th><th>Status</th></tr></thead>
        <tbody>${data.map((d) => `<tr><td class="c">${d[0]}</td><td>${h(d[1])}</td><td>${h(d[2])}</td><td>${h(d[3])}</td><td class="c">${h(d[4])}</td><td class="num">${angka(d[5])}</td><td class="num">${angka(d[6])}</td><td class="num">${angka(d[7])}</td><td class="c"${d[7] ? ' style="color:#C62828"' : ''}>${d[8]}</td></tr>`).join('') || '<tr><td colspan="9" class="c">Tidak ada tagihan.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="5">TOTAL</td><td class="num">${angka(tot[0])}</td><td class="num">${angka(tot[1])}</td><td class="num">${angka(tot[2])}</td><td></td></tr></tfoot></table>
        ${perJenis.size > 1 ? `<table class="doc" style="width:75%;margin-top:10px"><thead><tr><th>Jenis Biaya</th><th>Anak</th><th>Lunas</th><th>Tagihan</th><th>Dibayar</th><th>Sisa</th></tr></thead><tbody>
          ${[...perJenis.entries()].map(([nm, o]) => `<tr><td>${h(nm)}</td><td class="c">${o.n}</td><td class="c">${o.lunas}</td><td class="num">${angka(o.total)}</td><td class="num">${angka(o.sudah)}</td><td class="num">${angka(o.sisa)}</td></tr>`).join('')}</tbody></table>` : ''}${rlG.html}`,
      excel: { header: ['No', 'Nama Anak', 'Kelompok', 'Jenis Biaya', 'Tahun Ajaran', 'Tagihan', 'Dibayar', 'Sisa', 'Status'], rows: data, footer: ['', '', '', '', 'TOTAL', ...tot, ''], tambahan: rlG.excel },
    };
  }

  // ---------- 5. Tahunan ----------
  async function lapTahunan() {
    const { th1, th2 } = parseTA(f.ta);
    const milik = (r) => filterKel(mapSiswa.get(r.siswa_id) || {});
    const [sppSemua, lainSemua, sppPeriodeSemua] = await Promise.all([sppRentang(`${th1}-07-01`, `${th2}-06-30`), lainRentang(`${th1}-07-01`, `${th2}-06-30`), sppTA(f.ta)]);
    const spp = sppSemua.filter(milik); const lain = lainSemua.filter(milik); const sppPeriode = sppPeriodeSemua.filter(milik);
    const aktif = siswa.filter((s) => s.status === 'aktif' && filterKel(s));
    const rlY = ringkasanLembaga(['SPP (Rp)', 'Biaya Lain (Rp)', 'Total (Rp)'],
      perLembaga([...spp.map((r) => ({ ...r, jenis: 'spp' })), ...lain], (r) => mapSiswa.get(r.siswa_id)?.kelompok, (it) => {
        const a = it.filter((r) => r.jenis === 'spp').reduce((x, r) => x + r.nominal, 0);
        const b = it.filter((r) => r.jenis !== 'spp').reduce((x, r) => x + r.nominal, 0);
        return [a, b, a + b];
      }));
    // kolom: SPP + setiap jenis biaya yang ada pembayarannya di tahun ajaran ini
    const kodeAda = new Set(lain.map((r) => r.jenis));
    const kolom = [...state.jenisBiaya.filter((j) => kodeAda.has(j.kode)).map((j) => j.kode), ...[...kodeAda].filter((k) => !state.jenisBiaya.some((j) => j.kode === k))];
    const tot = new Array(kolom.length + 2).fill(0);
    const data = bulanTA(f.ta).map((b, i) => {
      const k = `${b.tahun}-${String(b.bulan).padStart(2, '0')}`;
      const sum = (arr, fn) => arr.filter((r) => r.tanggal_bayar.startsWith(k) && fn(r)).reduce((a, r) => a + r.nominal, 0);
      const v = [sum(spp, () => true), ...kolom.map((kd) => sum(lain, (r) => r.jenis === kd))];
      v.push(v.reduce((a, x) => a + x, 0));
      v.forEach((x, j) => { tot[j] += x; });
      const lunas = new Set(sppPeriode.filter((r) => r.bulan === b.bulan && r.tahun === b.tahun).map((r) => r.siswa_id)).size;
      return [i + 1, `${b.nama} ${b.tahun}`, ...v, `${lunas}/${aktif.length}`];
    });
    const judulKolom = ['SPP', ...kolom.map(labelJenis), 'Total'];
    const n = judulKolom.length;
    return {
      judul: 'Laporan Keuangan Tahunan', sub: `Tahun Ajaran ${f.ta} (Juli ${th1} – Juni ${th2})${kelLabel()}`, orient: kolom.length > 3 ? 'l' : 'p',
      html: `
        <table class="doc ${kolom.length > 2 ? 'kecil' : ''}"><thead><tr><th>No</th><th>Bulan</th>${judulKolom.map((j) => `<th>${h(j)}</th>`).join('')}<th>Anak Lunas SPP*</th></tr></thead>
        <tbody>${data.map((d) => `<tr><td class="c">${d[0]}</td><td>${d[1]}</td>${d.slice(2, 2 + n).map((x, j) => `<td class="num">${j === n - 1 ? `<b>${angka(x)}</b>` : angka(x)}</td>`).join('')}<td class="c">${d[2 + n]}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="2">TOTAL</td>${tot.map((t) => `<td class="num">${angka(t)}</td>`).join('')}<td></td></tr></tfoot></table>
        <p style="font-size:9pt;margin-top:4px">Nominal berdasarkan tanggal pembayaran diterima. *Jumlah anak yang sudah melunasi SPP untuk bulan tersebut dibanding jumlah siswa aktif saat ini.</p>${rlY.html}`,
      excel: { header: ['No', 'Bulan', ...judulKolom, 'Anak Lunas SPP'], rows: data, footer: ['', 'TOTAL', ...tot, ''], tambahan: rlY.excel },
    };
  }

  // ---------- Hitung tunggakan gabungan (SPP + biaya lain) per siswa ----------
  async function hitungTunggakanSiswa() {
    const [spp, tagihan, lain] = await Promise.all([sppTA(f.ta), semuaTagihan(), semuaBayarLain()]);
    const peta = petaBayar(spp);
    const daftarBulan = bulanTA(f.ta);
    return siswa.filter((s) => s.status === 'aktif' && filterKel(s)).map((s) => {
      const m = peta.get(s.id) || new Map();
      const bln = daftarBulan.filter((b) => { const st = statusBulan(s, b.bulan, b.tahun, m, p); return st === 'menunggak' || (f.bulanIni && st === 'bulan_ini'); });
      const nSpp = totalSPP(s, p, bln);
      const biaya = ringkasTagihan(tagihan.filter((t) => t.siswa_id === s.id), lain.filter((x) => x.siswa_id === s.id)).filter((t) => t.sisa > 0);
      const nLain = biaya.reduce((x, t) => x + t.sisa, 0);
      return { s, bln, nSpp, biaya, nLain, total: nSpp + nLain };
    }).filter((x) => x.total > 0).sort((a, b) => (a.s.kelompok || '').localeCompare(b.s.kelompok || '') || a.s.nama_anak.localeCompare(b.s.nama_anak));
  }

  /** 'Juli – Desember 2026' untuk bulan berurutan; selain itu dipisah koma */
  function ringkasBulan(bln) {
    if (!bln.length) return '-';
    const idx = (b) => b.tahun * 12 + b.bulan;
    const urut = [...bln].sort((a, b) => idx(a) - idx(b));
    const grup = [];
    for (const b of urut) {
      const g = grup[grup.length - 1];
      if (g && idx(b) === idx(g[g.length - 1]) + 1) g.push(b); else grup.push([b]);
    }
    const nm = (b) => `${NAMA_BULAN[b.bulan - 1]} ${b.tahun}`;
    return grup.map((g) => (g.length === 1 ? nm(g[0])
      : g[0].tahun === g[g.length - 1].tahun ? `${NAMA_BULAN[g[0].bulan - 1]} – ${nm(g[g.length - 1])}` : `${nm(g[0])} – ${nm(g[g.length - 1])}`)).join(', ');
  }

  // ---------- 6. Rekap tunggakan per siswa (gabungan) ----------
  async function lapRekapSiswa() {
    const list = await hitungTunggakanSiswa();
    // kolom biaya: jenis biaya yang punya tunggakan, urut sesuai pengaturan
    const urut = (k) => state.jenisBiaya.find((j) => j.kode === k)?.urutan ?? 99;
    const kodeBiaya = [...new Set(list.flatMap((x) => x.biaya.map((t) => t.jenis)))].sort((a, b) => urut(a) - urut(b));
    const tot = new Array(kodeBiaya.length + 2).fill(0);
    const data = list.map((x, i) => {
      const perJenis = kodeBiaya.map((k) => x.biaya.filter((t) => t.jenis === k).reduce((a, t) => a + t.sisa, 0));
      const v = [x.nSpp, ...perJenis, x.total];
      v.forEach((n, j) => { tot[j] += n; });
      return [i + 1, x.s.nama_anak, x.s.kelompok || '-', x.s.nama_wali, x.bln.length ? `${x.bln.length} bln` : '-', ...v];
    });
    const judulKolom = ['SPP', ...kodeBiaya.map(labelJenis), 'Total'];
    const rlS = ringkasanLembaga([...judulKolom.map((j) => `${j} (Rp)`), 'Anak'],
      perLembaga(data.map((d, i) => ({ d, s: list[i].s })), (x) => x.s.kelompok, (it) => [...judulKolom.map((_, j) => it.reduce((a, x) => a + x.d[5 + j], 0)), it.length]),
      [...judulKolom.map(() => null), (v) => angka(v)]);
    const lebar = kodeBiaya.length > 2;
    const sel = (n) => `<td class="num">${n ? angka(n) : '-'}</td>`;
    return {
      judul: 'Rekap Tunggakan per Siswa', orient: lebar ? 'l' : 'p',
      sub: `SPP Tahun Ajaran ${f.ta} s.d. ${f.bulanIni ? 'bulan' : 'sebelum bulan'} ${NAMA_BULAN[now.m - 1]} ${now.y} + biaya lain yang belum lunas${kelLabel()}`,
      html: `
        <table class="doc kecil"><thead><tr><th>No</th><th>Nama Anak</th><th>Kelompok</th><th>Nama Wali</th><th>Bulan SPP</th>${judulKolom.map((j) => `<th>${h(j)} (Rp)</th>`).join('')}</tr></thead>
        <tbody>${data.map((d) => `<tr><td class="c">${d[0]}</td><td>${h(d[1])}</td><td>${h(d[2])}</td><td>${h(d[3])}</td><td class="c">${d[4]}</td>${d.slice(5, -1).map(sel).join('')}<td class="num"><b>${angka(d[d.length - 1])}</b></td></tr>`).join('')
          || `<tr><td colspan="${6 + kodeBiaya.length}" class="c">Alhamdulillah, tidak ada tunggakan.</td></tr>`}</tbody>
        <tfoot><tr><td colspan="5">TOTAL (${list.length} anak)</td>${tot.map((n) => `<td class="num">${angka(n)}</td>`).join('')}</tr></tfoot></table>${rlS.html}`,
      excel: { header: ['No', 'Nama Anak', 'Kelompok', 'Nama Wali', 'Bulan SPP', ...judulKolom.map((j) => `${j} (Rp)`)], rows: data, footer: ['', 'TOTAL', '', '', '', ...tot], tambahan: rlS.excel },
      ekstra: list.length ? `<p class="small muted mt">Untuk mencetak surat tagihan per anak dari daftar ini, buka tab <b>✉️ Surat Tagihan per Anak</b>.</p>` : '',
    };
  }

  // ---------- 7. Surat tagihan per anak ----------
  async function lapSurat() {
    let list = await hitungTunggakanSiswa();
    if (f.siswaSurat) list = list.filter((x) => x.s.id === f.siswaSurat);
    const dua = f.tataSurat !== '1';
    const surat = (x) => {
      const baris = [
        ...(x.bln.length ? [{ ket: `SPP ${ringkasBulan(x.bln)} (${x.bln.length} bulan)`, n: x.nSpp }] : []),
        ...x.biaya.map((t) => ({ ket: `${t.label} (TA ${t.ta})${t.sudah ? ` — sisa dari ${rupiah(t.total)}` : ''}`, n: t.sisa })),
      ];
      return `
      <div class="surat ${dua ? 'setengah' : ''}">
        ${kopHTML(identitasSiswa(x.s))}
        <div class="doc-title">Surat Pemberitahuan Tagihan</div>
        ${f.nomor ? `<div class="doc-sub">Nomor: ${h(f.nomor)}</div>` : '<div style="height:6px"></div>'}
        <table class="meta-surat"><tr><td>Kepada Yth. Bapak/Ibu <b>${h(x.s.nama_wali)}</b>, wali dari ananda <b>${h(x.s.nama_anak)}</b> (${h(x.s.kelompok || '-')}, NIS ${h(x.s.nis)})</td></tr></table>
        <p class="surat-p">Assalamu'alaikum Wr. Wb.<br/>Dengan hormat, bersama surat ini kami sampaikan rincian pembayaran ananda yang belum kami terima sampai dengan ${tglIndo(f.tanggal)}:</p>
        <table class="doc"><thead><tr><th style="width:8%">No</th><th>Keterangan</th><th style="width:26%">Jumlah</th></tr></thead>
          <tbody>${baris.map((b, i) => `<tr><td class="c">${i + 1}</td><td>${h(b.ket)}</td><td class="num">${rupiah(b.n)}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td colspan="2">TOTAL</td><td class="num">${rupiah(x.total)}</td></tr></tfoot></table>
        <p class="surat-p"><i>Terbilang: ${h(terbilang(x.total))}</i></p>
        <p class="surat-p">Mohon kiranya Bapak/Ibu dapat menyelesaikan pembayaran tersebut. Apabila sudah membayar, mohon abaikan surat ini dan tunjukkan kwitansinya kepada bendahara. Atas perhatian dan kerja samanya kami ucapkan terima kasih.<br/>Wassalamu'alaikum Wr. Wb.</p>
        ${ttdHTML(identitasSiswa(x.s), f.tanggal)}
      </div>`;
    };
    const per = dua ? 2 : 1;
    const papers = [];
    for (let i = 0; i < list.length; i += per) papers.push(`<div class="paper ${dua ? 'sheet2 surat-lembar' : 'a4p'}">${list.slice(i, i + per).map(surat).join('')}</div>`);
    return {
      judul: 'Surat Tagihan', sub: f.siswaSurat ? (list[0]?.s.nama_anak || '-') : `${list.length} anak${kelLabel()}`, orient: 'p',
      papers: papers.length ? papers : null,
      kosong: f.siswaSurat ? 'Anak ini tidak memiliki tunggakan.' : 'Alhamdulillah, tidak ada anak yang menunggak.',
      cetakMargin: dua ? '0' : '12mm',
      excel: { header: ['No', 'Nama Anak', 'Kelompok', 'Nama Wali', 'Bulan SPP', 'SPP (Rp)', 'Biaya Lain (Rp)', 'Total (Rp)'],
        rows: list.map((x, i) => [i + 1, x.s.nama_anak, x.s.kelompok || '-', x.s.nama_wali, ringkasBulan(x.bln), x.nSpp, x.nLain, x.total]) },
      ekstra: list.length ? `<p class="small muted mt">${list.length} surat · ${papers.length} lembar A4${dua ? ' (potong di garis putus-putus)' : ''}.</p>` : '',
    };
  }

  const FN = { pemasukan: lapPemasukan, rekap: lapRekap, tunggakan: lapTunggakan, tagihan: lapTagihan, tahunan: lapTahunan, rekapsiswa: lapRekapSiswa, surat: lapSurat };

  async function muat() {
    const id = ++token;
    prev.innerHTML = loadingHTML;
    ekstra.innerHTML = '';
    try {
      const r = await FN[tab]();
      if (id !== token) return;
      hasil = r;
      if ('papers' in r) {
        // laporan berisi banyak halaman siap cetak (mis. surat tagihan)
        prev.innerHTML = r.papers ? r.papers.join('') : `<div class="empty" style="background:#fff;border-radius:12px">${h(r.kosong || 'Tidak ada data.')}</div>`;
        if (!r.papers) hasil = null;
        ekstra.innerHTML = r.ekstra || '';
        const kepanjangan = [...prev.querySelectorAll('.surat.setengah')].filter((x) => x.scrollHeight - x.clientHeight > 1);
        if (kepanjangan.length) {
          ekstra.innerHTML += `<div class="alert mt">⚠️ ${kepanjangan.length} surat terlalu panjang untuk setengah lembar (rinciannya banyak), sehingga bagian bawahnya bisa terpotong. Pilih <b>Tata Letak: 1 surat per lembar A4</b> untuk mencetaknya.</div>`;
        }
        return;
      }
      prev.innerHTML = `
        <div class="paper ${r.orient === 'l' ? 'a4l' : 'a4p'}">
          ${kopHTML(pk())}
          ${meta()}
          <div class="doc-title">${h(r.judul)}</div>
          <div class="doc-sub">${h(r.sub)}</div>
          ${r.html}
          ${ttdHTML(pk(), f.tanggal)}
        </div>`;
      ekstra.innerHTML = r.ekstra || '';
    } catch (e) {
      if (id !== token) return;
      prev.innerHTML = '';
      hasil = null;
      gagal(e);
    }
  }

  el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; gambarFilter(); muat(); }));
  const siap = () => { if (!hasil) { gagal('Laporan belum siap.'); return false; } return true; };
  el.querySelector('#b-cetak').addEventListener('click', () => siap() && cetak(prev, hasil.orient === 'l' ? 'A4 landscape' : 'A4 portrait', hasil.cetakMargin || '12mm'));
  el.querySelector('#b-pdf').addEventListener('click', () => siap() && unduhPDF(prev, `${hasil.judul} ${hasil.sub}`.slice(0, 90), { orientation: hasil.orient, format: 'a4' }));
  el.querySelector('#b-xls').addEventListener('click', () => siap() && eksporExcel({ p: pk(), judul: hasil.judul, sub: hasil.sub, nama: `${hasil.judul} ${hariIni()}`, ...hasil.excel }));

  gambarFilter();
  await muat();
}
