# Roadmap — MapWorld

## Pendiente

### Rendimiento — Fase 2 (mosaicos)

La Fase 1 (v1.1.0) sacó del redibujado el papel, pasó bosques y texturas a sprites, y dejó los arrastres y pinceles de sellos en una capa viva. Pintar terreno todavía redibuja el mapa entero (~60 ms en PC, medido con el continente de prueba).

- **Mosaicos de 512 px:** cada cambio marca solo los mosaicos que toca y se redibujan esos.
- **Terreno incremental:** contornos (marching squares) y ubicación de árboles solo en la zona pintada (hoy ~10-20 ms de CPU por pincelada).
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
