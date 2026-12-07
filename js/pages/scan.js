import { cariSiswaToken, cariSiswaNIS } from '../lib/db.js';
import { libScanner } from '../lib/libs.js';
import { kodeSekolah } from '../lib/state.js';
import { h } from '../lib/format.js';
import { gagal, bunyiBip, toast } from '../lib/ui.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KAMERA_BELAKANG = /back|rear|belakang|environment|utama|world/i;
const KAMERA_VIRTUAL = /virtual|obs|manycam|snap camera|xsplit|droidcam|iriun|camo/i;
const KEY_KAMERA = 'scan-kamera';
const KEY_MIRROR = 'scan-mirror';
const KEY_PUTAR = 'scan-putar:'; // + id kamera; beberapa webcam laptop memberi gambar terbalik

/** Isi QR kartu: "B:<qr_token>" (juga menerima "BBS:<token>" atau token saja) */
export function parseIsiQR(teks) {
  const t = String(teks || '').trim();
  const m = t.match(/^(?:BBS|B):(.+)$/i);
  if (m && UUID.test(m[1].trim())) return { token: m[1].trim().toLowerCase() };
  if (UUID.test(t)) return { token: t.toLowerCase() };
  return { nis: t };
}

const simpan = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };
const baca = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

export async function render(el) {
  let scanner = null;
  let Html5Qrcode = null;
  let sibuk = false;
  let aktif = true;
  let kamera = [];
  let kameraId = baca(KEY_KAMERA);
  // null = otomatis (mirror untuk kamera depan/webcam, tidak untuk kamera belakang)
  let mirror = baca(KEY_MIRROR);

  el.innerHTML = `
  <div class="page-head"><div><h1>📷 Scan Kartu SPP</h1><p class="muted">Arahkan kamera ke QR code di kartu SPP anak.</p></div></div>
  <div class="card center">
    <div class="row mb" style="justify-content:center">
      <label for="pilih-kamera" style="margin:0">Kamera</label>
      <select id="pilih-kamera" style="width:auto;max-width:100%;min-width:220px" disabled><option>Mencari kamera…</option></select>
      <button class="btn polos" id="b-mirror" type="button" aria-pressed="false" title="Balik gambar kiri-kanan">↔️ Mirror: <span>Mati</span></button>
      <button class="btn polos" id="b-putar" type="button" aria-pressed="false" title="Putar gambar 180° (untuk kamera yang terbalik)">🔃 Putar 180°: <span>Mati</span></button>
    </div>
    <div id="qr-reader"></div>
    <p id="status" class="muted mt">Menyalakan kamera…</p>
    <div class="row" style="justify-content:center">
      <button class="btn polos hidden" id="b-ulang">🔄 Coba Nyalakan Kamera Lagi</button>
    </div>
    <p class="small muted">Jika gambar kamera hanya berwarna polos/gelap, pilih kamera lain atau buka penutup kamera.</p>
  </div>
  <div class="card mt">
    <h2>Tidak bisa scan?</h2>
    <p class="small muted">Ketik NIS yang tertera di kartu, lalu tekan Cari.</p>
    <form id="f-nis" class="row">
      <input name="nis" class="grow" placeholder="mis. ${kodeSekolah()}-2026-001" required autocapitalize="characters" style="min-width:180px" />
      <button class="btn">Cari</button>
    </form>
    <p class="small mt"><a href="#/bayar">atau cari berdasarkan nama →</a></p>
  </div>`;
  const status = el.querySelector('#status');
  const bUlang = el.querySelector('#b-ulang');
  const sel = el.querySelector('#pilih-kamera');
  const bMirror = el.querySelector('#b-mirror');
  const bPutar = el.querySelector('#b-putar');
  const putarAktif = () => baca(KEY_PUTAR + kameraId) === '1';
  function terapkanPutar() {
    const on = Boolean(kameraId) && putarAktif();
    reader.classList.toggle('putar', on);
    bPutar.setAttribute('aria-pressed', on);
    bPutar.querySelector('span').textContent = on ? 'Nyala' : 'Mati';
    bPutar.classList.toggle('oranye', on);
    bPutar.classList.toggle('polos', !on);
  }
  const reader = el.querySelector('#qr-reader');

  const labelKamera = () => kamera.find((k) => k.id === kameraId)?.label || '';
  const mirrorAktif = () => (mirror === null ? !KAMERA_BELAKANG.test(labelKamera()) && kamera.length > 0 : mirror === '1');
  function terapkanMirror() {
    const on = mirrorAktif();
    reader.classList.toggle('mirror', on);
    bMirror.setAttribute('aria-pressed', on);
    bMirror.querySelector('span').textContent = on ? 'Nyala' : 'Mati';
    bMirror.classList.toggle('oranye', on);
    bMirror.classList.toggle('polos', !on);
  }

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

  function pesanKamera(e) {
    const m = String(e?.message || e?.name || e);
    if (/NotAllowed|Permission/i.test(m)) return 'Izin kamera ditolak. Klik ikon kamera/gembok di kolom alamat browser, izinkan kamera, lalu coba lagi.';
    if (/NotFound|Requested device not found|no camera/i.test(m)) return 'Kamera tidak ditemukan di perangkat ini.';
    if (/NotReadable|in use|Could not start/i.test(m)) return 'Kamera sedang dipakai aplikasi lain (mis. Zoom/WhatsApp). Tutup aplikasi itu atau pilih kamera lain.';
    return 'Kamera tidak bisa dinyalakan: ' + m;
  }

  /** Ambil daftar kamera dan isi menu pilihan */
  async function muatDaftarKamera() {
    try {
      kamera = (await Html5Qrcode.getCameras()) || [];
    } catch (e) {
      kamera = [];
      throw e;
    }
    if (!kamera.length) throw new Error('NotFound');
    if (!kamera.some((k) => k.id === kameraId)) {
      // default: kamera belakang (HP); selain itu kamera asli pertama, hindari kamera virtual (OBS, dll.)
      const asli = kamera.filter((k) => !KAMERA_VIRTUAL.test(k.label));
      kameraId = (kamera.find((k) => KAMERA_BELAKANG.test(k.label)) || asli[0] || kamera[0]).id;
    }
    sel.innerHTML = kamera.map((k, i) => `<option value="${h(k.id)}">${h(k.label || 'Kamera ' + (i + 1))}</option>`).join('');
    sel.value = kameraId;
    sel.disabled = kamera.length < 2;
  }

  async function nyalakan() {
    bUlang.classList.add('hidden');
    status.textContent = 'Menyalakan kamera…';
    if (!window.isSecureContext) {
      status.innerHTML = '<span style="color:var(--merah)">Kamera hanya bisa dipakai di alamat <b>https://</b>. Buka aplikasi lewat GitHub Pages.</span>';
      return;
    }
    try {
      Html5Qrcode = Html5Qrcode || await libScanner();
      if (!aktif) return;
      if (!kamera.length) await muatDaftarKamera();
      if (!aktif) return;
      await berhenti();
      scanner = new Html5Qrcode('qr-reader');
      await scanner.start(
        kameraId,
        { fps: 10, qrbox: (w, hh) => { const s = Math.floor(Math.min(w, hh) * 0.7); return { width: s, height: s }; }, aspectRatio: 1 },
        (teks) => proses(teks),
        () => {},
      );
      if (!aktif) { await berhenti(); return; }
      terapkanMirror();
      terapkanPutar();
      status.textContent = 'Arahkan kamera ke QR code kartu SPP.';
    } catch (e) {
      status.innerHTML = `<span style="color:var(--merah)">${h(pesanKamera(e))}</span>`;
      bUlang.classList.remove('hidden');
      await berhenti();
    }
  }

  sel.addEventListener('change', async () => {
    kameraId = sel.value;
    simpan(KEY_KAMERA, kameraId);
    sel.disabled = true;
    await nyalakan();
    sel.disabled = kamera.length < 2;
  });
  bPutar.addEventListener('click', () => {
    if (!kameraId) return;
    simpan(KEY_PUTAR + kameraId, putarAktif() ? '0' : '1'); // disimpan per kamera
    terapkanPutar();
  });
  bMirror.addEventListener('click', () => {
    mirror = mirrorAktif() ? '0' : '1';
    simpan(KEY_MIRROR, mirror);
    terapkanMirror();
  });
  bUlang.addEventListener('click', () => { kamera = []; nyalakan(); });
  el.querySelector('#f-nis').addEventListener('submit', (e) => {
    e.preventDefault();
    sibuk = false;
    proses(e.target.nis.value);
  });

  terapkanMirror();
  nyalakan();
  return () => { aktif = false; berhenti(); };
}
