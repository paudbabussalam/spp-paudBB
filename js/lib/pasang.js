// Pasang aplikasi (Install) di komputer/HP: tombol & petunjuk.
// Event beforeinstallprompt ditangkap sedini mungkin di index.html (window.__promptPasang).
import { modal } from './ui.js';

const KUNCI_TUTUP = 'spp-pasang-ditutup';

export const sudahTerpasang = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

const diIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);

/** Bisa ditawarkan: Chrome/Edge memberi prompt, atau iPhone/iPad Safari (petunjuk manual) */
export const bisaDipasang = () => !sudahTerpasang() && (Boolean(window.__promptPasang) || diIOS());

export async function pasang() {
  const ev = window.__promptPasang;
  if (ev) {
    ev.prompt();
    try { await ev.userChoice; } catch { /* abaikan */ }
    window.__promptPasang = null;
    document.dispatchEvent(new Event('pasang-berubah'));
    return;
  }
  modal(`<h2>📲 Pasang Aplikasi</h2>
    ${diIOS()
    ? '<ol class="small"><li>Tekan tombol <b>Bagikan</b> (kotak dengan panah ke atas) di Safari.</li><li>Pilih <b>Tambah ke Layar Utama</b> (Add to Home Screen).</li><li>Tekan <b>Tambah</b>.</li></ol>'
    : `<p class="small">Di <b>Chrome</b> atau <b>Edge</b> komputer:</p>
       <ol class="small"><li>Klik ikon <b>Pasang</b> (layar dengan panah ke bawah) di ujung kanan kolom alamat, <i>atau</i></li>
       <li>Klik menu titik tiga <b>⋮</b> → <b>Transmisikan, simpan, dan bagikan</b> → <b>Instal halaman sebagai aplikasi…</b> (di Edge: <b>Aplikasi → Instal situs ini sebagai aplikasi</b>).</li></ol>
       <p class="small">Di <b>HP Android</b>: menu <b>⋮</b> → <b>Tambahkan ke layar utama</b> / <b>Instal aplikasi</b>.</p>`}
    <div class="aksi"><button class="btn" data-tutup>Mengerti</button></div>`);
}

/** Tombol kecil "Pasang Aplikasi" (disembunyikan bila tidak relevan) */
export function tombolPasang(kelas = 'btn kecil garis') {
  return `<button type="button" class="${kelas}" data-pasang ${bisaDipasang() ? '' : 'hidden'}>📲 Pasang Aplikasi</button>`;
}

function tutupDitandai() { try { return localStorage.getItem(KUNCI_TUTUP) === '1'; } catch { return false; } }

/** Tampilkan/sembunyikan semua tombol & banner pasang di halaman */
export function segarkanPasang() {
  const tampil = bisaDipasang();
  document.querySelectorAll('[data-pasang]').forEach((b) => { b.hidden = !tampil; });
  document.querySelectorAll('[data-banner-pasang]').forEach((b) => { b.hidden = !tampil || tutupDitandai(); });
}
document.addEventListener('pasang-berubah', segarkanPasang);

/** Pasang perilaku tombol [data-pasang] & banner dalam elemen root */
export function aktifkanPasang(root = document) {
  root.querySelectorAll('[data-pasang]').forEach((b) => b.addEventListener('click', pasang));
  root.querySelectorAll('[data-tutup-pasang]').forEach((b) => b.addEventListener('click', () => {
    try { localStorage.setItem(KUNCI_TUTUP, '1'); } catch { /* */ }
    segarkanPasang();
  }));
  segarkanPasang();
}

/** Banner ajakan memasang (sekali tutup tidak muncul lagi di perangkat ini) */
export function bannerPasang() {
  return `<div class="alert biru row between" data-banner-pasang hidden style="gap:.6rem">
    <span>💻 <b>Pasang aplikasi ini</b> di komputer atau HP agar bisa dibuka langsung dari desktop/layar utama, seperti aplikasi biasa.</span>
    <span class="row" style="gap:.4rem"><button type="button" class="btn kecil" data-pasang>📲 Pasang</button><button type="button" class="btn kecil polos" data-tutup-pasang>Nanti saja</button></span>
  </div>`;
}
