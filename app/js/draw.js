'use strict';
// MapWorld — dibujo de elementos: relieve, árboles, lugares, líneas, textos y rosa de los vientos.
// Todo se dibuja con código usando los colores del skin activo.
(function (MW) {
  const TAU = Math.PI * 2;
  const D = MW.draw = {};

  function ink(ctx, sk, lw, color) {
    ctx.strokeStyle = color || sk.ink;
    ctx.lineWidth = (lw || 1) * sk.lw;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  }
  function poly(ctx, p) {
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
  }
  // puntos intermedios con temblor entre A y B (sin incluir extremos)
  function wobble(r, ax, ay, bx, by, n, amp) {
    const out = [], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    for (let i = 1; i < n; i++) {
      const t = i / n, o = (r() - 0.5) * amp;
      out.push(ax + dx * t + nx * o, ay + dy * t + ny * o);
    }
    return out;
  }
  D.smooth = function (ctx, p) {
    ctx.moveTo(p[0], p[1]);
    if (p.length < 6) { ctx.lineTo(p[p.length - 2], p[p.length - 1]); return; }
    for (let i = 2; i < p.length - 2; i += 2) {
      ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
    }
    ctx.lineTo(p[p.length - 2], p[p.length - 1]);
  };

  // ---------------------------------------------------------------- relieve
  D.mountain = function (ctx, sk, x, y, s, seed, kind) {
    const r = MW.rng(seed), c = sk.c, vol = kind === 'volcano', peak = kind === 'peak';
    const w = 23 * s * (0.85 + 0.3 * r()), h = (peak ? 40 : vol ? 30 : 29) * s * (0.85 + 0.35 * r());
    const px = x + (r() - 0.5) * w * 0.35, py = y - h;
    const top = vol ? [px - w * 0.22, py + h * 0.14, px + w * 0.22, py + h * 0.14] : [px, py];
    const tlx = top[0], tly = top[1], trx = top[top.length - 2], try_ = top[top.length - 1];
    const L = [x - w, y].concat(wobble(r, x - w, y, tlx, tly, 4, w * 0.13));
    const R = wobble(r, trx, try_, x + w, y, 4, w * 0.13).concat([x + w, y]);
    const outline = L.concat(top, R);

    ctx.beginPath(); poly(ctx, outline); ctx.closePath();
    ctx.fillStyle = c.mtn; ctx.fill();

    // cara en sombra: desde la cima hasta un pie de cresta
    const fx = x + w * (0.05 + 0.3 * r());
    const ridge = [trx, try_].concat(wobble(r, trx, try_, fx, y, 3, w * 0.12), [fx, y]);
    ctx.beginPath(); poly(ctx, [trx, try_].concat(R));
    for (let i = ridge.length - 2; i >= 0; i -= 2) ctx.lineTo(ridge[i], ridge[i + 1]);
    ctx.closePath();
    ctx.fillStyle = c.mtnShade; ctx.fill();
    if (sk.hatch) {
      ctx.save(); ctx.clip();
      ctx.beginPath();
      const step = 3.1 * s;
      for (let d = -h; d < w * 2 + h; d += step) { ctx.moveTo(x - w + d, y - h - 4); ctx.lineTo(x - w + d + h * 0.75, y + 4); }
      ink(ctx, sk, 0.6, MW.rgba(sk.ink.length === 7 ? sk.ink : '#000000', 0.5)); ctx.stroke();
      ctx.restore();
    }

    if (peak) { // casquete de nieve
      const a = L.slice(-2), b = R.slice(0, 2);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); poly(ctx, top.slice()); ctx.lineTo(b[0], b[1]);
      const n = 4;
      for (let i = 1; i < n; i++) {
        const t = i / n, zx = b[0] + (a[0] - b[0]) * t, zy = b[1] + (a[1] - b[1]) * t + (i % 2 ? h * 0.1 : -h * 0.02);
        ctx.lineTo(zx, zy);
      }
      ctx.closePath(); ctx.fillStyle = c.snow; ctx.fill();
      ink(ctx, sk, 0.6); ctx.stroke();
    }

    ctx.beginPath(); poly(ctx, outline); ink(ctx, sk, 1); ctx.stroke();
    ctx.beginPath(); poly(ctx, ridge); ink(ctx, sk, 0.7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + w * 0.3, y + 1); ctx.lineTo(x + w + 4 * s, y + 1);
    ctx.moveTo(x - w - 2 * s, y + 1); ctx.lineTo(x - w + 3 * s, y + 1);
    ink(ctx, sk, 0.6); ctx.stroke();

    if (vol) {
      const cx = px, cy = py + h * 0.14;
      ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.22, w * 0.07, 0, 0, TAU);
      ctx.fillStyle = c.lava; ctx.fill(); ink(ctx, sk, 0.8); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.08, cy + 1); ctx.quadraticCurveTo(cx - w * 0.2, cy + h * 0.3, cx - w * 0.12, cy + h * 0.55);
      ctx.moveTo(cx + w * 0.1, cy + 1); ctx.quadraticCurveTo(cx + w * 0.05, cy + h * 0.25, cx + w * 0.2, cy + h * 0.42);
      ctx.strokeStyle = c.lava; ctx.lineWidth = 2.2 * s; ctx.stroke();
      ctx.fillStyle = c.smoke;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.arc(cx + (i - 1) * 4 * s + r() * 3 * s, cy - (8 + i * 8) * s, (3.5 + i * 1.6) * s, 0, TAU); ctx.fill();
      }
    }
  };

  function bez(t, a, b, c, d) { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; }

  D.hill = function (ctx, sk, x, y, s, seed) {
    const r = MW.rng(seed), w = 24 * s * (0.8 + 0.4 * r()), h = 11 * s * (0.8 + 0.4 * r());
    const P = [x - w, y, x - w * 0.55, y - h * 1.35, x + w * 0.45, y - h * 1.35, x + w, y];
    ctx.beginPath(); ctx.moveTo(P[0], P[1]); ctx.bezierCurveTo(P[2], P[3], P[4], P[5], P[6], P[7]); ctx.closePath();
    ctx.fillStyle = sk.c.hill; ctx.fill();
    ctx.beginPath(); ctx.moveTo(P[0], P[1]); ctx.bezierCurveTo(P[2], P[3], P[4], P[5], P[6], P[7]);
    ink(ctx, sk, 1); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const t = 0.6 + i * 0.09, bx = bez(t, P[0], P[2], P[4], P[6]), by = bez(t, P[1], P[3], P[5], P[7]);
      ctx.moveTo(bx - 1, by + 2); ctx.lineTo(bx - 4 * s, by + 2 + 4.5 * s);
    }
    ink(ctx, sk, 0.6); ctx.stroke();
  };

  D.rocks = function (ctx, sk, x, y, s, seed) {
    const r = MW.rng(seed);
    for (let k = 0; k < 3; k++) {
      const cx = x + (k - 1) * 8 * s + (r() - 0.5) * 3 * s, rad = (k === 1 ? 7 : 5) * s * (0.8 + 0.4 * r()), cy = y - rad * 0.3;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + (i / 6) * Math.PI, rr = rad * (0.75 + 0.35 * r());
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr * 0.95;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.closePath(); ctx.fillStyle = sk.c.rock; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - rad * 0.1, cy - rad * 0.7); ctx.lineTo(cx + rad * 0.15, cy - rad * 0.2);
      ink(ctx, sk, 0.5); ctx.stroke();
    }
  };

  D.tree = function (ctx, sk, x, y, s, seed, fill, stroke, lw) {
    const r = MW.rng(seed), R = 7 * s * (0.85 + 0.3 * r()), cy = y - R * 1.3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, cy + R * 0.5);
    ink(ctx, sk, (lw || 1) * 1.1, stroke || sk.c.trunk); ctx.stroke();
    canopy(ctx, sk, x, cy, R, r, fill, stroke, lw);
  };

  D.bigtree = function (ctx, sk, x, y, s, seed) {
    const r = MW.rng(seed), c = sk.c;
    ctx.beginPath();
    ctx.moveTo(x - 13 * s, y); ctx.quadraticCurveTo(x - 6 * s, y - 2 * s, x - 5 * s, y - 10 * s);
    ctx.lineTo(x - 4 * s, y - 30 * s); ctx.lineTo(x + 4 * s, y - 30 * s); ctx.lineTo(x + 5 * s, y - 10 * s);
    ctx.quadraticCurveTo(x + 6 * s, y - 2 * s, x + 14 * s, y);
    ctx.quadraticCurveTo(x + 4 * s, y - 1 * s, x + 1 * s, y + 1 * s); ctx.quadraticCurveTo(x - 3 * s, y - 1 * s, x - 13 * s, y);
    ctx.fillStyle = c.wood; ctx.fill(); ink(ctx, sk, 1.1); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 1.5 * s, y - 4 * s); ctx.lineTo(x - 1 * s, y - 24 * s);
    ctx.moveTo(x + 2 * s, y - 8 * s); ctx.lineTo(x + 2.2 * s, y - 20 * s);
    ink(ctx, sk, 0.6); ctx.stroke();
    canopy(ctx, sk, x - 13 * s, y - 38 * s, 13 * s, r);
    canopy(ctx, sk, x + 13 * s, y - 40 * s, 13 * s, r);
    canopy(ctx, sk, x, y - 54 * s, 17 * s, r);
  };

  D.cactus = function (ctx, sk, x, y, s) {
    const p = new Path2D();
    p.moveTo(x, y); p.lineTo(x, y - 22 * s);
    p.moveTo(x, y - 9 * s); p.lineTo(x - 7 * s, y - 9 * s); p.lineTo(x - 7 * s, y - 16 * s);
    p.moveTo(x, y - 12 * s); p.lineTo(x + 7 * s, y - 12 * s); p.lineTo(x + 7 * s, y - 19 * s);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = sk.ink; ctx.lineWidth = 6 * s + 2 * sk.lw; ctx.stroke(p);
    ctx.strokeStyle = sk.c.cactus || '#6f8f3e'; ctx.lineWidth = 6 * s; ctx.stroke(p);
    ctx.beginPath(); ctx.moveTo(x - 1 * s, y - 2 * s); ctx.lineTo(x - 1 * s, y - 20 * s);
    ink(ctx, sk, 0.5); ctx.stroke();
  };

  function canopy(ctx, sk, x, cy, R, r, fill, stroke, lw) {
    const n = 7, pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU - Math.PI / 2, rr = R * (0.85 + 0.2 * r());
      pts.push(x + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.92);
    }
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = pts[i * 2], ay = pts[i * 2 + 1], bx = pts[j * 2], by = pts[j * 2 + 1];
      const mx = (ax + bx) / 2, my = (ay + by) / 2, ox = mx - x, oy = my - cy, ol = Math.hypot(ox, oy) || 1;
      if (!i) ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(mx + (ox / ol) * R * 0.38, my + (oy / ol) * R * 0.38, bx, by);
    }
    ctx.closePath();
    ctx.fillStyle = fill || sk.c.tree; ctx.fill();
    ink(ctx, sk, lw || 1, stroke); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, cy, R * 0.6, 0.1 * Math.PI, 0.55 * Math.PI);
    ink(ctx, sk, (lw || 1) * 0.7, stroke ? stroke : sk.c.treeShade); ctx.stroke();
  }

  D.pine = function (ctx, sk, x, y, s, seed, fill, stroke, lw) {
    const r = MW.rng(seed), H = 20 * s * (0.85 + 0.3 * r()), W = 7 * s * (0.85 + 0.25 * r()), b = y - H * 0.15;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, b);
    ink(ctx, sk, (lw || 1) * 1.1, stroke || sk.c.trunk); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - H);
    const tiers = 3, th = (H * 0.85) / tiers;
    for (let i = 1; i <= tiers; i++) { const ww = W * (i / tiers); ctx.lineTo(x + ww, y - H + th * i); if (i < tiers) ctx.lineTo(x + ww * 0.45, y - H + th * i); }
    for (let i = tiers; i >= 1; i--) { const ww = W * (i / tiers); if (i < tiers) ctx.lineTo(x - ww * 0.45, y - H + th * i); ctx.lineTo(x - ww, y - H + th * i); }
    ctx.closePath();
    ctx.fillStyle = fill || sk.c.pine; ctx.fill(); ink(ctx, sk, lw || 1, stroke); ctx.stroke();
  };

  D.STAMPS = {
    mountain: { hit: 22, fn: (c, sk, o) => D.mountain(c, sk, o.x, o.y, o.s, o.seed, 'mountain') },
    peak: { hit: 24, fn: (c, sk, o) => D.mountain(c, sk, o.x, o.y, o.s, o.seed, 'peak') },
    volcano: { hit: 24, fn: (c, sk, o) => D.mountain(c, sk, o.x, o.y, o.s, o.seed, 'volcano') },
    hill: { hit: 20, fn: (c, sk, o) => D.hill(c, sk, o.x, o.y, o.s, o.seed) },
    rocks: { hit: 15, fn: (c, sk, o) => D.rocks(c, sk, o.x, o.y, o.s, o.seed) },
    tree: { hit: 12, fn: (c, sk, o) => D.tree(c, sk, o.x, o.y, o.s * 1.3, o.seed) },
    pine: { hit: 12, fn: (c, sk, o) => D.pine(c, sk, o.x, o.y, o.s * 1.3, o.seed) },
    bigtree: { hit: 48, fn: (c, sk, o) => D.bigtree(c, sk, o.x, o.y, o.s * 1.35, o.seed) },
    cactus: { hit: 13, fn: (c, sk, o) => D.cactus(c, sk, o.x, o.y, o.s) },
    sakura: { hit: 12, fn: (c, sk, o) => D.tree(c, sk, o.x, o.y, o.s * 1.4, o.seed, sk.c.blossom || '#f2b5c8') },
  };

  // ---------------------------------------------------------------- texturas de bioma
  // Dibuja muchos glifos pequeños de un bioma (puntos precalculados [x,y,...]).
  // Glifos unitarios (centrados en 0,0) que se copian con escala k: así sirven para mundo y para pueblo.
  const GLYPH = {
    grass: 'M-3.5 -4.5L-1 0M0 -6.5L0 0M3.5 -4.5L1 0',
    desert: 'M-8 0Q-1 -6 8 0',
    desert2: 'M-8 0Q-1 -6 8 0M-2 4L-1.6 4M4 5L4.4 5',
    snow: 'M-5 0L0 -4L5 0',
    swamp: 'M-7 0L7 0M-3 0L-4 -6M0 0L0 -8M3 0L4 -5M-10 4L-4 4',
    waste: 'M-6 0L-2 -2L1 1L6 -1M-2 4L-1.5 4M3 5L3.5 5',
    water: 'M-7 0Q-3.5 -4 0 0Q3.5 -4 7 0',
  };
  const GLYPH_P = {};
  // Sprites de bioma: cada glifo (árbol, pino, matas, olas…) se dibuja UNA vez por skin, tamaño y resolución
  // en una hoja, y después se estampa con drawImage (la placa de video copia miles en lote, en vez de
  // trazar miles de curvas). Los árboles usan NVAR variantes de forma, elegidas por la semilla de cada uno.
  const NVAR = 16, SHEETS = {};
  function sheet(key, n, box, scale, paint) {
    let sh = SHEETS[key];
    if (sh) return sh;
    const cols = Math.min(n, 8), rows = Math.ceil(n / cols);
    const cw = Math.ceil(box.w * scale), ch = Math.ceil(box.h * scale);
    const c = document.createElement('canvas'); c.width = cw * cols; c.height = ch * rows;
    const x = c.getContext('2d');
    for (let i = 0; i < n; i++) {
      x.setTransform(scale, 0, 0, scale, (i % cols) * cw + box.ox * scale, ((i / cols) | 0) * ch + box.oy * scale);
      paint(x, i);
    }
    sh = SHEETS[key] = { c: c, cw: cw, ch: ch, cols: cols, box: box, scale: scale };
    return sh;
  }
  // Escala real del lienzo (para que el sprite quede nítido: vista 1,5x, exportación 2x…)
  function ctxScale(ctx) {
    const m = ctx.getTransform();
    return Math.min(4, Math.max(0.5, Math.ceil(Math.hypot(m.a, m.b) * 4) / 4));
  }
  // ¿El sello en (x, y) queda fuera del recuadro? (box = tamaño del sello alrededor de su punto)
  function outside(rect, box) {
    if (!rect) return null;
    const x0 = rect[0] - (box.w - box.ox) - 1, x1 = rect[2] + box.ox + 1, y0 = rect[1] - (box.h - box.oy) - 1, y1 = rect[3] + box.oy + 1;
    return (x, y) => x < x0 || x > x1 || y < y0 || y > y1;
  }
  function stamp(ctx, sh, i, x, y, sc) {
    const b = sh.box, col = i % sh.cols, row = (i / sh.cols) | 0;
    // ajustado a la grilla de píxeles del lienzo, así no se ve borroso
    const dx = Math.round((x - b.ox) * sc) / sc, dy = Math.round((y - b.oy) * sc) / sc;
    ctx.drawImage(sh.c, col * sh.cw, row * sh.ch, sh.cw, sh.ch, dx, dy, sh.cw / sh.scale, sh.ch / sh.scale);
  }

  // rect (opcional): solo se estampan los que caen en ese recuadro (redibujo parcial al pintar)
  D.biome = function (ctx, sk, kind, pts, k, rect) {
    const g = sk.terrain[kind].glyph;
    k = k || 1;
    if (!g || !pts.length) return;
    const sc = ctxScale(ctx), sm = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    if (kind === 'forest') {
      const m = 10 * k + 4 + 2 * sk.lw, box = { w: 2 * m, h: 18 * k + 8 + 4 * sk.lw, ox: m, oy: 18 * k + 4 + 2 * sk.lw };
      const sh = sheet(sk.id + ':forest:' + k + ':' + sc, NVAR * 2, box, sc, (c, i) => {
        const seed = (i % NVAR) * 7919 + 13;
        if (i < NVAR) D.pine(c, sk, 0, 0, 0.62 * k, seed, g.fill, g.stroke, g.lw);
        else D.tree(c, sk, 0, 0, 0.8 * k, seed, g.fill, g.stroke, g.lw);
      });
      const out = outside(rect, box);
      for (let i = 0; i < pts.length; i += 3) {
        if (out && out(pts[i], pts[i + 1])) continue;
        const h = pts[i + 2], v = ((h * 1e6) | 0) % NVAR;
        stamp(ctx, sh, h < 0.3 ? v : NVAR + v, pts[i], pts[i + 1], sc);
      }
      ctx.imageSmoothingEnabled = sm;
      return;
    }
    const get = (n) => GLYPH_P[n] || (GLYPH_P[n] = new Path2D(GLYPH[n]));
    const lw = g.lw * Math.sqrt(k), m = 11 * k + lw + 2, box = { w: 2 * m, h: 2 * m, ox: m, oy: m };
    const names = kind === 'desert' ? ['desert', 'desert2'] : [kind];
    const sh = sheet(sk.id + ':' + kind + ':' + k + ':' + sc + ':' + g.stroke, names.length, box, sc, (c, i) => {
      c.scale(k, k);
      c.strokeStyle = g.stroke; c.lineWidth = lw / k; c.lineCap = 'round'; c.lineJoin = 'round';
      c.stroke(get(names[i]));
    });
    const out = outside(rect, box);
    for (let i = 0; i < pts.length; i += 3) {
      if (out && out(pts[i], pts[i + 1])) continue;
      stamp(ctx, sh, kind === 'desert' && pts[i + 2] > 0.5 ? 1 : 0, pts[i], pts[i + 1], sc);
    }
    ctx.imageSmoothingEnabled = sm;
  };

  // ---------------------------------------------------------------- lugares
  // --- Piezas comunes de los íconos. Cambian de forma según la temática del estilo (sk.bstyle),
  // así todos los objetos sueltos (casas, iglesias, castillos, torres…) se adaptan al estilo. ---
  function glowStroke(ctx, col, lw) {
    ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 5; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
  }
  // Detalle de pared: tablones (oeste/steampunk), rayado de sombra (tinta), contorno neón.
  function wallDetail(ctx, sk, x, y, w, h) {
    const st = sk.bstyle;
    if (st === 'plank' || st === 'brass') {
      ctx.beginPath();
      const n = Math.max(2, Math.round(h / 3.2));
      for (let i = 1; i < n; i++) { ctx.moveTo(x - w / 2, y - (h * i) / n); ctx.lineTo(x + w / 2, y - (h * i) / n); }
      ink(ctx, sk, 0.4, MW.rgba(sk.ink, 0.45)); ctx.stroke();
    } else if (st === 'ink' || st === 'slate') {
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { const yy = y - h * (0.12 + i * 0.22); ctx.moveTo(x + w / 2 - w * 0.3, yy); ctx.lineTo(x + w / 2 - 0.6, yy - h * 0.14); }
      ink(ctx, sk, 0.5, MW.rgba(sk.ink, 0.55)); ctx.stroke();
    }
  }
  function outline(ctx, sk, lw) {
    if (sk.bstyle === 'neon') glowStroke(ctx, sk.ink, lw * sk.lw);
    else { ink(ctx, sk, lw); ctx.stroke(); }
  }

  function house(ctx, sk, x, y, w, h, roof) {
    const st0 = sk.bstyle;
    ctx.beginPath(); ctx.rect(x - w / 2, y - h, w, h);
    ctx.fillStyle = st0 === 'plank' ? sk.c.wood : sk.c.wall; ctx.fill();
    wallDetail(ctx, sk, x, y, w, h);
    ctx.beginPath(); ctx.rect(x - w / 2, y - h, w, h); outline(ctx, sk, 0.9);
    if (themedRoof(ctx, sk, x, y, w, h, roof)) return;
    if (sk.bstyle === 'japan') { // techo japonés: aleros anchos con las puntas levantadas
      const e = w / 2 + w * 0.26, top = y - h - h * 0.7;
      ctx.beginPath(); ctx.moveTo(x - e, y - h - h * 0.12);
      ctx.quadraticCurveTo(x - w * 0.34, y - h + h * 0.02, x - w * 0.14, top);
      ctx.lineTo(x + w * 0.14, top);
      ctx.quadraticCurveTo(x + w * 0.34, y - h + h * 0.02, x + e, y - h - h * 0.12);
      ctx.quadraticCurveTo(x + w * 0.3, y - h + h * 0.22, x, y - h + h * 0.16);
      ctx.quadraticCurveTo(x - w * 0.3, y - h + h * 0.22, x - e, y - h - h * 0.12);
      ctx.closePath();
      ctx.fillStyle = roof === sk.c.roof2 ? sk.c.roof : sk.c.roof2; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    } else {
      const rh = sk.bstyle === 'slate' ? 1.3 : 0.85; // el Reino Oscuro tiene techos más empinados
      ctx.beginPath(); ctx.moveTo(x - w / 2 - 1.2, y - h); ctx.lineTo(x, y - h - h * rh); ctx.lineTo(x + w / 2 + 1.2, y - h); ctx.closePath();
      ctx.fillStyle = roof || sk.c.roof; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
      if (sk.bstyle === 'ink') { // sombra rayada en la mitad derecha del techo
        ctx.beginPath();
        for (let i = 1; i <= 3; i++) { const t = i / 4; ctx.moveTo(x + (w / 2) * t, y - h - h * rh * (1 - t)); ctx.lineTo(x + (w / 2) * t + w * 0.1, y - h); }
        ink(ctx, sk, 0.5, MW.rgba(sk.ink, 0.6)); ctx.stroke();
      }
    }
    if (w > 5) { ctx.fillStyle = sk.c.dark; ctx.fillRect(x - w * 0.14, y - h * 0.5, w * 0.28, h * 0.5); }
  }

  // Techos que no son a dos aguas. Devuelve true si ya dibujó techo y puerta.
  function themedRoof(ctx, sk, x, y, w, h, roof) {
    const st = sk.bstyle, c = sk.c, top = y - h;
    if (st === 'neon') { // caja con losa de neón, antena y ventanas encendidas
      const col = roof === c.roof2 ? c.roof2 : c.roof;
      ctx.beginPath(); ctx.rect(x - w / 2 - 1, top - 2, w + 2, 2); ctx.fillStyle = col; ctx.fill(); glowStroke(ctx, col, 0.8);
      ctx.beginPath(); ctx.moveTo(x + w * 0.28, top - 2); ctx.lineTo(x + w * 0.28, top - 2 - h * 0.6); glowStroke(ctx, sk.ink, 0.8);
      ctx.fillStyle = c.accent; ctx.fillRect(x + w * 0.28 - 0.9, top - 3 - h * 0.6, 1.8, 1.8);
      ctx.fillStyle = col;
      if (w > 5) { ctx.fillRect(x - w * 0.36, y - h * 0.72, w * 0.3, h * 0.2); ctx.fillStyle = c.accent; ctx.fillRect(x + w * 0.08, y - h * 0.45, w * 0.24, h * 0.45); }
      return true;
    }
    if (st === 'flat') { // moderna: losa plana y ventanal
      ctx.beginPath(); ctx.rect(x - w / 2 - 1.6, top - 2.2, w + 3.2, 2.2); ctx.fillStyle = roof || c.roof; ctx.fill(); ink(ctx, sk, 0.6); ctx.stroke();
      if (w > 5) {
        ctx.fillStyle = sk.terrain.water.fill; ctx.fillRect(x - w * 0.4, y - h * 0.75, w * 0.42, h * 0.42);
        ctx.fillStyle = c.dark; ctx.fillRect(x + w * 0.14, y - h * 0.55, w * 0.22, h * 0.55);
      }
      return true;
    }
    if (st === 'plank') { // oeste: fachada falsa escalonada y alero con postes
      const fh = h * 0.5;
      ctx.beginPath(); ctx.rect(x - w / 2 - 1, top - fh, w + 2, fh); ctx.fillStyle = roof || c.roof2; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.rect(x - w * 0.28, top - fh - h * 0.2, w * 0.56, h * 0.2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - w / 2 - 2.5, top + h * 0.28); ctx.lineTo(x + w / 2 + 2.5, top + h * 0.28);
      ctx.moveTo(x - w / 2 - 2, top + h * 0.28); ctx.lineTo(x - w / 2 - 2, y); ctx.moveTo(x + w / 2 + 2, top + h * 0.28); ctx.lineTo(x + w / 2 + 2, y);
      ink(ctx, sk, 0.8); ctx.stroke();
      if (w > 5) { ctx.fillStyle = c.dark; ctx.fillRect(x - w * 0.14, y - h * 0.5, w * 0.28, h * 0.5); }
      return true;
    }
    if (st === 'brass') { // steampunk: techo abovedado de cobre con chimenea y humo
      ctx.beginPath(); ctx.moveTo(x - w / 2 - 1.2, top); ctx.quadraticCurveTo(x, top - h * 1.25, x + w / 2 + 1.2, top); ctx.closePath();
      ctx.fillStyle = roof || c.roof; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.rect(x + w * 0.2, top - h * 0.95, w * 0.16, h * 0.6); ctx.fillStyle = c.dark; ctx.fill(); ink(ctx, sk, 0.6); ctx.stroke();
      ctx.fillStyle = c.smoke;
      ctx.beginPath(); ctx.arc(x + w * 0.34, top - h * 1.2, w * 0.1, 0, TAU); ctx.arc(x + w * 0.46, top - h * 1.5, w * 0.13, 0, TAU); ctx.fill();
      if (w > 5) {
        ctx.beginPath(); ctx.arc(x - w * 0.2, y - h * 0.55, w * 0.11, 0, TAU); ctx.fillStyle = c.dark; ctx.fill(); ink(ctx, sk, 0.5); ctx.stroke();
        ctx.fillStyle = c.dark; ctx.fillRect(x + w * 0.05, y - h * 0.5, w * 0.26, h * 0.5);
      }
      return true;
    }
    return false;
  }
  function block(ctx, sk, x, y, w, h, merlons, fill) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2, y - h);
    if (merlons) {
      const n = merlons, mw = w / (n * 2 - 1), mh = Math.min(3.5, mw * 0.9);
      for (let i = 0; i < n * 2 - 1; i++) {
        const x0 = x - w / 2 + i * mw;
        if (i % 2 === 0) { ctx.lineTo(x0, y - h - mh); ctx.lineTo(x0 + mw, y - h - mh); ctx.lineTo(x0 + mw, y - h); }
        else ctx.lineTo(x0 + mw, y - h);
      }
    } else ctx.lineTo(x + w / 2, y - h);
    ctx.lineTo(x + w / 2, y); ctx.closePath();
    ctx.fillStyle = fill || (sk.bstyle === 'plank' ? sk.c.wood : sk.c.wall); ctx.fill();
    const edge = new Path2D();
    edge.rect(x - w / 2, y - h, w, h);
    ctx.save(); ctx.clip(edge); wallDetail(ctx, sk, x, y, w, h); ctx.restore();
    // se repite el contorno (con almenas) encima del detalle
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2, y - h);
    if (merlons) {
      const n = merlons, mw = w / (n * 2 - 1), mh = Math.min(3.5, mw * 0.9);
      for (let i = 0; i < n * 2 - 1; i++) {
        const x0 = x - w / 2 + i * mw;
        if (i % 2 === 0) { ctx.lineTo(x0, y - h - mh); ctx.lineTo(x0 + mw, y - h - mh); ctx.lineTo(x0 + mw, y - h); }
        else ctx.lineTo(x0 + mw, y - h);
      }
    } else ctx.lineTo(x + w / 2, y - h);
    ctx.lineTo(x + w / 2, y); ctx.closePath();
    outline(ctx, sk, 0.9);
  }
  // Remate de torre: cono, pagoda, cúpula, aguja con luz o losa, según el estilo.
  function cone(ctx, sk, x, y, w, h, color) {
    const st = sk.bstyle, col = color || sk.c.roof2;
    ctx.beginPath();
    if (st === 'japan') {
      ctx.moveTo(x - w / 2 - 3.5, y - 1); ctx.quadraticCurveTo(x - w * 0.22, y - h * 0.1, x, y - h);
      ctx.quadraticCurveTo(x + w * 0.22, y - h * 0.1, x + w / 2 + 3.5, y - 1);
      ctx.quadraticCurveTo(x, y + 1.5, x - w / 2 - 3.5, y - 1);
    } else if (st === 'brass') {
      ctx.moveTo(x - w / 2 - 1, y); ctx.bezierCurveTo(x - w / 2 - 1, y - h * 0.95, x + w / 2 + 1, y - h * 0.95, x + w / 2 + 1, y);
    } else if (st === 'flat') {
      ctx.rect(x - w / 2 - 1.5, y - 2.4, w + 3, 2.4);
    } else if (st === 'neon') {
      ctx.moveTo(x - w * 0.22, y); ctx.lineTo(x, y - h * 1.25); ctx.lineTo(x + w * 0.22, y);
    } else {
      const hh = st === 'slate' ? h * 1.4 : h;
      ctx.moveTo(x - w / 2 - 1.5, y); ctx.lineTo(x, y - hh); ctx.lineTo(x + w / 2 + 1.5, y);
    }
    ctx.closePath();
    ctx.fillStyle = st === 'japan' ? (col === sk.c.roof ? sk.c.roof : sk.c.roof2) : col; ctx.fill();
    outline(ctx, sk, 0.9);
    if (st === 'brass') { ctx.beginPath(); ctx.moveTo(x, y - h * 0.72); ctx.lineTo(x, y - h * 1.05); ink(ctx, sk, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y - h * 1.08, 1.2, 0, TAU); ctx.fillStyle = sk.c.roof2; ctx.fill(); ctx.stroke(); }
    if (st === 'neon') { ctx.beginPath(); ctx.arc(x, y - h * 1.25, 1.4, 0, TAU); ctx.fillStyle = sk.c.accent; ctx.fill(); }
  }
  function flag(ctx, sk, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 9 * s); ink(ctx, sk, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, y - 9 * s); ctx.lineTo(x + 7 * s, y - 7 * s); ctx.lineTo(x, y - 5 * s); ctx.closePath();
    ctx.fillStyle = sk.c.accent; ctx.fill(); ink(ctx, sk, 0.6); ctx.stroke();
  }
  function arch(ctx, sk, x, y, w, h) {
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x - w / 2, y - h + w / 2); ctx.arc(x, y - h + w / 2, w / 2, Math.PI, 0); ctx.lineTo(x + w / 2, y); ctx.closePath();
    ctx.fillStyle = sk.c.dark; ctx.fill();
  }
  function ground(ctx, sk, x, y, w) {
    ctx.beginPath(); ctx.moveTo(x - w, y + 0.5); ctx.lineTo(x + w, y + 0.5); ink(ctx, sk, 0.7); ctx.stroke();
  }

  D._h = { ink: ink, house: house, block: block, cone: cone, flag: flag, arch: arch, ground: ground, canopy: canopy };

  D.PLACES = {
    dot: { hit: 10, fn(ctx, sk, x, y, s) {
      ctx.beginPath(); ctx.arc(x, y, 7.5 * s, 0, TAU); ctx.fillStyle = sk.c.wall; ctx.fill(); ink(ctx, sk, 1); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 4 * s, 0, TAU); ctx.fillStyle = sk.c.accent; ctx.fill(); ink(ctx, sk, 0.7); ctx.stroke();
    } },
    village: { hit: 16, fn(ctx, sk, x, y, s) {
      house(ctx, sk, x - 7 * s, y - 2 * s, 8 * s, 6 * s);
      house(ctx, sk, x + 7 * s, y - 3 * s, 7 * s, 5.5 * s, sk.c.roof2);
      house(ctx, sk, x, y + 3 * s, 9 * s, 6.5 * s);
    } },
    city: { hit: 22, fn(ctx, sk, x, y, s) {
      block(ctx, sk, x, y - 6 * s, 9 * s, 24 * s, 2);
      cone(ctx, sk, x, y - 30 * s - 3.5, 9 * s, 10 * s, sk.c.roof2);
      flag(ctx, sk, x, y - 40 * s - 3.5, s);
      const H = [[-14, -3, 9, 7], [13, -4, 9, 8], [-20, 5, 8, 6], [-7, 5, 10, 8, 1], [7, 6, 10, 7], [20, 5, 8, 6, 1]];
      for (const h of H) house(ctx, sk, x + h[0] * s, y + h[1] * s, h[2] * s, h[3] * s, h[4] ? sk.c.roof2 : null);
      ground(ctx, sk, x, y + 5 * s, 26 * s);
    } },
    castle: { hit: 22, fn(ctx, sk, x, y, s) {
      block(ctx, sk, x, y, 20 * s, 15 * s, 4);
      block(ctx, sk, x - 13 * s, y, 8 * s, 22 * s, 2);
      block(ctx, sk, x + 13 * s, y, 8 * s, 22 * s, 2);
      block(ctx, sk, x, y - 15 * s, 9 * s, 13 * s, 2);
      flag(ctx, sk, x, y - 31 * s, s);
      arch(ctx, sk, x, y, 6 * s, 9 * s);
      ctx.fillStyle = sk.c.dark;
      ctx.fillRect(x - 14 * s, y - 16 * s, 2 * s, 4 * s); ctx.fillRect(x + 12 * s, y - 16 * s, 2 * s, 4 * s);
      ground(ctx, sk, x, y, 22 * s);
    } },
    tower: { hit: 16, fn(ctx, sk, x, y, s) {
      block(ctx, sk, x, y, 9 * s, 26 * s);
      cone(ctx, sk, x, y - 26 * s, 9 * s, 12 * s);
      flag(ctx, sk, x, y - 38 * s, s);
      ctx.fillStyle = sk.c.dark; ctx.fillRect(x - 1.2 * s, y - 20 * s, 2.4 * s, 4 * s);
      arch(ctx, sk, x, y, 4 * s, 6 * s);
      ground(ctx, sk, x, y, 10 * s);
    } },
    temple: { hit: 18, fn(ctx, sk, x, y, s) {
      ctx.beginPath(); ctx.rect(x - 17 * s, y - 3 * s, 34 * s, 3 * s); ctx.rect(x - 14 * s, y - 6 * s, 28 * s, 3 * s);
      ctx.fillStyle = sk.c.wall; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.rect(x + (-11 + i * 7) * s - 1.6 * s, y - 20 * s, 3.2 * s, 14 * s); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(x - 16 * s, y - 20 * s); ctx.lineTo(x, y - 29 * s); ctx.lineTo(x + 16 * s, y - 20 * s); ctx.closePath();
      ctx.fillStyle = sk.c.roof2; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    } },
    ruin: { hit: 16, fn(ctx, sk, x, y, s) {
      const wall = (x0, w, hs) => {
        ctx.beginPath(); ctx.moveTo(x0, y);
        for (let i = 0; i < hs.length; i++) ctx.lineTo(x0 + (w * i) / (hs.length - 1), y - hs[i] * s);
        ctx.lineTo(x0 + w, y); ctx.closePath();
        ctx.fillStyle = sk.c.rock; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
      };
      wall(x - 15 * s, 11 * s, [14, 16, 9, 11, 6]);
      wall(x + 2 * s, 6 * s, [8, 19, 17, 4]);
      wall(x + 10 * s, 5 * s, [5, 9, 3]);
      arch(ctx, sk, x - 9.5 * s, y, 4 * s, 7 * s);
      ctx.fillStyle = sk.ink;
      for (let i = 0; i < 5; i++) ctx.fillRect(x + (-16 + i * 7) * s, y + 2 * s, 1.6 * s, 1.6 * s);
    } },
    port: { hit: 18, fn(ctx, sk, x, y, s) {
      house(ctx, sk, x - 10 * s, y - 4 * s, 9 * s, 7 * s);
      ctx.beginPath(); ctx.moveTo(x - 4 * s, y - 2 * s); ctx.lineTo(x + 16 * s, y - 2 * s);
      for (let i = 0; i < 4; i++) { ctx.moveTo(x + (-2 + i * 6) * s, y - 2 * s); ctx.lineTo(x + (-2 + i * 6) * s, y + 3 * s); }
      ink(ctx, sk, 1.2, sk.c.wood); ctx.stroke();
      const bx = x + 9 * s, by = y + 9 * s;
      ctx.beginPath(); ctx.moveTo(bx - 9 * s, by - 3 * s); ctx.lineTo(bx + 9 * s, by - 3 * s); ctx.lineTo(bx + 6 * s, by + 1.5 * s); ctx.lineTo(bx - 6 * s, by + 1.5 * s); ctx.closePath();
      ctx.fillStyle = sk.c.wood; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, by - 3 * s); ctx.lineTo(bx, by - 17 * s); ink(ctx, sk, 0.9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx + 0.8 * s, by - 16 * s); ctx.quadraticCurveTo(bx + 9 * s, by - 10 * s, bx + 0.8 * s, by - 5 * s); ctx.closePath();
      ctx.fillStyle = sk.c.sail; ctx.fill(); ink(ctx, sk, 0.8); ctx.stroke();
    } },
    cave: { hit: 16, fn(ctx, sk, x, y, s) {
      ctx.beginPath(); ctx.moveTo(x - 17 * s, y); ctx.quadraticCurveTo(x - 12 * s, y - 19 * s, x + 1 * s, y - 18 * s);
      ctx.quadraticCurveTo(x + 14 * s, y - 16 * s, x + 17 * s, y); ctx.closePath();
      ctx.fillStyle = sk.c.rock; ctx.fill(); ink(ctx, sk, 1); ctx.stroke();
      arch(ctx, sk, x, y, 10 * s, 11 * s);
      ctx.beginPath(); ctx.moveTo(x + 8 * s, y - 14 * s); ctx.lineTo(x + 11 * s, y - 9 * s); ink(ctx, sk, 0.6); ctx.stroke();
    } },
    camp: { hit: 16, fn(ctx, sk, x, y, s) {
      ctx.beginPath(); ctx.moveTo(x - 15 * s, y); ctx.lineTo(x - 5 * s, y - 15 * s); ctx.lineTo(x + 5 * s, y); ctx.closePath();
      ctx.fillStyle = sk.c.sail; ctx.fill(); ink(ctx, sk, 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 5 * s, y - 15 * s); ctx.lineTo(x - 5 * s, y); ink(ctx, sk, 0.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 7 * s, y - 18 * s); ctx.lineTo(x - 5 * s, y - 15 * s); ctx.lineTo(x - 3 * s, y - 18 * s); ink(ctx, sk, 0.8); ctx.stroke();
      const fx = x + 11 * s;
      ctx.beginPath(); ctx.moveTo(fx - 4 * s, y); ctx.quadraticCurveTo(fx - 4 * s, y - 6 * s, fx, y - 10 * s); ctx.quadraticCurveTo(fx + 1 * s, y - 5 * s, fx + 4 * s, y - 7 * s);
      ctx.quadraticCurveTo(fx + 5 * s, y - 2 * s, fx + 4 * s, y); ctx.closePath();
      ctx.fillStyle = sk.c.lava; ctx.fill(); ink(ctx, sk, 0.7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(fx - 6 * s, y + 1.5 * s); ctx.lineTo(fx + 6 * s, y - 0.5 * s); ctx.moveTo(fx - 6 * s, y - 0.5 * s); ctx.lineTo(fx + 6 * s, y + 1.5 * s);
      ink(ctx, sk, 1.2, sk.c.wood); ctx.stroke();
    } },
  };

  D.PLACES.pagoda = { hit: 18, fn(ctx, sk, x, y, s) {
    const c = sk.c, tiers = [[14, 8], [11, 7], [8, 6]];
    let by = y;
    for (const [w, h] of tiers) {
      block(ctx, sk, x, by, w * s, h * s);
      const ty = by - h * s, ew = (w / 2 + 5) * s;
      ctx.beginPath();
      ctx.moveTo(x - ew, ty - 2.5 * s); ctx.quadraticCurveTo(x - ew * 0.6, ty, x - ew * 0.45, ty - 3.5 * s);
      ctx.lineTo(x + ew * 0.45, ty - 3.5 * s); ctx.quadraticCurveTo(x + ew * 0.6, ty, x + ew, ty - 2.5 * s);
      ctx.lineTo(x + ew * 0.4, ty - 6 * s); ctx.lineTo(x - ew * 0.4, ty - 6 * s); ctx.closePath();
      ctx.fillStyle = c.roof; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
      by = ty - 6 * s;
    }
    ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x, by - 7 * s); ink(ctx, sk, 1.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, by - 3.5 * s, 1.3 * s, 0, TAU); ctx.fillStyle = c.accent; ctx.fill();
    arch(ctx, sk, x, y, 4 * s, 5.5 * s);
    ground(ctx, sk, x, y, 14 * s);
  } };

  D.PLACES.grill = { hit: 16, fn(ctx, sk, x, y, s) {
    const c = sk.c;
    ctx.beginPath(); ctx.moveTo(x - 11 * s, y); ctx.lineTo(x - 9 * s, y - 10 * s); ctx.moveTo(x + 11 * s, y); ctx.lineTo(x + 9 * s, y - 10 * s);
    ink(ctx, sk, 1.4); ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      const fx = x + i * 5 * s, fy = y - 2 * s, h = (i ? 6 : 8) * s;
      ctx.beginPath(); ctx.moveTo(fx - 2.5 * s, fy); ctx.quadraticCurveTo(fx - 2.5 * s, fy - h * 0.6, fx, fy - h);
      ctx.quadraticCurveTo(fx + 2.5 * s, fy - h * 0.6, fx + 2.5 * s, fy); ctx.closePath();
      ctx.fillStyle = c.lava; ctx.fill(); ink(ctx, sk, 0.5); ctx.stroke();
    }
    ctx.beginPath(); ctx.rect(x - 14 * s, y - 13 * s, 28 * s, 3 * s);
    ctx.fillStyle = c.dark; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    ctx.fillStyle = c.meat || c.roof;
    ctx.beginPath(); ctx.ellipse(x - 8 * s, y - 14.6 * s, 4.5 * s, 1.7 * s, 0, 0, TAU); ctx.fill(); ink(ctx, sk, 0.6); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + 0.5 * s, y - 14.6 * s, 4 * s, 1.7 * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + 8.5 * s, y - 15 * s, 4.5 * s, 2.3 * s, 0.1, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.smoke;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + (i - 1) * 3 * s + 2 * s, y - (21 + i * 6) * s, (2.5 + i * 1.3) * s, 0, TAU); ctx.fill(); }
  } };

  D.PLACES.dog = { hit: 12, fn(ctx, sk, x, y, s) {
    const c = sk.c, col = c.dog || c.wood;
    ctx.beginPath(); ctx.moveTo(x - 8 * s, y - 9 * s); ctx.quadraticCurveTo(x - 13 * s, y - 13 * s, x - 11 * s, y - 18 * s);
    ink(ctx, sk, 1.6); ctx.stroke();
    ctx.fillStyle = col;
    for (const lx of [-6.5, -3.5, 3.5, 6.5]) { ctx.beginPath(); ctx.rect(x + lx * s - 1.1 * s, y - 7 * s, 2.2 * s, 7 * s); ctx.fill(); ink(ctx, sk, 0.7); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(x, y - 8.5 * s, 9 * s, 4.3 * s, 0, 0, TAU); ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 9 * s, y - 13.5 * s, 4.2 * s, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x + 13 * s, y - 12.3 * s, 2.8 * s, 1.9 * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.arc(x + 15.5 * s, y - 12.8 * s, 0.9 * s, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 10 * s, y - 14.6 * s, 0.7 * s, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 6.5 * s, y - 16.5 * s); ctx.quadraticCurveTo(x + 4.5 * s, y - 13 * s, x + 6 * s, y - 10.5 * s);
    ctx.quadraticCurveTo(x + 8 * s, y - 13 * s, x + 8.5 * s, y - 16.8 * s); ctx.closePath(); ctx.fill();
  } };

  // ---------------------------------------------------------------- rosa de los vientos
  D.compass = function (ctx, sk, x, y, s) {
    const R = 58 * s, light = sk.c.wall, dark = sk.ink;
    ctx.beginPath(); ctx.arc(x, y, R * 0.8, 0, TAU); ctx.fillStyle = MW.rgba(sk.terrain.land.fill, 0.45); ctx.fill();
    ink(ctx, sk, 1.1); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, R * 0.72, 0, TAU); ink(ctx, sk, 0.7); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * TAU, l = i % 4 ? 0.76 : 0.72;
      ctx.moveTo(x + Math.cos(a) * R * 0.8, y + Math.sin(a) * R * 0.8); ctx.lineTo(x + Math.cos(a) * R * l, y + Math.sin(a) * R * l);
    }
    ink(ctx, sk, 0.6); ctx.stroke();
    const point = (a, len, wid) => {
      const tx = x + Math.sin(a) * len, ty = y - Math.cos(a) * len;
      const rx = x + Math.cos(a) * wid, ry = y + Math.sin(a) * wid, lx = x - Math.cos(a) * wid, ly = y - Math.sin(a) * wid;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.lineTo(rx, ry); ctx.closePath(); ctx.fillStyle = dark; ctx.fill(); ink(ctx, sk, 0.7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.lineTo(lx, ly); ctx.closePath(); ctx.fillStyle = light; ctx.fill(); ink(ctx, sk, 0.7); ctx.stroke();
    };
    for (let i = 0; i < 4; i++) point(Math.PI / 4 + (i * Math.PI) / 2, R * 0.62, R * 0.09);
    for (let i = 0; i < 4; i++) point((i * Math.PI) / 2, R, R * 0.15);
    ctx.beginPath(); ctx.arc(x, y, R * 0.06, 0, TAU); ctx.fillStyle = sk.c.accent; ctx.fill(); ink(ctx, sk, 0.6); ctx.stroke();
    const st = sk.label.title;
    ctx.font = (st.weight || 400) + ' ' + Math.round(R * 0.34) + 'px ' + st.font;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    if (st.halo) { ctx.lineWidth = R * 0.07; ctx.strokeStyle = st.halo; ctx.strokeText('N', x, y - R * 1.06); }
    ctx.fillStyle = st.color; ctx.fillText('N', x, y - R * 1.06);
  };

  // ---------------------------------------------------------------- líneas
  function strokeLine(ctx, p) { ctx.beginPath(); D.smooth(ctx, p); ctx.stroke(); }

  // Forma del río (cacheada en el objeto) para poder dibujar orillas y relleno en pasadas separadas.
  D.riverPath = function (o) {
    const key = o.pts.length + ':' + o.pts[0] + ':' + o.pts[1] + ':' + o.pts[o.pts.length - 1] + ':' + (o.w || 1) + ':' + o.taper;
    if (o._rk === key && o._rp) return o._rp;
    const p = MW.resample(o.pts, 5), n = p.length / 2, path = new Path2D();
    if (n >= 2) {
      const W = 10 * (o.w || 1), Lp = [], Rp = [];
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
        let tx = p[b * 2] - p[a * 2], ty = p[b * 2 + 1] - p[a * 2 + 1];
        const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        const t = i / (n - 1), base = o.taper === false ? W : 0.9 + (W - 0.9) * Math.pow(t, 0.7);
        const hw = (base / 2) * (0.85 + 0.3 * MW.noise(i * 0.18, 0, (o.seed || 3) & 255));
        Lp.push(p[i * 2] - ty * hw, p[i * 2 + 1] + tx * hw);
        Rp.push(p[i * 2] + ty * hw, p[i * 2 + 1] - tx * hw);
      }
      D.smooth(path, Lp);
      const rev = [];
      for (let i = Rp.length - 2; i >= 0; i -= 2) rev.push(Rp[i], Rp[i + 1]);
      path.lineTo(rev[0], rev[1]);
      for (let i = 2; i < rev.length - 2; i += 2) path.quadraticCurveTo(rev[i], rev[i + 1], (rev[i] + rev[i + 2]) / 2, (rev[i + 1] + rev[i + 3]) / 2);
      path.lineTo(rev[rev.length - 2], rev[rev.length - 1]);
      path.closePath();
    }
    o._rk = key; o._rp = path;
    return path;
  };

  // Capas de una línea común (borde, relleno, decoración). null = línea especial (río, pendiente, cerca, puente).
  D.lineLayers = function (sk, o) {
    if (o.kind === 'creek') return sk.river.stream.map((s) => ({ w: s[0], color: s[1], cap: 'round' }));
    if (o.kind === 'river' || o.kind === 'cliff' || D.LINE_FN[o.kind]) return null;
    return sk.paths[o.kind] || (D.LINE_DEFAULT[o.kind] && D.LINE_DEFAULT[o.kind](sk)) || sk.paths.road;
  };
  // Dibuja UNA pasada de una línea: 0 = bordes, 1 = rellenos, 2 = decoración.
  // Dibujando todos los bordes antes que todos los rellenos, los cruces y uniones quedan sin costuras.
  D.linePass = function (ctx, sk0, o, pass) {
    if (!o.pts || o.pts.length < 4) return;
    const sk = D.tinted(sk0, o);
    if (o.kind === 'river') {
      const path = D.riverPath(o);
      if (pass === 0) { ctx.strokeStyle = sk.river.bank; ctx.lineWidth = sk.river.lw * 2; ctx.lineJoin = 'round'; ctx.stroke(path); }
      else if (pass === 1) { ctx.fillStyle = sk.river.fill; ctx.fill(path); }
      return;
    }
    const layers = D.lineLayers(sk, o);
    if (!layers) { if (pass === 2) D.line(ctx, sk0, o); return; }
    const li = layers.length === 1 ? (pass === 1 ? 0 : -1) : pass;
    const L = layers[li];
    if (!L) return;
    const s = o.w || 1;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = o.color && li === layers.length - 1 ? o.color : L.color; ctx.lineWidth = L.w * s;
    ctx.lineCap = L.cap || (L.dash ? 'butt' : 'round');
    ctx.setLineDash(L.dash ? L.dash.map((d) => d * s) : []);
    ctx.beginPath(); D.smooth(ctx, o.pts); ctx.stroke();
    ctx.setLineDash([]);
  };

  D.river = function (ctx, sk, o) {
    const p = MW.resample(o.pts, 5), n = p.length / 2;
    if (n < 2) return;
    const W = 10 * (o.w || 1), Lp = [], Rp = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      let tx = p[b * 2] - p[a * 2], ty = p[b * 2 + 1] - p[a * 2 + 1];
      const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const t = i / (n - 1), base = o.taper === false ? W : 0.9 + (W - 0.9) * Math.pow(t, 0.7);
      const hw = (base / 2) * (0.85 + 0.3 * MW.noise(i * 0.18, 0, (o.seed || 3) & 255));
      Lp.push(p[i * 2] - ty * hw, p[i * 2 + 1] + tx * hw);
      Rp.push(p[i * 2] + ty * hw, p[i * 2 + 1] - tx * hw);
    }
    ctx.beginPath(); D.smooth(ctx, Lp);
    const rev = [];
    for (let i = Rp.length - 2; i >= 0; i -= 2) rev.push(Rp[i], Rp[i + 1]);
    ctx.lineTo(rev[0], rev[1]);
    for (let i = 2; i < rev.length - 2; i += 2) ctx.quadraticCurveTo(rev[i], rev[i + 1], (rev[i] + rev[i + 2]) / 2, (rev[i + 1] + rev[i + 3]) / 2);
    ctx.lineTo(rev[rev.length - 2], rev[rev.length - 1]);
    ctx.closePath();
    ctx.fillStyle = sk.river.fill; ctx.fill();
    ctx.strokeStyle = sk.river.bank; ctx.lineWidth = sk.river.lw; ctx.lineJoin = 'round'; ctx.stroke();
  };

  D.cliff = function (ctx, sk, o) {
    const s = o.w || 1, cl = sk.paths.cliff;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = cl.line[1]; ctx.lineWidth = cl.line[0] * s; strokeLine(ctx, o.pts);
    const p = MW.resample(o.pts, 5 * s), n = p.length / 2;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      let tx = p[b * 2] - p[a * 2], ty = p[b * 2 + 1] - p[a * 2 + 1];
      const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const len = (i % 2 ? 5 : 9.5) * s * (0.75 + 0.5 * MW.hash(i, 3, o.seed || 1));
      const x = p[i * 2], y = p[i * 2 + 1];
      ctx.moveTo(x, y); ctx.lineTo(x - ty * len + tx * len * 0.2, y + tx * len + ty * len * 0.2);
    }
    ctx.strokeStyle = cl.tick[1]; ctx.lineWidth = cl.tick[0] * s; ctx.stroke();
  };

  D.line = function (ctx, sk, o) {
    if (!o.pts || o.pts.length < 4) return;
    const s = o.w || 1;
    sk = D.tinted(sk, o);
    if (o.kind === 'river') return D.river(ctx, sk, o);
    if (o.kind === 'cliff') return D.cliff(ctx, sk, o);
    ctx.lineJoin = 'round';
    if (o.kind === 'creek') {
      ctx.lineCap = 'round';
      for (const [w, c] of sk.river.stream) { ctx.strokeStyle = c; ctx.lineWidth = w * s; strokeLine(ctx, o.pts); }
      return;
    }
    if (D.LINE_FN[o.kind]) return D.LINE_FN[o.kind](ctx, sk, o);
    const layers = sk.paths[o.kind] || (D.LINE_DEFAULT[o.kind] && D.LINE_DEFAULT[o.kind](sk)) || sk.paths.road;
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      ctx.strokeStyle = o.color && li === layers.length - 1 ? o.color : L.color; ctx.lineWidth = L.w * s;
      ctx.lineCap = L.cap || (L.dash ? 'butt' : 'round');
      ctx.setLineDash(L.dash ? L.dash.map((d) => d * s) : []);
      strokeLine(ctx, o.pts);
    }
    ctx.setLineDash([]);
  };

  // ---------------------------------------------------------------- textos
  D.labelFont = function (st, size) {
    return (st.italic ? 'italic ' : '') + (st.weight || 400) + ' ' + Math.round(size) + 'px ' + st.font;
  };
  D.label = function (ctx, sk, o) {
    const st = sk.label[o.kind] || sk.label.place;
    let text = o.text || '';
    if (st.upper) text = text.toUpperCase();
    const size = o.size || 24, sp = (st.spacing || 0) * size;
    ctx.font = D.labelFont(st, size);
    const chars = Array.from(text), ws = chars.map((ch) => ctx.measureText(ch).width);
    const total = ws.reduce((a, b) => a + b, 0) + sp * Math.max(0, chars.length - 1);
    o._w = total; o._h = size;
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.angle || 0);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const run = (fn) => { let cx = -total / 2; for (let i = 0; i < chars.length; i++) { fn(chars[i], cx); cx += ws[i] + sp; } };
    if (st.halo) {
      ctx.lineWidth = Math.max(2.5, size * 0.2); ctx.strokeStyle = st.halo; ctx.lineJoin = 'round';
      run((ch, cx) => ctx.strokeText(ch, cx, 0));
    }
    ctx.fillStyle = o.color || st.color;
    run((ch, cx) => ctx.fillText(ch, cx, 0));
    ctx.restore();
  };

  // ---------------------------------------------------------------- objeto genérico
  D.LINE_FN = {};
  D.LINE_DEFAULT = {};

  // Propiedades por objeto (panel de edición): opacidad, rotación y espejado alrededor de su base.
  D.withProps = function (ctx, o, fn) {
    const a = o.alpha != null && o.alpha < 1, tr = (o.rot || o.flip) && o.t !== 'line' && o.t !== 'bldg' && o.t !== 'label';
    if (!a && !tr) return fn();
    ctx.save();
    if (a) ctx.globalAlpha *= Math.max(0, o.alpha);
    if (tr) { ctx.translate(o.x, o.y); ctx.rotate(o.rot || 0); if (o.flip) ctx.scale(-1, 1); ctx.translate(-o.x, -o.y); }
    fn();
    ctx.restore();
  };
  // Skin con el color propio del objeto aplicado (para líneas especiales)
  D.tinted = function (sk, o) {
    if (!o.color) return sk;
    return Object.assign({}, sk, {
      c: Object.assign({}, sk.c, { wood: o.color }),
      river: Object.assign({}, sk.river, { fill: o.color, stream: sk.river.stream.map((s, i, arr) => (i === arr.length - 1 ? [s[0], o.color] : s)) }),
      paths: Object.assign({}, sk.paths, { cliff: { line: [sk.paths.cliff.line[0], o.color], tick: [sk.paths.cliff.tick[0], o.color] } }),
    });
  };
  D.object = function (ctx, sk, o) {
    if (o.t === 'line') D.line(ctx, sk, o);
    else if (o.t === 'bldg') D.building(ctx, sk, o);
    else if (o.t === 'stamp') { const d = D.STAMPS[o.kind]; if (d) d.fn(ctx, sk, o); }
    else if (o.t === 'place') {
      if (o.kind === 'compass') D.compass(ctx, sk, o.x, o.y, o.s);
      else { const d = D.PLACES[o.kind]; if (d) d.fn(ctx, sk, o.x, o.y, o.s); }
    } else if (o.t === 'label') D.label(ctx, sk, o);
  };
})(window.MW);
