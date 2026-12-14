// ============================================================================
// HATKE E-BOOKS — OFFLINE SHELL SERVICE WORKER
// Cache-first for static assets, network-first for pages with cache fallback.
// ============================================================================

const VERSION = 'hatke-v2';
const SHELL = [
  './',
  './index.html',
  './reader.html',
  './manifest.json',
  './styles/tokens.css',
  './styles/base.css',
  './styles/storefront.css',
  './styles/reader.css',
  './styles/extras.css',
  './js/app.js',
  './js/config.js',
  './js/reader.js',
  './js/components/catalog.js',
  './js/components/hero.js',
  './js/components/modals.js',
  './js/components/offers.js',
  './js/components/chatbot.js',
  './js/components/reviews.js',
  './js/data/sample-catalog.js',
  './js/services/store.js',
  './js/services/pricing.js',
  './js/services/prefs.js',
  './js/services/qr.js',
  './js/services/router.js',
  './js/services/supabase-client.js',
  './js/utils/cover-art.js',
  './js/utils/dom.js',
  './assets/hatke-logo.png',
  './assets/favicon-32.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isPage = request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html');

  if (isPage) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy)).catch(() => undefined);
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy)).catch(() => undefined);
        }
        return response;
      });
    })
  );
});
