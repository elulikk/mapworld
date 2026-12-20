// MapWorld — editor: generadores de mapas (continente, archipiélago, pueblo al azar y plantillas).
// Solo arman los datos (grilla de terreno y objetos); quien los llama los aplica al mapa.
// No dependen del editor ni del DOM: reciben el terreno del mapa (medidas y biomas) y corren en Node.
import { MW } from '../mw.ts';
import '../util.ts';
import '../terrain.ts';
import '../templates.js';

// Terreno de un mundo nuevo: 'sea' | 'land' | 'continent' | 'archi', con montañas y colinas.
export function buildWorld(T, type, bias, seed) {
  bias = bias || {};
  const W = T.w, H = T.h, gw = T.gw, gh = T.gh, g = new Uint8Array(gw * gh);
  const objs = [];
  if (type === 'sea') g.fill(1);
  else if (type === 'land') g.fill(0);
  else {
    const archi = type === 'archi', sc = archi ? 1 / 42 : 1 / 95, thr = archi ? 0.52 : 0.2;
    const Hh = new Float32Array(gw * gh), Tt = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++) {
        const idx = j * gw + i, nx = i / gw - 0.5, ny = j / gh - 0.5, d = Math.hypot(nx * 1.15, ny * 1.6) * 2;
        const e = MW.fbm(i * sc, j * sc, seed, 5);
        const h = archi ? e - 0.18 * d * d : e - 0.42 * Math.pow(d, 1.6) + 0.02;
        Hh[idx] = h;
        if (h < thr) { g[idx] = 1; continue; }
        const tt = j / gh + (MW.fbm(i / 80, j / 80, seed + 9, 3) - 0.5) * 0.45 + (bias.tt || 0);
        const m = MW.fbm(i / 60, j / 60, seed + 5, 3) + (bias.m || 0);
        Tt[idx] = tt;
        let k = 0;
        if (tt < 0.13) k = 5;
        else if (h < thr + 0.025 && m > 0.56) k = 6;
        else if (tt > 0.7 && m < 0.48) k = 4;
        else if (m > 0.58) k = 3;
        else if (m < 0.36 && tt > 0.4) k = 7;
        else if (m > 0.47) k = 2;
        g[idx] = k;
      }
    }
    const rnd = MW.rng(seed);
    let count = 0, volcano = 0;
    const maxVolc = bias.volcano || 1;
    for (let y = 60; y < H - 50 && count < 300; y += 24) {
      for (let x = 50; x < W - 50 && count < 300; x += 26) {
        const px = x + (rnd() - 0.5) * 16, py = y + (rnd() - 0.5) * 14;
        const idx = ((py / MW.CELL) | 0) * gw + ((px / MW.CELL) | 0);
        if (g[idx] === 1 || g[idx] === 6 || Hh[idx] < thr + 0.05) continue;
        const f = Math.abs(MW.fbm(px / 330, py / 330, seed + 13, 3) - 0.5);
        if (f < 0.012) {
          let kind = Tt[idx] < 0.3 || rnd() < 0.15 ? 'peak' : 'mountain';
          if (volcano < maxVolc && rnd() < 0.02 * maxVolc) { kind = 'volcano'; volcano++; }
          objs.push({ id: MW.uid(), t: 'stamp', kind: kind, x: px, y: py, s: 0.85 + rnd() * 0.45, seed: (rnd() * 1e6) | 0 });
          count++;
        } else if (f < 0.026 && rnd() < 0.3) {
          objs.push({ id: MW.uid(), t: 'stamp', kind: 'hill', x: px, y: py, s: 0.8 + rnd() * 0.35, seed: (rnd() * 1e6) | 0 });
          count++;
        }
      }
    }
  }
  return { g: g, objs: objs };
}

// Pueblo al azar: arroyo, calle principal con transversales, puentes, casas, plaza, lugares y detalles.
// Devuelve { g, objects, name }.
export function townData(T, seed = (Math.random() * 1e6) | 0) {
  const W = T.w, H = T.h, rnd = MW.rng(seed), gw = T.gw, gh = T.gh, g = new Uint8Array(gw * gh);
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      const x = i * MW.CELL, y = j * MW.CELL, n = MW.fbm(i / 45, j / 45, seed, 4);
      const edge = 1 - Math.min(1, Math.min(x, W - x, y, H - y) / 420);
      g[j * gw + i] = n + 0.3 * edge > 0.63 ? 3 : n < 0.37 ? 0 : 2;
    }
  }
  // Bioma en la grilla nueva (no en la del mapa abierto, que todavía es el anterior)
  const kindAt = (x, y) => g[MW.clamp((y / MW.CELL) | 0, 0, gh - 1) * gw + MW.clamp((x / MW.CELL) | 0, 0, gw - 1)];
  const pick = (a) => a[(rnd() * a.length) | 0];
  const wig = (a, b, amp) => {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, A = L * amp * (rnd() < 0.5 ? -1 : 1), ph = rnd() * 6, pts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, off = Math.sin(t * Math.PI) * A + Math.sin(t * Math.PI * 3 + ph) * L * 0.02;
      pts.push(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
    }
    return MW.chaikin(pts, 2).map((v) => Math.round(v * 10) / 10);
  };
  const line = (kind, pts, w, name) => ({ id: MW.uid(), t: 'line', kind: kind, pts: pts, w: w, seed: (rnd() * 1e6) | 0, name: name });
  const names = ['Los Pinos', 'Las Truchas', 'Del Arroyo', 'Los Castaños', 'Las Ardillas', 'Del Bosque', 'La Cascada', 'Los Abetos', 'Las Retamas', 'El Molino'];
  const objs = [], streets = [], bldgs = [], pois = [];

  const creek = line('creek', wig({ x: W * (0.15 + rnd() * 0.25), y: -30 }, { x: W * (0.55 + rnd() * 0.3), y: H + 30 }, 0.1), 3.2, 'Arroyo ' + pick(['del Medio', 'Hondo', 'Claro', 'de las Piedras']));
  const y0 = H * (0.45 + rnd() * 0.1), main = line('street', wig({ x: -30, y: y0 }, { x: W + 30, y: H * (0.42 + rnd() * 0.16) }, 0.04), 1.5, 'Calle Principal');
  streets.push(main);
  const mainY = (x) => { let best = 0, bd = 1e9; for (let i = 0; i < main.pts.length; i += 2) { const d = Math.abs(main.pts[i] - x); if (d < bd) { bd = d; best = main.pts[i + 1]; } } return best; };
  const sx = [0.12, 0.27, 0.4, 0.6, 0.74, 0.88].map((f) => W * (f + (rnd() - 0.5) * 0.04));
  sx.forEach((x, i) => {
    const up = i % 2 === 0 ? -1 : 1, my = mainY(x), len = 280 + rnd() * 300;
    streets.push(line(rnd() < 0.35 ? 'street' : 'dirt', wig({ x: x, y: my }, { x: x + (rnd() - 0.5) * 220, y: my + up * len }, 0.06), 1.05, names[i]));
  });
  // puentes donde una calle cruza el arroyo
  const bridges = [];
  for (const s of streets) {
    for (let i = 0; i < s.pts.length; i += 2) {
      if (MW.distToPoly(creek.pts, s.pts[i], s.pts[i + 1]) > 6) continue;
      const cx = s.pts[i], cy = s.pts[i + 1], seg = [];
      for (let j = 0; j < s.pts.length; j += 2) if (Math.hypot(s.pts[j] - cx, s.pts[j + 1] - cy) < 26) seg.push(s.pts[j], s.pts[j + 1]);
      if (seg.length >= 4) bridges.push(line('bridge', seg, 1.15 * s.w));
      break;
    }
  }
  const nearStreet = (x, y, m) => streets.some((s) => MW.distToPoly(s.pts, x, y) < 7 * s.w + m);
  const free = (x, y, m) => x > 30 && y > 60 && x < W - 30 && y < H - 30 && !nearStreet(x, y, m) &&
    MW.distToPoly(creek.pts, x, y) > m + 6 && bldgs.every((b) => Math.hypot(b.cx - x, b.cy - y) > m + 16) && pois.every((p) => Math.hypot(p.x - x, p.y - y) > m + 22);

  // plaza e iglesia en el centro
  const px = W * (0.48 + (rnd() - 0.5) * 0.1), py = mainY(px) - 95;
  pois.push({ id: MW.uid(), t: 'place', kind: 'plaza', x: px, y: py + 40, s: 2.2 });
  pois.push({ id: MW.uid(), t: 'place', kind: 'church', x: px + 120, y: py + 20, s: 1.5, label: 'Capilla ' + pick(['San José', 'del Valle', 'Santa Rita']) });

  // casas a los costados de las calles
  for (const s of streets) {
    const q = MW.resample(s.pts, 44), n = q.length / 2;
    for (let i = 1; i < n - 1; i++) {
      let tx = q[i * 2 + 2] - q[i * 2 - 2], ty = q[i * 2 + 3] - q[i * 2 - 1];
      const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const nx = -ty, ny = tx;
      for (const side of [-1, 1]) {
        if (rnd() < 0.22) continue;
        const bw = 20 + rnd() * 14, bd = 15 + rnd() * 9, off = 7 * s.w + 7 + bd / 2 + rnd() * 5;
        const cx = q[i * 2] + nx * side * off, cy = q[i * 2 + 1] + ny * side * off;
        if (!free(cx, cy, bd / 2 - 1) || kindAt(cx, cy) === 1) continue;
        const a = bw / 2, b = bd / 2, P = [];
        for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(Math.round((cx + tx * a * u + nx * b * v) * 10) / 10, Math.round((cy + ty * a * u + ny * b * v) * 10) / 10);
        bldgs.push({ id: MW.uid(), t: 'bldg', kind: rnd() < 0.1 ? 'big' : 'house', pts: P, cx: cx, cy: cy });
      }
    }
  }
  // lugares y detalles
  const put = (kind, s, label, tries, test) => {
    for (let i = 0; i < (tries || 400); i++) {
      const x = 60 + rnd() * (W - 120), y = 120 + rnd() * (H - 180);
      if (!free(x, y, 18) || (test && !test(x, y))) continue;
      pois.push({ id: MW.uid(), t: 'place', kind: kind, x: x, y: y, s: s, label: label });
      return true;
    }
    return false;
  };
  const nearMain = (x, y) => MW.distToPoly(main.pts, x, y) < 120;
  const nearCreek = (x, y) => MW.distToPoly(creek.pts, x, y) < 60;
  const nearPlaza = (x, y) => Math.hypot(x - px, y - py) < 170;
  put('inn', 1.4, 'Hostería ' + pick(['del Bosque', 'Los Alerces', 'El Refugio']), 600, nearMain);
  put('store', 1.3, 'Almacén ' + pick(['Don Pepe', 'La Esquina', 'El Rancho']), 600, nearMain);
  put('school', 1.3, 'Escuela N° ' + (1 + ((rnd() * 300) | 0)), 600, nearMain);
  put('mill', 1.4, 'Molino Viejo', 600, nearCreek);
  put('lookout', 1.3, 'Mirador ' + pick(['del Cerro', 'del Cóndor', 'Las Nubes']), 600, (x, y) => y < H * 0.3);
  put('camp', 1.3, 'Camping ' + pick(['Los Pinos', 'El Arroyo', 'Las Lajas']), 600, (x, y) => kindAt(x, y) === 3 || kindAt(x, y) === 2);
  put('pool', 1.1, null, 400, nearMain);
  for (let i = 0; i < 2; i++) put('garden', 1.2, null, 300);
  for (let i = 0; i < 3; i++) put('bench', 1, null, 300, nearPlaza);
  put('fountain', 1.2, null, 300, nearPlaza);
  for (let i = 0; i < 3; i++) put('grill', 1.1, null, 300);
  for (let i = 0; i < 4; i++) put('dog', 1.1, null, 300);
  for (let i = 0; i < 3; i++) put('horse', 1.2, null, 300);
  for (let i = 0; i < 4; i++) put('car', 1.1, null, 300, (x, y) => MW.distToPoly(main.pts, x, y) < 40);
  // cascada sobre el arroyo
  const ci = (2 + rnd() * (creek.pts.length / 2 - 4)) | 0;
  pois.push({ id: MW.uid(), t: 'place', kind: 'waterfall', x: creek.pts[ci * 2], y: creek.pts[ci * 2 + 1] + 6, s: 1.4, label: 'Cascada ' + pick(['Escondida', 'del Duende', 'Velo de Novia']) });
  // árboles y cerros
  const stamps = [];
  for (let i = 0, n = 0; i < 6000 && n < 260; i++) {
    const x = 30 + rnd() * (W - 60), y = 60 + rnd() * (H - 90), k = kindAt(x, y);
    if (k === 1 || !free(x, y, 12) || stamps.some((o) => Math.hypot(o.x - x, (o.y - y) * 1.3) < 26)) continue;
    const kind = k === 3 ? (rnd() < 0.5 ? 'pine' : 'tree') : rnd() < 0.35 ? 'bush' : rnd() < 0.5 ? 'tree' : 'pine';
    if (k !== 3 && rnd() < 0.55) continue;
    stamps.push({ id: MW.uid(), t: 'stamp', kind: kind, x: x, y: y, s: 1.5 + rnd() * 0.5, seed: (rnd() * 1e6) | 0 }); n++;
  }
  for (let i = 0; i < 5; i++) {
    const x = W * (0.1 + i * 0.2 + (rnd() - 0.5) * 0.08), y = 130 + rnd() * 40;
    if (free(x, y, 40)) stamps.push({ id: MW.uid(), t: 'stamp', kind: 'mountain', x: x, y: y, s: 2.4 + rnd() * 0.8, seed: (rnd() * 1e6) | 0 });
  }
  // textos
  const labels = [{ id: MW.uid(), t: 'label', kind: 'title', text: 'Villa ' + pick(['Serrana', 'del Arroyo', 'Los Alerces', 'Las Lajas']), x: W / 2, y: 70, size: 64, angle: 0 }];
  for (const p of pois) {
    if (p.label) labels.push({ id: MW.uid(), t: 'label', kind: 'place', text: p.label, x: p.x, y: p.y + 18, size: 17, angle: 0 });
    delete p.label;
  }
  labels.push({ id: MW.uid(), t: 'label', kind: 'place', text: 'Plaza Central', x: px, y: py + 54, size: 18, angle: 0 });
  for (const b of bldgs) { delete b.cx; delete b.cy; }
  objs.push({ id: MW.uid(), t: 'place', kind: 'compass', x: W - 130, y: H - 140, s: 0.85 });

  return { g: g, objects: [creek].concat(streets, bridges, bldgs, stamps, pois, objs, labels), name: labels[0].text };
}

// Plantilla: arma el mundo, lo pone en el terreno del mapa (los lugares se ubican mirando el agua)
// y devuelve los objetos. Quien llama guarda el historial antes.
export function templateObjects(T, tpl, seed = (Math.random() * 1e6) | 0) {
  const W = T.w, H = T.h, rnd = MW.rng(seed + 77);
  const w = buildWorld(T, tpl.land, tpl.bias, seed);
  T.setGrid(w.g);
  const objs = w.objs, lines = [], placed = [], labels = [], extras = [];
  const water = (x, y) => x < 0 || y < 0 || x >= W || y >= H || T.kindAt(x, y) === 1;
  const landOK = (x, y, m) => x > 90 && y > 150 && x < W - 90 && y < H - 90 &&
    !water(x, y) && !water(x + m, y) && !water(x - m, y) && !water(x, y + m) && !water(x, y - m);
  const coastal = (x, y) => { for (let a = 0; a < 8; a++) if (water(x + Math.cos(a * Math.PI / 4) * 36, y + Math.sin(a * Math.PI / 4) * 36)) return true; return false; };
  const far = (list, x, y, d) => list.every((o) => Math.hypot(o.x - x, o.y - y) > d);
  const stamps = objs.filter((o) => o.t === 'stamp');
  const K = tpl.labelK || 1;

  // Camino ondulado entre dos puntos
  function wiggle(a, b, amp) {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const A = L * amp * (rnd() < 0.5 ? -1 : 1), ph = rnd() * 6, pts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, off = Math.sin(t * Math.PI) * A + Math.sin(t * Math.PI * 3 + ph) * L * 0.03 * Math.sin(t * Math.PI);
      pts.push(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
    }
    return MW.chaikin(pts, 2).map((v) => Math.round(v * 10) / 10);
  }
  const wet = (pts) => { for (let i = 4; i < pts.length - 4; i += 4) if (water(pts[i], pts[i + 1])) return true; return false; };

  // 1. lugares
  for (const kind of tpl.places) {
    for (let i = 0; i < 700; i++) {
      const x = 90 + rnd() * (W - 180), y = 150 + rnd() * (H - 240);
      if (kind === 'port' ? !(landOK(x, y, 4) && coastal(x, y)) : !landOK(x, y, 55)) continue;
      if (!far(placed, x, y, i < 350 ? 240 : 150) || !far(stamps, x, y, 60)) continue;
      placed.push({ id: MW.uid(), t: 'place', kind: kind, x: x, y: y, s: 1.5 });
      break;
    }
  }
  // 2. caminos: cada lugar se une con el más cercano de los anteriores
  if (tpl.road) {
    for (let i = 1; i < placed.length; i++) {
      let best = null, bd = 1e9;
      for (let j = 0; j < i; j++) { const d = Math.hypot(placed[i].x - placed[j].x, placed[i].y - placed[j].y); if (d < bd) { bd = d; best = placed[j]; } }
      if (!best || bd > 950) continue;
      const pts = wiggle({ x: placed[i].x, y: placed[i].y + 4 }, { x: best.x, y: best.y + 4 }, 0.1);
      if (wet(pts)) continue;
      lines.push({ id: MW.uid(), t: 'line', kind: tpl.road2 && rnd() < 0.4 ? tpl.road2 : tpl.road, pts: pts, w: 1, seed: (rnd() * 1e6) | 0 });
    }
  }
  // 3. ríos: nacen al pie de una montaña y bajan al agua más cercana
  const sources = stamps.filter((o) => o.kind === 'mountain' || o.kind === 'peak').sort(() => rnd() - 0.5);
  let rivers = 0;
  for (const m of sources) {
    if (rivers >= (tpl.rivers || 0)) break;
    let target = null;
    for (let r = 40; r < 1400 && !target; r += 40) {
      for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2, x = m.x + Math.cos(ang) * r, y = m.y + 8 + Math.sin(ang) * r;
        if (water(x, y) && x > 0 && y > 0 && x < W && y < H) { target = { x: x, y: y, ang: ang }; break; }
      }
    }
    if (!target || !far(lines.filter((l) => l.kind === 'river').map((l) => ({ x: l.pts[0], y: l.pts[1] })), m.x, m.y, 250)) continue;
    const end = { x: target.x + Math.cos(target.ang) * 40, y: target.y + Math.sin(target.ang) * 40 };
    lines.push({ id: MW.uid(), t: 'line', kind: 'river', pts: wiggle({ x: m.x, y: m.y + 8 }, end, 0.14), w: 0.9 + rnd() * 0.5, seed: (rnd() * 1e6) | 0 });
    rivers++;
  }
  // 4. detalles sembrados y cerca de los lugares
  for (const e of tpl.scatter || []) {
    const kinds = e.on.map((k) => MW.KIND_INDEX[k]);
    for (let i = 0, n = 0; i < e.n * 40 && n < e.n; i++) {
      const x = 90 + rnd() * (W - 180), y = 150 + rnd() * (H - 240);
      if (kinds.indexOf(T.kindAt(x, y)) < 0 || !landOK(x, y, 10) || !far(placed, x, y, 60) || !far(stamps, x, y, 40)) continue;
      extras.push({ id: MW.uid(), t: 'stamp', kind: e.k, x: x, y: y, s: 0.9 + rnd() * 0.35, seed: (rnd() * 1e6) | 0 }); n++;
    }
  }
  const homes = placed.filter((p) => p.kind !== 'port');
  for (const e of tpl.near || []) {
    for (let i = 0, n = 0; i < e.n * 20 && n < e.n && homes.length; i++) {
      const p = homes[(rnd() * homes.length) | 0], a = rnd() * Math.PI * 2, d = 50 + rnd() * 40;
      const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d * 0.6 + 10;
      if (!landOK(x, y, 8) || !far(placed.concat(extras), x, y, 34)) continue;
      extras.push({ id: MW.uid(), t: 'place', kind: e.k, x: x, y: y, s: 1.3 }); n++;
    }
  }
  // 5. textos: nombres de lugares, regiones, mares y título
  const names = (tpl.names || []).slice();
  for (const p of placed) {
    const text = names.shift(); if (!text) break;
    labels.push({ id: MW.uid(), t: 'label', kind: 'place', text: text, x: p.x, y: p.y + (p.kind === 'dot' ? 24 : 20), size: Math.round(22 * K), angle: 0 });
  }
  for (const text of tpl.regions || []) {
    for (let i = 0; i < 500; i++) {
      const x = 250 + rnd() * (W - 500), y = 200 + rnd() * (H - 350);
      if (!landOK(x, y, 150) || !far(placed, x, y, 160) || !far(labels, x, y, 260)) continue;
      labels.push({ id: MW.uid(), t: 'label', kind: 'region', text: text, x: x, y: y, size: Math.round(42 * K), angle: (rnd() - 0.5) * 0.2 });
      break;
    }
  }
  for (const text of tpl.seas || []) {
    for (let i = 0; i < 500; i++) {
      const x = 200 + rnd() * (W - 400), y = 180 + rnd() * (H - 330), m = 160;
      if (!(water(x, y) && water(x + m, y) && water(x - m, y) && water(x, y + 60) && water(x, y - 60))) continue;
      if (!far(labels, x, y, 300) || (x > W - 330 && y > H - 330)) continue;
      labels.push({ id: MW.uid(), t: 'label', kind: 'water', text: text, x: x, y: y, size: Math.round(32 * K), angle: (rnd() - 0.5) * 0.3 });
      break;
    }
  }
  labels.push({ id: MW.uid(), t: 'label', kind: 'title', text: tpl.name, x: W / 2, y: 95, size: Math.round(72 * K), angle: 0 });
  extras.push({ id: MW.uid(), t: 'place', kind: 'compass', x: W - 160, y: H - 170, s: 1 });

  return lines.concat(objs, extras, placed, labels);
}
