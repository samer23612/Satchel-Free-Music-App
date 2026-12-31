// Keeps the website itself available with no connection. Songs are stored separately by the app.
const CACHE = 'satchel-shell';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.add('/'))); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/media/') || u.pathname.startsWith('/api/')) return;
  const page = e.request.mode === 'navigate';
  if (page && u.pathname !== '/') return;
  const key = page ? '/' : e.request;
  const load = () => fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
    return r;
  });
  // Pages: newest first. Built files have a new name for each version, so a kept copy is always right.
  e.respondWith(page ? load().catch(() => caches.match('/')) : caches.match(e.request).then((hit) => hit || load()));
});
