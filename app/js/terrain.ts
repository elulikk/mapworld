// MapWorld — terreno: una grilla fina de biomas que se pinta con pincel y de la que
// se extraen contornos suaves (marching squares) para dibujar con cualquier skin.
import { MW } from './mw.ts';
import { clamp, noise } from './util.ts';

export const CELL = 4;
export const KINDS = ['land', 'water', 'grass', 'forest', 'desert', 'snow', 'swamp', 'waste'] as const;
export type KindName = (typeof KINDS)[number];
export const KIND_INDEX = {} as Record<KindName, number>;
KINDS.forEach((k, i) => { KIND_INDEX[k] = i; });
const NK = KINDS.length;
// Margen fuera del mapa: los contornos se cierran ahí para que las costas no dibujen
// una línea a lo largo del borde del mapa.
const PAD = 20;

/** Recuadro en celdas de la grilla (inclusive). */
export interface CellBox { x0: number; y0: number; x1: number; y1: number }
/** Lazo cerrado de un contorno, en coordenadas del mapa, con su recuadro [x0, y0, x1, y1]. */
export interface Loop { x: Float32Array; y: Float32Array; bb: [number, number, number, number] }
/** Recuadro [x0, y0, x1, y1]. */
export type Rect = [number, number, number, number];

export class Terrain {
  w: number; h: number;
  /** Ancho y alto de la grilla, en celdas. */
  gw: number; gh: number;
  /** Bioma de cada celda (índice de KINDS), fila por fila. */
  grid: Uint8Array;
  /** Contorno de cada bioma (null: no hay o es el fondo). */
  paths: (Path2D | null)[];
  loops: (Loop[] | null)[];
  bbox: (CellBox | null)[];
  /** Biomas a recalcular en el próximo build. */
  dirty: Set<number>;
  /** Sube con cada cambio de la grilla. */
  rev: number;
  private _f: Float32Array;
  private _t: Float32Array;
  /** Campo suavizado de cada bioma (se guarda: al pintar solo se recalcula alrededor del pincel). */
  field: (Float32Array | null)[];
  /** Celdas cambiadas desde el último build: [i0, j0, i1, j1]. */
  win: Rect | null;
  /** Hay que recalcular los campos enteros. */
  allField: boolean;
  private _next: Int32Array;

  constructor(w: number, h: number, fillKind?: number) {
    this.w = w; this.h = h;
    this.gw = Math.ceil(w / CELL); this.gh = Math.ceil(h / CELL);
    this.grid = new Uint8Array(this.gw * this.gh);
    if (fillKind) this.grid.fill(fillKind);
    this.paths = new Array(NK).fill(null);
    this.loops = new Array(NK).fill(null);
    this.bbox = new Array(NK).fill(null);
    this.dirty = new Set();
    this.rev = 0;
    const EW = this.gw + 2 * PAD, EH = this.gh + 2 * PAD;
    this._f = new Float32Array(EW * EH);
    this._t = new Float32Array(EW * EH);
    this.field = new Array(NK).fill(null);
    this.win = null;
    this.allField = true;
    this._next = new Int32Array(EW * EH * 2);
    this.markAll();
  }

  markAll(): void {
    for (let k = 0; k < NK; k++) this.dirty.add(k);
    this.allField = true;
    this.rev++;
  }

  setGrid(g: Uint8Array): void { this.grid = g; this.markAll(); };

  kindAt(x: number, y: number): number {
    const i = clamp((x / CELL) | 0, 0, this.gw - 1), j = clamp((y / CELL) | 0, 0, this.gh - 1);
    return this.grid[j * this.gw + i];
  }

  // Pinta un círculo de borde irregular. Devuelve true si cambió algo.
  paint(x: number, y: number, r: number, kind: number): boolean {
    const gw = this.gw, gh = this.gh, g = this.grid, R = r * 1.22;
    const i0 = Math.max(0, Math.floor((x - R) / CELL)), i1 = Math.min(gw - 1, Math.ceil((x + R) / CELL));
    const j0 = Math.max(0, Math.floor((y - R) / CELL)), j1 = Math.min(gh - 1, Math.ceil((y + R) / CELL));
    let changed = false;
    for (let j = j0; j <= j1; j++) {
      const cy = (j + 0.5) * CELL, dy = cy - y;
      for (let i = i0; i <= i1; i++) {
        const cx = (i + 0.5) * CELL, dx = cx - x, d2 = dx * dx + dy * dy;
        if (d2 > R * R) continue;
        const rr = r * (0.8 + 0.42 * noise(cx * 0.03, cy * 0.03, 7));
        if (d2 >= rr * rr) continue;
        const idx = j * gw + i, old = g[idx];
        if (old !== kind) { g[idx] = kind; this.dirty.add(old); changed = true; }
      }
  }
    if (changed) {
      this.dirty.add(kind); this.rev++;
      const w = this.win;
      this.win = w ? [Math.min(w[0], i0), Math.min(w[1], j0), Math.max(w[2], i1), Math.max(w[3], j1)] : [i0, j0, i1, j1];
  }
    return changed;
  }

  private _bboxes(): void {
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
  }

  // Recalcula los contornos de los biomas modificados.
  build(): boolean {
    if (!this.dirty.size) return false;
    this._bboxes();
    const win = this.allField ? null : this.win;
    for (const k of this.dirty) if (k !== 0) { this._field(k, win); this.paths[k] = this._buildKind(k); }
    this.dirty.clear(); this.win = null; this.allField = false;
    return true;
  }

  // Campo del bioma k: su máscara (1 donde está, replicando el borde del mapa hacia el margen, con un
  // anillo exterior en cero) desenfocada con [1 4 6 4 1]/16 en x y después en y (lo mismo que dos pasadas
  // de [1 2 1]). win = celdas cambiadas: solo se recalcula ahí (+2, lo que alcanza el desenfoque) y da
  // exactamente lo mismo que recalcularlo entero. Sin win, entero.
  /** @internal */
  _field(k: number, win: Rect | null): void {
    const gw = this.gw, gh = this.gh, grid = this.grid, EW = gw + 2 * PAD, EH = gh + 2 * PAD;
    let f = this.field[k];
    if (!f) { f = this.field[k] = new Float32Array(EW * EH); win = null; }
    const m = this._f, t = this._t;
    // Una celda del borde de la grilla se replica en todo el margen: si la ventana lo toca, llega hasta afuera
    const X0 = win && win[0] > 0 ? win[0] + PAD - 2 : 0, X1 = win && win[2] < gw - 1 ? win[2] + PAD + 2 : EW - 1;
    const Y0 = win && win[1] > 0 ? win[1] + PAD - 2 : 0, Y1 = win && win[3] < gh - 1 ? win[3] + PAD + 2 : EH - 1;
    const mX0 = Math.max(0, X0 - 2), mX1 = Math.min(EW - 1, X1 + 2), mY0 = Math.max(0, Y0 - 2), mY1 = Math.min(EH - 1, Y1 + 2);
    for (let y = mY0; y <= mY1; y++) {
      const o = y * EW;
      if (y === 0 || y === EH - 1) { m.fill(0, o + mX0, o + mX1 + 1); continue; }
      const gy = clamp(y - PAD, 0, gh - 1) * gw;
      for (let x = mX0; x <= mX1; x++) {
        m[o + x] = x !== 0 && x !== EW - 1 && grid[gy + clamp(x - PAD, 0, gw - 1)] === k ? 1 : 0;
      }
  }
    const ex = (x: number) => (x < 0 ? 0 : x > EW - 1 ? EW - 1 : x), ey = (y: number) => (y < 0 ? 0 : y > EH - 1 ? EH - 1 : y);
    for (let y = mY0; y <= mY1; y++) {
      const o = y * EW;
      for (let x = X0; x <= X1; x++) {
        const i = o + x;
        t[i] = x >= 2 && x <= EW - 3
          ? (m[i - 2] + 4 * (m[i - 1] + m[i + 1]) + 6 * m[i] + m[i + 2]) * 0.0625
          : (m[o + ex(x - 2)] + 4 * (m[o + ex(x - 1)] + m[o + ex(x + 1)]) + 6 * m[i] + m[o + ex(x + 2)]) * 0.0625;
      }
  }
    for (let y = Y0; y <= Y1; y++) {
      const a = ey(y - 2) * EW, b = ey(y - 1) * EW, o = y * EW, c = ey(y + 1) * EW, d = ey(y + 2) * EW;
      for (let x = X0; x <= X1; x++) f[o + x] = (t[a + x] + 4 * (t[b + x] + t[c + x]) + 6 * t[o + x] + t[d + x]) * 0.0625;
  }
    if (Y0 === 0) f.fill(0, X0, X1 + 1);
    if (Y1 === EH - 1) f.fill(0, Y1 * EW + X0, Y1 * EW + X1 + 1);
    if (X0 === 0) for (let y = Y0; y <= Y1; y++) f[y * EW] = 0;
    if (X1 === EW - 1) for (let y = Y0; y <= Y1; y++) f[y * EW + X1] = 0;
  }

  private _buildKind(k: number): Path2D | null {
    const bb = this.bbox[k];
    this.loops[k] = null;
    if (!bb) return null;
    const gw = this.gw, gh = this.gh, grid = this.grid;
    const EW = gw + 2 * PAD, EH = gh + 2 * PAD, next = this._next;
    const x0 = bb.x0 === 0 ? 0 : bb.x0 + PAD - 3, x1 = bb.x1 === gw - 1 ? EW - 1 : bb.x1 + PAD + 3;
    const y0 = bb.y0 === 0 ? 0 : bb.y0 + PAD - 3, y1 = bb.y1 === gh - 1 ? EH - 1 : bb.y1 + PAD + 3;

    const f = this.field[k]!; // build() siempre calcula el campo antes

    // Marching squares: cada segmento va de un borde de celda a otro (interior a mano fija)
    next.fill(-1, y0 * EW * 2, (y1 + 1) * EW * 2); // solo las filas que se usan
    const starts: number[] = [];
    const link = (a: number, b: number) => { next[a] = b; starts.push(a); };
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

    // Encadenar en lazos cerrados y suavizar (los puntos de cada lazo se guardan para localPath)
    const path = new Path2D(), X: number[] = [], Y: number[] = [], loops: Loop[] = [];
    this.loops[k] = loops;
    for (let s = 0; s < starts.length; s++) {
      let e = starts[s];
      if (next[e] < 0) continue;
      X.length = 0; Y.length = 0;
      while (e >= 0 && next[e] >= 0) {
        const cell = e >> 1, ex = cell % EW, ey = (cell / EW) | 0;
        let px: number, py: number;
        if (e & 1) { const a = f[cell], b = f[cell + EW]; px = ex; py = ey + (0.5 - a) / (b - a); }
        else { const a = f[cell], b = f[cell + 1]; px = ex + (0.5 - a) / (b - a); py = ey; }
        X.push((px - PAD + 0.5) * CELL); Y.push((py - PAD + 0.5) * CELL);
        const n = next[e]; next[e] = -1; e = n;
      }
      const n = X.length;
      if (n < 4) continue;
      path.moveTo((X[n - 1] + X[0]) / 2, (Y[n - 1] + Y[0]) / 2);
      let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        path.quadraticCurveTo(X[i], Y[i], (X[i] + X[j]) / 2, (Y[i] + Y[j]) / 2);
        if (X[i] < bx0) bx0 = X[i]; if (X[i] > bx1) bx1 = X[i];
        if (Y[i] < by0) by0 = Y[i]; if (Y[i] > by1) by1 = Y[i];
      }
      path.closePath();
      loops.push({ x: Float32Array.from(X), y: Float32Array.from(Y), bb: [bx0, by0, bx1, by1] });
  }
    return path;
  }

  // Solo los tramos del contorno del bioma k que pasan por el recuadro r = [x0, y0, x1, y1]: para trazar
  // la costa al redibujar un pedacito sin recorrer el contorno entero. Son las mismas curvas que el
  // contorno completo; los cortes quedan fuera del recuadro (r ya trae el margen del grosor del trazo).
  localPath(k: number, r: Rect): Path2D | null {
    const loops = this.loops[k];
    if (!loops) return this.paths[k];
    const path = new Path2D(), x0 = r[0], y0 = r[1], x1 = r[2], y1 = r[3];
    for (const L of loops) {
      const b = L.bb;
      if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) continue;
      const X = L.x, Y = L.y, n = X.length;
      const inside = (i: number) => X[i] >= x0 && X[i] <= x1 && Y[i] >= y0 && Y[i] <= y1;
      const mid = (i: number): [number, number] => { const j = (i + 1) % n; return [(X[i] + X[j]) / 2, (Y[i] + Y[j]) / 2]; };
      const seg = (i: number) => { const m = mid(i); path.quadraticCurveTo(X[i], Y[i], m[0], m[1]); };
      if (b[0] >= x0 && b[2] <= x1 && b[1] >= y0 && b[3] <= y1) { // entero adentro: el lazo cerrado
        const m = mid(n - 1); path.moveTo(m[0], m[1]);
        for (let i = 0; i < n; i++) seg(i);
        path.closePath();
        continue;
      }
      // tramos abiertos: arrancar en un punto de afuera para no partir un tramo en dos
      let s = 0;
      while (s < n && inside(s)) s++;
      if (s === n) s = 0;
      let open = false;
      for (let c = 1; c <= n; c++) {
        const i = (s + c) % n;
        if (inside(i)) {
          if (!open) { const m = mid((i - 1 + n) % n); path.moveTo(m[0], m[1]); open = true; }
          seg(i);
        } else if (open) { seg(i); open = false; } // un segmento más, así el corte queda bien afuera
      }
  }
    return path;
  }

  // Serialización compacta (RLE + base64)
  encode(): string {
    const g = this.grid, out: number[] = [];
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
  }

  static decode(str: string, len: number): Uint8Array {
    const s = atob(str), g = new Uint8Array(len);
    let p = 0;
    for (let i = 0; i + 1 < s.length && p < len; i += 2) {
      const n = s.charCodeAt(i), v = s.charCodeAt(i + 1);
      g.fill(v < NK ? v : 0, p, Math.min(len, p + n)); p += n;
  }
    return g;
  }
}

// Compatibilidad con los módulos .js que todavía usan MW
MW.CELL = CELL;
MW.KINDS = KINDS;
MW.KIND_INDEX = KIND_INDEX;
MW.Terrain = Terrain;
