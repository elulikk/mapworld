// MapWorld — editor: acciones de las herramientas (pincel de terreno, sellos, edificios, goma,
// trazos con puentes automáticos) y selección / búsqueda de objetos.
import { MW, W, H, D, S, R, E, sizes, view } from './ctx.js';
import { live, schedule } from './view.js';
import { pushHistory } from './history.js';
import { refreshOpts } from './ui.js';

// ------------------------------------------------------------ selección y búsqueda
export function hitCircle(o) {
  if (o.kind === 'compass') return { x: o.x, y: o.y, r: 58 * o.s };
  const d = o.t === 'stamp' ? D.STAMPS[o.kind] : D.PLACES[o.kind], hr = (d ? d.hit : 16) * o.s;
  return { x: o.x, y: o.y - hr * (o.kind === 'dot' ? 0 : 0.7), r: hr };
}
function hits(o, p, tol) {
  if (o.t === 'label') {
    const a = -(o.angle || 0), dx = p.x - o.x, dy = p.y - o.y;
    const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    return Math.abs(lx) < (o._w || 60) / 2 + 6 + tol && Math.abs(ly) < (o._h || 20) / 2 + 4 + tol;
  }
  if (o.t === 'line') return MW.distToPoly(o.pts, p.x, p.y) < 7 / view.z + (o.kind === 'river' ? 5 : o.kind === 'street' || o.kind === 'dirt' || o.kind === 'bridge' ? 5 : 2) * (o.w || 1) + tol;
  if (o.t === 'bldg') return D.bldgHit(o, p.x, p.y) || (tol > 0 && MW.distToPoly(o.pts.concat(o.pts.slice(0, 2)), p.x, p.y) < tol);
  const c = hitCircle(o);
  return Math.hypot(p.x - c.x, p.y - c.y) < c.r + tol;
}
export function hitTest(p) {
  const objs = S.objects;
  for (let i = objs.length - 1; i >= 0; i--) if (objs[i].t === 'label' && hits(objs[i], p, 0)) return objs[i];
  const pts = objs.filter((o) => o.t === 'stamp' || o.t === 'place').sort((a, b) => b.y - a.y);
  for (const o of pts) if (hits(o, p, 0)) return o;
  for (let i = objs.length - 1; i >= 0; i--) if (objs[i].t === 'bldg' && hits(objs[i], p, 0)) return objs[i];
  for (let i = objs.length - 1; i >= 0; i--) if (objs[i].t === 'line' && hits(objs[i], p, 0)) return objs[i];
  return null;
}
export function select(o) { E.selected = o; refreshOpts(); schedule(); if (MW.props) MW.props.update(); }
export function removeObj(o) {
  const i = S.objects.indexOf(o);
  if (i >= 0) { S.objects.splice(i, 1); if (o.t === 'line' || o.t === 'bldg') S.lineRev++; }
  if (E.selected === o) select(null);
  R.dirty = true; schedule();
}

// ------------------------------------------------------------ pincel de edificios
// Genera manzanas alineadas con la calle más cercana.
// Densidad 1..5: tamaño de planta, separación y cantidad de pisos.
const DPARAM = [null,
  { min: 13, max: 20, gap: 16, fl: [1, 1], big: 0 },
  { min: 16, max: 26, gap: 11, fl: [1, 2], big: 0.1 },
  { min: 20, max: 34, gap: 8, fl: [2, 4], big: 0.3 },
  { min: 26, max: 44, gap: 6, fl: [4, 9], big: 0.7 },
  { min: 32, max: 56, gap: 5, fl: [9, 24], big: 1 },
];
const STREETS = { street: 1, dirt: 1, road: 1, highway: 1, trail: 1, bridge: 1, river: 1, creek: 1, wall: 1, fence: 1 };
export function genBuildings(p) {
  const rad = sizes.area, P = DPARAM[sizes.density], R2 = rad + 80;
  const near = (o) => {
    if (o.pts) { for (let i = 0; i < o.pts.length; i += 2) if (Math.abs(o.pts[i] - p.x) < R2 && Math.abs(o.pts[i + 1] - p.y) < R2) return true; return false; }
    return Math.abs(o.x - p.x) < R2 && Math.abs(o.y - p.y) < R2;
  };
  const lines = S.objects.filter((o) => o.t === 'line' && STREETS[o.kind] && near(o));
  const blds = S.objects.filter((o) => o.t === 'bldg' && near(o)).map((o) => {
    let cx = 0, cy = 0, r = 0; const n = o.pts.length / 2;
    for (let i = 0; i < o.pts.length; i += 2) { cx += o.pts[i]; cy += o.pts[i + 1]; }
    cx /= n; cy /= n;
    for (let i = 0; i < o.pts.length; i += 2) r = Math.max(r, Math.hypot(o.pts[i] - cx, o.pts[i + 1] - cy));
    return { x: cx, y: cy, r: r * 0.85 };
  });
  const pls = S.objects.filter((o) => o.t === 'place' && near(o));
  // orientación: tangente de la calle más cercana
  let ang = 0, bd = 1e9;
  for (const l of lines) {
    if (l.kind === 'river' || l.kind === 'creek') continue;
    for (let i = 0; i + 3 < l.pts.length; i += 2) {
      const mx = (l.pts[i] + l.pts[i + 2]) / 2, my = (l.pts[i + 1] + l.pts[i + 3]) / 2, d = Math.hypot(mx - p.x, my - p.y);
      if (d < bd) { bd = d; ang = Math.atan2(l.pts[i + 3] - l.pts[i + 1], l.pts[i + 2] - l.pts[i]); }
    }
  }
  const tx = Math.cos(ang), ty = Math.sin(ang), nx = -ty, ny = tx;
  const step = (P.min + P.max) / 2 + P.gap;
  let added = 0;
  for (let u = -rad; u <= rad; u += step) {
    for (let v = -rad; v <= rad; v += step) {
      if (u * u + v * v > rad * rad || Math.random() < 0.12) continue;
      const bw = P.min + Math.random() * (P.max - P.min), bdp = P.min * 0.8 + Math.random() * (P.max - P.min) * 0.7;
      const cx = p.x + tx * u + nx * v + (Math.random() - 0.5) * P.gap * 0.6, cy = p.y + ty * u + ny * v + (Math.random() - 0.5) * P.gap * 0.6;
      if (cx < 20 || cy < 30 || cx > W - 20 || cy > H - 15) continue;
      const half = Math.hypot(bw, bdp) / 2;
      if (S.terrain.kindAt(cx, cy) === 1) continue;
      if (lines.some((l) => MW.distToPoly(l.pts, cx, cy) < (l.kind === 'river' ? 6 : l.kind === 'fence' || l.kind === 'wall' ? 1 : 5) * (l.w || 1) + half * 0.75 + 2)) continue;
      if (blds.some((b) => Math.hypot(b.x - cx, b.y - cy) < b.r + half * 0.85 + P.gap * 0.5)) continue;
      if (pls.some((o) => Math.hypot(o.x - cx, o.y - 8 - cy) < half + 14)) continue;
      const a = bw / 2, b = bdp / 2, pts = [];
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pts.push(Math.round((cx + tx * a * su + nx * b * sv) * 10) / 10, Math.round((cy + ty * a * su + ny * b * sv) * 10) / 10);
      const fl = P.fl[0] + Math.floor(Math.random() * (P.fl[1] - P.fl[0] + 1));
      const o = { id: MW.uid(), t: 'bldg', kind: Math.random() < P.big ? 'big' : 'house', pts: pts };
      if (fl > 1) o.fl = fl;
      S.objects.push(o); live(o, true); blds.push({ x: cx, y: cy, r: half * 0.85 }); added++;
    }
  }
  // los árboles que quedan debajo de los edificios nuevos se sacan
  if (added) {
    const fresh = blds.slice(-added);
    S.objects = S.objects.filter((o) => !(o.t === 'stamp' && /tree|pine|bush|sakura/.test(o.kind) && fresh.some((b) => Math.hypot(b.x - o.x, b.y - o.y) < b.r + 4)));
    S.lineRev++; // el mapa se rehace al soltar (settle)
  }
}

// ------------------------------------------------------------ sellos
// Separación entre sellos de cada tipo (pincel y sembrado al arrastrar)
export function stampSpacing(k) {
  const f = k === 'hill' ? 1.3 : k === 'tree' || k === 'pine' || k === 'cactus' || k === 'sakura' ? 0.55 : k === 'rocks' ? 0.8 : k === 'bigtree' ? 2 : 1;
  return 30 * sizes.stamp * f;
}
// Pincel de sellos: llena un círculo con sellos separados entre sí
export function brushStamps(p) {
  const rad = sizes.area, k = E.tool.k, sp = stampSpacing(k);
  const n = Math.ceil(((Math.PI * rad * rad) / (sp * sp)) * 1.3);
  const near = S.objects.filter((o) => (o.t === 'stamp' || o.t === 'place') && Math.abs(o.x - p.x) < rad + sp && Math.abs(o.y - p.y) < rad + sp);
  let added = 0;
  for (let i = 0; i < n * 4 && added < n; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * rad;
    const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
    if (x < 20 || y < 30 || x > W - 20 || y > H - 15) continue;
    if (k !== 'rocks' && S.terrain.kindAt(x, y) === 1) continue;
    if (!near.every((o) => Math.hypot(o.x - x, (o.y - y) * 1.3) > (o.t === 'place' ? 40 : sp * 0.85))) continue;
    const o = { id: MW.uid(), t: 'stamp', kind: k, x: x, y: y, s: sizes.stamp * (0.85 + Math.random() * 0.3), seed: (Math.random() * 1e6) | 0 };
    S.objects.push(o); live(o, true); near.push(o); added++;
  }
}
export function addStamp(x, y) {
  const o = { id: MW.uid(), t: 'stamp', kind: E.tool.k, x: x, y: y, s: sizes.stamp * (0.88 + Math.random() * 0.24), seed: (Math.random() * 1e6) | 0 };
  S.objects.push(o); live(o, true);
}

// ------------------------------------------------------------ pincel de terreno y goma
const PAINT_PAD = 96;
export function paintSeg(a, b) {
  const tool = E.tool;
  const r = sizes.terrain, kind = MW.KIND_INDEX[tool.k], d = Math.hypot(b.x - a.x, b.y - a.y);
  const n = Math.max(1, Math.ceil(d / Math.max(2, r * 0.25)));
  let ch = false;
  for (let i = 1; i <= n; i++) ch = S.terrain.paint(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, r, kind) || ch;
  if (!ch) return;
  let full = false;
  if (tool.k === 'water') {
    // el agua se lleva todo lo que no flota (las rocas y la rosa de los vientos se quedan)
    const n = S.objects.length;
    S.objects = S.objects.filter((o) => !((o.t === 'stamp' || o.t === 'place') && o.kind !== 'compass' && o.kind !== 'rocks' &&
      S.terrain.kindAt(o.x, o.y) === 1));
    full = S.objects.length !== n;
    if (E.selected && S.objects.indexOf(E.selected) < 0) select(null);
  }
  // Solo se redibuja el recuadro que tocó el pincel, con margen para lo que cambia alrededor:
  // el borde suavizado, la costa y los árboles y matas que se acomodan cerca.
  const m = r * 1.22 + PAINT_PAD * (S.scale === 'town' ? 1.3 : 1);
  if (full) R.dirty = true;
  else R.dirtyRect(Math.min(a.x, b.x) - m, Math.min(a.y, b.y) - m, Math.max(a.x, b.x) + m, Math.max(a.y, b.y) + m);
  schedule();
}
export function eraseAt(p) {
  const r = sizes.erase;
  const victims = S.objects.filter((o) => !o.lock && hits(o, p, r));
  if (!victims.length) return;
  if (!E.drag.hist) { pushHistory(); E.drag.hist = true; }
  for (const o of victims) removeObj(o);
}

// ------------------------------------------------------------ trazos: lo que pisan y puentes
// Una calle o un río nuevo se lleva los edificios, árboles y lugares que pisa (mitad del ancho por tipo).
const CLEAR = { river: 5.5, creek: 2.4, street: 5, dirt: 4.5, road: 3.5, highway: 5.5, trail: 2 };
export function clearUnder(l) {
  const hw = CLEAR[l.kind];
  if (!hw) return 0;
  const m = hw * (l.w || 1);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < l.pts.length; i += 2) { x0 = Math.min(x0, l.pts[i]); x1 = Math.max(x1, l.pts[i]); y0 = Math.min(y0, l.pts[i + 1]); y1 = Math.max(y1, l.pts[i + 1]); }
  const pad = m + 80, before = S.objects.length;
  const far = (x, y) => x < x0 - pad || x > x1 + pad || y < y0 - pad || y > y1 + pad;
  S.objects = S.objects.filter((o) => {
    if (o === l || o.lock) return true;
    if (o.t === 'bldg') {
      if (far(o.pts[0], o.pts[1])) return true;
      const n = o.pts.length / 2;
      for (let i = 0; i < n; i++) { // vértices y puntos medios de cada pared
        const j = (i + 1) % n, ax = o.pts[i * 2], ay = o.pts[i * 2 + 1], bx = o.pts[j * 2], by = o.pts[j * 2 + 1];
        if (MW.distToPoly(l.pts, ax, ay) < m + 1 || MW.distToPoly(l.pts, (ax + bx) / 2, (ay + by) / 2) < m + 1) return false;
      }
      for (let i = 0; i < l.pts.length; i += 2) if (D.bldgHit(o, l.pts[i], l.pts[i + 1])) return false;
      return true;
    }
    if (o.t === 'stamp') return far(o.x, o.y) || MW.distToPoly(l.pts, o.x, o.y) >= m + 5 * o.s;
    if (o.t === 'place' && o.kind !== 'compass') return far(o.x, o.y) || MW.distToPoly(l.pts, o.x, o.y - 4 * o.s) >= m + 8 * o.s;
    return true;
  });
  if (E.selected && S.objects.indexOf(E.selected) < 0) select(null);
  return before - S.objects.length;
}

// Puentes automáticos: los tramos de una calle que quedan sobre agua se convierten en puente.
const ROADW = { street: 9, dirt: 8, road: 6, highway: 10, trail: 4 }; // ancho base de cada tipo de calle
const waterHalf = (l) => (l.kind === 'river' ? 5 : 2) * (l.w || 1) + 1;
function bridgesFor(road, wetTest) {
  const q = MW.resample(road.pts, 4), n = q.length / 2, wet = new Uint8Array(n), out = [];
  for (let i = 0; i < n; i++) wet[i] = wetTest(q[i * 2], q[i * 2 + 1]) ? 1 : 0;
  let i = 0;
  while (i < n) {
    if (!wet[i]) { i++; continue; }
    let j = i;
    // se saltean huecos chicos (hasta 2 muestras) para no partir un puente en pedacitos
    while (j + 1 < n && (wet[j + 1] || (j + 2 < n && wet[j + 2]) || (j + 3 < n && wet[j + 3]))) j++;
    const a = Math.max(0, i - 3), b = Math.min(n - 1, j + 3);
    if (b - a >= 3) {
      out.push({
        id: MW.uid(), t: 'line', kind: 'bridge', pts: q.slice(a * 2, (b + 1) * 2).map((v) => Math.round(v * 10) / 10),
        w: Math.max(0.45, (ROADW[road.kind] * (road.w || 1) * 1.3) / 12), seed: (Math.random() * 1e6) | 0,
      });
    }
    i = j + 1;
  }
  return out;
}
export function addBridges(nl) {
  let made = [];
  if (ROADW[nl.kind]) { // calle nueva: puente donde pisa mar, lago, río o arroyo
    const waters = S.objects.filter((o) => o.t === 'line' && (o.kind === 'river' || o.kind === 'creek'));
    made = bridgesFor(nl, (x, y) => S.terrain.kindAt(x, y) === 1 || waters.some((l) => MW.distToPoly(l.pts, x, y) < waterHalf(l)));
  } else if (nl.kind === 'river' || nl.kind === 'creek') { // río nuevo: puente en cada calle que cruza
    const hw = waterHalf(nl);
    for (const o of S.objects) if (o.t === 'line' && ROADW[o.kind]) made = made.concat(bridgesFor(o, (x, y) => MW.distToPoly(nl.pts, x, y) < hw));
  }
  for (const b of made) S.objects.push(b);
  return made.length;
}
