'use strict';
// MapWorld — escala Pueblo: edificios, calles, cercas, puentes, detalles y nombres de calles.
(function (MW) {
  const D = MW.draw, TAU = Math.PI * 2, h = D._h, ink = h.ink;

  // ---------------------------------------------------------------- calles y líneas de pueblo
  D.LINE_DEFAULT.street = (sk) => [{ w: 9, color: sk.ink }, { w: 7, color: sk.c.wall }];
  D.LINE_DEFAULT.dirt = (sk) => [{ w: 8, color: MW.rgba(sk.ink, 0.5) }, { w: 6.4, color: sk.terrain.desert.fill }];

  function strokePts(ctx, p) { ctx.beginPath(); D.smooth(ctx, p); ctx.stroke(); }
  function walk(p, step, fn) {
    const q = MW.resample(p, step), n = q.length / 2;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      let tx = q[b * 2] - q[a * 2], ty = q[b * 2 + 1] - q[a * 2 + 1];
      const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      fn(q[i * 2], q[i * 2 + 1], tx, ty, i);
    }
  }

  D.LINE_FN.fence = function (ctx, sk, o) {
    const s = o.w || 1, col = sk.c.wood;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = sk.ink; ctx.lineWidth = 2.2 * s; strokePts(ctx, o.pts);
    ctx.strokeStyle = col; ctx.lineWidth = 1.1 * s; strokePts(ctx, o.pts);
    ctx.beginPath();
    walk(o.pts, 9 * s, (x, y, tx, ty) => { ctx.moveTo(x - ty * 3 * s, y + tx * 3 * s); ctx.lineTo(x + ty * 3 * s, y - tx * 3 * s); });
    ctx.strokeStyle = sk.ink; ctx.lineWidth = 1.6 * s; ctx.stroke();
  };

  D.LINE_FN.bridge = function (ctx, sk, o) {
    const s = o.w || 1, W = 12 * s;
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    ctx.strokeStyle = sk.ink; ctx.lineWidth = W + 3 * sk.lw; strokePts(ctx, o.pts);
    ctx.strokeStyle = sk.c.wood; ctx.lineWidth = W; strokePts(ctx, o.pts);
    ctx.beginPath();
    walk(o.pts, 3.2 * s, (x, y, tx, ty) => { ctx.moveTo(x - ty * W / 2, y + tx * W / 2); ctx.lineTo(x + ty * W / 2, y - tx * W / 2); });
    ctx.strokeStyle = MW.rgba(sk.ink, 0.55); ctx.lineWidth = 0.7; ctx.stroke();
  };

  // ---------------------------------------------------------------- edificios con forma (importados o generados)
  function polyPath(ctx, p, dx, dy) {
    ctx.beginPath(); ctx.moveTo(p[0] + dx, p[1] + dy);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] + dx, p[i + 1] + dy);
    ctx.closePath();
  }
  // Rayado recortado al polígono (ya trazado como path actual)
  function hatch(ctx, p, ang, gap, color, lw) {
    let cx = 0, cy = 0, R = 0;
    const n = p.length / 2;
    for (let i = 0; i < p.length; i += 2) { cx += p[i]; cy += p[i + 1]; }
    cx /= n; cy /= n;
    for (let i = 0; i < p.length; i += 2) R = Math.max(R, Math.hypot(p[i] - cx, p[i + 1] - cy));
    const c = Math.cos(ang), s = Math.sin(ang);
    ctx.save(); polyPath(ctx, p, 0, 0); ctx.clip();
    ctx.beginPath();
    for (let d = -R; d <= R; d += gap) { ctx.moveTo(cx - s * d - c * R, cy + c * d - s * R); ctx.lineTo(cx - s * d + c * R, cy + c * d + s * R); }
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.stroke();
    ctx.restore();
  }
  // Cumbrera (eje largo) de un edificio de 4 vértices
  function ridgeOf(p) {
    if (p.length !== 8) return null;
    const e1 = Math.hypot(p[2] - p[0], p[3] - p[1]), e2 = Math.hypot(p[4] - p[2], p[5] - p[3]);
    const [a, b, c, d] = e1 >= e2 ? [0, 2, 4, 6] : [2, 4, 6, 0];
    const x1 = (p[a] + p[d]) / 2, y1 = (p[a + 1] + p[d + 1]) / 2, x2 = (p[b] + p[c]) / 2, y2 = (p[b + 1] + p[c + 1]) / 2;
    return { x1: x1, y1: y1, x2: x2, y2: y2, ang: Math.atan2(y2 - y1, x2 - x1) };
  }
  const TOON = ['roof', 'roof2', 'roof', 'lava'];

  // Techo con la temática del estilo. `q` = polígono del techo (ya desplazado si el edificio tiene pisos).
  function drawRoof(ctx, sk, o, q) {
    const c = sk.c, st = sk.bstyle || 'toon', rg = ridgeOf(q), hsh = MW.hash(o.pts[0] | 0, o.pts[1] | 0, 3);
    const base = o.kind === 'church' ? c.accent : o.kind === 'big' ? c.roof2 : c.roof;
    const line = (x1, y1, x2, y2, w, col) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke(); };
    const ang = rg ? rg.ang : 0;
    switch (st) {
      case 'ink': { // dibujado a mano: papel, rayado y doble contorno tembloroso
        polyPath(ctx, q, 0, 0); ctx.fillStyle = o.color || c.wall; ctx.fill();
        hatch(ctx, q, ang + Math.PI / 2, 2.6, MW.rgba(sk.ink, o.kind === 'church' ? 0.7 : 0.4), 0.6);
        polyPath(ctx, q, 0, 0); ink(ctx, sk, 0.9); ctx.stroke();
        polyPath(ctx, q, 0.7 * (hsh - 0.5), 0.7); ink(ctx, sk, 0.5, MW.rgba(sk.ink, 0.5)); ctx.stroke();
        if (rg) line(rg.x1, rg.y1, rg.x2, rg.y2, 1.1 * sk.lw, sk.ink);
        break;
      }
      case 'japan': { // tejas oscuras, borde claro y esquinas levantadas
        polyPath(ctx, q, 0, 0); ctx.fillStyle = o.color || (o.kind === 'church' ? c.roof : c.roof2); ctx.fill();
        hatch(ctx, q, ang + Math.PI / 2, 2.4, 'rgba(255,255,255,0.2)', 0.6);
        polyPath(ctx, q, 0, 0); ctx.strokeStyle = c.wall; ctx.lineWidth = 2.2; ctx.lineJoin = 'miter'; ctx.stroke();
        ink(ctx, sk, 0.6); ctx.stroke();
        let cx = 0, cy = 0;
        for (let i = 0; i < q.length; i += 2) { cx += q[i]; cy += q[i + 1]; }
        cx /= q.length / 2; cy /= q.length / 2;
        for (let i = 0; i < q.length; i += 2) {
          const dx = q[i] - cx, dy = q[i + 1] - cy, l = Math.hypot(dx, dy) || 1;
          line(q[i], q[i + 1], q[i] + (dx / l) * 3.2, q[i + 1] + (dy / l) * 3.2, 1.3, sk.ink);
        }
        if (rg) { line(rg.x1, rg.y1, rg.x2, rg.y2, 2.4, sk.ink); line(rg.x1, rg.y1, rg.x2, rg.y2, 1.1, c.wall); }
        break;
      }
      case 'neon': { // bloque oscuro con borde de neón
        const col = o.color || (o.kind === 'big' ? c.roof : o.kind === 'church' ? c.accent : sk.ink);
        polyPath(ctx, q, 0, 0); ctx.fillStyle = c.wall; ctx.fill();
        ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 6; ctx.strokeStyle = col; ctx.lineWidth = 1.3; ctx.stroke(); ctx.restore();
        let cx = 0, cy = 0;
        for (let i = 0; i < q.length; i += 2) { cx += q[i]; cy += q[i + 1]; }
        cx /= q.length / 2; cy /= q.length / 2;
        ctx.beginPath();
        for (let i = 0; i < q.length; i += 2) { const x = cx + (q[i] - cx) * 0.55, y = cy + (q[i + 1] - cy) * 0.55; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.closePath(); ctx.strokeStyle = MW.rgba(hsh > 0.5 ? '#ff2bd6' : '#ffe94a', 0.7); ctx.lineWidth = 0.8; ctx.stroke();
        break;
      }
      case 'brass': { // cobre con remaches y chimenea
        polyPath(ctx, q, 0, 0); ctx.fillStyle = o.color || (o.kind === 'big' ? c.roof2 : c.roof); ctx.fill();
        hatch(ctx, q, ang, 4, MW.rgba(sk.ink, 0.25), 0.6);
        polyPath(ctx, q, 0, 0); ink(ctx, sk, 1); ctx.stroke();
        ctx.fillStyle = sk.ink;
        for (let i = 0; i < q.length; i += 2) { ctx.beginPath(); ctx.arc(q[i], q[i + 1], 1.1, 0, TAU); ctx.fill(); }
        if (rg) {
          const t = 0.25 + hsh * 0.5, x = rg.x1 + (rg.x2 - rg.x1) * t, y = rg.y1 + (rg.y2 - rg.y1) * t;
          ctx.beginPath(); ctx.arc(x, y, 2.4, 0, TAU); ctx.fillStyle = c.dark; ctx.fill(); ink(ctx, sk, 0.6); ctx.stroke();
          ctx.fillStyle = c.smoke; ctx.beginPath(); ctx.arc(x + 2.5, y - 4, 2.2, 0, TAU); ctx.arc(x + 5, y - 8, 2.8, 0, TAU); ctx.fill();
        }
        break;
      }
      case 'flat': { // bloque moderno de techo plano
        polyPath(ctx, q, 0, 0); ctx.fillStyle = o.color || (o.kind === 'church' ? '#f3c9c4' : o.kind === 'big' ? '#d9dee6' : '#e6e2da'); ctx.fill();
        ctx.strokeStyle = '#b3aea5'; ctx.lineWidth = 0.9; ctx.lineJoin = 'miter'; ctx.stroke();
        break;
      }
      case 'plank': { // tablones de madera
        polyPath(ctx, q, 0, 0); ctx.fillStyle = o.color || (o.kind === 'church' ? c.wall : hsh > 0.5 ? c.wood : c.roof2); ctx.fill();
        hatch(ctx, q, ang, 2.8, MW.rgba(sk.ink, 0.38), 0.6);
        polyPath(ctx, q, 0, 0); ink(ctx, sk, 1); ctx.stroke();
        if (rg) line(rg.x1, rg.y1, rg.x2, rg.y2, 1.3, sk.ink);
        break;
      }
      case 'slate': { // pizarra oscura con filo dorado
        polyPath(ctx, q, 0, 0); ctx.fillStyle = o.color || (o.kind === 'church' ? c.roof : c.wall); ctx.fill();
        hatch(ctx, q, ang + Math.PI / 2, 3, MW.rgba(sk.ink, 0.16), 0.5);
        polyPath(ctx, q, 0, 0); ink(ctx, sk, 0.9); ctx.stroke();
        if (rg) line(rg.x1, rg.y1, rg.x2, rg.y2, 0.8, sk.ink);
        break;
      }
      default: { // toon: techos de colores con contorno grueso
        polyPath(ctx, q, 0, 0);
        ctx.fillStyle = o.color || (o.kind === 'house' ? c[TOON[(hsh * TOON.length) | 0]] : base); ctx.fill();
        ink(ctx, sk, 1); ctx.stroke();
        if (rg) line(rg.x1, rg.y1, rg.x2, rg.y2, 0.9 * sk.lw, sk.ink);
      }
    }
  }

  D.building = function (ctx, sk, o) {
    const p = o.pts;
    if (!p || p.length < 6) return;
    if (o.fl > 1) return tall(ctx, sk, o);
    if (sk.bstyle !== 'ink' && sk.bstyle !== 'neon') { polyPath(ctx, p, 2, 2); ctx.fillStyle = MW.rgba(sk.ink, sk.bstyle === 'flat' ? 0.14 : 0.22); ctx.fill(); }
    drawRoof(ctx, sk, o, p);
  };
  // Edificio con pisos: paredes visibles (las que miran al sur), ventanas por piso y techo arriba.
  D.bldgHeight = (o) => Math.min(70, (o.fl || 1) * 2.8);
  const NEON = ['#29e6ff', '#ff2bd6', '#ffe94a', '#29e6ff'];
  function tall(ctx, sk, o) {
    const p = o.pts, n = p.length / 2, hgt = D.bldgHeight(o), bst = sk.bstyle || 'toon';
    let area = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; }
    const sgn = area > 0 ? 1 : -1;
    // sombra hacia el sudeste
    const sh = hgt * 0.45;
    ctx.beginPath(); ctx.moveTo(p[0] + sh, p[1] + sh * 0.35);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] + sh, p[i + 1] + sh * 0.35);
    ctx.closePath(); ctx.fillStyle = MW.rgba(sk.ink, 0.2); ctx.fill();
    // paredes
    const wall = bst === 'flat' ? '#f6f5f2' : bst === 'plank' ? sk.c.wood : sk.c.wall;
    const win = bst === 'flat' ? '#9fc3e6' : bst === 'ink' ? MW.rgba(sk.ink, 0.75) : MW.rgba(sk.c.dark.length === 7 ? sk.c.dark : '#202020', 0.55);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = p[i * 2], ay = p[i * 2 + 1], bx = p[j * 2], by = p[j * 2 + 1];
      const nyv = sgn * (ax - bx); // componente y de la normal exterior
      if (nyv <= 0) continue;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(bx, by - hgt); ctx.lineTo(ax, ay - hgt); ctx.closePath();
      ctx.fillStyle = wall; ctx.fill();
      ctx.fillStyle = MW.rgba(sk.ink, Math.abs(bx - ax) > Math.abs(by - ay) ? 0.05 : 0.18); ctx.fill();
      ink(ctx, sk, 0.7); ctx.stroke();
      const len = Math.hypot(bx - ax, by - ay), cols = Math.floor(len / 6), rows = Math.min(o.fl, 30);
      if (cols >= 1 && hgt / rows >= 1.8) {
        ctx.fillStyle = win;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const t = (c + 0.5) / cols, wx = ax + (bx - ax) * t, wy = ay + (by - ay) * t - (r + 0.35) * (hgt / rows);
            if (bst === 'neon') { // ventanas encendidas al azar
              const hh = MW.hash((wx * 3) | 0, (wy * 3) | 0, 7);
              if (hh < 0.35) continue;
              ctx.fillStyle = NEON[(hh * 4) | 0];
            }
            ctx.fillRect(wx - 1, wy - 0.7, 2, Math.max(0.8, (hgt / rows) * 0.45));
          }
        }
      }
      if (bst === 'japan') { // alero oscuro en cada piso
        ctx.beginPath();
        for (let r = 1; r < Math.min(o.fl, 12); r++) { const yy = (r * hgt) / Math.min(o.fl, 12); ctx.moveTo(ax - 1.5, ay - yy); ctx.lineTo(bx + 1.5, by - yy); }
        ctx.strokeStyle = sk.c.roof2; ctx.lineWidth = 1.4; ctx.stroke();
      }
    }
    // techo con la temática del estilo
    const q = p.slice();
    for (let i = 1; i < q.length; i += 2) q[i] -= hgt;
    drawRoof(ctx, sk, o, q);
  }
  // Capacidad aproximada: m² × pisos / 25 m² por persona
  D.bldgPeople = function (o, mpp) {
    const p = o.pts, n = p.length / 2;
    let a = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1]; }
    return Math.max(1, Math.round((Math.abs(a) / 2) * mpp * mpp * (o.fl || 1) / 25));
  };

  D.bldgHit = function (o, x, y) {
    const p = o.pts;
    let inside = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      if ((p[i + 1] > y) !== (p[j + 1] > y) && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) inside = !inside;
    }
    return inside;
  };

  // ---------------------------------------------------------------- nombre de calle siguiendo la línea
  D.lineName = function (ctx, sk, o) {
    if (!o.name || !o.pts || o.pts.length < 4) return;
    let p = o.pts;
    const st = sk.label.place, size = MW.clamp(Math.round(8 + 3.2 * (o.w || 1)), 10, 22);
    ctx.font = D.labelFont(st, size);
    const chars = Array.from(o.name), ws = chars.map((c) => ctx.measureText(c).width), tw = ws.reduce((a, b) => a + b, 0);
    const L = MW.polyLength(p);
    if (tw > L * 0.85) return;
    if (p[p.length - 2] < p[0]) { const r = []; for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]); p = r; }
    const cum = [0];
    for (let i = 2; i < p.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
    let seg = 0;
    const at = (d) => {
      while (seg < cum.length - 2 && cum[seg + 1] < d) seg++;
      const l = cum[seg + 1] - cum[seg] || 1, t = (d - cum[seg]) / l;
      const ax = p[seg * 2], ay = p[seg * 2 + 1], bx = p[seg * 2 + 2], by = p[seg * 2 + 3];
      return { x: ax + (bx - ax) * t, y: ay + (by - ay) * t, a: Math.atan2(by - ay, bx - ax) };
    };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    let d = (L - tw) / 2;
    for (let i = 0; i < chars.length; i++) {
      const m = at(d + ws[i] / 2);
      ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.a);
      if (st.halo) { ctx.lineWidth = Math.max(2.5, size * 0.22); ctx.strokeStyle = st.halo; ctx.strokeText(chars[i], 0, 0); }
      ctx.fillStyle = st.color; ctx.fillText(chars[i], 0, 0);
      ctx.restore();
      d += ws[i];
    }
  };

  // ---------------------------------------------------------------- sellos de pueblo
  D.STAMPS.bush = { hit: 9, fn(ctx, sk, o) {
    const r = MW.rng(o.seed), s = o.s;
    for (let i = 0; i < 3; i++) h.canopy(ctx, sk, o.x + (i - 1) * 5 * s, o.y - 4 * s - (i === 1 ? 2 * s : 0), 4.2 * s, r);
  } };

  // ---------------------------------------------------------------- íconos de pueblo (s=1 ≈ 30px)
  const P = D.PLACES;
  P.house = { hit: 12, fn(ctx, sk, x, y, s) {
    ctx.fillStyle = sk.c.wall; ctx.beginPath(); ctx.rect(x + 3 * s, y - 17 * s, 2.5 * s, 5 * s); ctx.fill(); ink(ctx, sk, 0.7); ctx.stroke();
    h.house(ctx, sk, x, y, 15 * s, 10 * s);
    ctx.fillStyle = sk.c.dark; ctx.fillRect(x + 3 * s, y - 7 * s, 2.5 * s, 2.5 * s); ctx.fillRect(x - 5.5 * s, y - 7 * s, 2.5 * s, 2.5 * s);
  } };
  P.cabin = { hit: 12, fn(ctx, sk, x, y, s) {
    ctx.beginPath(); ctx.rect(x - 8 * s, y - 9 * s, 16 * s, 9 * s); ctx.fillStyle = sk.c.wood; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    ctx.beginPath(); for (let i = 1; i < 4; i++) { ctx.moveTo(x - 8 * s, y - i * 2.3 * s); ctx.lineTo(x + 8 * s, y - i * 2.3 * s); }
    ink(ctx, sk, 0.4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 10.5 * s, y - 9 * s); ctx.lineTo(x, y - 18 * s); ctx.lineTo(x + 10.5 * s, y - 9 * s); ctx.closePath();
    ctx.fillStyle = sk.c.roof2; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    ctx.fillStyle = sk.c.dark; ctx.fillRect(x - 2 * s, y - 5.5 * s, 4 * s, 5.5 * s);
    ctx.fillStyle = sk.c.smoke; ctx.beginPath(); ctx.arc(x + 6 * s, y - 21 * s, 2 * s, 0, TAU); ctx.arc(x + 8.5 * s, y - 25 * s, 2.6 * s, 0, TAU); ctx.fill();
  } };
  P.church = { hit: 16, fn(ctx, sk, x, y, s) {
    h.house(ctx, sk, x + 4 * s, y, 18 * s, 11 * s);
    h.block(ctx, sk, x - 9 * s, y, 7 * s, 21 * s);
    h.cone(ctx, sk, x - 9 * s, y - 21 * s, 7 * s, 9 * s, sk.c.roof);
    ctx.beginPath(); ctx.moveTo(x - 9 * s, y - 30 * s); ctx.lineTo(x - 9 * s, y - 36 * s); ctx.moveTo(x - 11 * s, y - 34 * s); ctx.lineTo(x - 7 * s, y - 34 * s);
    ink(ctx, sk, 1); ctx.stroke();
    h.arch(ctx, sk, x - 9 * s, y, 3.5 * s, 6 * s);
    ctx.beginPath(); ctx.arc(x - 9 * s, y - 15 * s, 1.6 * s, 0, TAU); ctx.fillStyle = sk.c.dark; ctx.fill();
  } };
  P.inn = { hit: 16, fn(ctx, sk, x, y, s) {
    h.block(ctx, sk, x, y, 24 * s, 15 * s);
    ctx.beginPath(); ctx.moveTo(x - 14 * s, y - 15 * s); ctx.lineTo(x - 9 * s, y - 22 * s); ctx.lineTo(x + 9 * s, y - 22 * s); ctx.lineTo(x + 14 * s, y - 15 * s); ctx.closePath();
    ctx.fillStyle = sk.c.roof; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    ctx.fillStyle = sk.c.dark;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) if (!(r === 0 && c === 1)) ctx.fillRect(x + (-9 + c * 5.2) * s, y - (12 - r * 6) * s, 2.4 * s, 2.6 * s);
    h.arch(ctx, sk, x - 3.5 * s, y, 3.4 * s, 5 * s);
    ctx.beginPath(); ctx.moveTo(x + 12 * s, y - 9 * s); ctx.lineTo(x + 17 * s, y - 9 * s); ink(ctx, sk, 0.8); ctx.stroke();
    ctx.beginPath(); ctx.rect(x + 14 * s, y - 8.5 * s, 5 * s, 3.6 * s); ctx.fillStyle = sk.c.accent; ctx.fill(); ink(ctx, sk, 0.6); ctx.stroke();
  } };
  P.store = { hit: 13, fn(ctx, sk, x, y, s) {
    h.block(ctx, sk, x, y, 18 * s, 12 * s);
    ctx.beginPath(); ctx.rect(x - 9 * s, y - 15 * s, 18 * s, 3.5 * s); ctx.fillStyle = sk.c.wall; ctx.fill();
    ctx.fillStyle = sk.c.accent;
    for (let i = 0; i < 6; i += 2) ctx.fillRect(x + (-9 + i * 3) * s, y - 15 * s, 3 * s, 3.5 * s);
    ctx.beginPath(); ctx.rect(x - 9 * s, y - 15 * s, 18 * s, 3.5 * s); ink(ctx, sk, 0.8); ctx.stroke();
    ctx.fillStyle = sk.c.dark; ctx.fillRect(x - 6.5 * s, y - 9 * s, 5 * s, 4 * s); ctx.fillRect(x + 1.5 * s, y - 7 * s, 3.4 * s, 7 * s);
  } };
  P.school = { hit: 16, fn(ctx, sk, x, y, s) {
    h.house(ctx, sk, x, y, 26 * s, 11 * s, sk.c.roof2);
    ctx.fillStyle = sk.c.dark;
    for (let c = 0; c < 4; c++) if (c !== 2) ctx.fillRect(x + (-10.5 + c * 6) * s, y - 8 * s, 3 * s, 3 * s);
    h.flag(ctx, sk, x + 16 * s, y, s * 1.4);
  } };
  P.mill = { hit: 16, fn(ctx, sk, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x - 6 * s, y); ctx.lineTo(x - 4 * s, y - 20 * s); ctx.lineTo(x + 4 * s, y - 20 * s); ctx.lineTo(x + 6 * s, y); ctx.closePath();
    ctx.fillStyle = sk.c.wall; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    h.cone(ctx, sk, x, y - 20 * s, 8 * s, 6 * s, sk.c.roof);
    h.arch(ctx, sk, x, y, 3.4 * s, 5 * s);
    const cx = x, cy = y - 20 * s;
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2, ex = cx + Math.cos(a) * 15 * s, ey = cy + Math.sin(a) * 15 * s, nx = -Math.sin(a) * 2.6 * s, ny = Math.cos(a) * 2.6 * s;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 3 * s, cy + Math.sin(a) * 3 * s); ctx.lineTo(ex, ey); ctx.lineTo(ex + nx, ey + ny);
      ctx.lineTo(cx + Math.cos(a) * 3 * s + nx, cy + Math.sin(a) * 3 * s + ny); ctx.closePath();
      ctx.fillStyle = sk.c.sail; ctx.fill(); ink(ctx, sk, 0.7); ctx.stroke();
    }
  } };
  P.fountain = { hit: 10, fn(ctx, sk, x, y, s) {
    ctx.beginPath(); ctx.ellipse(x, y - 3 * s, 10 * s, 4.5 * s, 0, 0, TAU); ctx.fillStyle = sk.c.rock; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y - 3.5 * s, 7.5 * s, 3 * s, 0, 0, TAU); ctx.fillStyle = sk.terrain.water.fill; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y - 4 * s); ctx.lineTo(x, y - 13 * s);
    ctx.moveTo(x, y - 13 * s); ctx.quadraticCurveTo(x - 5 * s, y - 14 * s, x - 6 * s, y - 6 * s);
    ctx.moveTo(x, y - 13 * s); ctx.quadraticCurveTo(x + 5 * s, y - 14 * s, x + 6 * s, y - 6 * s);
    ctx.strokeStyle = sk.river.bank; ctx.lineWidth = 1.1 * s; ctx.stroke();
  } };
  P.bench = { hit: 8, fn(ctx, sk, x, y, s) {
    ctx.beginPath(); ctx.rect(x - 7 * s, y - 6 * s, 14 * s, 2.2 * s); ctx.rect(x - 7 * s, y - 10 * s, 14 * s, 2 * s);
    ctx.fillStyle = sk.c.wood; ctx.fill(); ink(ctx, sk, 0.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 5.5 * s, y - 4 * s); ctx.lineTo(x - 5.5 * s, y); ctx.moveTo(x + 5.5 * s, y - 4 * s); ctx.lineTo(x + 5.5 * s, y);
    ink(ctx, sk, 1); ctx.stroke();
  } };
  P.sign = { hit: 9, fn(ctx, sk, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 14 * s); ink(ctx, sk, 1.4, sk.c.wood); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 7 * s, y - 15 * s); ctx.lineTo(x + 6 * s, y - 15 * s); ctx.lineTo(x + 9 * s, y - 12.5 * s); ctx.lineTo(x + 6 * s, y - 10 * s); ctx.lineTo(x - 7 * s, y - 10 * s); ctx.closePath();
    ctx.fillStyle = sk.c.wall; ctx.fill(); ink(ctx, sk, 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 5 * s, y - 12.5 * s); ctx.lineTo(x + 4 * s, y - 12.5 * s); ink(ctx, sk, 0.6); ctx.stroke();
  } };
  // Carreta: reemplaza al auto en los estilos de época (pergamino, oscuro, japonés, oeste, steampunk)
  function wagon(ctx, sk, x, y, s) {
    const c = sk.c, covered = sk.bstyle === 'plank' || sk.bstyle === 'ink';
    if (covered) {
      ctx.beginPath(); ctx.moveTo(x - 8 * s, y - 7 * s); ctx.bezierCurveTo(x - 8 * s, y - 17 * s, x + 7 * s, y - 17 * s, x + 7 * s, y - 7 * s); ctx.closePath();
      ctx.fillStyle = c.sail; ctx.fill(); ink(ctx, sk, 0.8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 3 * s, y - 14.3 * s); ctx.lineTo(x - 3 * s, y - 7 * s); ctx.moveTo(x + 2 * s, y - 14.3 * s); ctx.lineTo(x + 2 * s, y - 7 * s); ink(ctx, sk, 0.4); ctx.stroke();
    }
    ctx.beginPath(); ctx.rect(x - 9 * s, y - 8 * s, 17 * s, 4.5 * s); ctx.fillStyle = c.wood; ctx.fill(); ink(ctx, sk, 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 8 * s, y - 5.5 * s); ctx.lineTo(x + 14 * s, y - 3.5 * s); ink(ctx, sk, 1); ctx.stroke();
    for (const wx of [-5, 4.5]) {
      ctx.beginPath(); ctx.arc(x + wx * s, y - 3 * s, 3 * s, 0, TAU); ctx.fillStyle = c.wall; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4; ctx.moveTo(x + wx * s - Math.cos(a) * 3 * s, y - 3 * s - Math.sin(a) * 3 * s); ctx.lineTo(x + wx * s + Math.cos(a) * 3 * s, y - 3 * s + Math.sin(a) * 3 * s); }
      ink(ctx, sk, 0.4); ctx.stroke();
    }
  }
  P.car = { hit: 9, fn(ctx, sk, x, y, s) {
    if (/^(ink|slate|japan|plank|brass)$/.test(sk.bstyle || '')) return wagon(ctx, sk, x, y, s);
    if (sk.bstyle === 'neon') { // luz de neón bajo el auto
      ctx.save(); ctx.shadowColor = sk.c.roof; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.moveTo(x - 8 * s, y - 0.5 * s); ctx.lineTo(x + 8 * s, y - 0.5 * s); ctx.strokeStyle = sk.c.roof; ctx.lineWidth = 1.4 * s; ctx.stroke(); ctx.restore();
    }
    ctx.beginPath(); ctx.moveTo(x - 9 * s, y - 2.5 * s); ctx.lineTo(x - 9 * s, y - 6 * s); ctx.lineTo(x - 5 * s, y - 6.5 * s); ctx.lineTo(x - 3 * s, y - 10 * s);
    ctx.lineTo(x + 4 * s, y - 10 * s); ctx.lineTo(x + 6 * s, y - 6.5 * s); ctx.lineTo(x + 9 * s, y - 6 * s); ctx.lineTo(x + 9 * s, y - 2.5 * s); ctx.closePath();
    ctx.fillStyle = sk.c.accent; ctx.fill(); ink(ctx, sk, 0.8); ctx.stroke();
    ctx.fillStyle = sk.terrain.water.fill; ctx.beginPath(); ctx.moveTo(x - 2.4 * s, y - 9.2 * s); ctx.lineTo(x + 3.4 * s, y - 9.2 * s); ctx.lineTo(x + 4.8 * s, y - 6.8 * s); ctx.lineTo(x - 3.8 * s, y - 6.8 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = sk.c.dark;
    for (const wx of [-5, 5]) { ctx.beginPath(); ctx.arc(x + wx * s, y - 2.5 * s, 2.3 * s, 0, TAU); ctx.fill(); }
  } };
  P.horse = { hit: 11, fn(ctx, sk, x, y, s) {
    const col = sk.c.dog || sk.c.wood;
    ctx.beginPath(); ctx.moveTo(x - 9 * s, y - 12 * s); ctx.quadraticCurveTo(x - 14 * s, y - 9 * s, x - 12 * s, y - 4 * s); ink(ctx, sk, 1.8); ctx.stroke();
    ctx.fillStyle = col;
    for (const lx of [-7, -4, 5, 8]) { ctx.beginPath(); ctx.rect(x + lx * s - s, y - 9 * s, 2 * s, 9 * s); ctx.fill(); ink(ctx, sk, 0.6); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(x, y - 11 * s, 10 * s, 4.5 * s, 0, 0, TAU); ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 6 * s, y - 13 * s); ctx.lineTo(x + 10 * s, y - 21 * s); ctx.lineTo(x + 15.5 * s, y - 18 * s); ctx.lineTo(x + 15 * s, y - 16 * s);
    ctx.lineTo(x + 11 * s, y - 16.5 * s); ctx.lineTo(x + 10 * s, y - 11 * s); ctx.closePath(); ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 9 * s, y - 20 * s); ctx.lineTo(x + 6 * s, y - 13 * s); ink(ctx, sk, 1.4, sk.c.dark); ctx.stroke();
  } };
  P.waterfall = { hit: 16, fn(ctx, sk, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x - 16 * s, y); ctx.lineTo(x - 13 * s, y - 20 * s); ctx.lineTo(x + 13 * s, y - 21 * s); ctx.lineTo(x + 16 * s, y); ctx.closePath();
    ctx.fillStyle = sk.c.rock; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.rect(x - 6 * s, y - 20.5 * s, 12 * s, 19 * s); ctx.fillStyle = sk.terrain.water.fill; ctx.fill();
    ctx.beginPath(); for (let i = -4; i <= 4; i += 2.6) { ctx.moveTo(x + i * s, y - 20 * s); ctx.lineTo(x + i * s, y - 3 * s); }
    ctx.strokeStyle = sk.river.bank; ctx.lineWidth = 0.8 * s; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(x + i * 3.2 * s, y - 1.5 * s, 2.2 * s, 0, TAU); ctx.fill(); }
  } };
  P.lookout = { hit: 13, fn(ctx, sk, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x - 7 * s, y); ctx.lineTo(x - 4 * s, y - 14 * s); ctx.moveTo(x + 7 * s, y); ctx.lineTo(x + 4 * s, y - 14 * s);
    ctx.moveTo(x - 6 * s, y - 5 * s); ctx.lineTo(x + 5 * s, y - 10 * s); ctx.moveTo(x + 6 * s, y - 5 * s); ctx.lineTo(x - 5 * s, y - 10 * s);
    ink(ctx, sk, 1.2, sk.c.wood); ctx.stroke();
    ctx.beginPath(); ctx.rect(x - 8 * s, y - 16 * s, 16 * s, 2.4 * s); ctx.fillStyle = sk.c.wood; ctx.fill(); ink(ctx, sk, 0.7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 8 * s, y - 16 * s); ctx.lineTo(x - 8 * s, y - 21 * s); ctx.lineTo(x + 8 * s, y - 21 * s); ctx.lineTo(x + 8 * s, y - 16 * s);
    ink(ctx, sk, 0.9); ctx.stroke();
  } };
  P.plaza = { hit: 26, fn(ctx, sk, x, y, s) {
    const R = 24 * s, cy = y - R * 0.6;
    ctx.beginPath(); ctx.roundRect(x - R, cy - R * 0.6, R * 2, R * 1.2, 6 * s);
    ctx.fillStyle = sk.terrain.grass.fill; ctx.fill(); ink(ctx, sk, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - R, cy - R * 0.6); ctx.lineTo(x + R, cy + R * 0.6); ctx.moveTo(x + R, cy - R * 0.6); ctx.lineTo(x - R, cy + R * 0.6);
    ctx.moveTo(x, cy - R * 0.6); ctx.lineTo(x, cy + R * 0.6);
    ctx.strokeStyle = sk.terrain.desert.fill; ctx.lineWidth = 3.2 * s; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, cy, 5 * s, 0, TAU); ctx.fillStyle = sk.terrain.water.fill; ctx.fill(); ink(ctx, sk, 0.7); ctx.stroke();
    for (const [dx, dy] of [[-0.62, -0.32], [0.62, -0.32], [-0.62, 0.32], [0.62, 0.32]]) {
      h.canopy(ctx, sk, x + dx * R, cy + dy * R, 3.6 * s, MW.rng(7));
    }
  } };
  P.garden = { hit: 16, fn(ctx, sk, x, y, s) {
    const w = 26 * s, hh = 14 * s;
    ctx.beginPath(); ctx.rect(x - w / 2, y - hh, w, hh); ctx.fillStyle = sk.c.wood; ctx.fill(); ink(ctx, sk, 0.8); ctx.stroke();
    ctx.beginPath();
    for (let i = 1; i < 5; i++) for (let j = 0; j < 6; j++) { const px = x - w / 2 + (j + 0.5) * (w / 6), py = y - hh + i * (hh / 5); ctx.moveTo(px - 1.6 * s, py); ctx.arc(px, py, 1.6 * s, Math.PI, TAU); }
    ctx.fillStyle = sk.c.tree; ctx.fill();
  } };
  P.pool = { hit: 13, fn(ctx, sk, x, y, s) {
    ctx.beginPath(); ctx.roundRect(x - 13 * s, y - 11 * s, 26 * s, 11 * s, 3 * s); ctx.fillStyle = sk.c.wall; ctx.fill(); ink(ctx, sk, 0.8); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(x - 11 * s, y - 9.5 * s, 22 * s, 8 * s, 2 * s); ctx.fillStyle = sk.terrain.water.fill; ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 6 * s, y - 6 * s); ctx.quadraticCurveTo(x - 3 * s, y - 8 * s, x, y - 6 * s); ctx.quadraticCurveTo(x + 3 * s, y - 4 * s, x + 6 * s, y - 6 * s);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.9 * s; ctx.stroke();
  } };
})(window.MW);
