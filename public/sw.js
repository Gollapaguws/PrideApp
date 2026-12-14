// Service worker for the SOS page.
// It keeps one copy of /sos and the files that page needs, so the page still
// opens when the phone has no data. Everything else is network only.
const CACHE = "wp-sos-v1";
const OFFLINE_PAGES = ["/sos"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(OFFLINE_PAGES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // The SOS page: try the network, fall back to the stored copy.
  if (request.mode === "navigate" && url.pathname === "/sos") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put("/sos", copy));
          return response;
        })
        .catch(() => caches.match("/sos").then((cached) => cached || caches.match(request))),
    );
    return;
  }

  // Scripts, styles and fonts: serve the stored copy first, then fill the cache.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
  }
});
