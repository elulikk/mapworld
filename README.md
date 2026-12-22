# MapWorld

Editor de mapas de fantasía, pueblos y lugares reales, por **Tiniebla Studio** · San Martín de los Andes, Argentina.

- App: https://elulikk.github.io/mapworld/app/
- Landing: https://elulikk.github.io/tiniebla/mapworld/

## Desarrollo

```
npm install
npm run dev       # http://localhost:5173
npm run build     # arma dist/app/
npm run preview   # sirve el build en http://localhost:4173
npm run check     # tipos (tsc) + tests (vitest)
npm run render-hash  # hash de píxeles del build en Chromium (comparar antes/después de un cambio)
```

- `app/` fuentes: `index.html`, `css/`, `js/` (bibliotecas de dibujo y `editor/`), `public/` (íconos, manifiesto, mapas de ejemplo), `sw-template.js`.
- La versión sale de `package.json` (se ve en Acerca de y nombra el caché del service worker).
- Cada push a `main` publica en GitHub Pages con `.github/workflows/pages.yml`; las otras ramas y los PR se chequean con `check.yml`.
- Formato de archivo: `app/js/format.ts` (mundo v2 con mapas y capas; los v1 se migran solos). Biblioteca del dispositivo: `app/js/store.ts` (IndexedDB).
- Plan y pendientes: `ROADMAP.md`; historial de mejoras: `MEJORAS.md`.
