// Opens Anywave at once, like an app, even on a weak connection. tools/build.sh fills in VERSION and FILES.
// A version is kept as one whole set, so old and new files never mix. What people saved is not here: it lives in the browser's database.
const VERSION = '817407ba9f', FILES = ["index.html", "style.css", "app.webmanifest", "icon.svg", "icon-180.png", "icon-192.png", "data/catalog.json", "data/underground.json", "fonts/anybody.woff2", "fonts/geist.woff2", "app.js", "config.js", "platforms.js", "player.js", "field.js", "worlds.js", "lib/catalog.js", "lib/channels.js", "lib/concerts.js", "lib/everyday.js", "lib/feel.js", "lib/files.js", "lib/genres.js", "lib/google.js", "lib/importer.js", "lib/install.js", "lib/match.js", "lib/mine.js", "lib/moods.js", "lib/music.js", "lib/net.js", "lib/official.js", "lib/packs.js", "lib/radio.js", "lib/sources.js", "lib/store.js", "lib/years.js", "lib/preview.js"], KEEP = `anywave-${VERSION}`;
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const box = await caches.open(KEEP);
  await Promise.all(FILES.map(async (f) => { const r = await fetch(`${f}?v=${VERSION}`, { cache: 'reload' }); if (!r.ok) throw new Error(f); await box.put(new URL(f, self.registration.scope).href, r); }));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('anywave-') && k !== KEEP) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const box = await caches.open(KEEP), home = new URL('index.html', self.registration.scope).href;
    const key = e.request.mode === 'navigate' && (u.href.split(/[?#]/)[0] === self.registration.scope) ? home : u.href.split(/[?#]/)[0];
    const old = await box.match(key); if (old) return old;
    const r = await fetch(e.request); if (r.ok && r.status === 200) box.put(key, r.clone()); return r;
  })());
});
