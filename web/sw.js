// Keeps the whole app on the phone so it opens with no signal. VERSION and FILES are filled in by build.py.
const VERSION = '__VERSION__', FILES = __FILES__, NAME = 'good-loops-' + VERSION;
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
// The copy before this one stays too: an app left open across an update still asks for its own files.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('good-loops-') && n !== NAME).slice(0, -1).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request, { cache: 'no-cache' }).catch(() => caches.open(NAME).then(c => c.match('./', { ignoreSearch: true })))); return; }
  e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || caches.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
