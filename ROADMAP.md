# Roadmap — MapWorld

## Plan de crecimiento (decidido 2026-12-20)

Rumbo: **mundos enormes con zoom**, **mapas enlazados con lore** y **capas / edición pro**, más adelante **compartir por link** (solo lectura). Plataforma: **web / PWA** (sin APK por ahora). Motor: **migrar por fases**, sin reescribir de cero: cada fase termina con una versión publicada que anda.

Por qué tocar el motor ahora: hoy todo cuelga de un objeto global `MW` (archivos IIFE sin build), `app.js` tiene ~1400 líneas, el mapa se compone en un único lienzo del tamaño del mapa (el tamaño máximo lo pone la memoria del navegador) y se guarda en localStorage (tope ~5 MB, un solo mapa). Mundos enormes, capas y mapas enlazados chocan con las cuatro cosas; conviene cambiarlas antes de apilar funciones encima.

### Fase 0 — Cimientos (casi invisible para el usuario)

1. ~~**Vite + módulos ES**~~ ✅ v2.1 (2026-12-20): los IIFE pasaron a módulos ES, `app.js` se partió en `app/js/editor/` (ctx, catalog, ui, tools, view, input, history, files, generate, dialogs, index), build con Vite a `dist/app/` publicado por GitHub Actions, `sw.js` generado con la lista de archivos con hash. Las bibliotecas (terreno, skins, dibujo, render, importar, propiedades) todavía se comunican por el espacio de nombres `MW`: pasarlas a `export` con nombre va junto con TypeScript (punto 2).
2. ~~**TypeScript gradual** y **tests con Vitest**~~ ✅ (2026-12-20, rama `fase-0-ts-ifltj1`, sin publicar):
   - TypeScript 7 + Vitest 5; `tsconfig.json` chequea los `.ts` siempre y los `.js` solo con `// @ts-check`. `npm run check` (tipos + tests) corre en el workflow antes del build.
   - En TypeScript: `util.ts`, `terrain.ts` (clase `Terrain` con tipos estrictos; exporta `CELL`, `KINDS`, `KIND_INDEX`), `osm.ts` (la parte de la importación de OpenStreetMap que no usa canvas: consulta Overpass y clasificación de etiquetas) y `mw.ts` (tipo de `MW`). `editor/types.ts` tiene los tipos compartidos: estado del mapa, objetos, archivo v1, gestos, estado de edición y catálogo.
   - Con `// @ts-check`: `editor/ctx`, `history`, `catalog`, `files`, `view`, `index`; `examples`, `main`, `templates`, `pwa`.
   - `editor/generate.js` ya no depende del editor ni del DOM: recibe el terreno (`buildWorld(T, …)`, `townData(T, seed)`, `templateObjects(T, tpl, seed)`) y corre en Node.
   - 58 tests: utilidades, mapas de ejemplo, terreno (incluido el recálculo incremental contra el entero, con 40 rondas de pinceladas al azar), generadores (continente, archipiélago, pueblo y cada plantilla: datos válidos y reproducibles con la misma semilla) y OSM (consulta, biomas, caminos, íconos, unión de tramos).
   - Bugs que encontraron los tests: (1) al pintar contra el borde del mapa, el campo incremental del terreno no daba igual que el entero en el margen exterior (invisible casi siempre: es fuera del mapa); (2) el pueblo al azar ubicaba casas, camping y árboles mirando los biomas del mapa que estaba abierto antes, no los del pueblo nuevo.
   - Render: `npm run render-hash` (`test/render-hash.mjs`) abre el build en Chromium y saca el hash de píxeles de 3 ejemplos × 9 estilos, esperando las fuentes web. Los hashes dependen del navegador y de las fuentes, así que se compara antes/después en la misma máquina. `test/render-referencia.json` quedó como la referencia de v2.0 en la PC (otro método de hash). Cada paso de esta etapa se verificó idéntico al build de `main`.
   - Pendiente para más adelante (de a poco, cuando se toque cada archivo): `// @ts-check` en `editor/generate`, `dialogs`, `tools`, `input`, `ui`, `props`, `render`, `skins`, `town`, `import` y `draw` (de menos a más errores en ese orden aproximado), y un test de la conversión completa de OSM en el navegador (rasteriza con canvas).
3. ~~**Formato de mundo v2**~~ ✅ (2026-12-21, rama `fase-0-ts-ifltj1`, sin publicar):
   - `app/js/format.ts`: `{ app, v: 2, id, name, current, maps: [{ id, name, w, h, skin, scale, mpp, terrain, layers: [{ id, name, visible, locked, objects }] }] }`. `migrate()` acepta v1 o v2, valida (descarta objetos rotos, arregla ids faltantes o repetidos) y rechaza versiones más nuevas con un mensaje claro. Un v1 pasa a un mundo con un mapa y una capa «Principal» con los objetos en el mismo orden.
   - El editor sigue editando un mapa con una lista plana: `openMap()` la arma (cada objeto lleva `layer`) y `saveMap()` la reparte, conservando los demás mapas y capas. Guardar y autoguardar escriben v2 (`mapworld.autosave.v2`; si no está, se lee el de v1). Mapa nuevo, plantilla o lugar real empiezan un mundo nuevo; deshacer vuelve también al mundo anterior.
   - 22 tests nuevos (80 en total) y prueba en Chromium: autoguardado v1, guardar y reabrir v2, mundo con 2 mapas y 2 capas, archivo de versión futura, deshacer.
   - Render idéntico a `main` (3 × 9, Chromium). El hash de render encontró un bug antes de publicar: al abrir un archivo se leía el terreno del mapa «pelado» (vacío) y el mapa quedaba sin costas; ahora `openMap()` devuelve el terreno aparte y hay un test.
4. ~~**IndexedDB**~~ ✅ (2026-12-21, rama `fase-0-ts-ifltj1`, sin publicar):
   - `app/js/store.ts`: biblioteca en IndexedDB (`worlds` con el mundo entero, `meta` con nombre, fecha, miniatura y si tiene cambios sin pasar a archivo). localStorage queda para el último mundo abierto (`mapworld.last`) y como respaldo si no hay IndexedDB. El autoguardado viejo de localStorage (v1 o v2) pasa solo a la biblioteca al arrancar y se borra.
   - Cada mundo se autoguarda por separado, con miniatura; las escrituras van en fila. Empezar, abrir o importar otro mundo primero guarda lo pendiente del actual (`flush`), así no se pierden ni se mezclan los últimos cambios.
   - Ventana **📂 Mis mundos** (botón Abrir y Ctrl+O): miniatura, nombre, cuándo se tocó, «sin archivo», abrir, borrar (con confirmación; el abierto no se borra) y «Abrir archivo…».
   - Deshacer guarda también nombre, estilo, escala y mundo: deshacer después de abrir otro mundo vuelve al anterior entero (antes el nombre no volvía y el mundo quedaba guardado con el nombre del otro).
   - 9 tests nuevos (89) con `fake-indexeddb`, incluido un mundo de más de 5 MB. Prueba en Chromium: paso del autoguardado viejo, renombrar y empezar otro enseguida, recargar, abrir, deshacer, borrar, Esc, abrir archivo.
   - `render-hash` vacía la biblioteca entre casos y mide después de un redibujo completo: idéntico a `main` en 3 × 9.
   - ~~Pendiente aparte: el primer dibujo de un mapa no siempre coincide con redibujarlo~~ ✅ (2026-12-22): no era la máscara de claros ni las cachés ni las fuentes, sino estado del lienzo que quedaba de un dibujo al siguiente. La orilla de los ríos y los trazos del agua y de la costa no fijaban `lineCap`: en un lienzo nuevo salían con `butt` (el valor por defecto) y en un redibujo con el `round` que había dejado el dibujo anterior. Por eso dependía del momento: si las fuentes llegaban después de abrir el mapa había un segundo dibujo y salía `round`. Ahora esos trazos fijan `round` (lo que ya se veía en pantalla) y `Renderer.draw` encierra todo en `save`/`restore`, así ningún dibujo hereda estado. La exportación a PNG (lienzo nuevo) ahora sale igual que la pantalla. `render-hash` mide el primer dibujo y el redibujo y avisa si no coinciden: 27 de 27 iguales, y los del redibujo idénticos a los de antes.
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
