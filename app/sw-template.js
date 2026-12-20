// Service worker de MapWorld: funciona offline y se actualiza solo.
// Los archivos propios se piden primero a la red (revalidando contra el servidor)
// y el caché queda solo como respaldo sin conexión: así cada deploy llega en la
// siguiente carga. El nombre del caché cambia solo con cada versión.
// El build (vite.config.js) completa la versión y la lista de archivos generados (con su hash en el nombre).
const CACHE = 'mapworld-__VERSION__';
const CORE = __CORE__;
const NET_TIMEOUT = 4000; // con red lenta, a los 4 s se usa el caché

self.addEventListener('install', e => {
  // cache:'reload' saltea el caché HTTP del navegador (GitHub Pages manda max-age=600),
  // si no, la precarga podía guardar la versión anterior recién desplegada.
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fromNetwork(req, cache) {
  // 'no-cache' revalida con el servidor (ETag → 304 barato) en vez de usar el caché HTTP.
  return fetch(req, { cache: 'no-cache' }).then(res => {
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === location.origin;
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!own && !font) return; // OpenStreetMap y demás: siempre de la red, sin caché

  if (font) {
    // Fuentes: no cambian, del caché primero.
    e.respondWith(caches.open(CACHE).then(cache => cache.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
      return res;
    }))));
    return;
  }

  // Archivos propios: red primero, caché si no hay conexión o tarda demasiado.
  e.respondWith(caches.open(CACHE).then(cache => {
    const net = fromNetwork(req, cache);
    const fallback = () => cache.match(req, { ignoreSearch: true })
      .then(hit => hit || (req.mode === 'navigate' ? cache.match('index.html') : undefined));
    return new Promise(resolve => {
      let done = false;
      const finish = r => { if (!done && r) { done = true; resolve(r); } };
      const timer = setTimeout(() => fallback().then(finish), NET_TIMEOUT);
      net.then(res => { clearTimeout(timer); finish(res); })
        .catch(() => { clearTimeout(timer); fallback().then(hit => { if (hit) finish(hit); else net.then(resolve, () => resolve(Response.error())); }); });
    }).then(r => r || net);
  }));
});
