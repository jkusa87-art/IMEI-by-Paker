/* Działa offline: interfejs od razu w pamięci, a baza TAC i moduł OCR – po pierwszym użyciu. */
const C = 'paker-imei-v1', F = ['./', 'index.html', 'i18n.js', 'core.js', 'app.js', 'style.css', 'paker-theme.js', 'paker-ads.js', 'icon.png', 'icon-anim.webp', 'manifest.webmanifest'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok && /\/(tac|ocr)\/|zxing/.test(u.pathname)) { const cl = r.clone(); caches.open(C).then((c) => c.put(e.request, cl)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
