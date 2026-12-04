import { getSiswa, sppSiswa, lainSiswa, tagihanSiswa, bayarSPP, bayarLain, ubahTagihan, buatTagihan } from '../lib/db.js';
import { state, isAdmin } from '../lib/state.js';
import { h, rupiah, hariIni, NAMA_BULAN } from '../lib/format.js';
import { petaBayar, taSebelum, nominalSPP } from '../lib/semester.js';
import { kepalaSiswaHTML, gridBulanHTML, LEGENDA, hitungTagihan, badgeStatusTagihan } from '../lib/komponen.js';
import { konfirmasi, gagal, sukses, denganLoading, tanya } from '../lib/ui.js';

export async function render(el, [id], query) {
  const p = state.pengaturan;
  const s = await getSiswa(id);
  if (!s) { el.innerHTML = '<div class="card empty">Data siswa tidak ditemukan. <a href="#/bayar">Cari siswa</a></div>'; return; }
  let tab = query.tab === 'lain' ? 'lain' : 'spp';
  let ta = query.ta || p.tahun_ajaran_aktif;

  el.innerHTML = `
  <div class="page-head">
    <a href="#/siswa/${s.id}" class="btn polos">← Detail Siswa</a>
    <a href="#/scan" class="btn oranye">📷 Scan Kartu Lain</a>
  </div>
  <div class="card">${kepalaSiswaHTML(s, p)}</div>
  ${s.status !== 'aktif' ? `<div class="alert mt">Siswa ini berstatus <b>${h(s.status)}</b>. Pembayaran tetap bisa dicatat untuk melunasi tunggakan.</div>` : ''}
  <div class="card mt">
    <div class="tabs" role="tablist">
      <button data-tab="spp" role="tab">💰 SPP Bulanan</button>
      <button data-tab="lain" role="tab">🎒 Uang Masuk & Seragam</button>
    </div>
    <div id="isi"></div>
  </div>`;
  const isi = el.querySelector('#isi');

  const tampilTab = async () => {
    el.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    isi.innerHTML = '<div class="spinner"></div>';
    if (tab === 'spp') await tabSPP(); else await tabLain();
  };
  el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; tampilTab(); }));

  // ---------------- SPP ----------------
  async function tabSPP() {
    const nominal = nominalSPP(s, p);
    const peta = petaBayar(await sppSiswa(s.id)).get(s.id) || new Map();
    const pilih = new Set();
    const opsiTA = [taSebelum(p.tahun_ajaran_aktif), p.tahun_ajaran_aktif];
    if (!opsiTA.includes(ta)) opsiTA.push(ta);

    if (nominal === 0) {
      isi.innerHTML = `<div class="alert biru">Siswa ini <b>bebas SPP</b> (${h(s.keterangan_keringanan)}). Tidak ada SPP yang perlu dibayar.</div>`;
      return;
    }
    const gambar = () => {
      isi.innerHTML = `
        <div class="row mb">
          <label style="margin:0">Tahun Ajaran</label>
          <select id="ta" style="width:auto">${opsiTA.map((t) => `<option ${t === ta ? 'selected' : ''}>${t}</option>`).join('')}</select>
          <span class="muted small">Ketuk bulan yang akan dibayar.</span>
        </div>
        ${LEGENDA}
        <div id="grid">${gridBulanHTML(s, ta, peta, p, pilih)}</div>
        <div class="form-grid">
          <div class="field"><label>Tanggal Bayar</label><input type="date" id="tgl" value="${hariIni()}" max="${hariIni()}" /></div>
          <div class="field"><label>Catatan (opsional)</label><input id="cat" placeholder="mis. dibayar oleh kakek" /></div>
        </div>
        <div class="total-bar">
          <div class="grow"><div class="small">Dipilih: <b id="n-bln">0</b> bulan × ${rupiah(nominal)}</div><div class="jml" id="total">Rp 0</div></div>
          <button class="btn oranye besar" id="b-simpan" disabled>💾 Simpan Pembayaran</button>
        </div>`;
      isi.querySelector('#ta').addEventListener('change', (e) => { ta = e.target.value; pilih.clear(); gambar(); });
      isi.querySelector('#grid').addEventListener('click', (e) => {
        const b = e.target.closest('[data-k]');
        if (!b) return;
        const k = b.dataset.k;
        if (pilih.has(k)) pilih.delete(k); else pilih.add(k);
        b.classList.toggle('dipilih', pilih.has(k));
        b.setAttribute('aria-pressed', pilih.has(k));
        perbarui();
      });
      isi.querySelector('#b-simpan').addEventListener('click', simpan);
    };
    const perbarui = () => {
      isi.querySelector('#n-bln').textContent = pilih.size;
      isi.querySelector('#total').textContent = rupiah(pilih.size * nominal);
      isi.querySelector('#b-simpan').disabled = pilih.size === 0;
    };
    const simpan = async (e) => {
      const btn = e.currentTarget;
      const bulan = [...pilih].sort().map((k) => ({ tahun: Number(k.slice(0, 4)), bulan: Number(k.slice(5, 7)) }));
      const daftar = bulan.map((b) => `${NAMA_BULAN[b.bulan - 1]} ${b.tahun}`).join(', ');
      const ok = await konfirmasi('Konfirmasi Pembayaran SPP', `
        <p>Nama anak: <b>${h(s.nama_anak)}</b><br/>Bulan: <b>${h(daftar)}</b><br/>Total: <b style="font-size:1.2rem;color:var(--biru)">${rupiah(bulan.length * nominal)}</b></p>
        <p class="small muted">Pastikan uang sudah diterima.</p>`, { ya: 'Ya, Simpan', kelas: 'hijau' });
      if (!ok) return;
      denganLoading(btn, async () => {
        try {
          const no = await bayarSPP(s.id, bulan, isi.querySelector('#tgl').value, isi.querySelector('#cat').value);
          sukses('Pembayaran SPP tersimpan.');
          location.hash = `#/kwitansi/${encodeURIComponent(no)}?baru=1`;
        } catch (err) { gagal(err); }
      });
    };
    gambar();
  }

  // ---------------- Uang masuk & seragam ----------------
  async function tabLain() {
    const [tagihan, lain] = await Promise.all([tagihanSiswa(s.id), lainSiswa(s.id)]);
    const tg = hitungTagihan(tagihan, lain, p);
    isi.innerHTML = `
      <p class="muted small">Dibayar sekali saat pertama masuk. Boleh dicicil.</p>
      <div class="grid grid-2">
        ${tg.map((t) => `
        <form class="card" style="border:2px solid var(--garis);box-shadow:none" data-jenis="${t.jenis}">
          <div class="row between"><h2 style="margin:0">${t.label}</h2>${badgeStatusTagihan(t.status)}</div>
          <dl class="kv mt">
            <dt>Total tagihan</dt><dd><b>${rupiah(t.total)}</b> ${isAdmin() ? `<button type="button" class="btn kecil polos" data-ubah="${t.jenis}">Ubah</button>` : ''}</dd>
            <dt>Sudah dibayar</dt><dd>${rupiah(t.sudah)}</dd>
            <dt>Sisa</dt><dd><b style="color:${t.sisa ? 'var(--merah)' : 'var(--hijau)'}">${rupiah(t.sisa)}</b></dd>
          </dl>
          ${t.total === 0 ? `<div class="alert">Nominal ${t.label} belum diatur. ${isAdmin() ? 'Atur di menu Pengaturan atau klik Ubah.' : 'Hubungi admin.'}</div>`
          : t.sisa === 0 ? '<div class="alert biru">✅ Sudah lunas.</div>' : `
          <div class="field mt"><label>Nominal dibayar sekarang</label>
            <input type="number" name="nominal" min="1" max="${t.sisa}" step="1" value="${t.sisa}" required inputmode="numeric" />
            <div class="hint">Isi kurang dari sisa jika mencicil.</div></div>
          <div class="field"><label>Tanggal Bayar</label><input type="date" name="tgl" value="${hariIni()}" max="${hariIni()}" /></div>
          <div class="field"><label>Catatan</label><input name="cat" placeholder="mis. cicilan ke-1" /></div>
          <button class="btn hijau penuh">💾 Simpan Pembayaran ${t.label}</button>`}
        </form>`).join('')}
      </div>`;

    isi.querySelectorAll('form[data-jenis]').forEach((f) => f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const t = tg.find((x) => x.jenis === f.dataset.jenis);
      const nominal = parseInt(f.nominal.value, 10);
      if (!(nominal > 0)) { gagal('Nominal harus lebih dari 0.'); return; }
      if (nominal > t.sisa) { gagal(`Nominal melebihi sisa (${rupiah(t.sisa)}).`); return; }
      const ok = await konfirmasi(`Konfirmasi ${t.label}`, `<p>Nama anak: <b>${h(s.nama_anak)}</b><br/>${t.label}: <b style="font-size:1.2rem;color:var(--biru)">${rupiah(nominal)}</b>
        ${nominal < t.sisa ? `<br/><span class="small muted">Cicilan · sisa setelah ini ${rupiah(t.sisa - nominal)}</span>` : '<br/><span class="small" style="color:var(--hijau)">Lunas</span>'}</p>`, { ya: 'Ya, Simpan', kelas: 'hijau' });
      if (!ok) return;
      denganLoading(f.querySelector('button.hijau'), async () => {
        try {
          const no = await bayarLain(s.id, t.jenis, nominal, f.tgl.value, f.cat.value);
          sukses(`Pembayaran ${t.label} tersimpan.`);
          location.hash = `#/kwitansi/${encodeURIComponent(no)}?baru=1`;
        } catch (err) { gagal(err); }
      });
    }));

    isi.querySelectorAll('[data-ubah]').forEach((b) => b.addEventListener('click', async () => {
      const t = tg.find((x) => x.jenis === b.dataset.ubah);
      const v = await tanya(`Ubah Total ${t.label}`, `Total tagihan ${t.label} untuk ${s.nama_anak} (Rp)`, { nilai: t.total || '', tipe: 'number', hint: 'Hanya untuk siswa ini. Nominal default untuk siswa baru diatur di Pengaturan.' });
      if (v === null) return;
      const n = parseInt(v, 10);
      if (!(n >= 0)) { gagal('Nominal tidak valid.'); return; }
      if (n < t.sudah) { gagal(`Total tidak boleh kurang dari yang sudah dibayar (${rupiah(t.sudah)}).`); return; }
      try {
        if (t.tagihan) await ubahTagihan(t.tagihan.id, n); else await buatTagihan(s.id, t.jenis, n);
        sukses('Total tagihan diperbarui.');
        tampilTab();
      } catch (err) { gagal(err); }
    }));
  }

  await tampilTab();
}
