const CACHE = 'fitwith-rd-v16';
const ASSETS = [
  '/',
  '/index.html',
  '/css/styles.css',
  '/js/config.js',
  '/js/main.js',
  '/js/constants.js',
  '/js/state.js',
  '/js/firebase.js',
  '/js/ai.js',
  '/js/analytics.js',
  '/js/exports.js',
  '/js/boot.js',
  '/js/views/overview.js',
  '/js/views/nutrition.js',
  '/js/views/gym.js',
  '/js/views/biometrics.js',
  '/js/views/settings.js',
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
  const isFreshAsset = ['script', 'document', 'style'].includes(e.request.destination);
  const req = isFreshAsset
    ? new Request(e.request, { cache: 'no-store' })
    : e.request;
  e.respondWith(
    fetch(req)
      .then((r) => {
        if (r && r.ok) {
          e.waitUntil(caches.open(CACHE).then((ca) => ca.put(e.request, r.clone())));
        }
        return r;
      })
      .catch(() => caches.match(e.request))
  );
});
