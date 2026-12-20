// MapWorld — editor: paleta de herramientas, selector de estilo, escala y opciones de la herramienta.
import { MW, D, $, S, R, E, sizes, canvas, toast } from './ctx.js';
import { GROUPS, GROUPS_TOWN, SIZE, HINTS, DENS } from './catalog.js';
import { select } from './tools.js';
import { schedule } from './view.js';
import { pushHistory } from './history.js';
import { changed } from './files.js';

let ALL = [];
export const allItems = () => ALL;
const curGroups = () => (S.scale === 'town' ? GROUPS_TOWN : GROUPS);
export const nameOf = (g, k) => (ALL.find((i) => i.g === g && i.k === k) || {}).label || ({ bldg: 'Edificio' })[g] || '';

// ------------------------------------------------------------ previews de la paleta
function preview(c, it) {
  const sk = MW.SKINS[S.skin], ctx = c.getContext('2d');
  c.width = 96; c.height = 80; ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.fillStyle = sk.terrain.land.fill; ctx.fillRect(0, 0, 48, 40);
  if (it.g === 'terrain') {
    const ts = sk.terrain[it.k];
    ctx.beginPath(); ctx.ellipse(24, 21, 19, 14, 0, 0, Math.PI * 2);
    ctx.fillStyle = ts.fill; ctx.fill();
    if (it.k === 'water') { ctx.lineWidth = ts.coast[0]; ctx.strokeStyle = ts.coast[1]; ctx.stroke(); }
    const pts = it.k === 'forest' ? [16, 26, 0.6, 30, 28, 0.2, 23, 33, 0.7] : it.k === 'water' ? [24, 22, 0] : [16, 18, 0.7, 31, 22, 0.7, 22, 30, 0.7];
    D.biome(ctx, sk, it.k, pts);
  } else if (it.g === 'line') {
    const o = { kind: it.k, pts: MW.chaikin([3, 31, 16, 15, 31, 27, 45, 9], 3), w: it.k === 'river' ? 0.9 : 0.8, seed: 3 };
    D.line(ctx, sk, o);
  } else if (it.g === 'stamp') {
    const ps = { tree: 0.85, pine: 0.85, bigtree: 0.4, cactus: 1.1, bush: 1.4 }[it.k] || 0.68;
    D.STAMPS[it.k].fn(ctx, sk, { x: 24, y: 36, s: ps, seed: 11 });
  } else if (it.g === 'place') {
    if (it.k === 'compass') D.compass(ctx, sk, 24, 23, 0.27);
    else D.PLACES[it.k].fn(ctx, sk, it.k === 'dog' ? 21 : 24, it.k === 'dot' ? 20 : 33, { city: 0.6, grill: 1, dog: 1.3 }[it.k] || 0.7);
  } else if (it.g === 'label') {
    D.label(ctx, sk, { kind: it.k, text: 'Aa', x: 24, y: 21, size: 21 });
  }
  ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, 47, 39);
}

export function buildPalette() {
  const pal = $('palette');
  pal.innerHTML = '';
  ALL = [].concat.apply([], curGroups().map((g) => g.items));
  for (const it of ALL) { delete it.canvas; delete it.el; }
  for (const grp of curGroups()) {
    const sec = document.createElement('div'); sec.className = 'sec';
    sec.innerHTML = '<h3>' + grp.title + '</h3>';
    const box = document.createElement('div'); box.className = 'items';
    for (const it of grp.items) {
      const b = document.createElement('button'); b.className = 'item'; b.title = it.label + ({ select: ' (V)', pan: ' (H)', erase: ' (E)' }[it.g] || '');
      if (it.ico) b.innerHTML = '<span class="ico">' + it.ico + '</span>';
      else { const c = document.createElement('canvas'); b.appendChild(c); it.canvas = c; preview(c, it); }
      b.appendChild(document.createTextNode(it.label));
      b.onclick = () => setTool(it.g, it.k);
      it.el = b; box.appendChild(b);
    }
    sec.appendChild(box); pal.appendChild(sec);
  }
}
export function refreshPreviews() { for (const it of ALL) if (it.canvas) preview(it.canvas, it); }

// ------------------------------------------------------------ estilos (skins)
// Mini mapa de muestra para elegir estilo
function skinCard(c, sk) {
  const ctx = c.getContext('2d');
  c.width = 240; c.height = 130; ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.fillStyle = sk.terrain.water.fill; ctx.fillRect(0, 0, 120, 65);
  const land = new Path2D();
  land.moveTo(8, 60); land.bezierCurveTo(4, 30, 30, 6, 64, 10); land.bezierCurveTo(100, 12, 118, 30, 112, 60); land.closePath();
  ctx.save(); ctx.clip(land); ctx.fillStyle = sk.terrain.land.fill; ctx.fillRect(0, 0, 120, 65);
  ctx.beginPath(); ctx.ellipse(92, 48, 26, 16, 0, 0, Math.PI * 2); ctx.fillStyle = sk.terrain.forest.fill; ctx.fill();
  ctx.restore();
  ctx.lineWidth = sk.terrain.water.coast[0]; ctx.strokeStyle = sk.terrain.water.coast[1]; ctx.stroke(land);
  D.line(ctx, sk, { kind: 'road', pts: MW.chaikin([20, 58, 40, 42, 62, 46, 80, 34], 2), w: 0.7 });
  D.mountain(ctx, sk, 38, 34, 0.55, 5, 'mountain');
  D.mountain(ctx, sk, 52, 30, 0.6, 9, 'peak');
  D.biome(ctx, sk, 'forest', [84, 46, 0.6, 96, 48, 0.2, 90, 56, 0.7, 102, 57, 0.5]);
  D.PLACES.castle.fn(ctx, sk, 72, 30, 0.5);
  const st = sk.label.title;
  ctx.font = D.labelFont(st, 12); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (st.halo) { ctx.lineWidth = 3; ctx.strokeStyle = st.halo; ctx.strokeText(sk.name, 60, 9); }
  ctx.fillStyle = st.color; ctx.fillText(sk.name, 60, 9);
}
export function buildSkins() {
  const box = $('skins');
  box.innerHTML = '<button id="skinBtn" class="skinBtn" title="Cambiar el estilo del mapa"></button><div id="skinMenu" class="skinMenu hidden"></div>';
  const menu = $('skinMenu');
  for (const id of MW.SKIN_ORDER) {
    const sk = MW.SKINS[id], b = document.createElement('button');
    b.className = 'skinCard'; b.dataset.id = id; b.title = sk.name;
    const c = document.createElement('canvas'); b.appendChild(c); skinCard(c, sk);
    b.appendChild(document.createTextNode(sk.name));
    b.onclick = () => { setSkin(id); menu.classList.add('hidden'); };
    menu.appendChild(b);
  }
  $('skinBtn').onclick = (e) => { e.stopPropagation(); menu.classList.toggle('hidden'); };
  menu.onclick = (e) => e.stopPropagation();
  document.addEventListener('click', () => menu.classList.add('hidden'));
  markSkin();
}
export function refreshSkinCards() { for (const b of $('skinMenu').children) skinCard(b.querySelector('canvas'), MW.SKINS[b.dataset.id]); }
export function markSkin() {
  const sk = MW.SKINS[S.skin];
  $('skinBtn').innerHTML = '🎨 <span class="sw">' + sk.swatch.map((c) => '<i style="background:' + c + '"></i>').join('') + '</span><span class="t">' + sk.name + '</span> ▾';
  for (const b of $('skinMenu').children) b.classList.toggle('on', b.dataset.id === S.skin);
}
function setSkin(id) {
  if (!MW.SKINS[id] || id === S.skin) return;
  S.skin = id; markSkin(); refreshPreviews(); R.dirty = true; schedule(); changed();
  toast('Estilo: ' + MW.SKINS[id].name);
}

// ------------------------------------------------------------ escala (mundo / pueblo)
export function markScale() { for (const b of $('scaleSeg').children) b.classList.toggle('on', b.dataset.scale === S.scale); }
export function setScale(sc, quiet) {
  if (sc !== 'town') sc = 'world';
  const changedScale = sc !== S.scale;
  S.scale = sc; markScale();
  if (!changedScale && ALL.length) return;
  sizes.stamp = sc === 'town' ? 1.6 : 1;
  sizes.place = sc === 'town' ? 1.2 : 1.5;
  buildPalette();
  if (sc === 'town') setTool('line', 'street'); else setTool('terrain', 'grass');
  R.dirty = true; schedule();
  if (!quiet) { changed(); toast(sc === 'town' ? 'Escala Pueblo: casas, calles, plazas y detalles' : 'Escala Mundo: reinos, montañas y ciudades'); }
}

// ------------------------------------------------------------ opciones de herramienta
export const toolCursor = () => (E.tool.g === 'pan' ? 'grab' : E.tool.g === 'select' ? 'default' : 'crosshair');
export function setTool(g, k) {
  E.tool = { g: g, k: k };
  if (g !== 'select') select(null);
  for (const it of ALL) it.el.classList.toggle('on', it.g === g && it.k === k);
  canvas.style.cursor = toolCursor();
  refreshOpts(); schedule();
}

export function curSize() {
  if (E.tool.g === 'label') return sizes.label[E.tool.k];
  return sizes[E.tool.g];
}
function selSize(o) { return o.t === 'label' ? o.size : o.t === 'line' ? o.w || 1 : o.s; }

export function refreshOpts() {
  const tool = E.tool, selected = E.selected;
  const sz = $('size'), row = sz.parentElement, arow = $('angleRow');
  let cfg = null, val = 0, title = '';
  if (tool.g === 'select') {
    title = selected ? 'Elegido: ' + nameOf(selected.t === 'label' ? 'label' : selected.t, selected.kind) : 'Mover / editar';
    if (selected && selected.t !== 'bldg') {
      cfg = SIZE[selected.t === 'label' ? 'label' : selected.t === 'line' ? 'line' : selected.t === 'stamp' ? 'stamp' : 'place'];
      val = selSize(selected);
    }
  } else if (tool.g === 'pan') title = 'Mano';
  else if (tool.g === 'erase') { title = 'Goma'; cfg = SIZE.erase; val = sizes.erase; }
  else { title = nameOf(tool.g, tool.k); cfg = SIZE[tool.g]; val = curSize(); }
  $('optTitle').textContent = title;
  row.style.display = cfg ? '' : 'none';
  if (cfg) {
    sz.min = cfg.min; sz.max = cfg.max; sz.step = cfg.step; sz.value = val;
    $('sizeLbl').textContent = cfg.label; $('sizeVal').textContent = cfg.fmt(+val);
    sz._fmt = cfg.fmt;
  }
  const showAngle = tool.g === 'label' || (selected && selected.t === 'label');
  arow.style.display = showAngle ? '' : 'none';
  const a = selected && selected.t === 'label' ? Math.round(((selected.angle || 0) * 180) / Math.PI) : E.angle;
  $('angle').value = a; $('angleVal').textContent = a + '°';
  const isStamp = tool.g === 'stamp', brush = isStamp && E.stampMode === 'brush', bb = tool.g === 'bbrush';
  $('modeRow').style.display = isStamp ? '' : 'none';
  $('areaRow').style.display = brush || bb ? '' : 'none';
  $('densRow').style.display = bb ? '' : 'none';
  $('dens').value = sizes.density; $('densVal').textContent = DENS[sizes.density];
  if (bb) $('hint').textContent = HINTS.bbrush;
  $('area').value = sizes.area; $('areaVal').textContent = sizes.area + 'px';
  for (const b of document.querySelectorAll('#modeSeg button')) b.classList.toggle('on', b.dataset.mode === E.stampMode);
  $('hint').textContent = (brush ? HINTS.stampBrush : HINTS[tool.g]) || '';
}

export function initUi() {
  $('dens').addEventListener('input', (e) => {
    sizes.density = +e.target.value; $('densVal').textContent = DENS[sizes.density];
  });
  for (const b of document.querySelectorAll('#modeSeg button')) {
    b.onclick = () => { E.stampMode = b.dataset.mode; refreshOpts(); schedule(); };
  }
  $('area').addEventListener('input', (e) => {
    sizes.area = +e.target.value; $('areaVal').textContent = sizes.area + 'px'; schedule();
  });
  for (const b of $('scaleSeg').children) b.onclick = () => setScale(b.dataset.scale);

  // Deslizadores de tamaño y ángulo: cambian la herramienta o, con Mover, el objeto elegido
  let sizeHist = false;
  $('size').addEventListener('input', (e) => {
    const v = +e.target.value, tool = E.tool, selected = E.selected;
    $('sizeVal').textContent = e.target._fmt ? e.target._fmt(v) : v;
    if (tool.g === 'select' && selected) {
      if (!sizeHist) { pushHistory(); sizeHist = true; }
      if (selected.t === 'label') selected.size = v;
      else if (selected.t === 'line') { selected.w = v; S.lineRev++; }
      else selected.s = v;
      R.dirty = true; schedule();
    } else if (tool.g === 'label') sizes.label[tool.k] = v;
    else if (tool.g in sizes) sizes[tool.g] = v;
    schedule();
  });
  $('size').addEventListener('change', () => { sizeHist = false; changed(); });
  $('angle').addEventListener('input', (e) => {
    const v = +e.target.value; $('angleVal').textContent = v + '°';
    const selected = E.selected;
    if (selected && selected.t === 'label') {
      if (!sizeHist) { pushHistory(); sizeHist = true; }
      selected.angle = (v * Math.PI) / 180; R.dirty = true; schedule();
    } else E.angle = v;
  });
  $('angle').addEventListener('change', () => { sizeHist = false; changed(); });
}
