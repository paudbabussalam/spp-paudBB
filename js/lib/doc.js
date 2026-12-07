// Template dokumen: kop surat, tanda tangan, kwitansi, kartu SPP
import { h, rupiah, angka, tglIndo, tglPendek, terbilang, NAMA_BULAN } from './format.js';
import { labelJenis } from './state.js';
import { logoSrc } from './tema.js';
import { bulanSemester, labelSemester, statusBulan, kunciBulan, nominalSPPSemester } from './semester.js';


export function kopHTML(p) {
  return `
  <div class="kop">
    <img src="${logoSrc(p)}" alt="Logo" />
    <div class="kop-teks">
      <div class="kop-1">${h(p.nama_lembaga)}</div>
      <div class="kop-2">${h(p.alamat_1)}</div>
      <div class="kop-3">${h(p.alamat_2)}</div>
      <div class="kop-4">email: <span>${h(p.email)}</span></div>
    </div>
    <div style="width:78px"></div>
  </div>
  <div class="kop-gap"></div>`;
}

export function ttdHTML(p, tanggal) {
  return `
  <div class="ttd">
    <div>Mengetahui,<br/>${h(p.jabatan_kepala || 'Kepala')} ${h(p.nama_singkat)}<div class="nama-ttd">${h(p.kepala_sekolah) || '(......................................)'}</div></div>
    <div>${h(p.tempat_ttd)}, ${tglIndo(tanggal)}<br/>Bendahara<div class="nama-ttd">${h(p.bendahara) || '(......................................)'}</div></div>
  </div>`;
}

/** Kwitansi untuk satu nomor (bisa beberapa bulan SPP sekaligus) */
export function kwitansiHTML(p, siswa, { spp = [], lain = [] }, no, petugas = '') {
  const baris = [
    ...spp.map((r) => ({ ket: `SPP ${NAMA_BULAN[r.bulan - 1]} ${r.tahun}`, nominal: r.nominal })),
    ...lain.map((r) => ({ ket: `${labelJenis(r.jenis)}${r.catatan ? ' (' + r.catatan + ')' : ''}`, nominal: r.nominal })),
  ];
  const total = baris.reduce((a, b) => a + b.nominal, 0);
  const tgl = (spp[0] || lain[0] || {}).tanggal_bayar;
  return `
  <div class="kw">
    <div class="kw-head">
      <img src="${logoSrc(p)}" alt="" />
      <div><b>${h(p.nama_singkat)}</b><span>${h(p.alamat_2)}</span><span>${h(p.alamat_1)}</span></div>
    </div>
    <h3>KWITANSI</h3>
    <div class="no">No: ${h(no)}</div>
    <table class="info">
      <tr><td>Tanggal</td><td>: ${tglIndo(tgl)}</td></tr>
      <tr><td>NIS</td><td>: ${h(siswa.nis)}</td></tr>
      <tr><td>Nama Anak</td><td>: <b>${h(siswa.nama_anak)}</b></td></tr>
      <tr><td>Nama Wali</td><td>: ${h(siswa.nama_wali)}</td></tr>
      <tr><td>Kelompok</td><td>: ${h(siswa.kelompok || '-')}</td></tr>
    </table>
    <table class="rinci">
      <thead><tr><th>Keterangan</th><th style="width:38%">Jumlah</th></tr></thead>
      <tbody>${baris.map((b) => `<tr><td>${h(b.ket)}</td><td class="num">${rupiah(b.nominal)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>TOTAL</td><td class="num">${rupiah(total)}</td></tr></tfoot>
    </table>
    <div class="terbilang">Terbilang: ${h(terbilang(total))}</div>
    <div class="kw-ttd"><div>${h(p.tempat_ttd)}, ${tglIndo(tgl)}<br/>Penerima,<div class="nm">${h(petugas || p.bendahara || '(....................)')}</div></div></div>
  </div>`;
}

export function pesanWAKwitansi(p, siswa, { spp = [], lain = [] }, no) {
  const baris = [
    ...spp.map((r) => `• SPP ${NAMA_BULAN[r.bulan - 1]} ${r.tahun}: ${rupiah(r.nominal)}`),
    ...lain.map((r) => `• ${labelJenis(r.jenis)}: ${rupiah(r.nominal)}`),
  ];
  const total = [...spp, ...lain].reduce((a, b) => a + b.nominal, 0);
  const tgl = (spp[0] || lain[0] || {}).tanggal_bayar;
  return `Assalamu'alaikum Bapak/Ibu ${siswa.nama_wali},

Terima kasih, pembayaran untuk ananda *${siswa.nama_anak}* telah kami terima.

No. Kwitansi: ${no}
Tanggal: ${tglIndo(tgl)}
${baris.join('\n')}
*Total: ${rupiah(total)}*

Salam,
${p.nama_singkat}`;
}

/**
 * Kartu SPP satu siswa satu semester
 * @param bayarMap Map kunciBulan->row (null = kartu kosong)
 */
export function kartuHTML(p, siswa, ta, semester, qrSvg, bayarMap = null) {
  const nominal = nominalSPPSemester(siswa, p, ta, semester);
  const bulan = bulanSemester(ta, semester);
  const rows = bulan.map((b, i) => {
    let tgl = '', paraf = '', nom = nominal === 0 ? 'Bebas' : angka(nominal), kelas = '';
    const st = statusBulan(siswa, b.bulan, b.tahun, bayarMap || new Map(), p);
    if (st === 'tidak_wajib') { nom = '–'; kelas = 'tidak-wajib'; }
    if (bayarMap) {
      const r = bayarMap.get(kunciBulan(b.bulan, b.tahun));
      if (r) { tgl = tglPendek(r.tanggal_bayar); paraf = '<span class="lunas-cap">LUNAS</span>'; nom = angka(r.nominal); }
    }
    return `<tr class="${kelas}"><td class="c">${i + 1}</td><td>${b.nama} ${b.tahun}</td><td class="num">${nom}</td><td class="c">${tgl}</td><td class="c">${paraf}</td></tr>`;
  }).join('');
  return `
  <div class="kartu">
    <div class="pita"></div>
    <div class="k-head">
      <img src="${logoSrc(p)}" alt="" />
      <div><div class="t1">${h(p.nama_singkat)}</div>
        <div class="t2">${h(p.alamat_2)}<br/>${h(p.alamat_1)}</div></div>
    </div>
    <div class="k-judul"><b>KARTU PEMBAYARAN SPP</b><div>${labelSemester(semester)} · Tahun Ajaran ${h(ta)}</div></div>
    <div class="k-body">
      <table class="k-data">
        <tr><td>NIS</td><td>: ${h(siswa.nis)}</td></tr>
        <tr><td>Nama Anak</td><td>: <span class="nama">${h(siswa.nama_anak)}</span></td></tr>
        <tr><td>Nama Wali</td><td>: ${h(siswa.nama_wali)}${siswa.hubungan_wali ? ' (' + h(siswa.hubungan_wali) + ')' : ''}</td></tr>
        <tr><td>Kelompok</td><td>: ${h(siswa.kelompok || '-')}</td></tr>
        <tr><td>SPP/Bulan</td><td>: <b>${nominal === 0 ? 'Bebas SPP' : rupiah(nominal)}</b>${siswa.keterangan_keringanan ? ' <small>(' + h(siswa.keterangan_keringanan) + ')</small>' : ''}</td></tr>
      </table>
      <div class="k-qr"><div class="qr">${qrSvg}</div><small>Scan untuk pembayaran</small></div>
    </div>
    <table class="k-tbl">
      <thead><tr><th style="width:8%">No</th><th>Bulan</th><th style="width:17%">Nominal (Rp)</th><th style="width:20%">Tgl Bayar</th><th style="width:20%">Paraf / Ttd</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="k-foot">
      <div class="k-note">Kartu ini harap dibawa setiap pembayaran SPP. Jika hilang, segera lapor ke bendahara.<br/>Hp: ${h(p.telepon)}</div>
      <div class="ttd-k">Bendahara,<div class="nm">${h(p.bendahara) || '&nbsp;'}</div></div>
    </div>
  </div>`;
}
