// 한 번 열어 두면 인터넷이 없어도 보이게 한다. 인터넷이 되면 항상 새 내용을 먼저 받는다.
importScripts("photos.js");
const CACHE = "china-trip-v14";
const FILES = ["./", "index.html", "guide.html", "style.css", "data.js", "routes.js", "map.js", "app.js",
  "img/family1.jpg", "img/family2.jpg", "img/family3.jpg", "img/greatwall.jpg", "img/suzhou-night.jpg", "img/shanghai.jpg",
  ...["1226-0", "1226-1", "1227-0", "1228-0", "1229-0", "1229-1", "1230-0", "1231-0", "0101-0", "0102-0"].map((id) => `map/${id}.json`),
  "photos.js", ...Object.keys(PHOTOS).map((key) => `img/p/${key}.jpg`)];
const TIMEOUT_MS = 4000;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k.startsWith("china-trip-")).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function fresh(request) {
  const cache = await caches.open(CACHE);
  const network = fetch(request, { cache: "no-cache" }).then((res) => {
    if (res.ok) cache.put(request, res.clone());
    return res;
  });
  const saved = await cache.match(request, { ignoreSearch: true });
  if (!saved) return network;
  const slow = new Promise((resolve) => setTimeout(() => resolve(saved), TIMEOUT_MS));
  return Promise.race([network.catch(() => saved), slow]);
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fresh(e.request));
});
