// MapWorld — utilidades: azar con semilla, ruido y geometría de polilíneas.
import { MW } from './mw.ts';

/** Polilínea plana: [x0, y0, x1, y1, …] */
export type Pts = number[];

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const uid = (): string => Math.random().toString(36).slice(2, 10);

/** Generador pseudoaleatorio con semilla (mulberry32): devuelve números en [0, 1). */
export function rng(seed: number): () => number {
  let a = seed | 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash entero -> [0, 1) */
export function hash(x: number, y: number, s: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Ruido de valor suavizado. `period` lo vuelve repetible (para texturas en mosaico). */
export function noise(x: number, y: number, s: number, period?: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  let x0 = xi, x1 = xi + 1, y0 = yi, y1 = yi + 1;
  if (period) { x0 = mod(x0, period); x1 = mod(x1, period); y0 = mod(y0, period); y1 = mod(y1, period); }
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Ruido fractal: `oct` octavas de noise (4 si no se indica). */
export function fbm(x: number, y: number, s: number, oct?: number, period?: number): number {
  let v = 0, amp = 0.5, f = 1, tot = 0;
  for (let i = 0; i < (oct || 4); i++) {
    v += amp * noise(x * f, y * f, s + i * 17, period ? period * f : 0);
    tot += amp; amp *= 0.5; f *= 2;
  }
  return v / tot;
}

// ---- Polilíneas planas [x0,y0,x1,y1,...] ----

/** Simplificación Ramer–Douglas–Peucker */
export function simplify(pts: Pts, tol: number): Pts {
  const n = pts.length / 2;
  if (n < 3) return pts.slice();
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const stack = [0, n - 1], t2 = tol * tol;
  while (stack.length) {
    const b = stack.pop()!, a = stack.pop()!;
    const ax = pts[a * 2], ay = pts[a * 2 + 1], dx = pts[b * 2] - ax, dy = pts[b * 2 + 1] - ay;
    const l2 = dx * dx + dy * dy || 1e-9;
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i * 2], py = pts[i * 2 + 1];
      const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
      const ex = ax + t * dx - px, ey = ay + t * dy - py, d = ex * ex + ey * ey;
      if (d > md) { md = d; mi = i; }
    }
    if (md > t2) { keep[mi] = 1; stack.push(a, mi, mi, b); }
  }
  const out: Pts = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i * 2], pts[i * 2 + 1]);
  return out;
}

/** Suavizado de Chaikin (polilínea abierta, conserva extremos) */
export function chaikin(pts: Pts, iters: number): Pts {
  let p = pts;
  for (let k = 0; k < iters; k++) {
    const n = p.length / 2;
    if (n < 3) break;
    const o = [p[0], p[1]];
    for (let i = 0; i < n - 1; i++) {
      const x0 = p[i * 2], y0 = p[i * 2 + 1], x1 = p[i * 2 + 2], y1 = p[i * 2 + 3];
      o.push(0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1, 0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1);
    }
    o.push(p[p.length - 2], p[p.length - 1]);
    p = o;
  }
  return p;
}

/** Remuestreo a paso constante */
export function resample(pts: Pts, step: number): Pts {
  const n = pts.length / 2, out = [pts[0], pts[1]];
  let acc = 0;
  for (let i = 1; i < n; i++) {
    let x0 = pts[i * 2 - 2], y0 = pts[i * 2 - 1];
    const x1 = pts[i * 2], y1 = pts[i * 2 + 1];
    let dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
    while (d > 0 && acc + d >= step) {
      const t = (step - acc) / d;
      x0 += dx * t; y0 += dy * t; out.push(x0, y0);
      dx = x1 - x0; dy = y1 - y0; d = Math.hypot(dx, dy); acc = 0;
    }
    acc += d;
  }
  const lx = pts[pts.length - 2], ly = pts[pts.length - 1];
  if (Math.hypot(lx - out[out.length - 2], ly - out[out.length - 1]) > step * 0.3) out.push(lx, ly);
  return out;
}

export function polyLength(pts: Pts): number {
  let l = 0;
  for (let i = 2; i < pts.length; i += 2) l += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return l;
}

/** Distancia mínima de un punto a una polilínea */
export function distToPoly(pts: Pts, x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const ax = pts[i], ay = pts[i + 1], dx = pts[i + 2] - ax, dy = pts[i + 3] - ay;
    const l2 = dx * dx + dy * dy || 1e-9;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / l2, 0, 1);
    const d = Math.hypot(ax + t * dx - x, ay + t * dy - y);
    if (d < best) best = d;
  }
  if (pts.length === 2) best = Math.hypot(pts[0] - x, pts[1] - y);
  return best;
}

/** '#rrggbb' -> [r, g, b] */
export function hexRGB(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
export function rgba(hex: string, a: number): string {
  const c = hexRGB(hex);
  return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
}

Object.assign(MW, { clamp, lerp, uid, rng, hash, noise, fbm, simplify, chaikin, resample, polyLength, distToPoly, hexRGB, rgba });
