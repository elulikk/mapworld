// Service worker de MapWorld: funciona offline y se actualiza solo.
// Subí el número de versión cuando quieras forzar una recarga completa.
const CACHE = 'mapworld-v13';
const CORE = [
  './', 'index.html', 'manifest.webmanifest',
  'css/style.css',
  'js/util.js', 'js/terrain.js', 'js/skins.js', 'js/draw.js', 'js/town.js',
  'js/render.js', 'js/templates.js', 'js/examples.js', 'js/app.js', 'js/import.js', 'js/props.js',
  'icons/icon-192.png', 'icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Archivos propios y fuentes: sirve del caché y actualiza en segundo plano.
// Datos de OpenStreetMap/mapas: siempre de la red (no se cachean).
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === location.origin;
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!own && !font) return;

  e.respondWith(
    caches.open(CACHE).then(cache =>
      cache.match(req, { ignoreSearch: true }).then(hit => {
        const net = fetch(req).then(res => {
          if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    )
  );
});
