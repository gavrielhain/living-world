// Service worker: one complete, self-consistent copy of the app per build.
const BUILD = '__BUILD__';
const CACHE = 'lw-' + BUILD;
const FILES = __FILES__;
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // 'reload' skips the browser's own cache, so old files can never sneak in
    await Promise.all(FILES.map(async (f) => {
      const r = await fetch(f, { cache: 'reload' });
      if (!r.ok) throw new Error('missing ' + f);
      await c.put(f, r);
    }));
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('lw-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  if (u.pathname.endsWith('/version.json') || u.pathname.endsWith('/sw.js')) return;
  if (u.searchParams.has('fresh')) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = e.request.mode === 'navigate' ? await c.match('./index.html') : await c.match(u.origin + u.pathname);
    return hit || fetch(e.request);
  })());
});
