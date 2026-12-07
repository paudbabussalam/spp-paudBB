import { getSiswa, sppSiswa, lainSiswa, tagihanSiswa, bayarSPP, bayarTagihanBanyak, ubahTagihan, buatTagihan, hapusTagihan } from '../lib/db.js';
import { state, isAdmin } from '../lib/state.js';
import { h, rupiah, hariIni, NAMA_BULAN } from '../lib/format.js';
import { petaBayar, taSebelum, totalSPP, nominalSPPSemester, labelSemester } from '../lib/semester.js';
import { kepalaSiswaHTML, gridBulanHTML, LEGENDA, ringkasTagihan, badgeStatusTagihan } from '../lib/komponen.js';
import { nominalBiaya } from '../lib/lembaga.js';
import { konfirmasi, gagal, sukses, denganLoading, tanya, modal } from '../lib/ui.js';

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
      <button data-tab="lain" role="tab">🎒 Biaya Lain</button>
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
    const peta = petaBayar(await sppSiswa(s.id)).get(s.id) || new Map();
    const pilih = new Set();
    const opsiTA = [taSebelum(p.tahun_ajaran_aktif), p.tahun_ajaran_aktif];
    if (!opsiTA.includes(ta)) opsiTA.push(ta);

    if (s.nominal_spp_khusus === 0) {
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
        <p class="small" style="margin:-.3rem 0 .6rem">SPP/bulan: ${[1, 2].map((sm) => `${labelSemester(sm).split(' (')[0]} <b>${rupiah(nominalSPPSemester(s, p, ta, sm))}</b>`).join(' · ')}${s.nominal_spp_khusus != null ? ' <span class="badge oranye">keringanan</span>' : ''}</p>
        ${LEGENDA}
        <div id="grid">${gridBulanHTML(s, ta, peta, p, pilih)}</div>
        <div class="form-grid">
          <div class="field"><label>Tanggal Bayar</label><input type="date" id="tgl" value="${hariIni()}" max="${hariIni()}" /></div>
          <div class="field"><label>Catatan (opsional)</label><input id="cat" placeholder="mis. dibayar oleh kakek" /></div>
        </div>
        <div class="total-bar">
          <div class="grow"><div class="small">Dipilih: <b id="n-bln">0</b> bulan</div><div class="jml" id="total">Rp 0</div></div>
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
      isi.querySelector('#total').textContent = rupiah(totalSPP(s, p, [...pilih].map((k) => ({ tahun: Number(k.slice(0, 4)), bulan: Number(k.slice(5, 7)) }))));
      isi.querySelector('#b-simpan').disabled = pilih.size === 0;
    };
    const simpan = async (e) => {
      const btn = e.currentTarget;
      const bulan = [...pilih].sort().map((k) => ({ tahun: Number(k.slice(0, 4)), bulan: Number(k.slice(5, 7)) }));
      const daftar = bulan.map((b) => `${NAMA_BULAN[b.bulan - 1]} ${b.tahun}`).join(', ');
      const ok = await konfirmasi('Konfirmasi Pembayaran SPP', `
        <p>Nama anak: <b>${h(s.nama_anak)}</b><br/>Bulan: <b>${h(daftar)}</b><br/>Total: <b style="font-size:1.2rem;color:var(--biru)">${rupiah(totalSPP(s, p, bulan))}</b></p>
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

  // ---------------- Biaya lain (uang masuk, seragam, ATK, daftar ulang, ...) ----------------
  async function tabLain() {
    const [tagihan, lain] = await Promise.all([tagihanSiswa(s.id), lainSiswa(s.id)]);
    const rows = ringkasTagihan(tagihan, lain);
    const taAktif = p.tahun_ajaran_aktif;
    const sudahAda = new Set(tagihan.filter((t) => t.tahun_ajaran === taAktif).map((t) => t.jenis));
    const bisaDitambah = state.jenisBiaya.filter((j) => j.aktif && nominalBiaya(j, s) > 0 && !sudahAda.has(j.kode));
    const belumLunas = rows.filter((r) => r.sisa > 0);

    const kartu = (t) => `
      <div class="card kartu-tagihan ${t.sisa ? '' : 'lunas'}" data-id="${t.tagihan.id}">
        <div class="row between">
          ${t.sisa ? `<label class="check" style="margin:0"><input type="checkbox" data-pilih checked /> <span><b style="font-size:1.1rem;color:var(--biru-tua)">${h(t.label)}</b></span></label>`
            : `<h2 style="margin:0">${h(t.label)}</h2>`}
          ${badgeStatusTagihan(t.status)}
        </div>
        <div class="small muted">Tahun Ajaran ${h(t.ta)}</div>
        <dl class="kv mt">
          <dt>Total tagihan</dt><dd><b>${rupiah(t.total)}</b> ${isAdmin() ? '<button type="button" class="btn kecil polos" data-ubah>Ubah</button>' : ''}</dd>
          <dt>Sudah dibayar</dt><dd>${rupiah(t.sudah)}</dd>
          <dt>Sisa</dt><dd><b style="color:${t.sisa ? 'var(--merah)' : 'var(--hijau)'}">${rupiah(t.sisa)}</b></dd>
        </dl>
        ${t.sisa === 0 ? '<div class="alert biru" style="margin:0">✅ Sudah lunas.</div>' : `
        <div class="field mt" style="margin-bottom:0"><label>Dibayar sekarang (Rp)</label>
          <input type="number" data-nominal min="1" max="${t.sisa}" step="1" value="${t.sisa}" inputmode="numeric" />
          <div class="hint">Isi kurang dari sisa jika mencicil.</div></div>`}
        ${isAdmin() && t.sudah === 0 ? '<button type="button" class="btn kecil polos mt" data-hapus>🗑 Hapus tagihan ini</button>' : ''}
      </div>`;

    isi.innerHTML = `
      <div class="row between mb">
        <p class="muted small" style="margin:0">Centang biaya yang dibayar sekarang — semuanya disimpan dalam <b>satu kwitansi</b>. Boleh dicicil.${belumLunas.length ? ` Belum lunas: <b>${rupiah(belumLunas.reduce((a, r) => a + r.sisa, 0))}</b>.` : ''}</p>
        ${bisaDitambah.length ? '<button type="button" class="btn garis kecil" id="b-tambah-tagihan">➕ Tambah Tagihan</button>' : ''}
      </div>
      ${state.dbPerluUpdate ? '<div class="alert merah">Database belum diperbarui. Admin perlu menjalankan ulang supabase/schema.sql.</div>' : ''}
      ${rows.length ? `<div class="grid grid-2">${rows.map(kartu).join('')}</div>`
        : '<div class="empty">Belum ada tagihan biaya untuk siswa ini.<br/>Klik <b>➕ Tambah Tagihan</b> untuk menagihkan uang masuk, seragam, ATK, dll.</div>'}
      ${belumLunas.length ? `
      <div class="form-grid mt">
        <div class="field"><label>Tanggal Bayar</label><input type="date" id="tgl-lain" value="${hariIni()}" max="${hariIni()}" /></div>
        <div class="field"><label>Catatan (opsional)</label><input id="cat-lain" placeholder="mis. cicilan ke-1, dibayar oleh kakek" /></div>
      </div>
      <div class="total-bar">
        <div class="grow"><div class="small">Dipilih: <b id="n-lain">0</b> biaya</div><div class="jml" id="total-lain">Rp 0</div></div>
        <button type="button" class="btn oranye besar" id="b-simpan-lain">💾 Simpan Pembayaran</button>
      </div>` : ''}`;

    const cariRow = (el) => rows.find((r) => r.tagihan.id === el.closest('[data-id]').dataset.id);
    const kartuDipilih = () => [...isi.querySelectorAll('.kartu-tagihan')].filter((k) => k.querySelector('[data-pilih]')?.checked);
    const hitung = () => {
      let total = 0;
      isi.querySelectorAll('.kartu-tagihan').forEach((k) => {
        const cb = k.querySelector('[data-pilih]');
        const inp = k.querySelector('[data-nominal]');
        if (!cb) return;
        k.classList.toggle('dipilih', cb.checked);
        inp.disabled = !cb.checked;
        if (cb.checked) total += parseInt(inp.value, 10) || 0;
      });
      const n = kartuDipilih().length;
      const nEl = isi.querySelector('#n-lain');
      if (!nEl) return;
      nEl.textContent = n;
      isi.querySelector('#total-lain').textContent = rupiah(total);
      const b = isi.querySelector('#b-simpan-lain');
      b.disabled = n === 0;
      b.innerHTML = n > 1 ? `💾 Simpan ${n} Pembayaran` : '💾 Simpan Pembayaran';
    };
    isi.addEventListener('input', (e) => { if (e.target.matches('[data-pilih], [data-nominal]')) hitung(); });
    isi.addEventListener('change', (e) => { if (e.target.matches('[data-pilih]')) hitung(); });
    hitung();

    isi.querySelector('#b-simpan-lain')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const pilih = kartuDipilih().map((k) => ({ t: cariRow(k), nominal: parseInt(k.querySelector('[data-nominal]').value, 10) }));
      if (!pilih.length) { gagal('Centang minimal satu biaya.'); return; }
      for (const p of pilih) {
        if (!(p.nominal > 0)) { gagal(`Nominal ${p.t.label} harus lebih dari 0.`); return; }
        if (p.nominal > p.t.sisa) { gagal(`Nominal ${p.t.label} melebihi sisa (${rupiah(p.t.sisa)}).`); return; }
      }
      const total = pilih.reduce((a, p) => a + p.nominal, 0);
      const ok = await konfirmasi('Konfirmasi Pembayaran', `
        <p>Nama anak: <b>${h(s.nama_anak)}</b></p>
        <table class="tbl small"><tbody>${pilih.map((p) => `<tr><td>${h(p.t.label)}${p.nominal < p.t.sisa ? ' <span class="badge oranye">cicil</span>' : ''}</td><td class="num">${rupiah(p.nominal)}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td>Total</td><td class="num">${rupiah(total)}</td></tr></tfoot></table>
        <p class="small muted">Disimpan dalam satu kwitansi. Pastikan uang sudah diterima.</p>`, { ya: 'Ya, Simpan', kelas: 'hijau' });
      if (!ok) return;
      denganLoading(btn, async () => {
        try {
          const no = await bayarTagihanBanyak(pilih.map((p) => ({ tagihan_id: p.t.tagihan.id, nominal: p.nominal })),
            isi.querySelector('#tgl-lain').value, isi.querySelector('#cat-lain').value);
          sukses(`${pilih.length} pembayaran tersimpan dalam satu kwitansi.`);
          location.hash = `#/kwitansi/${encodeURIComponent(no)}?baru=1`;
        } catch (err) { gagal(err); }
      });
    });

    isi.querySelectorAll('[data-ubah]').forEach((b) => b.addEventListener('click', async () => {
      const t = cariRow(b);
      const v = await tanya(`Ubah Total ${t.label}`, `Total tagihan ${t.label} untuk ${s.nama_anak} (Rp)`, { nilai: t.total, tipe: 'number', hint: 'Hanya untuk siswa ini (mis. potongan/keringanan). Nominal standar diatur di Pengaturan → Jenis Biaya.' });
      if (v === null) return;
      const n = parseInt(v, 10);
      if (!(n > 0)) { gagal('Nominal tidak valid.'); return; }
      if (n < t.sudah) { gagal(`Total tidak boleh kurang dari yang sudah dibayar (${rupiah(t.sudah)}).`); return; }
      try { await ubahTagihan(t.tagihan.id, n); sukses('Total tagihan diperbarui.'); tampilTab(); }
      catch (err) { gagal(err); }
    }));

    isi.querySelectorAll('[data-hapus]').forEach((b) => b.addEventListener('click', async () => {
      const t = cariRow(b);
      if (!(await konfirmasi('Hapus tagihan?', `<p>Hapus tagihan <b>${h(t.label)}</b> (TA ${h(t.ta)}) untuk ${h(s.nama_anak)}?</p>`, { ya: 'Hapus', kelas: 'merah' }))) return;
      try { await hapusTagihan(t.tagihan.id); sukses('Tagihan dihapus.'); tampilTab(); }
      catch (err) { gagal(err); }
    }));

    isi.querySelector('#b-tambah-tagihan')?.addEventListener('click', () => {
      const m = modal(`
        <h2>Tambah Tagihan</h2>
        <p class="small muted">Untuk <b>${h(s.nama_anak)}</b>, Tahun Ajaran ${h(taAktif)}. Pilih biaya yang akan ditagihkan:</p>
        <form>
          ${bisaDitambah.map((j) => `<label class="check"><input type="checkbox" name="jb" value="${h(j.kode)}" /> <span>${h(j.nama)} — <b>${rupiah(nominalBiaya(j, s))}</b></span></label>`).join('')}
          <div class="aksi"><button type="button" class="btn polos" data-tutup>Batal</button><button class="btn">Tagihkan</button></div>
        </form>`);
      const f = m.el.querySelector('form');
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const dipilih = [...f.querySelectorAll('[name=jb]:checked')].map((x) => x.value);
        if (!dipilih.length) { gagal('Pilih minimal satu biaya.'); return; }
        denganLoading(f.querySelector('button:not([type=button])'), async () => {
          try {
            for (const kode of dipilih) await buatTagihan(s.id, kode);
            sukses(`${dipilih.length} tagihan ditambahkan.`);
            m.tutup();
            tampilTab();
          } catch (err) { gagal(err); }
        });
      });
    });
  }

  await tampilTab();
}
