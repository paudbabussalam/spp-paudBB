// Aplikasi utama: autentikasi, layout, router (hash)
import { sb, configOK, getProfil, getPengaturan, pesanError, daftarJenisBiaya, daftarTarif, daftarLembaga, daftarKelompok } from './lib/db.js';
import { state, isAdmin } from './lib/state.js';
import { h } from './lib/format.js';
import { logoSrc, terapkanIdentitas, identitasBelumDiisi } from './lib/tema.js';
import { tombolPasang, bannerPasang, aktifkanPasang } from './lib/pasang.js';
import { gagal, loadingHTML } from './lib/ui.js';

const app = document.getElementById('app');

const MENU = [
  { href: '#/', ico: '🏠', label: 'Beranda', mob: true },
  { href: '#/scan', ico: '📷', label: 'Scan Kartu SPP', scan: true },
  { href: '#/siswa', ico: '👧', label: 'Data Siswa', mob: true },
  { href: '#/bayar', ico: '💰', label: 'Pembayaran' },
  { href: '#/kartu', ico: '🪪', label: 'Cetak Kartu SPP' },
  { href: '#/laporan', ico: '📊', label: 'Laporan', mob: true },
  { href: '#/pengaturan', ico: '⚙️', label: 'Pengaturan', mob: true },
];

// pola rute -> modul halaman
const ROUTES = [
  [/^\/$/, () => import('./pages/dashboard.js')],
  [/^\/siswa$/, () => import('./pages/siswa.js')],
  [/^\/siswa\/baru$/, () => import('./pages/siswa-form.js')],
  [/^\/siswa\/([\w-]+)\/edit$/, () => import('./pages/siswa-form.js')],
  [/^\/siswa\/([\w-]+)$/, () => import('./pages/siswa-detail.js')],
  [/^\/bayar$/, () => import('./pages/bayar-cari.js')],
  [/^\/bayar\/([\w-]+)$/, () => import('./pages/bayar.js')],
  [/^\/kwitansi\/(.+)$/, () => import('./pages/kwitansi.js')],
  [/^\/scan$/, () => import('./pages/scan.js')],
  [/^\/kartu$/, () => import('./pages/kartu.js')],
  [/^\/laporan$/, () => import('./pages/laporan.js')],
  [/^\/pengaturan$/, () => import('./pages/pengaturan.js')],
];

let cleanup = null;
let renderId = 0;

function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(qs || '')) };
}

function layoutHTML() {
  const p = state.pengaturan;
  return `
  <div class="layout">
    <header class="topbar">
      <img src="${logoSrc(p)}" alt="" /><b>SPP ${h(p.nama_singkat)}</b>
      <button class="btn kecil oranye" data-keluar>Keluar</button>
    </header>
    <aside class="sidebar">
      <div class="brand"><img src="${logoSrc(p)}" alt="Logo" />
        <div><b>${h(p.nama_singkat)}</b><span>Sistem Pencatatan SPP</span></div></div>
      <nav class="nav">
        ${MENU.map((m) => `<a href="${m.href}" class="${m.scan ? 'scan-link' : ''}" data-nav><span class="ico">${m.ico}</span>${m.label}</a>`).join('')}
      </nav>
      <div class="user-box">
        <div><b>${h(state.profil.nama)}</b></div>
        <div class="muted" style="color:rgba(255,255,255,.75)">${isAdmin() ? 'Admin' : 'Petugas'} · TA ${h(p.tahun_ajaran_aktif)}</div>
        <div class="row" style="gap:.4rem;margin-top:.4rem"><button class="btn kecil oranye" data-keluar>Keluar</button>${tombolPasang('btn kecil polos')}</div>
      </div>
    </aside>
    <main class="main"><div id="banner-db"></div><div id="main"></div></main>
    <nav class="bottom-nav">
      <a href="#/" data-nav><span class="ico">🏠</span>Beranda</a>
      <a href="#/siswa" data-nav><span class="ico">👧</span>Siswa</a>
      <a href="#/scan" class="scan" data-nav><span class="ico">📷</span>Scan</a>
      <a href="#/laporan" data-nav><span class="ico">📊</span>Laporan</a>
      <a href="#/pengaturan" data-nav><span class="ico">⚙️</span>Lainnya</a>
    </nav>
    <a href="#/scan" class="btn oranye besar fab-scan" id="fab-scan">📷 SCAN KARTU SPP</a>
  </div>`;
}

function tandaiMenu(path) {
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const t = a.getAttribute('href').slice(1);
    const aktif = t === '/' ? path === '/' : path === t || path.startsWith(t + '/');
    a.classList.toggle('active', aktif);
  });
  const fab = document.getElementById('fab-scan');
  if (fab) fab.classList.toggle('hidden', path === '/scan');
}

async function router() {
  const id = ++renderId;
  if (typeof cleanup === 'function') { try { cleanup(); } catch { /* */ } }
  cleanup = null;

  if (!state.session) { return tampilLogin(); }
  if (!document.getElementById('main')) {
    app.innerHTML = layoutHTML();
    app.querySelectorAll('[data-keluar]').forEach((b) => b.addEventListener('click', keluar));
    aktifkanPasang(app.querySelector('.sidebar'));
  }
  const { path, query } = parseHash();
  tandaiMenu(path);
  const banner = document.getElementById('banner-db');
  if (banner) banner.innerHTML = (state.dbPerluUpdate
    ? `<div class="alert merah">⚠️ Database belum diperbarui ke versi terbaru. ${isAdmin() ? 'Jalankan ulang seluruh isi <b>supabase/schema.sql</b> di Supabase → SQL Editor, lalu muat ulang halaman.' : 'Hubungi admin.'}</div>` : '')
    + (isAdmin() && identitasBelumDiisi(state.pengaturan) && path !== '/pengaturan'
      ? `<div class="alert">👋 Selamat datang! Sebelum mulai, lengkapi <b>identitas sekolah</b> (nama, alamat, logo, kode sekolah) dan pilih warna tema. <a href="#/pengaturan">Buka Pengaturan →</a></div>` : '')
    + (path === '/' ? bannerPasang() : '');
  if (banner) aktifkanPasang(banner);
  const main = document.getElementById('main');
  main.innerHTML = loadingHTML;
  window.scrollTo(0, 0);

  const rute = ROUTES.find(([re]) => re.test(path));
  if (!rute) { main.innerHTML = '<div class="card empty"><h2>Halaman tidak ditemukan</h2><a href="#/">Kembali ke Beranda</a></div>'; return; }
  const params = path.match(rute[0]).slice(1).map(decodeURIComponent);
  try {
    const mod = await rute[1]();
    if (id !== renderId) return;
    const c = await mod.render(main, params, query);
    if (id !== renderId) { if (typeof c === 'function') c(); return; }
    cleanup = c;
  } catch (e) {
    console.error(e);
    if (id !== renderId) return;
    main.innerHTML = `<div class="card"><div class="alert merah">${h(pesanError(e))}</div><button class="btn" onclick="location.reload()">Muat Ulang</button></div>`;
  }
}

async function tampilLogin() {
  const mod = await import('./pages/login.js');
  mod.render(app);
}

/** Muat daftar jenis biaya & tarif SPP semester ke state (dipakai banyak halaman) */
export async function muatJenisBiaya() {
  try {
    const [jb, tarif] = await Promise.all([daftarJenisBiaya(), daftarTarif()]);
    state.jenisBiaya = jb; state.tarif = tarif; state.dbPerluUpdate = false;
    try { state.lembaga = await daftarLembaga(); } catch (e) { state.lembaga = []; state.dbPerluUpdate = true; }
    try { state.kelompok = await daftarKelompok(); } catch (e) { state.kelompok = null; state.dbPerluUpdate = true; }
  } catch (e) {
    console.warn('Jenis biaya belum tersedia:', e.message);
    state.jenisBiaya = []; state.tarif = []; state.lembaga = []; state.dbPerluUpdate = true;
  }
}

async function muatDataAwal() {
  state.profil = await getProfil(state.session.user.id);
  if (!state.profil) throw new Error('Akun ini belum terdaftar sebagai petugas. Hubungi admin.');
  if (state.profil.aktif === false) throw new Error('Akun ini dinonaktifkan. Hubungi admin.');
  state.pengaturan = await getPengaturan();
  terapkanIdentitas(state.pengaturan);
  await muatJenisBiaya();
  if (!('kode_sekolah' in state.pengaturan)) state.dbPerluUpdate = true; // kolom identitas/tema belum ada
}

async function keluar() {
  state.session = null; state.profil = null;
  await sb.auth.signOut();
  app.innerHTML = '';
  location.hash = '#/';
  tampilLogin();
}

export async function setelahLogin(session) {
  state.session = session;
  try {
    await muatDataAwal();
  } catch (e) {
    await sb.auth.signOut();
    state.session = null;
    throw e;
  }
  app.innerHTML = '';
  router();
}

/** Muat ulang pengaturan & layout (dipakai setelah Pengaturan disimpan) */
export async function segarkanLayout() {
  state.pengaturan = await getPengaturan();
  terapkanIdentitas(state.pengaturan);
  await muatJenisBiaya();
  if (!('kode_sekolah' in state.pengaturan)) state.dbPerluUpdate = true;
  state.profil = await getProfil(state.session.user.id);
  app.innerHTML = '';
  router();
}

async function mulai() {
  if (!configOK) {
    app.innerHTML = `
      <div class="login-wrap"><div class="login-card">
        <img src="${logoSrc()}" alt="" />
        <h1>Konfigurasi Belum Diisi</h1>
        <p class="muted">File <b>config.js</b> belum berisi alamat & kunci Supabase${window.supabase ? '' : ', atau library Supabase gagal dimuat (cek koneksi internet)'}.</p>
        <p class="small">Lihat langkah di <b>README.md</b>: isi GitHub Secrets <code>SUPABASE_URL</code> dan <code>SUPABASE_ANON_KEY</code>, atau salin <code>config.example.js</code> menjadi <code>config.js</code>.</p>
      </div></div>`;
    return;
  }
  window.addEventListener('hashchange', router);
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === 'SIGNED_OUT') {
      // termasuk saat sesi kedaluwarsa / token tidak bisa diperbarui: kembali ke halaman login
      const tadinyaLogin = Boolean(state.session);
      state.session = null; state.profil = null;
      if (tadinyaLogin && document.getElementById('main')) {
        app.innerHTML = '';
        tampilLogin();
        gagal('Sesi berakhir, silakan login ulang.');
      }
    } else if (session) { state.session = session; }
  });
  try {
    const { data } = await sb.auth.getSession();
    if (data.session) await setelahLogin(data.session);
    else tampilLogin();
  } catch (e) {
    gagal(pesanError(e));
    tampilLogin();
  }
}

mulai();
