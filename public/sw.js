/* Arbi Hospital service worker.
 * - Caches only this website's own pages, styles, scripts and images, so the app opens quickly and offline.
 * - Network first: when online, patients always get the newest version of the site.
 * - Never caches or replays form data: non-GET requests and other websites (e.g. the Google booking
 *   endpoint, WhatsApp, maps, fonts) are not touched at all.
 * Bump VERSION when you want to clear old caches immediately.
 */
const VERSION = 'arbi-v1';
const CORE = [
  './', 'styles.css', 'app.js', 'manifest.webmanifest',
  'images/logo-160.png', 'images/hospital.webp', 'images/icons/icon-192.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return; // booking submissions go straight to the network
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never cache third-party responses
  if (url.search && request.mode !== 'navigate') return; // skip query-string requests except page loads

  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const response = await fetch(request, { cache: 'no-cache' });
      if (response.ok && response.type === 'basic') {
        // Page loads are stored under one key so query strings (e.g. ?source=app) never pile up.
        cache.put(request.mode === 'navigate' ? './' : request, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await cache.match(request.mode === 'navigate' ? './' : request);
      if (cached) return cached;
      throw error;
    }
  })());
});
