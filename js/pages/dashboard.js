import { daftarSiswa, sppRentang, lainRentang, transaksiTerakhir } from '../lib/db.js';
import { state, labelJenis } from '../lib/state.js';
import { h, rupiah, angka, tglIndo, hariIni, parseTgl, BULAN_SINGKAT, NAMA_BULAN } from '../lib/format.js';
import { parseTA, bulanTA, petaBayar, statusBulan } from '../lib/semester.js';
import { multiLembaga, grupLembaga, lembagaSiswa } from '../lib/lembaga.js';

export async function render(el) {
  const p = state.pengaturan;
  const ta = p.tahun_ajaran_aktif;
  const { th1, th2 } = parseTA(ta);
  const now = parseTgl(hariIni());
  const awalBulan = `${now.y}-${String(now.m).padStart(2, '0')}-01`;

  const [siswa, spp, lain, akhir] = await Promise.all([
    daftarSiswa(),
    sppRentang(`${th1}-07-01`, `${th2}-06-30`),
    lainRentang(`${th1}-07-01`, `${th2}-06-30`),
    transaksiTerakhir(10),
  ]);
  const aktif = siswa.filter((s) => s.status === 'aktif');
  const peta = petaBayar(spp.filter((r) => r.tahun_ajaran === ta));
  const daftarBulan = bulanTA(ta);
  const menunggak = aktif.filter((s) => daftarBulan.some((b) => statusBulan(s, b.bulan, b.tahun, peta.get(s.id), p) === 'menunggak'));
  const bulanIni = (r) => r.tanggal_bayar >= awalBulan && r.tanggal_bayar <= hariIni();
  const sppBulanIni = spp.filter(bulanIni).reduce((a, r) => a + r.nominal, 0);
  const lainBulanIni = lain.filter(bulanIni).reduce((a, r) => a + r.nominal, 0);

  // grafik per bulan (berdasarkan tanggal bayar)
  const perBulan = daftarBulan.map((b) => {
    const k = `${b.tahun}-${String(b.bulan).padStart(2, '0')}`;
    const jml = [...spp, ...lain].filter((r) => r.tanggal_bayar.startsWith(k)).reduce((a, r) => a + r.nominal, 0);
    return { ...b, jml, ini: b.bulan === now.m && b.tahun === now.y };
  });
  const maks = Math.max(1, ...perBulan.map((x) => x.jml));

  // transaksi terakhir, dikelompokkan per kwitansi
  const mapSiswa = new Map(siswa.map((s) => [s.id, s]));
  const grup = new Map();
  for (const r of [...akhir.spp.map((x) => ({ ...x, jenis: 'spp' })), ...akhir.lain]) {
    const g = grup.get(r.no_kwitansi) || { no: r.no_kwitansi, siswa_id: r.siswa_id, tanggal: r.tanggal_bayar, created: r.created_at, total: 0, ket: [] };
    g.total += r.nominal;
    g.ket.push(r.jenis === 'spp' ? BULAN_SINGKAT[r.bulan - 1] : labelJenis(r.jenis));
    if (r.created_at > g.created) g.created = r.created_at;
    grup.set(r.no_kwitansi, g);
  }
  // ringkasan per lembaga (mis. KB & TK)
  let perLembaga = '';
  if (multiLembaga()) {
    const lk = (r) => lembagaSiswa(mapSiswa.get(r.siswa_id));
    const baris = grupLembaga(siswa, (x) => x.kelompok).map((g) => {
      const ak = g.items.filter((x) => x.status === 'aktif');
      const milik = (r) => lk(r) === g.kode;
      const sppBI = spp.filter((r) => bulanIni(r) && milik(r)).reduce((a, r) => a + r.nominal, 0);
      const lainBI = lain.filter((r) => bulanIni(r) && milik(r)).reduce((a, r) => a + r.nominal, 0);
      const totTA = [...spp, ...lain].filter(milik).reduce((a, r) => a + r.nominal, 0);
      const ng = menunggak.filter((x) => lembagaSiswa(x) === g.kode).length;
      return { ...g, ak: ak.length, sppBI, lainBI, totTA, ng };
    });
    const jml = (k) => baris.reduce((a, b) => a + b[k], 0);
    perLembaga = `
    <div class="card mt"><h2>Ringkasan per Lembaga</h2>
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>Lembaga</th><th class="num">Siswa Aktif</th><th class="num">SPP ${NAMA_BULAN[now.m - 1]}</th><th class="num">Biaya Lain ${NAMA_BULAN[now.m - 1]}</th><th class="num">Menunggak SPP</th><th class="num">Total TA ${h(ta)}</th></tr></thead>
        <tbody>${baris.map((b) => `<tr><td><b>${h(b.nama)}</b></td><td class="num">${angka(b.ak)}</td><td class="num">${rupiah(b.sppBI)}</td><td class="num">${rupiah(b.lainBI)}</td><td class="num">${angka(b.ng)} anak</td><td class="num">${rupiah(b.totTA)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><td><b>Total</b></td><td class="num">${angka(jml('ak'))}</td><td class="num">${rupiah(jml('sppBI'))}</td><td class="num">${rupiah(jml('lainBI'))}</td><td class="num">${angka(jml('ng'))} anak</td><td class="num">${rupiah(jml('totTA'))}</td></tr></tfoot>
      </table></div>
      <p class="small muted">Rincian per lembaga ada di menu <a href="#/laporan">Laporan</a> (pilih Lembaga).</p>
    </div>`;
  }
  const terakhir = [...grup.values()].sort((a, b) => (a.created < b.created ? 1 : -1)).slice(0, 10);

  el.innerHTML = `
  <div class="page-head">
    <div><h1>Assalamu'alaikum, ${h(state.profil.nama)} 👋</h1>
      <p class="muted">${tglIndo(hariIni())} · Tahun Ajaran ${h(ta)}</p></div>
    <a href="#/scan" class="btn oranye besar">📷 SCAN KARTU SPP</a>
  </div>

  <div class="grid grid-4">
    <div class="stat"><div class="label">Siswa Aktif</div><div class="value">${angka(aktif.length)}</div></div>
    <div class="stat hijau"><div class="label">SPP ${NAMA_BULAN[now.m - 1]}</div><div class="value">${rupiah(sppBulanIni)}</div></div>
    <div class="stat oranye"><div class="label">Biaya Lain ${NAMA_BULAN[now.m - 1]}</div><div class="value">${rupiah(lainBulanIni)}</div></div>
    <a class="stat merah" href="#/laporan?tab=tunggakan" style="text-decoration:none;color:inherit">
      <div class="label">Anak Menunggak SPP</div><div class="value">${angka(menunggak.length)}</div></a>
  </div>
  ${perLembaga}

  <div class="grid grid-2 mt">
    <div class="card">
      <h2>Pemasukan per Bulan · TA ${h(ta)}</h2>
      <div class="chart" role="img" aria-label="Grafik pemasukan per bulan">
        ${perBulan.map((b) => `
          <div class="bar-col" title="${b.nama} ${b.tahun}: ${rupiah(b.jml)}">
            <div class="val">${b.jml ? angka(Math.round(b.jml / 1000)) + 'rb' : ''}</div>
            <div class="bar ${b.ini ? 'ini' : ''}" style="height:${(b.jml / maks) * 100}%"></div>
            <div class="lbl">${BULAN_SINGKAT[b.bulan - 1]}</div>
          </div>`).join('')}
      </div>
      <p class="small muted">Total TA ini: <b>${rupiah([...spp, ...lain].reduce((a, r) => a + r.nominal, 0))}</b></p>
    </div>
    <div class="card">
      <div class="row between"><h2>Transaksi Terakhir</h2><a href="#/laporan" class="small">Lihat laporan →</a></div>
      ${terakhir.length ? `<div class="table-wrap"><table class="tbl">
        <thead><tr><th>Tanggal</th><th>Nama Anak</th><th>Ket.</th><th class="num">Jumlah</th></tr></thead>
        <tbody>${terakhir.map((g) => `
          <tr class="klik" data-kw="${h(g.no)}">
            <td class="nowrap">${tglIndo(g.tanggal)}</td>
            <td>${h(mapSiswa.get(g.siswa_id)?.nama_anak || '-')}</td>
            <td class="small">${h(g.ket.join(', '))}</td>
            <td class="num">${rupiah(g.total)}</td></tr>`).join('')}
        </tbody></table></div>` : '<div class="empty">Belum ada transaksi.</div>'}
    </div>
  </div>`;

  el.querySelectorAll('[data-kw]').forEach((tr) =>
    tr.addEventListener('click', () => { location.hash = '#/kwitansi/' + encodeURIComponent(tr.dataset.kw); }));
}
