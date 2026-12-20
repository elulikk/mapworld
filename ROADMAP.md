# Roadmap — MapWorld

## Plan de crecimiento (decidido 2026-12-20)

Rumbo: **mundos enormes con zoom**, **mapas enlazados con lore** y **capas / edición pro**, más adelante **compartir por link** (solo lectura). Plataforma: **web / PWA** (sin APK por ahora). Motor: **migrar por fases**, sin reescribir de cero: cada fase termina con una versión publicada que anda.

Por qué tocar el motor ahora: hoy todo cuelga de un objeto global `MW` (archivos IIFE sin build), `app.js` tiene ~1400 líneas, el mapa se compone en un único lienzo del tamaño del mapa (el tamaño máximo lo pone la memoria del navegador) y se guarda en localStorage (tope ~5 MB, un solo mapa). Mundos enormes, capas y mapas enlazados chocan con las cuatro cosas; conviene cambiarlas antes de apilar funciones encima.

### Fase 0 — Cimientos (casi invisible para el usuario)

1. ~~**Vite + módulos ES**~~ ✅ v2.1 (2026-12-20): los IIFE pasaron a módulos ES, `app.js` se partió en `app/js/editor/` (ctx, catalog, ui, tools, view, input, history, files, generate, dialogs, index), build con Vite a `dist/app/` publicado por GitHub Actions, `sw.js` generado con la lista de archivos con hash. Las bibliotecas (terreno, skins, dibujo, render, importar, propiedades) todavía se comunican por el espacio de nombres `MW`: pasarlas a `export` con nombre va junto con TypeScript (punto 2).
2. **TypeScript gradual** y **tests con Vitest** — en curso:
   - ✅ TypeScript 7 + Vitest 5 instalados; `tsconfig.json` chequea los `.ts` siempre y los `.js` solo con `// @ts-check`. `npm run check` (tipos + tests) corre en el workflow antes del build.
   - ✅ `util.ts` tipado y con exports con nombre (además cuelga en `MW`); `mw.ts` declara el tipo de `MW`.
   - ✅ Tests: utilidades, mapas de ejemplo (formato, decodificar/codificar terreno), pincel de terreno y plantillas (25 tests).
   - ⏳ `terrain.ts`: renombrado pero con `// @ts-nocheck`; falta pasarlo a clase con tipos y tipar `MW.Terrain`.
   - ⏳ Sumar `// @ts-check` a los `.js` de a uno (empezar por `editor/catalog.js`, `history.js`, `files.js`).
   - ⏳ Tests de terreno incremental (que el campo recalculado alrededor del pincel dé igual que el entero), del generador de pueblos y de `import.js` (conversión de OSM).
   - Referencia del render: `test/render-referencia.json` tiene el hash de píxeles de 3 ejemplos × 9 estilos (v2.0); se calcula en el navegador con el script de la sesión del 2026-12-20, no corre en Vitest.
3. **Formato de mundo v2:** un mundo contiene mapas; cada mapa tiene capas; cada objeto tiene `id`. Versión de esquema y migración automática desde los `.mapworld.json` actuales.
4. **IndexedDB:** biblioteca de mundos (varios mapas, sin tope de 5 MB) con autosave ahí; localStorage solo para preferencias.
5. **Deshacer por comandos** (en vez de copias del estado), base para capas y mapas grandes.
6. **Actualizaciones estilo ERIK** (ver abajo): con el build es natural publicar `version.json`.

### Fase 1 — Motor de render por mosaicos

- Terreno en **trozos dispersos** (chunks): solo existe lo pintado, así el mapa puede ser enorme.
- Render en **mosaicos por nivel de zoom** (LOD) con caché LRU: se dibuja solo lo visible a la resolución de pantalla.
- **Web Worker + OffscreenCanvas** para dibujar mosaicos sin trabar la interfaz.
- Medir; **punto de decisión PixiJS (WebGL)** si Canvas 2D no alcanza. Absorbe la sección "Rendimiento — lo que falta".

### Fase 2 — Capas y edición pro

- Panel de **capas**: visible, bloqueada, opacidad, orden (terreno, rutas, asentamientos, etiquetas, política, notas).
- **Regiones / fronteras** de reinos con relleno y borde por skin.
- **Selección múltiple** (caja, Shift), agrupar, alinear, copiar/pegar entre mapas.
- **Grilla, regla y barra de escala** con unidades del mundo; etiquetas que siguen curvas.

### Fase 3 — Mundos enormes con zoom

- Objetos y etiquetas con **rango de zoom** e importancia (capitales se ven de lejos, aldeas de cerca).
- **Minimapa**, **búsqueda de lugares** y marcadores para saltar.
- Generación procedural opcional de continentes grandes como punto de partida.

### Fase 4 — Mapas enlazados y lore

- Un lugar puede **abrir su propio mapa** (ciudad generada con el generador de pueblos, mazmorra, región), con migas de pan para volver.
- **Fichas de lugar**: texto con formato, imagen, etiquetas; **facciones** y personajes vinculados.
- **Wiki del mundo** navegable con enlaces y "mencionado en".

### Fase 5 — Compartir por link

- **Visor de solo lectura** liviano (zoom, capas, fichas, sin herramientas de edición).
- Publicar el mundo en un almacenamiento (a decidir al llegar: Cloudflare R2/Workers, Supabase u otro) y obtener un link; el formato v2 ya se diseña pensando en esto.

## Pendiente

### Android (congelado)

`android/build.sh` copia `app/index.html`, `css/` y `js/` tal cual: desde v2.1 eso ya no es la app armada. Si vuelve el APK, hacer que copie `dist/app/` después de `npm run build`.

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
