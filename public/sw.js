// Ligéyalma PWA Service Worker — native installability + Web Push notifications + App Icon Badge
// Uses Cache-First for immutable static icons/bundles to minimize Netlify Web Requests & Bandwidth,
// while NEVER caching /api/* or HTML pages so auth & live data stay 100% real-time.
const CACHE_NAME = "ligeyalma-static-v5";
const PRECACHE_URLS = [
  "/icons/icon-192.png?v=3",
  "/logo-ligeyalma.jpg?v=3",
  "/manifest.webmanifest",
];

function isCacheFirstStaticAsset(url) {
  const p = url.pathname;
  return (
    p.startsWith("/_next/static/") ||
    p.startsWith("/icons/") ||
    p === "/logo-ligeyalma.jpg" ||
    p === "/manifest.webmanifest"
  );
}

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

  // Never intercept API calls, downloads, or cross-origin requests (OSM tiles, etc.)
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/download/")
  ) {
    return;
  }

  // Cache-First for static immutable assets (cuts repeated Netlify CDN requests & bandwidth)
  if (isCacheFirstStaticAsset(url)) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return networkRes;
        });
      })
    );
    return;
  }

  // Network-first for HTML navigations (only falls back to cache when offline)
  event.respondWith(fetch(req).catch(() => caches.match(req)));
});

// Background Web Push handler — works EVEN WHEN THE APP IS CLOSED on Android / Desktop!
self.addEventListener("push", (event) => {
  let payload = {
    title: "Nouveau message sur Ligéyalma",
    body: "Vous avez reçu un nouveau message. Ouvrez l'application pour répondre.",
    url: "/messages",
    unreadCount: 1,
    tag: "ligeyalma-message",
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    (async () => {
      // Update the numeric badge on the home screen / desktop app icon even when closed!
      try {
        if (self.navigator && typeof self.navigator.setAppBadge === "function") {
          const count = Number(payload.unreadCount) || 1;
          await self.navigator.setAppBadge(count);
        }
      } catch {
        // Ignore if OS/browser does not support Badging API
      }

      await self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: "/icons/icon-192.png?v=3",
        badge: "/icons/icon-192.png?v=3",
        tag: payload.tag || "ligeyalma-message",
        renotify: true,
        vibrate: [200, 100, 200],
        data: { url: payload.url || "/messages" },
      });
    })()
  );
});

// Clicking the notification opens Ligéyalma straight onto the sender's conversation!
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification && event.notification.data && event.notification.data.url) || "/messages";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin) && "focus" in client) {
            if ("navigate" in client) {
              return client.navigate(targetUrl).then(() => client.focus());
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
