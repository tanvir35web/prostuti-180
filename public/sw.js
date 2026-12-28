// অ্যাপের খোলস (HTML, JS, ফন্ট, আইকন) জমা রাখে যাতে নেট ছাড়াও খোলে।
// তোমার পড়ার ডেটা এখানে থাকে না; সেটা সার্ভারের MongoDB-তে থাকে।
const CACHE = "prostuti-v1";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/", "/manifest.webmanifest", "/icon-192.png"])).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const isStatic = (url) => url.pathname.startsWith("/_next/static/") || /\.(png|ico|woff2)$/.test(url.pathname);

// প্রথমবার খোলার সময় যেসব ফাইল সার্ভিস ওয়ার্কারের আগেই নেমে গেছে সেগুলোও জমা রাখে।
self.addEventListener("message", (e) => {
  if (e.data?.type !== "CACHE") return;
  const urls = e.data.urls.map((u) => new URL(u)).filter((u) => u.origin === location.origin && isStatic(u));
  e.waitUntil(caches.open(CACHE).then((c) => Promise.allSettled(urls.map(async (u) => (await c.match(u.href)) || c.add(u.href)))));
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;

  if (request.mode === "navigate") {
    e.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        const net = fetch(request).then((r) => {
          if (r.ok && url.pathname === "/") cache.put("/", r.clone()).catch(() => {});
          return r;
        });
        e.waitUntil(net.catch(() => {}));
        // দুর্বল নেটে ৪ সেকেন্ডের বেশি অপেক্ষা না করে জমা কপি দেখায়।
        const slow = new Promise((res) => setTimeout(res, 4000)).then(() => cache.match("/"));
        try {
          return (await Promise.race([net, slow])) || (await net);
        } catch {
          return (await cache.match("/")) || Response.error();
        }
      })(),
    );
    return;
  }
  if (isStatic(url)) {
    e.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const r = await fetch(request);
        if (r.ok) e.waitUntil(cache.put(request, r.clone()));
        return r;
      }),
    );
  }
});
