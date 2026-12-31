// Online only. Never persist room traffic or application assets.
self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("fetch", (event) => {
  const r = event.request;
  if (
    r.method === "GET" &&
    new URL(r.url).origin === location.origin &&
    !new URL(r.url).pathname.startsWith("/room/")
  )
    event.respondWith(fetch(r, { cache: "no-store" }));
});
