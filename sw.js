// Lets Anywave open like an app, even on a weak connection. The newest version is always tried first.
const KEEP = 'anywave-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const box = await caches.open(KEEP), late = AbortSignal.timeout(6000);
    try { const r = await fetch(e.request.mode === 'navigate' ? e.request.url : e.request, { signal: late, cache: 'no-cache' }); if (r.ok) box.put(e.request, r.clone()); return r; }
    catch (x) { const old = await box.match(e.request, { ignoreSearch: true }); if (old) return old; throw x; }
  })());
});
