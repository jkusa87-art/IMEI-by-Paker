/* Cache only app-owned paths; never cache identifiers from the URL. */
const C = 'paker-imei-v15', F = ['./', 'index.html', 'i18n.js', 'core.js', 'ocr-engine.js', 'parts-data.js', 'parts-core.js', 'parts-ocr.js', 'parts-ui.js', 'app.js', 'style.css', 'paker-theme.js', 'paker-icon-motion.js', 'paker-settings-sdk.js', 'settings-profile-ui.js', 'settings-profile.css', 'paker-ads.js', 'icon.png', 'icon-anim.webp', 'manifest.webmanifest', 'tac/meta.json', 'tac/models.json', 'paker-kody.js', 'paker-kody2d.js', 'paker-qr-odczyt.js', 'ocr/worker.min.js', 'ocr/tesseract-core-lstm.wasm.js', 'ocr/tesseract-core-simd-lstm.wasm.js', 'ocr/eng.traineddata'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('paker-imei-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), scope = new URL(self.registration.scope);
  if (e.request.method !== 'GET' || u.origin !== scope.origin || !u.pathname.startsWith(scope.pathname)) return;
  if (e.request.mode === 'navigate' && u.search) {
    // Serve the generic app shell; preserve the browser URL for local processing.
    const shell = new URL('index.html', scope).href;
    e.respondWith(fetch(shell, {referrerPolicy:'no-referrer'}).catch(() => caches.open(C).then(c => c.match(shell))));
    return;
  }
  if (u.search) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) {
      const cl = r.clone();
      caches.open(C).then(c => c.put(e.request, cl)).catch(() => {});
    }
    return r;
  }).catch(async () => (await (await caches.open(C)).match(e.request)) || new Response('Unavailable offline', {status:503})));
});

