// MapWorld — configuración de Vite.
// Fuentes en app/ (index.html, js/, css/, public/); el build sale a dist/app/ y GitHub Actions lo publica
// en elulikk.github.io/mapworld/app/ (dist/index.html redirige a la landing, como antes).
import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'));

// Genera sw.js con la lista de archivos del build (nombres con hash) y un caché por versión.
function serviceWorker() {
  return {
    name: 'mapworld-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const core = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', ...files.filter((f) => f !== 'index.html'), 'index.html'];
      const version = pkg.version + '-' + Date.now().toString(36);
      const src = readFileSync(new URL('./app/sw-template.js', import.meta.url), 'utf-8')
        .replace('__VERSION__', version)
        .replace('__CORE__', JSON.stringify(core, null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
    },
  };
}

export default defineConfig({
  root: 'app',
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  build: {
    outDir: '../dist/app',
    emptyOutDir: true,
    target: 'es2020',
  },
  server: { port: 5173, strictPort: true },
  plugins: [serviceWorker()],
  // Vitest: los tests viven en test/ (fuera de app/, que es la raíz del sitio)
  test: { root: fileURLToPath(new URL('.', import.meta.url)), include: ['test/**/*.test.ts'], environment: 'node' },
});
