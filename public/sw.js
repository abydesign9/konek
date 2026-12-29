// Public static assets only. Never intercept page, API or provider responses.
const cacheName = "raviion-static-v2";
const icons = ["/icon-192.png", "/icon-512.png", "/apple-touch-icon.png", "/favicon.png"];
const week = 604800000;
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await Promise.allSettled(icons.map(icon => cache.add(icon)));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  const retired = new Set(["raviion-static-v1", "apis", "others", "next-data", "start-url", "static-data-assets", "konek-build-assets"]);
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (retired.has(key) || key.startsWith("workbox-precache-v2-" + self.registration.scope)) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.mode === "navigate" || request.headers.has("Authorization") || request.headers.has("Range")) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.search || url.pathname.includes("/admin/")) return;
  if (!icons.includes(url.pathname) && !/^\/_next\/static\/[\w./%-]+\.(?:css|js|woff2|png|webp)$/.test(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName).catch(() => null);
    const prior = await cache?.match(request).catch(() => null);
    if (prior && Date.now() - Date.parse(prior.headers.get("date")) < week) return prior;
    const response = await fetch(request);
    if (cache && response.status === 200 && !response.redirected &&
        !/private|no-store|no-cache/i.test(response.headers.get("cache-control") || "") &&
        !/html|json/i.test(response.headers.get("content-type") || "")) {
      try {
        await cache.put(request, response.clone());
        const keys = await cache.keys();
        for (const key of keys.slice(0, Math.max(0, keys.length - 120))) await cache.delete(key);
      } catch { /* Storage unavailable. Return the original response. */ }
    }
    return response;
  })());
});
self.addEventListener("push", event => {
  let data;
  try { data = event.data?.json(); }
  catch { data = {body:event.data?.text()}; }
  event.waitUntil(self.registration.showNotification(data?.title || "raviion", {
    body:data?.body || "", icon:"/icon-192.png", badge:"/icon-192.png", tag:data?.tag,
    data:{url:data?.url || "/home"}
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  let target = new URL("/home", self.location.origin);
  try {
    const candidate = new URL(event.notification.data?.url || "/home", target);
    if (candidate.origin === target.origin && !candidate.username && !candidate.password) target = candidate;
  } catch { /* Invalid push destinations return home. */ }
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({type:"window",includeUncontrolled:true});
    for (const client of windows) {
      if (client.url === target.href) return client.focus();
    }
    return self.clients.openWindow(target.href);
  })());
});
