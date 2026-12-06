/* NEXORA service worker — caches static assets and public pages so the app opens on a weak or
   missing connection. Answers, sign-in and new lessons always need the network;
   the server is the only source of truth for learning evidence. */
const VERSION = "nexora-v3";
/* study notes the learner chose to save (curriculum content only); kept across app updates */
const SAVED = "nexora-saved-notes";
const SHELL = ["/offline.html", "/icons/icon-192.png"];
const PUBLIC_PAGES = ["/", "/privacy", "/sign-in", "/register"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== SAVED).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // never cache or replay form posts / server actions
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // immutable build assets: cache-first
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
        return res;
      })),
    );
    return;
  }

  // page navigations: network-first. Only public pages are cached — a learner's own pages are
  // never stored on the device, so a shared phone doesn't expose them after sign-out.
  if (req.mode === "navigate") {
    const cacheable = PUBLIC_PAGES.includes(url.pathname);
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (cacheable && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        // offline: a saved study note or cached public page, else the offline page
        .catch(() => caches.match(url.pathname).then((hit) => hit || caches.match(req)).then((hit) => hit || caches.match("/offline.html"))),
    );
  }
});

// Study reminders (opt-in, from Settings). The payload is { title, body, url } from NEXORA's server.
self.addEventListener("push", (event) => {
  let data = { title: "NEXORA", body: "Your next lesson is ready.", url: "/dashboard" };
  try {
    data = { ...data, ...(event.data ? event.data.json() : {}) };
  } catch {}
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: "nexora-reminder",
      data: { url: data.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/dashboard", self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => new URL(c.url).origin === url.origin);
      if (open) return open.navigate(url.href).then((c) => (c || open).focus());
      return self.clients.openWindow(url.href);
    }),
  );
});
