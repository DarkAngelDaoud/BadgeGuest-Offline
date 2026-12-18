/* Service worker : met l'appli en cache pour qu'elle marche sans connexion. */
const CACHE = "badgequest-v38";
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

/* Réseau d'abord (pour recevoir les mises à jour), cache si hors ligne ou si le réseau traîne.
   La réponse tardive met quand même le cache à jour pour la prochaine fois. */
const NETWORK_WAIT_MS = 4000;
const SLOW_FOR_MS = 60 * 1000; // réseau trop lent une fois : le cache répond tout de suite pendant une minute
let slowUntil = 0;

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(answer(event, req));
});

function readNetwork(req) {
  return fetch(req).then(async (res) => {
    if (res && res.ok) {
      const copy = res.clone();
      const cache = await caches.open(CACHE);
      await cache.put(req, copy).catch(() => {}); // stockage plein : on sert quand même la page
    }
    return res;
  });
}

async function answer(event, req) {
  const cached = () => caches.match(req, { ignoreSearch: true });
  if (Date.now() < slowUntil) {
    const hit = await cached();
    if (hit) return hit;
  }
  const fromNetwork = readNetwork(req);
  event.waitUntil(fromNetwork.catch(() => {}));
  const late = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT_MS, "late"));
  const quick = await Promise.race([fromNetwork.catch(() => null), late]);
  if (quick && quick !== "late") return quick;
  if (quick === "late") slowUntil = Date.now() + SLOW_FOR_MS;
  const hit = await cached();
  if (hit) return hit;
  // Une page inconnue ouvre l'accueil ; un script ou une image absents restent une erreur, jamais du HTML à leur place.
  if (req.mode === "navigate") {
    const home = await caches.match("./index.html");
    if (home) return home;
  }
  return fromNetwork.catch(() => Response.error());
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      if (list.length) return list[0].focus();
      return self.clients.openWindow("./index.html");
    })
  );
});
