// @ts-check
// MapWorld — PWA: registra el service worker (solo en el build publicado) y avisa cuando hay versión nueva.
export function registerSW() {
  // En desarrollo (Vite) no hay service worker: serviría archivos viejos mientras se edita.
  if (!import.meta.env.PROD) return;
  // Solo en la web (https). En el APK (file://) no se registra.
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) return;
  window.addEventListener('load', () => {
    const hadSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      // Busca versión nueva al volver a la app (la PWA instalada queda abierta mucho tiempo).
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    }).catch(() => {});
    // Si se instaló una versión nueva con la app abierta, ofrecer recargar
    // (el mapa queda autoguardado, no se pierde nada).
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadSW || document.getElementById('swUpdate')) return;
      const b = document.createElement('div');
      b.id = 'swUpdate'; b.className = 'swUpdate';
      b.innerHTML = '<span>✨ Hay una versión nueva de MapWorld.</span><button>Actualizar</button>';
      /** @type {HTMLButtonElement} */ (b.querySelector('button')).onclick = () => location.reload();
      document.body.appendChild(b);
    });
  });
}
