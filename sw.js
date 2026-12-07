/* Bass Trainer + BassSheet Studio — Network-First Offline Service Worker */
const CACHE_NAME = 'bass-trainer-v5';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=5',
  './app.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './pdf-studio/',
  './pdf-studio/index.html',
  './pdf-studio/styles.css?v=4',
  './pdf-studio/app.js',
  './pdf-studio/manifest.webmanifest',
  './pdf-studio/icon-192.png',
  './pdf-studio/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
