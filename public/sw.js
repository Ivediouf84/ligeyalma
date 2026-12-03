// Minimal PWA Service Worker for Ligéyalma (enables native Chrome/Android installation)
// Never caches /api/* or authenticated HTML pages so auth & profile data stay 100% live.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Network-first pass-through (zero stale cache bugs)
});
