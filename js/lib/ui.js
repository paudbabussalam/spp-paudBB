// Komponen UI kecil: toast, modal, konfirmasi, loading
import { h } from './format.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function toast(pesan, jenis = 'info', ms = 3500) {
  const root = document.getElementById('toast-root');
  const el = document.createElement('div');
  el.className = `toast ${jenis}`;
  el.setAttribute('role', 'status');
  el.textContent = pesan;
  root.appendChild(el);
  while (root.children.length > 2) root.firstElementChild.remove();
  setTimeout(() => el.remove(), ms);
}
export const sukses = (p) => toast(p, 'sukses', 3000);
export const gagal = (p) => toast(p instanceof Error ? p.message : String(p), 'gagal', 6000);

/** Modal generik. Mengembalikan { el, tutup } */
export function modal(html, { lebar = false, onClose } = {}) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${lebar ? 'lebar' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(bg);
  const tutup = () => { bg.remove(); document.removeEventListener('keydown', esc); onClose && onClose(); };
  const esc = (e) => { if (e.key === 'Escape') tutup(); };
  document.addEventListener('keydown', esc);
  bg.addEventListener('mousedown', (e) => { if (e.target === bg) tutup(); });
  bg.querySelectorAll('[data-tutup]').forEach((b) => b.addEventListener('click', tutup));
  const first = bg.querySelector('input, select, textarea, button.btn:not(.polos)');
  // jangan rebut fokus jika pengguna sudah mengklik/mengetik di dalam jendela
  if (first) setTimeout(() => { if (!bg.contains(document.activeElement)) first.focus(); }, 30);
  return { el: bg.firstElementChild, tutup };
}

/** Dialog konfirmasi -> Promise<boolean> */
export function konfirmasi(judul, isiHtml, { ya = 'Ya, Lanjutkan', kelas = '' } = {}) {
  return new Promise((resolve) => {
    let hasil = false;
    const m = modal(`
      <h2>${h(judul)}</h2>
      <div>${isiHtml}</div>
      <div class="aksi">
        <button class="btn polos" data-tutup>Batal</button>
        <button class="btn ${kelas}" data-ya>${h(ya)}</button>
      </div>`, { onClose: () => resolve(hasil) });
    m.el.querySelector('[data-ya]').addEventListener('click', () => { hasil = true; m.tutup(); });
  });
}

/** Prompt input teks -> Promise<string|null> */
export function tanya(judul, label, { nilai = '', tipe = 'text', ya = 'Simpan', hint = '' } = {}) {
  return new Promise((resolve) => {
    let hasil = null;
    const m = modal(`
      <h2>${h(judul)}</h2>
      <form>
        <div class="field"><label>${h(label)}</label>
          <input name="v" type="${tipe}" value="${h(nilai)}" required />
          ${hint ? `<div class="hint">${h(hint)}</div>` : ''}
        </div>
        <div class="aksi">
          <button type="button" class="btn polos" data-tutup>Batal</button>
          <button class="btn">${h(ya)}</button>
        </div>
      </form>`, { onClose: () => resolve(hasil) });
    m.el.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      hasil = m.el.querySelector('[name=v]').value;
      m.tutup();
    });
  });
}

export const loadingHTML = '<div class="spinner" aria-label="Memuat"></div>';

/** Jalankan aksi tombol dengan status loading */
export async function denganLoading(btn, fn) {
  const asli = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = 'Memproses…';
  try { return await fn(); }
  finally { btn.disabled = false; btn.innerHTML = asli; }
}

/** Ambil nilai form sebagai objek (string kosong -> null) */
export function dataForm(form) {
  const o = {};
  new FormData(form).forEach((v, k) => { o[k] = typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v; });
  return o;
}

export function bunyiBip() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    o.start(); o.stop(ctx.currentTime + 0.12);
  } catch { /* abaikan */ }
  if (navigator.vibrate) navigator.vibrate(120);
}
