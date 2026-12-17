// Service worker for the SOS page and for push notifications.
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

// Push notifications: show the title and body that the server sent.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (error) {
    data = { title: "PrideApp.Site", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "PrideApp.Site";
  const options = {
    body: data.body || "",
    data: { url: data.url || "/" },
  };
  if (data.tag) options.tag = data.tag;
  event.waitUntil(self.registration.showNotification(title, options));
});

// Tapping a notification opens its page, or focuses an open app window.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(
    (event.notification.data && event.notification.data.url) || "/",
    self.location.origin,
  ).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin) {
          return client.focus().then(() => {
            if ("navigate" in client) {
              return client.navigate(target).catch(() => undefined);
            }
            return undefined;
          });
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
