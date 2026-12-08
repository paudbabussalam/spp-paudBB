// Service worker sederhana agar aplikasi bisa dipasang (Install) di komputer/HP.
// Strategi: selalu ambil versi terbaru dari internet; salinan tersimpan hanya dipakai bila sedang offline.
// Permintaan ke Supabase & CDN (beda alamat) tidak disentuh.
const CACHE = 'spp-v2';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    // no-cache: selalu cek ke server (murah, pakai ETag) agar pembaruan aplikasi langsung terlihat
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) {
          const salinan = res.clone();
          caches.open(CACHE).then((c) => c.put(req, salinan)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || (req.mode === 'navigate' ? caches.match('./') : Response.error()))),
  );
});
