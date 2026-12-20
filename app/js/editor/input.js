// MapWorld — editor: entrada del usuario (mouse, dedos, rueda, teclado) y edición de textos en el mapa.
import { MW, $, S, R, E, sizes, canvas, view, toast } from './ctx.js';
import { SIZE } from './catalog.js';
import { pushHistory, undoStack, restore, updUndo, undo, redo } from './history.js';
import { changed } from './files.js';
import {
  hitTest, select, removeObj, genBuildings, brushStamps, addStamp, paintSeg, eraseAt, clearUnder, addBridges,
} from './tools.js';
import { schedule, fit, zoomAt, screenPt, toMap, live, draftOn, settle, resize } from './view.js';
import { setTool, refreshOpts, curSize, allItems, toolCursor } from './ui.js';
import { closeModals, toggleKeys } from './dialogs.js';

// ------------------------------------------------------------ edición de textos
const li = $('labelInput');
let liState = null;
function openLabel(p, existing) {
  liState = { p: p, obj: existing };
  const isLabel = existing && existing.t === 'label';
  li.value = existing ? (isLabel ? existing.text : existing.name || '') : '';
  li.placeholder = existing && !isLabel ? 'Nombre (ej: Calle de los Pinos) y Enter' : 'Escribí y apretá Enter';
  li.style.left = (isLabel ? existing.x * view.z + view.ox : p.sx) + 'px';
  li.style.top = (isLabel ? existing.y * view.z + view.oy : p.sy) + 'px';
  li.style.display = 'block';
  setTimeout(() => li.focus(), 0);
}
function closeLabel(commit) {
  if (!liState) return;
  const st = liState, text = li.value.trim();
  liState = null; li.style.display = 'none';
  if (!commit) return;
  if (st.obj && st.obj.t === 'line') {
    if (text === (st.obj.name || '')) return;
    pushHistory();
    if (text) st.obj.name = text; else delete st.obj.name;
  } else if (st.obj) {
    if (text === st.obj.text) return;
    pushHistory();
    if (!text) removeObj(st.obj); else st.obj.text = text;
  } else if (text) {
    pushHistory();
    const o = { id: MW.uid(), t: 'label', kind: E.tool.k, text: text, x: st.p.x, y: st.p.y, size: sizes.label[E.tool.k], angle: (E.angle * Math.PI) / 180 };
    S.objects.push(o);
  }
  R.dirty = true; schedule(); changed();
}

// ------------------------------------------------------------ puntero (mouse y dedos)
// Dos dedos (celular): zoom con pellizco y paneo; cancelan el trazo que haya empezado el primer dedo
const touches = new Map();
let pinch = null, downHist = 0;
function pinchInfo() {
  const r = canvas.getBoundingClientRect(), [a, b] = [...touches.values()];
  return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top };
}

function pointerDown(e) {
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) {
      // lo que alcanzó a hacer el primer dedo se deshace sin dejar rastro en el historial
      E.drag = null;
      if (undoStack.length > downHist) { const s0 = undoStack[downHist]; undoStack.length = downHist; restore(s0); updUndo(); }
      const i = pinchInfo();
      pinch = { d: i.d, mx: (i.x - view.ox) / view.z, my: (i.y - view.oy) / view.z, z: view.z };
    }
    if (touches.size >= 2) return;
  }
  if (liState) { closeLabel(true); return; }
  downHist = undoStack.length;
  canvas.setPointerCapture(e.pointerId);
  const p = toMap(e), tool = E.tool;
  if (e.button === 1 || e.button === 2 || E.spaceDown || tool.g === 'pan') {
    E.drag = { type: 'pan', sx: e.clientX, sy: e.clientY, ox: view.ox, oy: view.oy };
    canvas.style.cursor = 'grabbing'; return;
  }
  if (e.button !== 0) return;
  switch (tool.g) {
    case 'terrain': pushHistory(); E.drag = { type: 'paint', last: p }; paintSeg(p, p); break;
    case 'line': E.drag = { type: 'line', pts: [p.x, p.y] }; break;
    case 'stamp':
      pushHistory();
      if (E.stampMode === 'brush') { brushStamps(p); E.drag = { type: 'sbrush', last: p }; }
      else { addStamp(p.x, p.y); E.drag = { type: 'scatter', last: p }; }
      break;
    case 'place': {
      pushHistory();
      const o = { id: MW.uid(), t: 'place', kind: tool.k, x: p.x, y: p.y, s: sizes.place };
      S.objects.push(o); live(o, true);
      E.drag = { type: 'move', obj: o, last: p, hist: true };
      break;
    }
    case 'label': openLabel(p, null); break;
    case 'bbrush': pushHistory(); genBuildings(p); E.drag = { type: 'bbrush', last: p }; break;
    case 'erase': draftOn(); E.drag = { type: 'erase', hist: false }; eraseAt(p); break;
    case 'select': {
      const o = hitTest(p); select(o);
      if (o) E.drag = { type: 'move', obj: o, last: p, hist: false };
      break;
    }
  }
}

function pointerMove(e) {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch) {
    if (touches.size < 2) return;
    const i = pinchInfo();
    view.z = MW.clamp(pinch.z * i.d / pinch.d, 0.12, 5);
    view.ox = i.x - pinch.mx * view.z; view.oy = i.y - pinch.my * view.z;
    schedule(); return;
  }
  const p = toMap(e), tool = E.tool, drag = E.drag;
  E.cursor = p;
  if (!drag) { if (tool.g === 'terrain' || tool.g === 'erase' || tool.g === 'bbrush' || (tool.g === 'stamp' && E.stampMode === 'brush')) schedule(); return; }
  switch (drag.type) {
    case 'pan': view.ox = drag.ox + e.clientX - drag.sx; view.oy = drag.oy + e.clientY - drag.sy; schedule(); break;
    case 'paint': paintSeg(drag.last, p); drag.last = p; break;
    case 'line': {
      const n = drag.pts.length;
      if (Math.hypot(p.x - drag.pts[n - 2], p.y - drag.pts[n - 1]) > 2.5 / view.z) { drag.pts.push(p.x, p.y); schedule(); }
      break;
    }
    case 'scatter': {
      const k = tool.k, sp = 30 * sizes.stamp * (k === 'hill' ? 1.3 : k === 'tree' || k === 'pine' || k === 'cactus' ? 0.55 : k === 'rocks' ? 0.8 : k === 'bigtree' ? 2 : 1);
      const dx = p.x - drag.last.x, dy = p.y - drag.last.y, d = Math.hypot(dx, dy);
      if (d > sp) {
        const j = (Math.random() - 0.5) * sp * 0.6;
        addStamp(p.x - (dy / d) * j, p.y + (dx / d) * j); drag.last = p;
      }
      break;
    }
    case 'bbrush':
      if (Math.hypot(p.x - drag.last.x, p.y - drag.last.y) > sizes.area * 0.35) { genBuildings(p); drag.last = p; }
      schedule();
      break;
    case 'sbrush':
      if (Math.hypot(p.x - drag.last.x, p.y - drag.last.y) > sizes.area * 0.3) { brushStamps(p); drag.last = p; }
      schedule();
      break;
    case 'erase': eraseAt(p); schedule(); break;
    case 'move': {
      const o = drag.obj, dx = p.x - drag.last.x, dy = p.y - drag.last.y;
      if ((!dx && !dy) || o.lock) break;
      if (!drag.hist) { pushHistory(); drag.hist = true; }
      if (o.t === 'line' || o.t === 'bldg') { for (let i = 0; i < o.pts.length; i += 2) { o.pts[i] += dx; o.pts[i + 1] += dy; } S.lineRev++; }
      else { o.x += dx; o.y += dy; }
      drag.last = p; live(o);
      if (MW.props) MW.props.update();
      break;
    }
  }
}

function endDrag() {
  if (!E.drag) return;
  const d = E.drag; E.drag = null;
  settle();
  if (d.type === 'pan') { canvas.style.cursor = toolCursor(); return; }
  if (d.type === 'line') {
    if (d.pts.length >= 4 && MW.polyLength(d.pts) > 8) {
      const pts = MW.chaikin(MW.simplify(d.pts, 1.3), 2).map((v) => Math.round(v * 10) / 10);
      pushHistory();
      const nl = { id: MW.uid(), t: 'line', kind: E.tool.k, pts: pts, w: sizes.line, seed: (Math.random() * 1e6) | 0 };
      S.objects.push(nl);
      clearUnder(nl);
      const nb = addBridges(nl);
      if (nb) toast(nb === 1 ? 'Se armó un puente sobre el agua' : 'Se armaron ' + nb + ' puentes sobre el agua');
      S.lineRev++; R.dirty = true;
    }
    schedule();
  }
  changed();
}
function pointerEnd(e) {
  touches.delete(e.pointerId);
  if (pinch) { if (!touches.size) pinch = null; return; }
  endDrag();
}

// ------------------------------------------------------------ teclado
const TOOL_KEYS = { v: 'select', h: 'pan', e: 'erase' };
function keyDown(e) {
  const t = e.target;
  if (t && (t.tagName === 'INPUT' && t.type !== 'range')) return;
  const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), selected = E.selected, tool = E.tool;
  if (ctrl && k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
  else if (ctrl && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
  else if (ctrl && k === 's') { e.preventDefault(); $('bSave').click(); }
  else if (ctrl && k === 'o') { e.preventDefault(); $('bOpen').click(); }
  else if (ctrl && k === 'e') { e.preventDefault(); $('bExport').click(); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) { e.preventDefault(); pushHistory(); removeObj(selected); changed(); toast('Objeto borrado · Ctrl+Z para deshacer'); }
  else if (ctrl && k === 'd' && selected && MW.props) { e.preventDefault(); MW.props.duplicate(); }
  else if (selected && MW.props && e.key.indexOf('Arrow') === 0) {
    e.preventDefault();
    const st = e.shiftKey ? 10 : 1, d = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
    MW.props.nudge(d[0], d[1], !e.repeat);
  }
  else if (!ctrl && (e.key === '+' || e.key === '=')) { $('zIn').click(); }
  else if (!ctrl && (e.key === '-' || e.key === '_')) { $('zOut').click(); }
  else if (!ctrl && e.key === '0') { fit(); }
  else if (!ctrl && !e.altKey && TOOL_KEYS[k]) { const g = TOOL_KEYS[k]; setTool(g, allItems().find((i) => i.g === g).k); }
  else if (e.key === '?') { toggleKeys(); }
  else if (e.key === 'Escape') { select(null); closeModals(); }
  else if (e.key === ' ' && !E.spaceDown) { E.spaceDown = true; canvas.style.cursor = 'grab'; e.preventDefault(); }
  else if ((e.key === '[' || e.key === ']') && SIZE[tool.g]) {
    const cfg = SIZE[tool.g], f = e.key === ']' ? 1.15 : 1 / 1.15;
    let v = MW.clamp(curSize() * f, cfg.min, cfg.max);
    v = cfg.step >= 1 ? Math.round(v) : Math.round(v * 100) / 100;
    if (tool.g === 'label') sizes.label[tool.k] = v; else sizes[tool.g] = v;
    refreshOpts(); schedule();
  }
}

export function initInput() {
  li.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); closeLabel(true); }
    else if (e.key === 'Escape') closeLabel(false);
    e.stopPropagation();
  });
  li.addEventListener('blur', () => closeLabel(true));

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', pointerDown);
  canvas.addEventListener('pointermove', pointerMove);
  canvas.addEventListener('pointerup', pointerEnd);
  canvas.addEventListener('pointercancel', pointerEnd);
  canvas.addEventListener('pointerleave', () => { E.cursor = null; schedule(); });
  canvas.addEventListener('dblclick', (e) => {
    if (E.tool.g !== 'select') return;
    const p = toMap(e), o = hitTest(p);
    if (o && (o.t === 'label' || o.t === 'line')) openLabel(p, o);
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = screenPt(e);
    zoomAt(p.x, p.y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
  }, { passive: false });

  $('zIn').onclick = () => { const r = canvas.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, 1.25); };
  $('zOut').onclick = () => { const r = canvas.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, 0.8); };
  $('zFit').onclick = fit;
  $('bUndo').onclick = undo;
  $('bRedo').onclick = redo;

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ') { E.spaceDown = false; canvas.style.cursor = toolCursor(); }
  });

  // El lienzo sigue el tamaño de la ventana; la primera vez encuadra el mapa
  let fitted = false;
  new ResizeObserver(() => {
    const r = canvas.getBoundingClientRect();
    if (r.width < 50 || r.height < 50) return;
    resize();
    if (!fitted) { fitted = true; fit(); }
  }).observe(canvas);
}
