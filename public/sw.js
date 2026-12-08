// Minimal offline shell: network-first for pages, cache-first for static assets.
// App data lives in IndexedDB; POS sales made offline wait in an outbox and sync when back online.
const CACHE = "cutting-v3";
const PRECACHE = ["/", "/login", "/pos", "/bookings", "/customers", "/payments", "/services", "/workers", "/expenses", "/inventory", "/reports", "/settings", "/manifest.webmanifest", "/icons/icon.svg"];
// Cache each route on its own so one failing page does not abort the install.
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => Promise.all(PRECACHE.map((u) => c.add(u).catch(() => {}))))); self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener("fetch", (e) => {
  const req = e.request;
  // Never intercept on a dev server (localhost:3000 etc. running next dev): chunk names are not content-hashed there.
  if (new URL(req.url).pathname.startsWith("/_next/webpack-hmr") || self.location.hostname === "localhost" && self.location.port === "3000") return;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; }).catch(() => caches.match(req).then((r) => r || caches.match("/"))));
    return;
  }
  if (req.url.includes("/_next/static/") || req.url.match(/\.(svg|png|woff2?)$/)) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })));
  }
});
