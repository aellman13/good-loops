// Keeps the whole app on the phone so it opens with no signal. VERSION and FILES are filled in by build.py.
const VERSION = 'f105cacae911', FILES = ["./", "app.js", "builder.js", "engine.js", "graph-kingston.json", "graph-tarrytown.json", "graph.json", "icon-192.png", "icon-512.png", "manifest.webmanifest", "map-kingston.json", "map-tarrytown.json", "map.json", "shade-brooklyn.jpg", "shade-kingston.jpg", "shade-tarrytown.jpg", "shim.js", "vendor/maplibre-LICENSE.txt", "vendor/maplibre-gl-shared.mjs", "vendor/maplibre-gl-worker.mjs", "vendor/maplibre-gl.css", "vendor/maplibre-gl.mjs"], NAME = 'good-loops-' + VERSION;
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('good-loops-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match('./', { ignoreSearch: true }))); return; }
  e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
