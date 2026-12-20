// @ts-check
// MapWorld — editor: vista (zoom, desplazamiento), cuadro a cuadro, capa viva y superposiciones.
import { MW, W, H, D, $, S, R, E, sizes, canvas, vctx, view } from './ctx.js';
import { hitCircle } from './tools.js';
/** @typedef {import('./types.ts').MapObject} MapObject */

export function resize() {
  E.dpr = window.devicePixelRatio || 1;
  const r = canvas.getBoundingClientRect();
  canvas.width = Math.round(r.width * E.dpr); canvas.height = Math.round(r.height * E.dpr);
  schedule();
}
export function fit() {
  const r = canvas.getBoundingClientRect(), pad = Math.min(40, r.width * 0.04, r.height * 0.04);
  view.z = Math.min((r.width - pad * 2) / W, (r.height - pad * 2) / H);
  view.ox = (r.width - W * view.z) / 2; view.oy = (r.height - H * view.z) / 2;
  schedule();
}
/** Zoom por un factor f alrededor del punto de la pantalla (sx, sy). @param {number} sx @param {number} sy @param {number} f */
export function zoomAt(sx, sy, f) {
  const z = MW.clamp(view.z * f, 0.12, 5);
  view.ox = sx - ((sx - view.ox) * z) / view.z; view.oy = sy - ((sy - view.oy) * z) / view.z; view.z = z;
  schedule();
}
/** @param {{ clientX: number, clientY: number }} e */
export function screenPt(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
/** @param {{ clientX: number, clientY: number }} e @returns {import('./types.ts').MapPt} */
export function toMap(e) { const p = screenPt(e); return { x: (p.x - view.ox) / view.z, y: (p.y - view.oy) / view.z, sx: p.x, sy: p.y }; }

// ---- rendimiento: capa viva y modo borrador
// Lo que se arrastra o se agrega con un pincel no se mete en el mapa en cada movimiento (eso obliga a
// redibujar todo): se dibuja encima, en la capa viva, y el mapa se rehace una sola vez al soltar.
// fresh = objeto nuevo (todavía no está en el mapa dibujado, no hace falta rehacerlo para sacarlo).
/** @param {MapObject} o @param {boolean} [fresh] */
export function live(o, fresh) {
  if (R.hidden.has(o)) { schedule(); return; }
  R.hidden.add(o);
  if (!fresh) { draftOn(); R.dirty = true; }
  schedule();
}
// Mientras se pinta o se arrastra, el mapa se dibuja a la resolución de la pantalla (no a la completa):
// se ve igual y cuesta hasta 4 veces menos. Al quedarse quieto un momento vuelve a la completa.
/** @type {ReturnType<typeof setTimeout> | 0} */
let hiresTimer = 0;
export function draftOn() {
  clearTimeout(hiresTimer); hiresTimer = 0;
  const r = MW.clamp(Math.ceil(view.z * E.dpr * 4) / 4, 0.5, MW.RES);
  if (r < R.res) { R.res = r; R.dirty = true; }
}
function hires() {
  hiresTimer = 0;
  if (E.drag && E.drag.type !== 'pan') { hiresTimer = setTimeout(hires, 350); return; }
  if (R.res !== MW.RES) { R.res = MW.RES; R.dirty = true; schedule(); }
}
export function settle() {
  if (R.hidden.size) { R.hidden.clear(); R.dirty = true; }
  if (R.res !== MW.RES && !hiresTimer) hiresTimer = setTimeout(hires, 350);
  schedule();
}
/** @param {CanvasRenderingContext2D} ctx @param {any} sk estilo (MW.SKINS[…]) */
function drawLive(ctx, sk) {
  /** @type {MapObject[]} */
  const list = [...R.hidden];
  /** @param {MapObject} o */
  const maxY = (o) => { let m = -1e9; for (let i = 1; i < o.pts.length; i += 2) if (o.pts[i] > m) m = o.pts[i]; return m; };
  /** @param {MapObject} o @returns {number} */
  const key = (o) => (o.t === 'line' ? -2e9 : o.t === 'bldg' ? -1e9 + maxY(o) : o.t === 'label' ? 2e9 : o.y);
  list.sort((a, b) => key(a) - key(b));
  for (const o of list) {
    D.withProps(ctx, o, () => D.object(ctx, sk, o));
    if (o.t === 'line' && o.name) D.withProps(ctx, o, () => D.lineName(ctx, sk, o));
  }
}

let raf = 0;
export function schedule() { if (!raf) raf = requestAnimationFrame(frame); }
function frame() {
  raf = 0;
  if (!E.drag && (R.hidden.size || (R.res !== MW.RES && !hiresTimer))) settle(); // p. ej. un pellizco cortó el trazo
  R.update();
  const dpr = E.dpr, ctx = vctx, cw = canvas.width / dpr, ch = canvas.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#000'; ctx.fillRect(view.ox, view.oy, W * view.z, H * view.z);
  ctx.restore();
  ctx.setTransform(dpr * view.z, 0, 0, dpr * view.z, dpr * view.ox, dpr * view.oy);
  ctx.imageSmoothingEnabled = !MW.SKINS[S.skin].pixel; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(R.cache, 0, 0, W, H);
  const sk = MW.SKINS[S.skin];
  if (R.hidden.size) { ctx.imageSmoothingEnabled = true; drawLive(ctx, sk); }
  R.paper(ctx);
  overlays(ctx);
  $('zVal').textContent = Math.round(view.z * 100) + '%';
}

/** @param {CanvasRenderingContext2D} ctx */
function overlays(ctx) {
  const sk = MW.SKINS[S.skin], px = 1 / view.z, tool = E.tool, drag = E.drag, cursor = E.cursor;
  if (drag && drag.type === 'line' && drag.pts.length >= 4) {
    D.line(ctx, sk, { kind: tool.k, pts: drag.pts, w: sizes.line, seed: 1 });
  }
  if (E.selected) {
    ctx.save();
    ctx.strokeStyle = '#e7a33c'; ctx.lineWidth = 2 * px; ctx.setLineDash([6 * px, 4 * px]);
    const o = E.selected;
    if (o.t === 'line') { ctx.beginPath(); D.smooth(ctx, o.pts); ctx.stroke(); }
    else if (o.t === 'bldg') {
      ctx.beginPath(); ctx.moveTo(o.pts[0], o.pts[1]);
      for (let i = 2; i < o.pts.length; i += 2) ctx.lineTo(o.pts[i], o.pts[i + 1]);
      ctx.closePath(); ctx.stroke();
    }
    else if (o.t === 'label') {
      ctx.translate(o.x, o.y); ctx.rotate(o.angle || 0);
      const w = (o._w || 60) + 16, h = (o._h || 20) + 10; ctx.strokeRect(-w / 2, -h / 2, w, h);
    } else { const c = hitCircle(o); ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 4, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  const stampBrush = (tool.g === 'stamp' && E.stampMode === 'brush') || tool.g === 'bbrush';
  if (cursor && (tool.g === 'terrain' || tool.g === 'erase' || stampBrush) && !(drag && drag.type === 'pan')) {
    const r = tool.g === 'terrain' ? sizes.terrain : stampBrush ? sizes.area : sizes.erase;
    ctx.beginPath(); ctx.arc(cursor.x, cursor.y, r, 0, Math.PI * 2);
    ctx.lineWidth = 3 * px; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.stroke();
    ctx.lineWidth = 1.4 * px; ctx.strokeStyle = tool.g === 'erase' ? '#ff9d7a' : '#fff6dc'; ctx.stroke();
  }
}
