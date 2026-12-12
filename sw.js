/* Lucky Castaway - service worker: lets the game load offline once it's been opened.
   Bump CACHE when you change files so players get the new version. */
const CACHE = 'lucky-castaway-v86';
const FILES = [
  './', './index.html', './manifest.json', './css/style.css',
  './js/util.js', './js/audio.js', './js/data.js', './js/state.js', './js/person.js', './js/fx.js',
  './js/story.js', './js/world.js', './js/farm.js', './js/garden.js', './js/cafe.js', './js/aquarium.js', './js/ui.js', './js/main.js',
  './icons/icon-192.png', './icons/icon-512.png',
  './assets/isometric-open-cafe.svg', './assets/isometric-garden-bed.svg', './assets/villager-sprites.svg',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// network first (so updates show up), fall back to cache when offline
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok && new URL(e.request.url).origin === location.origin) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
