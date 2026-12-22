// Keeps the app opening without a connection: newest version when online, saved copy when not.
const NAME = 'fourth-wall';
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(['./', 'art.js', 'prompts.js', 'wiki.js', 'device.js', 'app.js', 'fonts/fonts.css', 'manifest.webmanifest'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const { request: q } = e; if (q.method !== 'GET' || new URL(q.url).origin !== location.origin) return;   // wikis and the AI are never cached
  e.respondWith(fetch(q, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(NAME).then(c => c.put(q, copy)); } return r; }).catch(() => caches.match(q)));
});
