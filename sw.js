const CACHE = 'fitwith-rd-v4';
const ASSETS = [
  '/',
  '/index.html',
  '/css/styles.css',
  '/js/config.js',
  '/js/main.js',
  '/manifest.json',
  '/icons/icon.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || e.request.url.includes('/api/')) return;
  const req = e.request.destination === 'script' || e.request.destination === 'document'
    ? new Request(e.request, { cache: 'no-store' })
    : e.request;
  e.respondWith(
    fetch(req)
      .then((r) => {
        if (r && r.ok) {
          const clone = r.clone();
          caches.open(CACHE).then((ca) => ca.put(e.request, clone));
        }
        return r;
      })
      .catch(() => caches.match(e.request))
  );
});
