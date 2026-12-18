/* Service worker : met l'appli en cache pour qu'elle marche sans connexion. */
const CACHE = "badgequest-v35";
const FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./i18n.js",
  "./badges.js",
  "./js/donnees.js",
  "./js/etat.js",
  "./js/stockage.js",
  "./js/alertes.js",
  "./js/quetes.js",
  "./js/chrono.js",
  "./js/git.js",
  "./js/sauvegarde.js",
  "./js/reglages.js",
  "./js/synchro.js",
  "./js/graphiques.js",
  "./js/partage.js",
  "./js/social.js",
  "./js/demarrage.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/raccourci-sprint.png",
  "./icons/raccourci-synchro.png",
  "./icons/raccourci-objectif.png",
  "./icons/fete-neige.svg",
  "./icons/fete-zellige.svg",
  "./icons/fete-feux.svg",
  "./icons/fete-toits.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("badgequest-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Réseau d'abord (pour recevoir les mises à jour), cache si hors ligne. */
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("./index.html")))
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      if (list.length) return list[0].focus();
      return self.clients.openWindow("./index.html");
    })
  );
});
