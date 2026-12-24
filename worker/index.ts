// Custom service worker code, auto-bundled into the generated service worker by
// next-pwa. Adds Web Push: shows the notification a push carries, and focuses or
// opens the app when the user taps it.
/// <reference lib="webworker" />
declare const self: ServiceWorkerGlobalScope;

// Retire only the runtime response caches used by the previous worker.
// Keep the static precache, IndexedDB and unrelated application caches.
self.addEventListener("activate", (event: ExtendableEvent) => {
  const retired = new Set(["apis", "others", "next-data", "start-url", "static-data-assets"]);
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => retired.has(key)).map(key => caches.delete(key))
  )));
});

self.addEventListener("push", (event: PushEvent) => {
  let data: { title?: string; body?: string; url?: string; tag?: string } = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    data = { body: event.data?.text() };
  }

  const title = data.title || "raviion";
  const options: NotificationOptions = {
    body: data.body || "",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: data.tag,
    data: { url: data.url || "/home" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event: NotificationEvent) => {
  event.notification.close();
  const targetUrl = (event.notification.data as { url?: string } | undefined)?.url || "/home";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          (client as WindowClient).navigate(targetUrl);
          return (client as WindowClient).focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
