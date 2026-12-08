import { sb, pesanError } from '../lib/db.js';
import { setelahLogin } from '../app.js';
import { gagal } from '../lib/ui.js';
import { h } from '../lib/format.js';
import { tombolPasang, aktifkanPasang } from '../lib/pasang.js';
import { bacaCache, logoSrc, identitasPublik, LOGO_BAWAAN } from '../lib/tema.js';

export function render(app) {
  const c = bacaCache();
  app.innerHTML = `
  <div class="login-wrap">
    <div class="login-card">
      <img src="${logoSrc(null)}" alt="Logo sekolah" id="lg-logo" />
      <h1 id="lg-nama">${h(c?.nama_singkat || 'Aplikasi SPP')}</h1>
      <div class="muted">Sistem Pencatatan SPP</div>
      <form id="f-login" autocomplete="on">
        <div class="field"><label for="email">Email</label>
          <input id="email" name="email" type="email" required autocomplete="username" placeholder="nama@email.com" /></div>
        <div class="field"><label for="pass">Kata Sandi</label>
          <input id="pass" name="pass" type="password" required autocomplete="current-password" /></div>
        <button class="btn besar penuh" type="submit">Masuk</button>
        <p class="hint center mt">Belum punya akun atau lupa kata sandi? Hubungi admin sekolah.</p>
      </form>
      <div class="center mt">${tombolPasang()}</div>
    </div>
  </div>`;
  aktifkanPasang(app);
  // perbarui nama, logo & warna dari database (tanpa menunggu)
  identitasPublik(sb).then((d) => {
    if (!d || !app.querySelector('#lg-nama')) return;
    if (d.nama_singkat && d.nama_singkat !== 'NAMA SEKOLAH') app.querySelector('#lg-nama').textContent = d.nama_singkat;
    app.querySelector('#lg-logo').src = d.logo || LOGO_BAWAAN;
  });
  const f = app.querySelector('#f-login');
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = f.querySelector('button');
    btn.disabled = true; btn.textContent = 'Memeriksa…';
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.pass.value });
      if (error) throw error;
      await setelahLogin(data.session);
    } catch (err) {
      gagal(pesanError(err));
      btn.disabled = false; btn.textContent = 'Masuk';
    }
  });
}
