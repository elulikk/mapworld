// MapWorld — hash de píxeles del render (no corre en Vitest: necesita un navegador).
// Abre un build (dist/app/ por defecto) en Chromium, carga cada ejemplo con cada estilo por el
// autoguardado y calcula un hash del canvas. Sirve para comprobar que un cambio de código no cambia
// el dibujo: correrlo sobre el build de antes y el de después y comparar.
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

// Calentamiento: la primera visita baja las fuentes; sin esto el primer caso sale distinto
await page.goto(base + 'index.html');
await page.waitForLoadState('networkidle');
await page.evaluate(() => Promise.all(MW.FONTS.map((f) => document.fonts.load(f).catch(() => null))));
await page.waitForTimeout(1500);

const out = {};
for (const map of MAPS) {
  const data = JSON.parse(await readFile(join(root, 'examples', map + '.mapworld.json'), 'utf-8'));
  for (const skin of SKINS) {
    await page.goto(base + 'index.html');
    await page.evaluate((d) => { localStorage.clear(); localStorage.setItem('mapworld.autosave.v1', JSON.stringify(d)); }, { ...data, skin });
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => Promise.all(MW.FONTS.map((f) => document.fonts.load(f).catch(() => null))).then(() => document.fonts.ready));
    // Las fuentes web llegan por partes: medir hasta que dos lecturas seguidas den igual
    let prev = '', h = '';
    for (let n = 0; n < 20; n++) {
      await page.waitForTimeout(700);
      h = await page.evaluate(hashCanvas);
      if (h === prev) break;
      prev = h;
    }
    if (h !== prev) errors.push(map + '/' + skin + ': el render no se estabilizó');
    out[map + '/' + skin] = h;
  }
}
await browser.close();
server.close();
if (errors.length) { console.error('Errores en la página:\n' + [...new Set(errors)].join('\n')); process.exitCode = 1; }
console.log(JSON.stringify(out, null, 1));
