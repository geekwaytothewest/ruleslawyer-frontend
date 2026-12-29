// Service worker for push notifications: shows the ones the backend sends (see
// PushMessage in ruleslawyer-backend src/services/push/push.service.ts) and
// opens the page each is about. It has no fetch handler, so it never affects
// how pages load. Registered by utilities/push.ts, for the dashboard only.

// Take over right away, so a click can refresh a page that is already open.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim())
);

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data?.json() ?? {};
  } catch {
    // Show something regardless: browsers revoke a site's subscription if it
    // gets messages without showing them.
  }

  event.waitUntil(
    self.registration.showNotification(message.title || "Geekway to the West", {
      body: message.body,
      tag: message.tag,
      icon: new URL("gw-square.png", self.location.href).href,
      data: { path: message.path || "" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // The scope is the dashboard, and paths are relative to it.
  const url = new URL(
    event.notification.data?.path || "",
    self.registration.scope
  ).href;

  event.waitUntil(
    (async () => {
      const pages = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const open = pages.find((page) => page.url === url);
      if (!open) return self.clients.openWindow(url);

      await open.focus();
      // Reload it, as it may have been loaded before the prize was awarded. A
      // page this worker doesn't control yet refuses, and refreshes by itself.
      await open.navigate(url).catch(() => {});
    })()
  );
});
