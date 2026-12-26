// Keeps the site opening offline. Site files: newest first, saved copy when offline.
const SHELL = 'shell-v1', PHOTOS = 'photos-v1', MAX_PHOTOS = 250;
const FILES = ['./', 'style.css', 'app.js', 'config.js', 'hero.jpg', 'hero-small.jpg', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== PHOTOS).map(k => caches.delete(k)))).then(() => self.clients.claim())));

async function photo(req) {
  const c = await caches.open(PHOTOS), hit = await c.match(req.url);
  if (hit) return hit;
  // Ask with CORS so a failed photo is never saved as if it had worked.
  const res = await fetch(req.url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => fetch(req));
  if (res.ok) {
    c.put(req.url, res.clone()).then(async () => {
      const keys = await c.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_PHOTOS)).map(k => c.delete(k)));
    }).catch(() => {});
  }
  return res;
}
async function fresh(req) {
  const c = await caches.open(SHELL);
  try { const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res; }
  catch (err) { const hit = await c.match(req, { ignoreSearch: true }); if (hit) return hit; throw err; }
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'lh3.googleusercontent.com' && u.pathname.startsWith('/d/')) e.respondWith(photo(e.request));
  else if (u.origin === location.origin || u.hostname.startsWith('fonts.')) e.respondWith(fresh(e.request));
});
