/* sw.js — cache aset statis agar RTM terbuka instan & tetap tampil saat sinyal lemah.
 * Permintaan ke Google Apps Script TIDAK pernah di-cache di sini (data dikelola api.js). */
const VERSI = 'rtm-v1.0.2';
const ASET = ['./', './index.html', './css/style.css', './js/config.js', './js/api.js', './js/ui.js', './js/app.js', './js/pages.js', './js/portal.js', './js/rdm.js', './js/admin.js', './manifest.json', './icons/icon-192.png', './icons/icon-512.png'];
const CDN = /^https:\/\/(cdnjs\.cloudflare\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;

self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(ASET))); self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSI).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (/script\.google(usercontent)?\.com$/.test(url.hostname)) return; // data selalu dari jaringan
  if (url.origin === location.origin) {
    // Aset sendiri: tampilkan dari cache, perbarui di latar belakang (config.js selalu jaringan dulu)
    if (url.pathname.endsWith('/js/config.js')) { e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(VERSI).then(x => x.put(req, c)); return r; }).catch(() => caches.match(req))); return; }
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(VERSI).then(x => x.put(req, c)); } return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (CDN.test(req.url)) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { const c = r.clone(); caches.open(VERSI).then(x => x.put(req, c)); return r; })));
  }
});
