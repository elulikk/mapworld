// MapWorld — hash de píxeles del render (no corre en Vitest: necesita un navegador).
// Abre un build (dist/app/ por defecto) en Chromium, carga cada ejemplo con cada estilo por el
// autoguardado v1 (el de antes de la biblioteca: también prueba la migración) y calcula un hash del canvas. Sirve para comprobar que un cambio de código no cambia
// el dibujo: correrlo sobre el build de antes y el de después y comparar. Cada caso se mide en el primer
// dibujo y después de un redibujo completo, y si no coinciden se avisa como error.
//
//   npm run build && node test/render-hash.mjs [carpeta-del-build] > /tmp/despues.json
//
// Los hashes dependen del navegador y de las fuentes instaladas: comparar siempre en la misma máquina.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';

// playwright no es dependencia del proyecto: se usa el instalado en la máquina (require lo encuentra)
const { chromium } = createRequire(import.meta.url)('playwright');

const root = resolve(process.argv[2] || 'dist/app');
const MAPS = ['nueva-york', 'skye', 'toscana'];
const SKINS = ['aventura', 'cyberpunk', 'japones', 'moderno', 'oeste', 'oscuro', 'pergamino', 'pixel', 'steampunk'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try {
    const file = join(root, path.endsWith('/') ? path + 'index.html' : path);
    if (!file.startsWith(root)) throw new Error('fuera');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((ok) => server.listen(0, ok));
const base = 'http://127.0.0.1:' + server.address().port + '/';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

function hashCanvas() {
  const c = document.getElementById('view');
  const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 0x811c9dc5; // FNV-1a de 32 bits
  for (let i = 0; i < px.length; i++) { h ^= px[i]; h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// Un caso: almacenamiento limpio con solo el autoguardado v1 del ejemplo (también prueba la migración),
// preparado desde una página del mismo sitio sin la app (así la base de la biblioteca no queda abierta y se
// puede borrar); después se abre la app y se mide.
async function measure(data, skin, label) {
  await page.goto(base + 'manifest.webmanifest');
  await page.evaluate(async (d) => {
    await new Promise((ok) => { const q = indexedDB.deleteDatabase('mapworld'); q.onsuccess = q.onerror = q.onblocked = ok; });
    localStorage.clear();
    localStorage.setItem('mapworld.autosave.v1', JSON.stringify(d));
  }, { ...data, skin });
  await page.goto(base + 'index.html');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => Promise.all(MW.FONTS.map((f) => document.fonts.load(f).catch(() => null))).then(() => document.fonts.ready));
  // Se mide dos veces: el primer dibujo del mapa recién abierto y después de un redibujo completo
  // (MW.app.dirty(true): sube lineRev y rehace todo). Tienen que dar igual: el render no depende de si
  // el lienzo ya se usó ni de cuándo se dibuja.
  const first = await stable(label + ' (primer dibujo)');
  await page.evaluate(() => MW.app.dirty(true));
  const again = await stable(label + ' (redibujo)');
  if (first !== again) errors.push(label + ': el primer dibujo (' + first + ') no coincide con el redibujo (' + again + ')');
  return again;
}

// Las fuentes web llegan por partes: medir hasta que dos lecturas seguidas den igual
async function stable(label) {
  let prev = '', h = '';
  for (let n = 0; n < 20; n++) {
    await page.waitForTimeout(700);
    h = await page.evaluate(hashCanvas);
    if (h === prev) break;
    prev = h;
  }
  if (h !== prev) errors.push(label + ': el render no se estabilizó');
  return h;
}

const load = async (map) => JSON.parse(await readFile(join(root, 'examples', map + '.mapworld.json'), 'utf-8'));
// Calentamiento: el primer caso con las fuentes sin bajar sale distinto; se mide una vez y se descarta
await measure(await load(MAPS[0]), SKINS[0], 'calentamiento');
errors.length = 0;

const out = {};
for (const map of MAPS) {
  const data = await load(map);
  for (const skin of SKINS) out[map + '/' + skin] = await measure(data, skin, map + '/' + skin);
}
await browser.close();
server.close();
if (errors.length) { console.error('Errores en la página:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; }
console.log(JSON.stringify(out, null, 1));
