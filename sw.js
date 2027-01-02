// Offline support: the app works with no internet. New versions load on the next open.
const V = "ds-v35", FILES = ["./", "index.html", "platform.js", "agents.js", "van.js", "ops.js", "ops2.js", "ops3.js", "ops4.js", "ops5.js", "ops6.js", "ops7.js", "ops8.js", "ops9.js", "ops10.js", "ops11.js", "ops12.js", "ops13.js", "ops14.js", "ops15.js", "ops16.js", "ops17.js", "ops18.js", "ops19.js", "ops20.js", "ops21.js", "ops22.js", "ops23.js", "ops24.js", "ops25.js", "ops26.js", "ui.css", "lib/imagetracer.js", "qrcode.min.js", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
