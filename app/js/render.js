'use strict';
// MapWorld — renderizador: compone el mapa completo en un lienzo intermedio con el skin activo.
(function (MW) {
  const RES = MW.RES = 1.5;
  const SPACING = { grass: 34, forest: 11, desert: 40, snow: 40, swamp: 30, waste: 36, water: 75 };
  const MARGIN = { grass: 8, forest: 6, desert: 10, snow: 8, swamp: 9, waste: 8, water: 48 };
  const BLOCKERS = { river: 1, creek: 1, road: 1, trail: 1, highway: 1, wall: 1, street: 1, dirt: 1, fence: 1, bridge: 1 };
  const LAND_GLYPHS = ['grass', 'desert', 'snow', 'swamp', 'waste'];

  function Renderer(state) {
    this.state = state;
    this.cache = document.createElement('canvas');
    this._dirty = true;
    this._rect = null;
    this._gkey = '';
    this._glyphs = null;
    this._grain = {};
    this._stain = {};
    // Resolución del lienzo intermedio (puntos por unidad del mapa). Mientras se pinta baja a la de
    // la pantalla (modo borrador) y al soltar vuelve a la completa.
    this.res = RES;
    // Objetos que no se dibujan en el lienzo intermedio (los que se están arrastrando: van en la capa de arriba)
    this.hidden = new Set();
  }

  // dirty = true pide rehacer todo el mapa; dirtyRect() solo un recuadro (lo que tocó el pincel).
  Object.defineProperty(Renderer.prototype, 'dirty', {
    get() { return this._dirty; },
    set(v) { this._dirty = v; this._rect = null; },
  });
  Renderer.prototype.dirtyRect = function (x0, y0, x1, y1) {
    if (this._dirty && !this._rect) return; // ya hay que rehacer todo
    const r = this._rect;
    this._rect = r ? [Math.min(r[0], x0), Math.min(r[1], y0), Math.max(r[2], x1), Math.max(r[3], y1)] : [x0, y0, x1, y1];
    this._dirty = true;
  };

  Renderer.prototype.update = function () {
    if (!this._dirty) return false;
    const st = this.state, r = this.res, W = Math.round(st.w * r), H = Math.round(st.h * r);
    let rc = this._rect;
    if (this.cache.width !== W || this.cache.height !== H) { this.cache.width = W; this.cache.height = H; rc = null; }
    const P = MW.SKINS[st.skin].pixel;
    if (P && rc) {
      // pixel art: el recuadro se alinea a los bloques (y a píxeles enteros), así no corta ningún bloque
      let q = P;
      for (let k = 1; k <= 8; k++) if (Math.abs(P * k * r - Math.round(P * k * r)) < 1e-6) { q = P * k; break; }
      rc = [Math.floor(rc[0] / q) * q, Math.floor(rc[1] / q) * q, Math.ceil(rc[2] / q) * q, Math.ceil(rc[3] / q) * q];
    }
    // Si aparece o desaparece el agua, los ríos y arroyos de todo el mapa cambian (desembocaduras): completo
    st.terrain.build();
    const water = !!st.terrain.paths[1];
    if (water !== this._water) { this._water = water; rc = null; }
    const ctx = this.cache.getContext('2d');
    ctx.setTransform(r, 0, 0, r, 0, 0);
    if (rc) {
      // Solo el recuadro tocado, alineado a píxeles enteros para que no quede costura en el borde
      const x0 = Math.max(0, Math.floor(rc[0] * r)), y0 = Math.max(0, Math.floor(rc[1] * r));
      const x1 = Math.min(W, Math.ceil(rc[2] * r)), y1 = Math.min(H, Math.ceil(rc[3] * r));
      if (x1 > x0 && y1 > y0) {
        ctx.save();
        // el recorte en píxeles del lienzo (sin escala), así cae justo en el borde de cada píxel
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
        ctx.clearRect(x0, y0, x1 - x0, y1 - y0);
        ctx.setTransform(r, 0, 0, r, 0, 0);
        this.draw(ctx, { paper: false, rect: [x0 / r, y0 / r, x1 / r, y1 / r] });
        ctx.restore();
      }
    } else this.draw(ctx, { paper: false });
    this._dirty = false; this._rect = null;
    return true;
  };

  // Firma barata de dónde están los sellos y lugares (para saber si hay que recalcular los claros).
  function footSig(objs) {
    let h = objs.length;
    for (const o of objs) if (o.t === 'stamp' || o.t === 'place') h = (Math.imul(h, 31) + ((o.x * 7 + o.y * 13 + o.s * 100) | 0)) | 0;
    return h;
  }

  // Máscara de caminos, ríos, montañas y lugares: ahí no crecen árboles ni matas (claros en el bosque).
  Renderer.prototype._lineMask = function () {
    const st = this.state, mw = Math.ceil(st.w / 4), mh = Math.ceil(st.h / 4);
    const c = this._maskCv || (this._maskCv = document.createElement('canvas'));
    c.width = mw; c.height = mh;
    // en memoria (no en la placa de video): se lee con getImageData y así no hay que esperar a la GPU
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.scale(0.25, 0.25); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.fillStyle = '#000';
    let any = false;
    for (const o of st.objects) {
      if (o.t === 'bldg') {
        any = true; const p = o.pts;
        ctx.beginPath(); ctx.moveTo(p[0], p[1]);
        for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
        ctx.closePath(); ctx.lineWidth = 8; ctx.fill(); ctx.stroke();
        continue;
      }
      if (o.t === 'stamp' || (o.t === 'place' && o.kind !== 'compass')) {
        const d = o.t === 'stamp' ? MW.draw.STAMPS[o.kind] : MW.draw.PLACES[o.kind];
        if (!d || o.kind === 'tree' || o.kind === 'pine') continue;
        const hr = d.hit * o.s;
        any = true;
        ctx.beginPath(); ctx.ellipse(o.x, o.y - hr * 0.45, hr * 1.25, hr * 1.05, 0, 0, Math.PI * 2); ctx.fill();
        continue;
      }
      if (o.t !== 'line' || !BLOCKERS[o.kind]) continue;
      any = true;
      ctx.lineWidth = (o.kind === 'river' || o.kind === 'highway' || o.kind === 'street' ? 10 : 6) * (o.w || 1) + 10;
      ctx.beginPath(); MW.draw.smooth(ctx, o.pts); ctx.stroke();
    }
    if (!any) return null;
    const d = ctx.getImageData(0, 0, mw, mh).data, m = new Uint8Array(mw * mh);
    for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 20 ? 1 : 0;
    return { m: m, w: mw, h: mh };
  };

  Renderer.prototype.glyphs = function () {
    const st = this.state, T = st.terrain, gk = st.scale === 'town' ? 2.2 : 1;
    const key = T.rev + ':' + st.lineRev + ':' + footSig(st.objects) + ':' + gk;
    if (key === this._gkey) return this._glyphs;
    // la máscara de claros no depende del terreno: al pintar no se rehace
    const mkey = st.lineRev + ':' + footSig(st.objects);
    if (mkey !== this._mkey) { this._mask = this._lineMask(); this._mkey = mkey; }
    const mask = this._mask, out = {};
    const blocked = (x, y) => {
      if (!mask) return false;
      const i = MW.clamp((x / 4) | 0, 0, mask.w - 1), j = MW.clamp((y / 4) | 0, 0, mask.h - 1);
      return mask.m[j * mask.w + i] === 1;
    };
    for (const kind in SPACING) {
      const k = MW.KIND_INDEX[kind], bb = T.bbox[k], pts = [];
      out[kind] = pts;
      if (!bb) continue;
      const sp = SPACING[kind] * (kind === 'water' ? 1 : gk), m = MARGIN[kind] * (kind === 'water' ? 1 : gk), dy = sp * 0.866;
      const x0 = bb.x0 * MW.CELL, x1 = (bb.x1 + 1) * MW.CELL, y0 = bb.y0 * MW.CELL, y1 = (bb.y1 + 1) * MW.CELL;
      let row = Math.floor(y0 / dy);
      for (let y = row * dy; y < y1 + dy; y += dy, row++) {
        const off = row % 2 ? sp / 2 : 0;
        for (let x = Math.floor(x0 / sp) * sp + off; x < x1 + sp; x += sp) {
          const ix = Math.round(x), iy = Math.round(y);
          const px = x + (MW.hash(ix, iy, 1) - 0.5) * sp * 0.8, py = y + (MW.hash(ix, iy, 2) - 0.5) * dy * 0.8;
          if (px < 8 || py < 8 || px > st.w - 8 || py > st.h - 8) continue;
          if (T.kindAt(px, py) !== k || T.kindAt(px - m, py) !== k || T.kindAt(px + m, py) !== k ||
            T.kindAt(px, py - m) !== k || T.kindAt(px, py + m * 0.5) !== k) continue;
          if (kind === 'forest' && T.kindAt(px, py - 14 * gk) !== k) continue;
          if (kind !== 'water' && (blocked(px, py) || (kind === 'forest' && blocked(px, py - 8 * gk)))) continue;
          if (kind !== 'forest' && kind !== 'water' && MW.hash(ix, iy, 9) < 0.25) continue;
          pts.push(px, py, MW.hash(ix, iy, 4));
        }
      }
      if (kind === 'forest') {
        const idx = [];
        for (let i = 0; i < pts.length; i += 3) idx.push(i);
        idx.sort((a, b) => pts[a + 1] - pts[b + 1]);
        out[kind] = [].concat.apply([], idx.map((i) => [pts[i], pts[i + 1], pts[i + 2]]));
      }
    }
    this._gkey = key; this._glyphs = out;
    return out;
  };

  Renderer.prototype._grainCanvas = function (sk) {
    if (this._grain[sk.id]) return this._grain[sk.id];
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
    const ctx = c.getContext('2d'), img = ctx.createImageData(N, N), t = MW.hexRGB(sk.paper.tex), g = sk.paper.grain;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const n = MW.fbm(x / 32, y / 32, 11, 4, 8), f = MW.hash(x, y, 5);
        const v = MW.clamp(n * 0.75 + f * 0.25, 0, 1) * g, i = (y * N + x) * 4;
        img.data[i] = 255 + (t[0] - 255) * v; img.data[i + 1] = 255 + (t[1] - 255) * v;
        img.data[i + 2] = 255 + (t[2] - 255) * v; img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return (this._grain[sk.id] = c);
  };

  Renderer.prototype._stainCanvas = function (sk) {
    if (!sk.paper.stain) return null;
    const key = sk.id + this.state.w + 'x' + this.state.h;
    if (this._stain[key]) return this._stain[key];
    const W = Math.ceil(this.state.w / 8), H = Math.ceil(this.state.h / 8);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'), img = ctx.createImageData(W, H), col = MW.hexRGB(sk.paper.stain[0]), a = sk.paper.stain[1];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const n = MW.fbm(x / 38, y / 38, 23, 4), v = MW.clamp((n - 0.52) * 2.6, 0, 1) * a, i = (y * W + x) * 4;
        img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = v * 110;
      }
    }
    ctx.putImageData(img, 0, 0);
    return (this._stain[key] = c);
  };

  // Papel: grano, manchas y bordes quemados. Es igual siempre (solo depende del skin), así que no
  // se rehace con cada cambio: se pone encima al mostrar el mapa (y en la exportación, dentro de draw).
  Renderer.prototype.paper = function (ctx) {
    const st = this.state, sk = MW.SKINS[st.skin], W = st.w, H = st.h;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    if (sk.paper.grain > 0 || sk.paper.stain) {
      ctx.globalCompositeOperation = 'multiply';
      if (sk.paper.grain > 0) { ctx.fillStyle = ctx.createPattern(this._grainCanvas(sk), 'repeat'); ctx.fillRect(0, 0, W, H); }
      const stain = this._stainCanvas(sk);
      if (stain) { ctx.imageSmoothingEnabled = true; ctx.drawImage(stain, 0, 0, W, H); }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (!/,\s*0(\.0*)?\)$/.test(sk.paper.burn)) {
      const gr = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.hypot(W, H) / 2);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, sk.paper.burn);
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  };

  // Recuadro (con margen de sobra) que puede ocupar un objeto al dibujarse: [x0, y0, x1, y1]
  function objBox(o) {
    if (o.pts) {
      const p = o.pts, m = o.t === 'line' ? 30 * (o.w || 1) + 20 : 30;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < p.length; i += 2) {
        if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i];
        if (p[i + 1] < y0) y0 = p[i + 1]; if (p[i + 1] > y1) y1 = p[i + 1];
      }
      return [x0 - m, y0 - m, x1 + m, y1 + m];
    }
    const d = (o.t === 'stamp' ? MW.draw.STAMPS : MW.draw.PLACES)[o.kind];
    const R = ((d && d.hit) || 30) * (o.s || 1) * 4 + 20; // de sobra, aunque esté girado
    return [o.x - R, o.y - R, o.x + R, o.y + R];
  }
  const touches = (b, r) => b[2] >= r[0] && b[0] <= r[2] && b[3] >= r[1] && b[1] <= r[3];

  Renderer.prototype.draw = function (ctx, opt) {
    const st0 = this.state, sk = MW.SKINS[st0.skin], T = st0.terrain, W = st0.w, H = st0.h, D = MW.draw;
    const withPaper = !opt || opt.paper !== false, rect = opt && opt.rect;
    const hid = this.hidden;
    // Al redibujar solo un recuadro, los objetos lejos de él ni se procesan (los textos y la rosa siempre)
    const keep = (o) => !hid.has(o) && (!rect || o.t === 'label' || o.kind === 'compass' || touches(objBox(o), rect));
    const st = hid.size || rect ? Object.assign({}, st0, { objects: st0.objects.filter(keep) }) : st0;
    T.build();
    const G = this.glyphs();

    ctx.fillStyle = sk.terrain.land.fill; ctx.fillRect(0, 0, W, H);
    for (let k = 2; k < MW.KINDS.length; k++) {
      if (!T.paths[k]) continue;
      ctx.fillStyle = sk.terrain[MW.KINDS[k]].fill; ctx.fill(T.paths[k]);
    }
    const gk = st.scale === 'town' ? 2.2 : 1;
    for (const kind of LAND_GLYPHS) D.biome(ctx, sk, kind, G[kind], gk, rect);

    // orden de capas: z (panel de edición) y después el orden original
    const byZ = (arr) => arr.map((o, i) => [o, i]).sort((a, b) => (a[0].z || 0) - (b[0].z || 0) || a[1] - b[1]).map((p) => p[0]);
    const WP = (o) => D.withProps(ctx, o, () => D.object(ctx, sk, o));
    const lines = byZ(st.objects.filter((o) => o.t === 'line'));
    // Las líneas se dibujan por pasadas (todos los bordes, después todos los rellenos, después la decoración):
    // así donde se juntan dos ríos o dos calles no queda ninguna costura.
    const passes = (list, from, to) => {
      for (let pass = from; pass <= to; pass++) for (const o of list) D.withProps(ctx, o, () => D.linePass(ctx, sk, o, pass));
    };
    const waters = lines.filter((o) => o.kind === 'river' || o.kind === 'creek');
    const roads = lines.filter((o) => o.kind !== 'river' && o.kind !== 'creek');
    passes(waters, 0, 1);

    const wp = T.paths[1], ws = sk.terrain.water;
    if (wp) {
      // al redibujar un recuadro, los trazos de la costa van solo por los tramos que pasan por ahí
      // (con margen de medio trazo más grueso, así los cortes quedan fuera de la vista)
      const sm = Math.max(ws.coast[0], ...ws.strokes.map((s) => s[0])) / 2 + 30;
      const wl = rect ? T.localPath(1, [rect[0] - sm, rect[1] - sm, rect[2] + sm, rect[3] + sm]) : wp;
      ctx.fillStyle = ws.fill; ctx.fill(wp);
      ctx.save(); ctx.clip(wp);
      ctx.lineJoin = 'round';
      for (const [w, c] of ws.strokes) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(wl); }
      D.biome(ctx, sk, 'water', G.water, 1, rect);
      ctx.restore();
      if (sk.glow) { ctx.save(); ctx.shadowColor = sk.glow; ctx.shadowBlur = 10; }
      ctx.lineWidth = ws.coast[0]; ctx.strokeStyle = ws.coast[1]; ctx.stroke(wl);
      if (sk.glow) ctx.restore();
      // desembocaduras: el relleno del río tapa la línea de costa, así el río entra al mar o al lago sin borde
      passes(waters, 1, 1);
    }

    D.biome(ctx, sk, 'forest', G.forest, gk, rect);
    if (sk.glow) { ctx.save(); ctx.shadowColor = sk.glow; ctx.shadowBlur = 7; }
    passes(roads, 0, 2);
    if (sk.glow) ctx.restore();
    // edificios: de atrás (norte) hacia adelante (sur), para que los altos tapen bien
    const maxY = (o) => { let m = -1e9; for (let i = 1; i < o.pts.length; i += 2) if (o.pts[i] > m) m = o.pts[i]; return m; };
    const bl = st.objects.filter((o) => o.t === 'bldg').map((o) => [o, maxY(o)]);
    bl.sort((a, b) => (a[0].z || 0) - (b[0].z || 0) || a[1] - b[1]);
    for (const [o] of bl) WP(o);

    const items = st.objects.filter((o) => o.t === 'stamp' || (o.t === 'place' && o.kind !== 'compass'));
    items.sort((a, b) => (a.z || 0) - (b.z || 0) || a.y - b.y);
    for (const o of items) WP(o);
    for (const o of st.objects) if (o.kind === 'compass') WP(o);

    // margen del marco
    const f = sk.frame;
    if (f.inset > 10) {
      ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(f.inset, f.inset, W - 2 * f.inset, H - 2 * f.inset);
      ctx.fillStyle = sk.terrain.land.fill; ctx.fill('evenodd');
    }

    // papel (en la vista se pone encima al mostrar; ver Renderer.paper)
    if (withPaper) this.paper(ctx);

    // Pixel art: se reduce el mapa y se vuelve a agrandar sin suavizado (los textos quedan nítidos encima)
    if (sk.pixel) {
      const cv = ctx.canvas, P = sk.pixel, sw = Math.ceil(W / P), sh = Math.ceil(H / P);
      const t = this._pix || (this._pix = document.createElement('canvas'));
      if (t.width !== sw || t.height !== sh) { t.width = sw; t.height = sh; }
      const tc = t.getContext('2d');
      tc.imageSmoothingEnabled = true; tc.imageSmoothingQuality = 'medium';
      // con recuadro (ya alineado a los bloques) solo se reduce y agranda ese pedazo
      const bx0 = rect ? Math.max(0, Math.floor(rect[0] / P)) : 0, by0 = rect ? Math.max(0, Math.floor(rect[1] / P)) : 0;
      const bx1 = rect ? Math.min(sw, Math.ceil(rect[2] / P)) : sw, by1 = rect ? Math.min(sh, Math.ceil(rect[3] / P)) : sh;
      const fx = cv.width / sw, fy = cv.height / sh, bw = bx1 - bx0, bh = by1 - by0;
      if (bw > 0 && bh > 0) {
        tc.clearRect(bx0, by0, bw, bh);
        tc.drawImage(cv, bx0 * fx, by0 * fy, bw * fx, bh * fy, bx0, by0, bw, bh);
        ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(t, bx0, by0, bw, bh, bx0 * P, by0 * P, bw * P, bh * P); ctx.restore();
      }
    }

    for (const o of lines) if (o.name) D.withProps(ctx, o, () => D.lineName(ctx, sk, o));
    for (const o of byZ(st.objects.filter((o) => o.t === 'label'))) D.withProps(ctx, o, () => D.label(ctx, sk, o));

    ctx.strokeStyle = f.color; ctx.lineWidth = f.w;
    ctx.strokeRect(f.inset, f.inset, W - 2 * f.inset, H - 2 * f.inset);
    if (f.inner > 0) {
      const g = f.inset + f.gap;
      ctx.strokeStyle = f.innerColor || f.color; ctx.lineWidth = f.inner;
      ctx.strokeRect(g, g, W - 2 * g, H - 2 * g);
    }
  };

  MW.Renderer = Renderer;
})(window.MW);
