/* sw.js — PWA RTM: buka instan, tetap tampil saat sinyal lemah/luring.
 * - Halaman (navigasi): jaringan dulu (maks 4 dtk), cadangan dari cache. Respons hasil alihan (mis. Cloudflare
 *   /index.html → /) dibersihkan dulu: browser menolak respons "redirected" untuk navigasi → PWA gagal terbuka.
 * - Aset sendiri: cache dulu + perbarui di latar. config.js: jaringan dulu.
 * - Permintaan ke Google Apps Script TIDAK pernah disentuh (data dikelola api.js). */
const VERSI = 'rtm-v1.0.4';
const HALAMAN = './';
const ASET = ['./', './css/style.css', './js/config.js', './js/api.js', './js/ui.js', './js/app.js', './js/pages.js', './js/portal.js', './js/rdm.js', './js/admin.js', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

/** Salinan respons tanpa tanda "redirected" agar aman dipakai untuk navigasi. */
function bersih(r) {
  if (!r || !r.redirected) return Promise.resolve(r);
  return r.blob().then(b => new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers }));
}
function simpan(key, r) {
  if (!r || !r.ok || r.type === 'opaqueredirect') return Promise.resolve(r);
  return bersih(r).then(x => caches.open(VERSI).then(c => c.put(key, x.clone())).then(() => x));
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSI).then(c => Promise.all(ASET.map(u =>
    fetch(new Request(u, { cache: 'reload' })).then(r => r.ok ? bersih(r).then(x => c.put(u, x)) : null).catch(() => null)
  ))));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSI).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (/(^|\.)script\.google(usercontent)?\.com$/.test(url.hostname)) return; // data selalu langsung ke server

  if (req.mode === 'navigate' && url.origin === location.origin) {
    e.respondWith((async () => {
      const cache = await caches.open(VERSI);
      const net = fetch(req).then(r => bersih(r)).then(r => { if (r.ok) cache.put(HALAMAN, r.clone()); return r; });
      const batas = new Promise(res => setTimeout(res, 4000));
      try {
        const r = await Promise.race([net, batas.then(() => cache.match(HALAMAN))]);
        if (r) return r;
        return await net;
      } catch (x) {
        const c = await cache.match(HALAMAN);
        return c || new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RTM luring</title><body style="font-family:system-ui;padding:32px;text-align:center"><h2>Tidak ada koneksi</h2><p>Sambungkan internet lalu buka ulang RTM.</p><button onclick="location.reload()">Coba lagi</button>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      }
    })());
    return;
  }

  if (url.origin === location.origin) {
    const key = url.pathname.endsWith('/') ? HALAMAN : url.origin + url.pathname; // abaikan ?v=
    if (url.pathname.endsWith('/js/config.js')) { e.respondWith(fetch(req).then(r => simpan(key, r)).catch(() => caches.match(key))); return; }
    e.respondWith(caches.match(key).then(hit => {
      const net = fetch(req).then(r => simpan(key, r));
      if (hit) { e.waitUntil(net.catch(() => { })); return hit; }
      return net;
    }));
    return;
  }

  if (CDN.test(req.url)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === 'opaque') { const c = r.clone(); caches.open(VERSI).then(x => x.put(req, c)); } return r; })));
  }
});
