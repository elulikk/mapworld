# Roadmap — MapWorld

## Pendiente

### Rendimiento — lo que falta

La v1.8 sacó del redibujado el papel, pasó bosques y texturas a sprites y dejó los arrastres y pinceles de sellos en una capa viva. La v1.9 hizo que el pincel de terreno redibuje solo el recuadro que toca (con la costa trazada solo por los tramos cercanos) y que el suavizado del terreno se recalcule solo alrededor del pincel: una pincelada pasó de ~60 ms a ~12-20 ms en PC (continente y pueblo de prueba).

- **Contornos incrementales:** marching squares y armado de los contornos todavía recorren todo el bioma (~3-4 ms por bioma en el pueblo); podrían rehacerse solo en la zona pintada.
- **Borrar y otras herramientas:** siguen redibujando el mapa entero; pasarlas al redibujo por recuadro.
- **Niveles de detalle:** lejos, una versión chica; cerca, solo los mosaicos visibles en alta resolución.
- **Web Worker + OffscreenCanvas** para que el dibujo pesado no trabe la interfaz.
- Si después no alcanza: PixiJS (WebGL/WebGPU).

### Actualizaciones automáticas estilo ERIK

Que la app avise sola cuando hay versión nueva y se actualice sin cortar el uso, como ERIK. Si algo falla, queda como estaba.

- **Publicación:** cada versión sale en GitHub Releases (tag = versión, con el APK adjunto y las notas), o con un `version.json` que diga versión, novedades y URL del APK.
- **Chequeo solo:** la app mira al abrir, cada 3 h y al volver al frente; si hay una nueva muestra «Actualizar MapWorld» con las novedades.
- **Prepararla sin cortar el uso:** baja el APK en segundo plano con barra de progreso, verifica tamaño/firma y recién ahí abre el instalador de Android (que siempre pide confirmar; no se puede saltear).
- **Si algo falla**, sigue la versión instalada y los datos no se tocan.
- **Versión web (PWA en GitHub Pages):** mismo esquema que Faraday Lab: cada build publica `version.json`, la app lo consulta al abrir, cada 3 h y al volver, muestra «Actualizar MapWorld» con las novedades y el `sw.js` deja lista la versión nueva antes de recargar.
- Referencias: ERIK Kiosco (`D:\PROYECTOS\_entornos\erik-kiosco\src\lib\actualizacion.ts`, que ya baja el APK de los Releases) y Faraday Lab (`D:\PROYECTOS\Capacitores\src\actualizador.ts`) para el `version.json`.
