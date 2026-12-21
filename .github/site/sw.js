// Awesome webOS catalog service worker. build_catalog.py replaces __BUILD__ on every build,
// so a new build gets a fresh app shell while the saved app list keeps working offline.
const BUILD = "__BUILD__";
const SHELL = "shell-" + BUILD;
const DATA = "data-v1";
const ASSETS = ["./", "index.html", "manifest.webmanifest", "favicon.svg", "pwa-192.png", "pwa-512.png", "pwa-maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(Promise.all([
    caches.open(SHELL).then(c => c.addAll(ASSETS)),
    // Save the app list at install time too, so the first offline visit already has it.
    caches.open(DATA).then(c => c.addAll(["apps.json", "official.json", "history.json", "stats.json"])).catch(() => {}),
  ]).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("shell-") && k !== SHELL).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    return (await cache.match(req, { ignoreSearch: true })) || (await caches.match("index.html")) || Response.error();
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(DATA);
  const hit = await cache.match(req);
  const fresh = fetch(req).then(res => {
    if (res.ok || res.type === "opaque") cache.put(req, res.clone());
    return res;
  }).catch(() => hit);
  return hit || fresh;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (req.mode === "navigate") return e.respondWith(networkFirst(req, SHELL));
  if (url.origin === location.origin && /\/(apps|official|history|stats)\.json$/.test(url.pathname)) return e.respondWith(networkFirst(req, DATA));
  if (req.destination === "image" || url.pathname.includes("/apps/")) return e.respondWith(staleWhileRevalidate(req));
  if (url.origin === location.origin) e.respondWith(caches.match(req).then(hit => hit || fetch(req)));
});
