// State global aplikasi
export const state = {
  session: null,
  profil: null,
  pengaturan: null,
};
export const isAdmin = () => state.profil?.peran === 'admin';

export function navigasi(hash) {
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = hash;
}
