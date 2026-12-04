import { sb, pesanError } from '../lib/db.js';
import { setelahLogin } from '../app.js';
import { gagal } from '../lib/ui.js';

export function render(app) {
  app.innerHTML = `
  <div class="login-wrap">
    <div class="login-card">
      <img src="assets/logo.png" alt="Logo PAUD Babussalam" />
      <h1>PAUD BABUSSALAM</h1>
      <div class="muted">Sistem Pencatatan SPP · Dusun Mangsit</div>
      <form id="f-login" autocomplete="on">
        <div class="field"><label for="email">Email</label>
          <input id="email" name="email" type="email" required autocomplete="username" placeholder="nama@email.com" /></div>
        <div class="field"><label for="pass">Kata Sandi</label>
          <input id="pass" name="pass" type="password" required autocomplete="current-password" /></div>
        <button class="btn besar penuh" type="submit">Masuk</button>
        <p class="hint center mt">Belum punya akun atau lupa kata sandi? Hubungi admin sekolah.</p>
      </form>
    </div>
  </div>`;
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
