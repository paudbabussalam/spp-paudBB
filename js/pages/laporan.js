import { daftarSiswa, sppTA, sppRentang, lainRentang, semuaTagihan, semuaBayarLain, daftarProfil } from '../lib/db.js';
import { state } from '../lib/state.js';
import { h, rupiah, angka, tglIndo, tglPendek, hariIni, parseTgl, NAMA_BULAN, BULAN_SINGKAT, JENIS_LABEL, ROMAWI, waLink } from '../lib/format.js';
import { parseTA, taSebelum, bulanSemester, bulanTA, petaBayar, statusBulan, kunciBulan, labelSemester, semesterSekarang, nominalSPP } from '../lib/semester.js';
import { kopHTML, ttdHTML } from '../lib/doc.js';
import { hitungTagihan } from '../lib/komponen.js';
import { cetak, unduhPDF, eksporExcel } from '../lib/print.js';
import { gagal, loadingHTML } from '../lib/ui.js';

const TABS = [
  ['pemasukan', '💵 Pemasukan'],
  ['rekap', '📋 Rekap SPP Semester'],
  ['tunggakan', '⚠️ Tunggakan SPP'],
  ['tagihan', '🎒 Uang Masuk & Seragam'],
  ['tahunan', '📅 Laporan Tahunan'],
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
    kelompok: '', bulanIni: true, nomor: '', tanggal: hariIni(),
  };
  const nomorDefault = (urut = '...') => `${urut}/PAUD-BBS/MGST/${ROMAWI[now.m - 1]}/${now.y}`;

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
      <div class="field"><label>Jenis</label><select data-f="jenis"><option value="">Semua</option><option value="spp">SPP</option><option value="uang_masuk">Uang Masuk</option><option value="seragam">Seragam</option></select></div>`,
    ta: () => `<div class="field"><label>Tahun Ajaran</label><select data-f="ta">${opsiTA.map((t) => `<option ${t === f.ta ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`,
    sem: () => `<div class="field"><label>Semester</label><select data-f="semester"><option value="1">${labelSemester(1)}</option><option value="2">${labelSemester(2)}</option></select></div>`,
    kel: () => `<div class="field"><label>Kelompok</label><select data-f="kelompok"><option value="">Semua</option>${kelompok.map((k) => `<option>${h(k)}</option>`).join('')}</select></div>`,
    bulanIni: () => `<div class="field"><label>&nbsp;</label><label class="check"><input type="checkbox" data-f="bulanIni" ${f.bulanIni ? 'checked' : ''}/> Termasuk bulan ${NAMA_BULAN[now.m - 1]}</label></div>`,
    surat: () => `
      <div class="field"><label>Nomor Surat (opsional)</label><input data-f="nomor" value="${h(f.nomor)}" placeholder="${nomorDefault()}" /></div>
      <div class="field"><label>Tanggal Laporan</label><input type="date" data-f="tanggal" value="${f.tanggal}" /></div>`,
  };
  const FILTER = {
    pemasukan: ['rentang', 'kel', 'surat'],
    rekap: ['ta', 'sem', 'kel', 'surat'],
    tunggakan: ['ta', 'kel', 'bulanIni', 'surat'],
    tagihan: ['kel', 'surat'],
    tahunan: ['ta', 'surat'],
  };

  function gambarFilter() {
    el.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    filterEl.innerHTML = FILTER[tab].map((k) => F[k]()).join('');
    filterEl.querySelectorAll('[data-f]').forEach((i) => {
      if (i.tagName === 'SELECT') i.value = String(f[i.dataset.f]);
      i.addEventListener('change', () => {
        const k = i.dataset.f;
        f[k] = i.type === 'checkbox' ? i.checked : k === 'semester' ? Number(i.value) : i.value;
        muat();
      });
    });
  }

  const meta = () => (f.nomor ? `<table class="meta-surat"><tr><td>Nomor</td><td>: ${h(f.nomor)}</td></tr><tr><td>Perihal</td><td>: ${h(hasil?.judul || '')}</td></tr></table>` : '');
  const kelLabel = () => (f.kelompok ? ` · ${f.kelompok}` : '');
  const filterKel = (s) => !f.kelompok || s.kelompok === f.kelompok;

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
    const tot = { spp: 0, uang_masuk: 0, seragam: 0 };
    const perPetugas = new Map();
    rows.forEach((r) => {
      tot[r.jenis] += r.nominal;
      const nm = namaPetugas.get(r.petugas_id) || '-';
      perPetugas.set(nm, (perPetugas.get(nm) || 0) + r.nominal);
    });
    const total = tot.spp + tot.uang_masuk + tot.seragam;
    const sub = `Periode ${tglIndo(f.dari)} s.d. ${tglIndo(f.sampai)}${f.jenis ? ' · ' + JENIS_LABEL[f.jenis] : ''}${kelLabel()}`;
    const data = rows.map((r, i) => {
      const s = mapSiswa.get(r.siswa_id) || {};
      return [i + 1, tglPendek(r.tanggal_bayar), r.no_kwitansi, s.nama_anak || '-', s.kelompok || '-', JENIS_LABEL[r.jenis], r.ket.filter(Boolean).join(', '), namaPetugas.get(r.petugas_id) || '-', r.nominal];
    });
    return {
      judul: 'Laporan Pemasukan', sub, orient: 'p',
      html: `
        <table class="doc kecil"><thead><tr><th>No</th><th>Tanggal</th><th>No. Kwitansi</th><th>Nama Anak</th><th>Kelompok</th><th>Jenis</th><th>Keterangan</th><th>Petugas</th><th>Jumlah (Rp)</th></tr></thead>
        <tbody>${data.map((d) => `<tr><td class="c">${d[0]}</td><td class="c">${d[1]}</td><td>${h(d[2])}</td><td>${h(d[3])}</td><td>${h(d[4])}</td><td>${d[5]}</td><td>${h(d[6])}</td><td>${h(d[7])}</td><td class="num">${angka(d[8])}</td></tr>`).join('') || '<tr><td colspan="9" class="c">Tidak ada transaksi pada periode ini.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="8">TOTAL PEMASUKAN</td><td class="num">${angka(total)}</td></tr></tfoot></table>
        <div style="display:flex;gap:14px;margin-top:10px;align-items:flex-start">
        <table class="doc" style="width:48%"><thead><tr><th colspan="2">Ringkasan per Jenis</th></tr></thead><tbody>
          <tr><td>SPP</td><td class="num">${rupiah(tot.spp)}</td></tr>
          <tr><td>Uang Masuk</td><td class="num">${rupiah(tot.uang_masuk)}</td></tr>
          <tr><td>Seragam</td><td class="num">${rupiah(tot.seragam)}</td></tr></tbody>
          <tfoot><tr><td>Total</td><td class="num">${rupiah(total)}</td></tr></tfoot></table>
        <table class="doc" style="width:48%"><thead><tr><th colspan="2">Uang Diterima per Petugas</th></tr></thead><tbody>
          ${[...perPetugas.entries()].sort((a, b) => b[1] - a[1]).map(([nm, v]) => `<tr><td>${h(nm)}</td><td class="num">${rupiah(v)}</td></tr>`).join('') || '<tr><td colspan="2" class="c">-</td></tr>'}</tbody></table>
        </div>`,
      excel: { header: ['No', 'Tanggal', 'No. Kwitansi', 'Nama Anak', 'Kelompok', 'Jenis', 'Keterangan', 'Petugas', 'Jumlah (Rp)'], rows: data, footer: ['', '', '', '', '', '', '', 'TOTAL', total] },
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
    return {
      judul: 'Rekap Pembayaran SPP', sub: `${labelSemester(f.semester)} · Tahun Ajaran ${f.ta}${kelLabel()}`, orient: 'l',
      html: `
        <table class="doc kecil"><thead><tr><th>No</th><th>NIS</th><th>Nama Anak</th><th>Kelompok</th>${bulan.map((b) => `<th>${b.nama.slice(0, 3)} ${String(b.tahun).slice(2)}</th>`).join('')}<th>Jumlah (Rp)</th><th>Nunggak</th></tr></thead>
        <tbody>${data.map((d) => `<tr>${d.map((v, j) => `<td class="${j === 0 || (j >= 4 && j < 10) || j === 11 ? 'c' : j === 10 ? 'num' : ''}"${v === '✗' ? ' style="color:#C62828;font-weight:bold"' : ''}>${j === 10 ? angka(v) : j === 11 ? (v ? v + ' bln' : '-') : h(v)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="12" class="c">Tidak ada siswa aktif.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="4">TOTAL</td>${totBulan.map((t) => `<td class="num">${angka(t)}</td>`).join('')}<td class="num">${angka(total)}</td><td></td></tr></tfoot></table>
        <p style="font-size:9pt;margin-top:4px">Keterangan: tanggal = tanggal bayar (dd/mm) · ✗ = belum bayar (lewat bulan) · – = tidak wajib (sebelum masuk) · kosong = belum jatuh tempo</p>`,
      excel: { header: ['No', 'NIS', 'Nama Anak', 'Kelompok', ...bulan.map((b) => `${b.nama} ${b.tahun}`), 'Jumlah (Rp)', 'Bulan Nunggak'], rows: data, footer: ['', '', 'TOTAL', '', ...totBulan, total, ''] },
    };
  }

  // ---------- 3. Tunggakan ----------
  async function lapTunggakan() {
    const peta = petaBayar(await sppTA(f.ta));
    const daftarBulan = bulanTA(f.ta);
    const list = siswa.filter((s) => s.status === 'aktif' && filterKel(s)).map((s) => {
      const m = peta.get(s.id) || new Map();
      const bln = daftarBulan.filter((b) => { const st = statusBulan(s, b.bulan, b.tahun, m, p); return st === 'menunggak' || (f.bulanIni && st === 'bulan_ini'); });
      return { s, bln, jumlah: bln.length * nominalSPP(s, p) };
    }).filter((x) => x.bln.length).sort((a, b) => b.bln.length - a.bln.length || a.s.nama_anak.localeCompare(b.s.nama_anak));
    const total = list.reduce((a, x) => a + x.jumlah, 0);
    const data = list.map((x, i) => [i + 1, x.s.nama_anak, x.s.kelompok || '-', x.s.nama_wali, x.s.no_hp_wali || '-', x.bln.map((b) => `${BULAN_SINGKAT[b.bulan - 1]} ${String(b.tahun).slice(2)}`).join(', '), x.bln.length, x.jumlah]);
    const pesan = (x) => `Assalamu'alaikum Bapak/Ibu ${x.s.nama_wali},

Kami dari ${p.nama_singkat} ingin menyampaikan dengan hormat bahwa pembayaran SPP ananda *${x.s.nama_anak}* untuk bulan ${x.bln.map((b) => NAMA_BULAN[b.bulan - 1] + ' ' + b.tahun).join(', ')} belum kami terima.

Total: *${rupiah(x.jumlah)}* (${x.bln.length} bulan × ${rupiah(nominalSPP(x.s, p))}).

Mohon dapat diselesaikan bila berkenan. Jika sudah membayar, mohon abaikan pesan ini. Terima kasih atas perhatian dan kerja samanya.

Hormat kami,
Bendahara ${p.nama_singkat}`;
    return {
      judul: 'Daftar Tunggakan SPP', sub: `Tahun Ajaran ${f.ta} · s.d. ${f.bulanIni ? 'bulan' : 'sebelum bulan'} ${NAMA_BULAN[now.m - 1]} ${now.y}${kelLabel()}`, orient: 'p',
      html: `
        <table class="doc kecil"><thead><tr><th>No</th><th>Nama Anak</th><th>Kelompok</th><th>Nama Wali</th><th>No. HP</th><th>Bulan Belum Dibayar</th><th>Jml</th><th>Total (Rp)</th></tr></thead>
        <tbody>${data.map((d) => `<tr><td class="c">${d[0]}</td><td>${h(d[1])}</td><td>${h(d[2])}</td><td>${h(d[3])}</td><td>${h(d[4])}</td><td>${h(d[5])}</td><td class="c">${d[6]}</td><td class="num">${angka(d[7])}</td></tr>`).join('') || '<tr><td colspan="8" class="c">Alhamdulillah, tidak ada tunggakan.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="7">TOTAL TUNGGAKAN (${list.length} anak)</td><td class="num">${angka(total)}</td></tr></tfoot></table>`,
      excel: { header: ['No', 'Nama Anak', 'Kelompok', 'Nama Wali', 'No HP', 'Bulan Belum Dibayar', 'Jumlah Bulan', 'Total (Rp)'], rows: data, footer: ['', '', '', '', '', '', 'TOTAL', total] },
      ekstra: list.length ? `
        <h2 class="mt">📱 Kirim Pengingat WhatsApp</h2>
        <p class="small muted">Pesan sopan sudah terisi otomatis. Ketuk tombol untuk membuka WhatsApp.</p>
        <div class="table-wrap"><table class="tbl"><tbody>${list.map((x) => `<tr><td><b>${h(x.s.nama_anak)}</b><div class="small muted">${h(x.s.nama_wali)} · ${x.bln.length} bulan · ${rupiah(x.jumlah)}</div></td>
          <td class="right">${x.s.no_hp_wali ? `<a class="btn kecil hijau" target="_blank" rel="noopener" href="${waLink(x.s.no_hp_wali, pesan(x))}">Kirim Pengingat WA</a>` : '<span class="small muted">No. HP kosong</span>'}</td></tr>`).join('')}</tbody></table></div>` : '',
    };
  }

  // ---------- 4. Uang masuk & seragam ----------
  async function lapTagihan() {
    const [tagihan, lain] = await Promise.all([semuaTagihan(), semuaBayarLain()]);
    const list = siswa.filter((s) => s.status === 'aktif' && filterKel(s));
    const tot = [0, 0, 0, 0, 0, 0];
    const data = list.map((s, i) => {
      const [um, sr] = hitungTagihan(tagihan.filter((t) => t.siswa_id === s.id), lain.filter((x) => x.siswa_id === s.id), p);
      const ada = (t) => t.tagihan || t.sudah;
      const v = [ada(um) ? um.total : 0, um.sudah, ada(um) ? um.sisa : 0, ada(sr) ? sr.total : 0, sr.sudah, ada(sr) ? sr.sisa : 0];
      v.forEach((x, j) => { tot[j] += x; });
      return [i + 1, s.nama_anak, s.kelompok || '-', v[0], v[1], v[2], um.status, v[3], v[4], v[5], sr.status];
    });
    const td = (v) => `<td class="num">${angka(v)}</td>`;
    return {
      judul: 'Rekap Uang Masuk & Seragam', sub: `Siswa aktif · per ${tglIndo(hariIni())}${kelLabel()}`, orient: 'l',
      html: `
        <table class="doc kecil"><thead>
          <tr><th rowspan="2">No</th><th rowspan="2">Nama Anak</th><th rowspan="2">Kelompok</th><th colspan="4">Uang Masuk</th><th colspan="4">Seragam</th></tr>
          <tr><th>Tagihan</th><th>Dibayar</th><th>Sisa</th><th>Status</th><th>Tagihan</th><th>Dibayar</th><th>Sisa</th><th>Status</th></tr></thead>
        <tbody>${data.map((d) => `<tr><td class="c">${d[0]}</td><td>${h(d[1])}</td><td>${h(d[2])}</td>${td(d[3])}${td(d[4])}${td(d[5])}<td class="c">${d[6]}</td>${td(d[7])}${td(d[8])}${td(d[9])}<td class="c">${d[10]}</td></tr>`).join('') || '<tr><td colspan="11" class="c">Tidak ada data.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="3">TOTAL</td>${td(tot[0])}${td(tot[1])}${td(tot[2])}<td></td>${td(tot[3])}${td(tot[4])}${td(tot[5])}<td></td></tr></tfoot></table>`,
      excel: { header: ['No', 'Nama Anak', 'Kelompok', 'Uang Masuk - Tagihan', 'Uang Masuk - Dibayar', 'Uang Masuk - Sisa', 'Uang Masuk - Status', 'Seragam - Tagihan', 'Seragam - Dibayar', 'Seragam - Sisa', 'Seragam - Status'], rows: data, footer: ['', 'TOTAL', '', tot[0], tot[1], tot[2], '', tot[3], tot[4], tot[5], ''] },
    };
  }

  // ---------- 5. Tahunan ----------
  async function lapTahunan() {
    const { th1, th2 } = parseTA(f.ta);
    const [spp, lain, sppPeriode] = await Promise.all([sppRentang(`${th1}-07-01`, `${th2}-06-30`), lainRentang(`${th1}-07-01`, `${th2}-06-30`), sppTA(f.ta)]);
    const aktif = siswa.filter((s) => s.status === 'aktif');
    const tot = [0, 0, 0, 0];
    const data = bulanTA(f.ta).map((b, i) => {
      const k = `${b.tahun}-${String(b.bulan).padStart(2, '0')}`;
      const sum = (arr, fn) => arr.filter((r) => r.tanggal_bayar.startsWith(k) && fn(r)).reduce((a, r) => a + r.nominal, 0);
      const v = [sum(spp, () => true), sum(lain, (r) => r.jenis === 'uang_masuk'), sum(lain, (r) => r.jenis === 'seragam')];
      v.push(v[0] + v[1] + v[2]);
      v.forEach((x, j) => { tot[j] += x; });
      const lunas = new Set(sppPeriode.filter((r) => r.bulan === b.bulan && r.tahun === b.tahun).map((r) => r.siswa_id)).size;
      return [i + 1, `${b.nama} ${b.tahun}`, ...v, `${lunas}/${aktif.length}`];
    });
    return {
      judul: 'Laporan Keuangan Tahunan', sub: `Tahun Ajaran ${f.ta} (Juli ${th1} – Juni ${th2})`, orient: 'p',
      html: `
        <table class="doc"><thead><tr><th>No</th><th>Bulan</th><th>SPP</th><th>Uang Masuk</th><th>Seragam</th><th>Total</th><th>Anak Lunas SPP*</th></tr></thead>
        <tbody>${data.map((d) => `<tr><td class="c">${d[0]}</td><td>${d[1]}</td><td class="num">${angka(d[2])}</td><td class="num">${angka(d[3])}</td><td class="num">${angka(d[4])}</td><td class="num"><b>${angka(d[5])}</b></td><td class="c">${d[6]}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td colspan="2">TOTAL</td>${tot.map((t) => `<td class="num">${angka(t)}</td>`).join('')}<td></td></tr></tfoot></table>
        <p style="font-size:9pt;margin-top:4px">Nominal berdasarkan tanggal pembayaran diterima. *Jumlah anak yang sudah melunasi SPP untuk bulan tersebut dibanding jumlah siswa aktif saat ini.</p>`,
      excel: { header: ['No', 'Bulan', 'SPP', 'Uang Masuk', 'Seragam', 'Total', 'Anak Lunas SPP'], rows: data, footer: ['', 'TOTAL', ...tot, ''] },
    };
  }

  const FN = { pemasukan: lapPemasukan, rekap: lapRekap, tunggakan: lapTunggakan, tagihan: lapTagihan, tahunan: lapTahunan };

  async function muat() {
    const id = ++token;
    prev.innerHTML = loadingHTML;
    ekstra.innerHTML = '';
    try {
      const r = await FN[tab]();
      if (id !== token) return;
      hasil = r;
      prev.innerHTML = `
        <div class="paper ${r.orient === 'l' ? 'a4l' : 'a4p'}">
          ${kopHTML(p)}
          ${meta()}
          <div class="doc-title">${h(r.judul)}</div>
          <div class="doc-sub">${h(r.sub)}</div>
          ${r.html}
          ${ttdHTML(p, f.tanggal)}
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
  el.querySelector('#b-cetak').addEventListener('click', () => siap() && cetak(prev, hasil.orient === 'l' ? 'A4 landscape' : 'A4 portrait', '12mm'));
  el.querySelector('#b-pdf').addEventListener('click', () => siap() && unduhPDF(prev, `${hasil.judul} ${hasil.sub}`.slice(0, 90), { orientation: hasil.orient, format: 'a4' }));
  el.querySelector('#b-xls').addEventListener('click', () => siap() && eksporExcel({ p, judul: hasil.judul, sub: hasil.sub, nama: `${hasil.judul} ${hariIni()}`, ...hasil.excel }));

  gambarFilter();
  await muat();
}
