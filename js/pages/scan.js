import { cariSiswaToken, cariSiswaNIS } from '../lib/db.js';
import { libScanner } from '../lib/libs.js';
import { h } from '../lib/format.js';
import { gagal, bunyiBip, toast } from '../lib/ui.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Isi QR kartu: "B:<qr_token>" (juga menerima "BBS:<token>" atau token saja) */
export function parseIsiQR(teks) {
  const t = String(teks || '').trim();
  const m = t.match(/^(?:BBS|B):(.+)$/i);
  if (m && UUID.test(m[1].trim())) return { token: m[1].trim().toLowerCase() };
  if (UUID.test(t)) return { token: t.toLowerCase() };
  return { nis: t };
}

export async function render(el) {
  let scanner = null;
  let sibuk = false;
  let aktif = true;

  el.innerHTML = `
  <div class="page-head"><div><h1>📷 Scan Kartu SPP</h1><p class="muted">Arahkan kamera ke QR code di kartu SPP anak.</p></div></div>
  <div class="card center">
    <div id="qr-reader"></div>
    <p id="status" class="muted mt">Menyalakan kamera…</p>
    <div class="row" style="justify-content:center">
      <button class="btn polos hidden" id="b-ulang">🔄 Coba Nyalakan Kamera Lagi</button>
    </div>
  </div>
  <div class="card mt">
    <h2>Tidak bisa scan?</h2>
    <p class="small muted">Ketik NIS yang tertera di kartu, lalu tekan Cari.</p>
    <form id="f-nis" class="row">
      <input name="nis" class="grow" placeholder="mis. BBS-2026-001" required autocapitalize="characters" style="min-width:180px" />
      <button class="btn">Cari</button>
    </form>
    <p class="small mt"><a href="#/bayar">atau cari berdasarkan nama →</a></p>
  </div>`;
  const status = el.querySelector('#status');
  const bUlang = el.querySelector('#b-ulang');

  async function proses(teks) {
    if (sibuk) return;
    sibuk = true;
    bunyiBip();
    status.innerHTML = 'Mencari data siswa…';
    try {
      const q = parseIsiQR(teks);
      const s = q.token ? await cariSiswaToken(q.token) : await cariSiswaNIS(q.nis);
      if (!s) {
        gagal(q.token ? 'QR tidak dikenal. Kartu mungkin sudah diganti (kartu lama).' : `Siswa dengan NIS "${q.nis}" tidak ditemukan.`);
        status.textContent = 'Arahkan kamera ke QR code kartu SPP.';
        setTimeout(() => { sibuk = false; }, 1500);
        return;
      }
      toast(`✔ ${s.nama_anak}`, 'sukses', 2000);
      await berhenti();
      location.hash = '#/bayar/' + s.id;
    } catch (e) {
      gagal(e);
      sibuk = false;
    }
  }

  async function berhenti() {
    if (scanner) {
      try { if (scanner.isScanning) await scanner.stop(); scanner.clear(); } catch { /* */ }
      scanner = null;
    }
  }

  async function nyalakan() {
    bUlang.classList.add('hidden');
    status.textContent = 'Menyalakan kamera…';
    if (!window.isSecureContext) {
      status.innerHTML = '<span style="color:var(--merah)">Kamera hanya bisa dipakai di alamat <b>https://</b>. Buka aplikasi lewat GitHub Pages.</span>';
      return;
    }
    try {
      const Html5Qrcode = await libScanner();
      if (!aktif) return;
      scanner = new Html5Qrcode('qr-reader');
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: (w, hh) => { const s = Math.floor(Math.min(w, hh) * 0.7); return { width: s, height: s }; }, aspectRatio: 1 },
        (teks) => proses(teks),
        () => {},
      );
      if (!aktif) { await berhenti(); return; }
      status.textContent = 'Arahkan kamera ke QR code kartu SPP.';
    } catch (e) {
      const m = String(e?.message || e);
      let pesan = 'Kamera tidak bisa dinyalakan: ' + m;
      if (/NotAllowed|Permission/i.test(m)) pesan = 'Izin kamera ditolak. Izinkan akses kamera di pengaturan browser, lalu coba lagi.';
      else if (/NotFound|Requested device not found/i.test(m)) pesan = 'Kamera tidak ditemukan di perangkat ini.';
      else if (/NotReadable|in use/i.test(m)) pesan = 'Kamera sedang dipakai aplikasi lain.';
      status.innerHTML = `<span style="color:var(--merah)">${h(pesan)}</span>`;
      bUlang.classList.remove('hidden');
      await berhenti();
    }
  }

  bUlang.addEventListener('click', nyalakan);
  el.querySelector('#f-nis').addEventListener('submit', (e) => {
    e.preventDefault();
    sibuk = false;
    proses(e.target.nis.value);
  });

  nyalakan();
  return () => { aktif = false; berhenti(); };
}
