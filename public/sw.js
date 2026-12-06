// Ligéyalma PWA Service Worker — enables real native installation on Android & Desktop (Chrome/Edge)
// Never caches /api/* or authenticated HTML pages so auth & profile data stay 100% live.
const CACHE_NAME = "ligeyalma-static-v3";
const PRECACHE_URLS = ["/icons/icon-192.png?v=3", "/icons/icon-512.png?v=3", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never intercept API calls or cross-origin requests (OSM tiles, etc.)
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) {
    return;
  }

  // Real network-first handler satisfying Chrome/Android PWA installability criteria
  event.respondWith(
    fetch(req).catch(() => caches.match(req))
  );
});
