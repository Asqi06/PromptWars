const CACHE_NAME = 'saanssaathi-pwa-v1';
const APP_SHELL = [
  '/',
  '/dashboard',
  '/planner',
  '/room-doctor',
  '/swaps',
  '/emergency',
  '/circles',
  '/school',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL).catch(() => undefined)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches
          .open(CACHE_NAME)
          .then((cache) => cache.put(event.request, clone))
          .catch(() => {});
        return response;
      })
      .catch(() => caches.match(event.request).then((r) => r || caches.match('/'))),
  );
});
