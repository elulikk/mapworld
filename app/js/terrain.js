'use strict';
// MapWorld — terreno: una grilla fina de biomas que se pinta con pincel y de la que
// se extraen contornos suaves (marching squares) para dibujar con cualquier skin.
(function (MW) {
  const CELL = MW.CELL = 4;
  MW.KINDS = ['land', 'water', 'grass', 'forest', 'desert', 'snow', 'swamp', 'waste'];
  MW.KIND_INDEX = {};
  MW.KINDS.forEach((k, i) => { MW.KIND_INDEX[k] = i; });
  const NK = MW.KINDS.length;
  // Margen fuera del mapa: los contornos se cierran ahí para que las costas no dibujen
  // una línea a lo largo del borde del mapa.
  const PAD = 20;

  function Terrain(w, h, fillKind) {
    this.w = w; this.h = h;
    this.gw = Math.ceil(w / CELL); this.gh = Math.ceil(h / CELL);
    this.grid = new Uint8Array(this.gw * this.gh);
    if (fillKind) this.grid.fill(fillKind);
    this.paths = new Array(NK).fill(null);
    this.bbox = new Array(NK).fill(null);
    this.dirty = new Set();
    this.rev = 0;
    const EW = this.gw + 2 * PAD, EH = this.gh + 2 * PAD;
    this._f = new Float32Array(EW * EH);
    this._t = new Float32Array(EW * EH);
    this._next = new Int32Array(EW * EH * 2);
    this.markAll();
  }

  Terrain.prototype.markAll = function () {
    for (let k = 0; k < NK; k++) this.dirty.add(k);
    this.rev++;
  };

  Terrain.prototype.setGrid = function (g) { this.grid = g; this.markAll(); };

  Terrain.prototype.kindAt = function (x, y) {
    const i = MW.clamp((x / CELL) | 0, 0, this.gw - 1), j = MW.clamp((y / CELL) | 0, 0, this.gh - 1);
    return this.grid[j * this.gw + i];
  };

  // Pinta un círculo de borde irregular. Devuelve true si cambió algo.
  Terrain.prototype.paint = function (x, y, r, kind) {
    const gw = this.gw, gh = this.gh, g = this.grid, R = r * 1.22;
    const i0 = Math.max(0, Math.floor((x - R) / CELL)), i1 = Math.min(gw - 1, Math.ceil((x + R) / CELL));
    const j0 = Math.max(0, Math.floor((y - R) / CELL)), j1 = Math.min(gh - 1, Math.ceil((y + R) / CELL));
    let changed = false;
    for (let j = j0; j <= j1; j++) {
      const cy = (j + 0.5) * CELL, dy = cy - y;
      for (let i = i0; i <= i1; i++) {
        const cx = (i + 0.5) * CELL, dx = cx - x, d2 = dx * dx + dy * dy;
        if (d2 > R * R) continue;
        const rr = r * (0.8 + 0.42 * MW.noise(cx * 0.03, cy * 0.03, 7));
        if (d2 >= rr * rr) continue;
        const idx = j * gw + i, old = g[idx];
        if (old !== kind) { g[idx] = kind; this.dirty.add(old); changed = true; }
      }
    }
    if (changed) { this.dirty.add(kind); this.rev++; }
    return changed;
  };

  Terrain.prototype._bboxes = function () {
    const gw = this.gw, gh = this.gh, g = this.grid;
    const bb = [];
    for (let k = 0; k < NK; k++) bb.push({ x0: gw, y0: gh, x1: -1, y1: -1 });
    for (let j = 0, p = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++, p++) {
        const b = bb[g[p]];
        if (i < b.x0) b.x0 = i;
        if (i > b.x1) b.x1 = i;
        if (j < b.y0) b.y0 = j;
        b.y1 = j;
      }
    }
    for (let k = 0; k < NK; k++) this.bbox[k] = bb[k].x1 < 0 ? null : bb[k];
  };

  // Recalcula los contornos de los biomas modificados.
  Terrain.prototype.build = function () {
    if (!this.dirty.size) return false;
    this._bboxes();
    for (const k of this.dirty) if (k !== 0) this.paths[k] = this._buildKind(k);
    this.dirty.clear();
    return true;
  };

  Terrain.prototype._buildKind = function (k) {
    const bb = this.bbox[k];
    if (!bb) return null;
    const gw = this.gw, gh = this.gh, grid = this.grid;
    const EW = gw + 2 * PAD, EH = gh + 2 * PAD, f = this._f, t = this._t, next = this._next;
    const x0 = bb.x0 === 0 ? 0 : bb.x0 + PAD - 3, x1 = bb.x1 === gw - 1 ? EW - 1 : bb.x1 + PAD + 3;
    const y0 = bb.y0 === 0 ? 0 : bb.y0 + PAD - 3, y1 = bb.y1 === gh - 1 ? EH - 1 : bb.y1 + PAD + 3;

    // Máscara (replicando el borde hacia el margen, con un anillo exterior en cero)
    for (let y = y0; y <= y1; y++) {
      const gy = MW.clamp(y - PAD, 0, gh - 1) * gw, edgeY = y === 0 || y === EH - 1;
      for (let x = x0; x <= x1; x++) {
        f[y * EW + x] = (!edgeY && x !== 0 && x !== EW - 1 && grid[gy + MW.clamp(x - PAD, 0, gw - 1)] === k) ? 1 : 0;
      }
    }
    // Desenfoque [1 2 1] separable, dos pasadas
    for (let it = 0; it < 2; it++) {
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const i = y * EW + x;
          t[i] = ((x > x0 ? f[i - 1] : f[i]) + 2 * f[i] + (x < x1 ? f[i + 1] : f[i])) * 0.25;
        }
      }
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const i = y * EW + x;
          f[i] = ((y > y0 ? t[i - EW] : t[i]) + 2 * t[i] + (y < y1 ? t[i + EW] : t[i])) * 0.25;
        }
      }
    }
    if (y0 === 0) for (let x = x0; x <= x1; x++) f[x] = 0;
    if (y1 === EH - 1) for (let x = x0; x <= x1; x++) f[y1 * EW + x] = 0;
    if (x0 === 0) for (let y = y0; y <= y1; y++) f[y * EW] = 0;
    if (x1 === EW - 1) for (let y = y0; y <= y1; y++) f[y * EW + x1] = 0;

    // Marching squares: cada segmento va de un borde de celda a otro (interior a mano fija)
    next.fill(-1);
    const starts = [];
    const link = (a, b) => { next[a] = b; starts.push(a); };
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = y * EW + x;
        const c = (f[i] >= 0.5 ? 8 : 0) | (f[i + 1] >= 0.5 ? 4 : 0) | (f[i + EW + 1] >= 0.5 ? 2 : 0) | (f[i + EW] >= 0.5 ? 1 : 0);
        if (c === 0 || c === 15) continue;
        const T = i * 2, L = i * 2 + 1, R = (i + 1) * 2 + 1, B = (i + EW) * 2;
        switch (c) {
          case 1: link(B, L); break;
          case 2: link(R, B); break;
          case 3: link(R, L); break;
          case 4: link(T, R); break;
          case 5: link(T, R); link(B, L); break;
          case 6: link(T, B); break;
          case 7: link(T, L); break;
          case 8: link(L, T); break;
          case 9: link(B, T); break;
          case 10: link(L, T); link(R, B); break;
          case 11: link(R, T); break;
          case 12: link(L, R); break;
          case 13: link(B, R); break;
          case 14: link(L, B); break;
        }
      }
    }

    // Encadenar en lazos cerrados y suavizar
    const path = new Path2D(), X = [], Y = [];
    for (let s = 0; s < starts.length; s++) {
      let e = starts[s];
      if (next[e] < 0) continue;
      X.length = 0; Y.length = 0;
      while (e >= 0 && next[e] >= 0) {
        const cell = e >> 1, ex = cell % EW, ey = (cell / EW) | 0;
        let px, py;
        if (e & 1) { const a = f[cell], b = f[cell + EW]; px = ex; py = ey + (0.5 - a) / (b - a); }
        else { const a = f[cell], b = f[cell + 1]; px = ex + (0.5 - a) / (b - a); py = ey; }
        X.push((px - PAD + 0.5) * CELL); Y.push((py - PAD + 0.5) * CELL);
        const n = next[e]; next[e] = -1; e = n;
      }
      const n = X.length;
      if (n < 4) continue;
      path.moveTo((X[n - 1] + X[0]) / 2, (Y[n - 1] + Y[0]) / 2);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        path.quadraticCurveTo(X[i], Y[i], (X[i] + X[j]) / 2, (Y[i] + Y[j]) / 2);
      }
      path.closePath();
    }
    return path;
  };

  // Serialización compacta (RLE + base64)
  Terrain.prototype.encode = function () {
    const g = this.grid, out = [];
    let i = 0;
    while (i < g.length) {
      const v = g[i];
      let n = 1;
      while (i + n < g.length && g[i + n] === v && n < 255) n++;
      out.push(n, v); i += n;
    }
    let s = '';
    for (let j = 0; j < out.length; j += 8192) s += String.fromCharCode.apply(null, out.slice(j, j + 8192));
    return btoa(s);
  };

  Terrain.decode = function (str, len) {
    const s = atob(str), g = new Uint8Array(len);
    let p = 0;
    for (let i = 0; i + 1 < s.length && p < len; i += 2) {
      const n = s.charCodeAt(i), v = s.charCodeAt(i + 1);
      g.fill(v < NK ? v : 0, p, Math.min(len, p + n)); p += n;
    }
    return g;
  };

  MW.Terrain = Terrain;
})(window.MW);
