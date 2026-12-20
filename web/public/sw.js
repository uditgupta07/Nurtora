// Never put authenticated responses or navigations in shared storage.
const key = "nurtora-public-2";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((c) =>
        c.addAll(["/offline.html", "/mark.svg", "/family.webp", "/birds.webp"]),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches.delete("nurtora-public-1").then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    url.origin !== location.origin ||
    url.pathname.startsWith("/api") ||
    e.request.method !== "GET"
  )
    return;
  if (e.request.mode === "navigate")
    e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
  else if (["/mark.svg", "/family.webp", "/birds.webp"].includes(url.pathname))
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
