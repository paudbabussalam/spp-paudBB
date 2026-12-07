// Komponen tampilan yang dipakai beberapa halaman
import { h, rupiah, tglPendek, inisial } from './format.js';
import { bulanSemester, statusBulan, STATUS_INFO, kunciBulan, labelSemester, nominalSPP } from './semester.js';
import { isAdmin, state, labelJenis } from './state.js';
import { multiLembaga, lembagaSiswa, namaLembaga } from './lembaga.js';

export function kepalaSiswaHTML(s, p) {
  const nom = nominalSPP(s, p);
  return `
  <div class="siswa-head">
    <div class="avatar">${h(inisial(s.nama_anak))}</div>
    <div class="grow">
      <h2>${h(s.nama_anak)}</h2>
      <div class="muted small">NIS ${h(s.nis)} · ${h(s.kelompok || 'Tanpa kelompok')} · Wali: <b>${h(s.nama_wali)}</b>${s.hubungan_wali ? ' (' + h(s.hubungan_wali) + ')' : ''}</div>
      <div class="mt" style="margin-top:.35rem">
        ${multiLembaga() ? `<span class="badge hijau">${h(namaLembaga(lembagaSiswa(s)))}</span> ` : ''}
        ${s.status !== 'aktif' ? `<span class="badge abu">${h(s.status)}</span> ` : ''}
        ${nom === 0 ? `<span class="badge biru">Bebas SPP · ${h(s.keterangan_keringanan)}</span>`
          : s.nominal_spp_khusus != null ? `<span class="badge oranye">SPP khusus ${rupiah(nom)} · ${h(s.keterangan_keringanan)}</span>`
          : `<span class="badge biru">SPP ${rupiah(nom)}/bulan</span>`}
      </div>
    </div>
  </div>`;
}

export const LEGENDA = `
  <div class="legenda">
    <span><i style="background:#E3F5EA"></i>Lunas</span>
    <span><i style="background:#FDE7E7"></i>Menunggak</span>
    <span><i style="background:var(--oranye-muda)"></i>Bulan ini</span>
    <span><i style="background:#fff"></i>Belum jatuh tempo</span>
    <span><i style="background:#F3F4F6"></i>Tidak wajib</span>
  </div>`;

/**
 * Grid 12 bulan (2 semester)
 * @param pilih Set kunciBulan yang sedang dipilih (null = tampilan saja)
 */
export function gridBulanHTML(s, ta, bayarMap, p, pilih = null) {
  return [1, 2].map((sem) => `
    <div class="semester-block">
      <h3>${labelSemester(sem)}</h3>
      <div class="bulan-grid">
        ${bulanSemester(ta, sem).map((b) => {
          const st = statusBulan(s, b.bulan, b.tahun, bayarMap, p);
          const k = kunciBulan(b.bulan, b.tahun);
          const r = bayarMap?.get(k);
          const bisa = pilih && !['lunas', 'tidak_wajib', 'bebas'].includes(st);
          const dipilih = pilih?.has(k);
          const ket = st === 'lunas' ? tglPendek(r.tanggal_bayar) : STATUS_INFO[st].label;
          return `<button type="button" class="bln ${STATUS_INFO[st].cls} ${dipilih ? 'dipilih' : ''}" ${bisa ? `data-k="${k}"` : 'disabled'}
            aria-pressed="${dipilih ? 'true' : 'false'}" title="${b.nama} ${b.tahun}: ${ket}">
            <div class="nm">${b.nama.slice(0, 3)}</div><div class="small">${b.tahun}</div><div class="st">${ket}</div></button>`;
        }).join('')}
      </div>
    </div>`).join('');
}

/**
 * Ringkasan tagihan biaya seorang siswa (satu baris per tagihan):
 * [{ tagihan, jenis, label, ta, total, sudah, sisa, status }]
 */
export function ringkasTagihan(tagihan, bayarLain) {
  const urut = (k) => state.jenisBiaya.find((j) => j.kode === k)?.urutan ?? 99;
  return tagihan.map((t) => {
    const sudah = bayarLain.filter((x) => x.tagihan_id === t.id).reduce((a, x) => a + x.nominal, 0);
    const sisa = Math.max(t.total_tagihan - sudah, 0);
    const status = sudah >= t.total_tagihan ? 'Lunas' : sudah > 0 ? 'Cicil' : 'Belum Bayar';
    return { tagihan: t, jenis: t.jenis, label: labelJenis(t.jenis), ta: t.tahun_ajaran, total: t.total_tagihan, sudah, sisa, status };
  }).sort((a, b) => (b.ta || '').localeCompare(a.ta || '') || urut(a.jenis) - urut(b.jenis));
}
export function badgeStatusTagihan(st) {
  const c = { Lunas: 'hijau', Cicil: 'oranye', 'Belum Bayar': 'merah' }[st] || 'abu';
  return `<span class="badge ${c}">${h(st)}</span>`;
}

/** Kelompokkan transaksi per nomor kwitansi untuk riwayat */
export function riwayatHTML(spp, lain) {
  const g = new Map();
  for (const r of [...spp.map((x) => ({ ...x, jenis: 'spp' })), ...lain]) {
    const o = g.get(r.no_kwitansi) || { no: r.no_kwitansi, tgl: r.tanggal_bayar, created: r.created_at, total: 0, ket: [] };
    o.total += r.nominal;
    o.ket.push(r.jenis === 'spp' ? `SPP ${['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][r.bulan - 1]} ${r.tahun}` : labelJenis(r.jenis));
    g.set(r.no_kwitansi, o);
  }
  const list = [...g.values()].sort((a, b) => (a.created < b.created ? 1 : -1));
  if (!list.length) return '<div class="empty">Belum ada transaksi.</div>';
  return `<div class="table-wrap"><table class="tbl">
    <thead><tr><th>Tanggal</th><th>No. Kwitansi</th><th>Keterangan</th><th class="num">Jumlah</th><th></th></tr></thead>
    <tbody>${list.map((o) => `<tr>
      <td class="nowrap">${tglPendek(o.tgl)}</td><td class="nowrap small">${h(o.no)}</td><td class="small">${h(o.ket.join(', '))}</td>
      <td class="num">${rupiah(o.total)}</td>
      <td class="nowrap"><a class="btn kecil garis" href="#/kwitansi/${encodeURIComponent(o.no)}">Kwitansi</a>
        ${isAdmin() ? `<button class="btn kecil merah" data-batal="${h(o.no)}">Batal</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>`;
}
