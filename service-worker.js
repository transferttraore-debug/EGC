/* GESTION RH & PAIE — PWA service worker */
const SHELL_CACHE = 'gestion-rh-v58-18-shell-v1';
const PHOTO_CACHE = 'gestion-rh-v58-18-photos-v1';
const SDK_CACHE = 'gestion-rh-v58-18-firebase-sdk-v1';
const SHELL_ASSETS = [
  './', './index.html', './manifest.webmanifest',
  './pwa-icon-192.png',
  './egc-logo.webp', './egc-login-background.webp', './pwa-icon-512.png',
  './pwa-icon-180.png', './pwa-icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(SHELL_ASSETS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL_CACHE, PHOTO_CACHE, SDK_CACHE]);
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('gestion-rh-') && !keep.has(name)).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match('./index.html') || await cache.match('./');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(request, { signal: controller.signal });
    if (response && response.ok) cache.put('./index.html', response.clone());
    return response;
  } catch (error) {
    return cached || Response.error();
  } finally {
    clearTimeout(timeout);
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const network = fetch(request).then(response => {
    if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone());
    return response;
  }).catch(() => cached);
  return cached || network;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return; // Never cache Firestore writes or form submissions.
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (request.mode === 'navigate') {
      event.respondWith(networkFirst(request));
      return;
    }
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      try { return await fetch(request); }
      catch (error) { return cached || Response.error(); }
    })());
    return;
  }

  // Cache Firebase SDK modules after a successful online load so the app shell can reopen offline.
  if (url.hostname === 'www.gstatic.com' && url.pathname.includes('/firebasejs/')) {
    event.respondWith(staleWhileRevalidate(request, SDK_CACHE));
    return;
  }

  // Previously viewed Pexels/Pixabay photos can remain visible offline.
  if (url.hostname === 'images.pexels.com' || url.hostname === 'cdn.pixabay.com') {
    event.respondWith(staleWhileRevalidate(request, PHOTO_CACHE));
  }
});
