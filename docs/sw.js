// Keeps the whole app on the phone so it opens with no signal. VERSION and FILES are filled in by build.py.
const VERSION = 'fa3f355017fe', FILES = ["./", "app-85c5b7bc.js", "builder-fc91d596.js", "engine-5abbee87.js", "graph-kingston.json", "graph-tarrytown.json", "graph.json", "icon-192.png", "icon-512.png", "manifest.webmanifest", "map-kingston.json", "map-tarrytown.json", "map.json", "shade-brooklyn.jpg", "shade-kingston.jpg", "shade-tarrytown.jpg", "shim-65543e66.js", "vendor/maplibre-LICENSE.txt", "vendor/maplibre-gl-shared.mjs", "vendor/maplibre-gl-worker.mjs", "vendor/maplibre-gl.css", "vendor/maplibre-gl.mjs"], NAME = 'good-loops-' + VERSION;
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// The copy before this one stays too: an app left open across an update still asks for its own files.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('good-loops-') && n !== NAME).slice(0, -1).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request, { cache: 'no-cache' }).catch(() => caches.open(NAME).then(c => c.match('./', { ignoreSearch: true })))); return; }
  e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || caches.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
