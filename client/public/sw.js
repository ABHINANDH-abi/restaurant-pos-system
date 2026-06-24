/**
 * sw.js — Persian Qureshi Mandi POS Service Worker
 * Caches the app shell for offline launch and fast loading.
 * API calls are always passed through to the network (no caching of live order data).
 */

const CACHE_NAME = "pqm-pos-v1";

// App shell files to cache on install
const APP_SHELL = [
  "/",
  "/index.html",
  "/manifest.json",
  "/logo.jpg",
  "/logo.ico",
];

// ── Install: cache the app shell ──────────────────────────────────────────────
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(APP_SHELL).catch((err) => {
        console.warn("[SW] Failed to cache some shell files:", err);
      });
    })
  );
  self.skipWaiting();
});

// ── Activate: clean up old caches ─────────────────────────────────────────────
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// ── Fetch: network-first for API, cache-first for shell ───────────────────────
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Always fetch API calls (port 5000) from network — never cache live order data
  if (url.port === "5000" || url.pathname.startsWith("/api/")) {
    event.respondWith(fetch(event.request));
    return;
  }

  // Socket.io requests — always network
  if (url.pathname.startsWith("/socket.io")) {
    event.respondWith(fetch(event.request));
    return;
  }

  // For everything else: try network first, fall back to cache
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Cache successful GET responses for the app shell
        if (event.request.method === "GET" && response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
        }
        return response;
      })
      .catch(() => {
        // Network failed — serve from cache
        return caches.match(event.request).then((cached) => {
          if (cached) return cached;
          // If nothing cached, return the root index.html for SPA routing
          return caches.match("/index.html");
        });
      })
  );
});
