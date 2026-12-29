// Offline shell. Pages are network-first (so a deploy shows up), assets are cache-first (they are hashed).
// /api/* is never cached: sign-in and sync must always reach the server or fail honestly.
const CACHE = 'workstep-shell-v1'
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/favicon.svg']
const FILES = [] // every script, style and font; the build fills this in

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll([...SHELL, ...FILES])).then(() => self.skipWaiting())) })
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return
  const put = (res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)) } return res }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('/', copy)) } return res }).catch(() => caches.match('/')))
    return
  }
  // ignoreVary: what was kept at install was asked for with other headers than a module script sends.
  e.respondWith(caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req).then(put)))
})
