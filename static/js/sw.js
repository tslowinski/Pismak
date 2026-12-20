const name = "pismak-" + VERSION;
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(name).then((c) => c.addAll(PATHS))),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (/^pismak-[a-f0-9]{64}$/.test(key) && key !== name)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  if (
    event.request.method !== "GET" ||
    new URL(event.request.url).origin !== location.origin
  )
    return;
  event.respondWith(
    caches
      .open(name)
      .then(
        async (c) =>
          (await c.match(event.request, { ignoreSearch: true })) ||
          fetch(event.request),
      ),
  );
});
