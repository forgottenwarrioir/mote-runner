const CACHE_VERSION = 'mote-runner-v4';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon.svg',
  './assets-manifest.json',
  './src/main.js',
  './vendor/three.module.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    // Precache app shell (best effort)
    await Promise.allSettled(APP_SHELL.map((u) => cache.add(u).catch(() => null)));
    // Precache full asset list in the background (best effort, limited concurrency)
    try {
      const res = await fetch('./assets-manifest.json');
      const data = await res.json();
      const files = data.files || [];
      const concurrency = 4;
      let i = 0;
      async function worker() {
        while (i < files.length) {
          const url = files[i++];
          try {
            const r = await fetch(url);
            if (r.ok) await cache.put(url, r.clone());
          } catch (e) { /* ignore individual failures */ }
        }
      }
      await Promise.all(Array.from({ length: concurrency }, worker));
    } catch (e) { /* manifest missing; runtime caching still works */ }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Only handle same-origin
  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first with offline fallback to index.html
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        const cache = await caches.open(CACHE_VERSION);
        cache.put(req, res.clone());
        return res;
      } catch (e) {
        const cached = await caches.match(req);
        if (cached) return cached;
        const fallback = await caches.match('./index.html');
        if (fallback) return fallback;
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      }
    })());
    return;
  }

  // Assets: cache-first, then network, store in cache
  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    try {
      const res = await fetch(req);
      if (res.ok) {
        const cache = await caches.open(CACHE_VERSION);
        cache.put(req, res.clone());
      }
      return res;
    } catch (e) {
      return new Response('Offline', { status: 503, statusText: 'Offline' });
    }
  })());
});

// Allow page to trigger skipWaiting
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});