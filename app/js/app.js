'use strict';
// MapWorld — aplicación: estado, herramientas, interfaz, historial y archivos.
(function (MW) {
  const W = 2400, H = 1600, D = MW.draw;
  const S = MW.state = { w: W, h: H, skin: 'pergamino', name: 'Mi mundo', scale: 'world', terrain: new MW.Terrain(W, H, 1), objects: [], lineRev: 0 };
  const R = new MW.Renderer(S);
  const $ = (id) => document.getElementById(id);
  const canvas = $('view'), vctx = canvas.getContext('2d');
  const view = MW.view = { z: 0.5, ox: 0, oy: 0 };
  let dpr = window.devicePixelRatio || 1;
  let selected = null, drag = null, cursor = null, spaceDown = false;

  // ------------------------------------------------------------ catálogo de herramientas
  const GROUPS = [
    { title: 'Herramientas', items: [
      { g: 'select', label: 'Mover', ico: '👆' },
      { g: 'pan', label: 'Mano', ico: '✋' },
      { g: 'erase', label: 'Borrar', ico: '🧽' },
    ] },
    { title: 'Terreno (pincel)', items: [
      { g: 'terrain', k: 'land', label: 'Tierra' }, { g: 'terrain', k: 'water', label: 'Agua' },
      { g: 'terrain', k: 'grass', label: 'Pradera' }, { g: 'terrain', k: 'forest', label: 'Bosque' },
      { g: 'terrain', k: 'desert', label: 'Desierto' }, { g: 'terrain', k: 'snow', label: 'Nieve' },
      { g: 'terrain', k: 'swamp', label: 'Pantano' }, { g: 'terrain', k: 'waste', label: 'Yermo' },
    ] },
    { title: 'Agua y caminos (trazo)', items: [
      { g: 'line', k: 'river', label: 'Río' }, { g: 'line', k: 'creek', label: 'Arroyo' },
      { g: 'line', k: 'road', label: 'Camino' }, { g: 'line', k: 'trail', label: 'Sendero' },
      { g: 'line', k: 'highway', label: 'Calzada' }, { g: 'line', k: 'wall', label: 'Muralla' },
      { g: 'line', k: 'border', label: 'Frontera' }, { g: 'line', k: 'cliff', label: 'Pendiente' },
    ] },
    { title: 'Relieve y árboles (sello)', items: [
      { g: 'stamp', k: 'mountain', label: 'Montaña' }, { g: 'stamp', k: 'peak', label: 'Pico nevado' },
      { g: 'stamp', k: 'hill', label: 'Colina' }, { g: 'stamp', k: 'volcano', label: 'Volcán' },
      { g: 'stamp', k: 'rocks', label: 'Rocas' }, { g: 'stamp', k: 'tree', label: 'Árbol' },
      { g: 'stamp', k: 'pine', label: 'Pino' }, { g: 'stamp', k: 'bigtree', label: 'Árbol gigante' },
      { g: 'stamp', k: 'cactus', label: 'Cactus' }, { g: 'stamp', k: 'sakura', label: 'Cerezo' },
    ] },
    { title: 'Vida y detalles', items: [
      { g: 'place', k: 'grill', label: 'Asador' }, { g: 'place', k: 'dog', label: 'Perro' },
    ] },
    { title: 'Lugares', items: [
      { g: 'place', k: 'dot', label: 'Pueblo' }, { g: 'place', k: 'village', label: 'Aldea' },
      { g: 'place', k: 'city', label: 'Ciudad' }, { g: 'place', k: 'castle', label: 'Castillo' },
      { g: 'place', k: 'tower', label: 'Torre' }, { g: 'place', k: 'temple', label: 'Templo' },
      { g: 'place', k: 'pagoda', label: 'Pagoda' },
      { g: 'place', k: 'ruin', label: 'Ruinas' }, { g: 'place', k: 'port', label: 'Puerto' },
      { g: 'place', k: 'cave', label: 'Cueva' }, { g: 'place', k: 'camp', label: 'Campamento' },
      { g: 'place', k: 'compass', label: 'Rosa de vientos' },
    ] },
    { title: 'Textos', items: [
      { g: 'label', k: 'title', label: 'Título' }, { g: 'label', k: 'region', label: 'Región' },
      { g: 'label', k: 'place', label: 'Lugar' }, { g: 'label', k: 'water', label: 'Mar / río' },
    ] },
  ];
  const BASE = GROUPS.slice(0, 2), TEXTS = GROUPS[GROUPS.length - 1];
  const GROUPS_TOWN = BASE.concat([
    { title: 'Calles y agua (trazo)', items: [
      { g: 'line', k: 'street', label: 'Calle' }, { g: 'line', k: 'dirt', label: 'Calle de tierra' },
      { g: 'line', k: 'trail', label: 'Sendero' }, { g: 'line', k: 'creek', label: 'Arroyo' },
      { g: 'line', k: 'river', label: 'Río' }, { g: 'line', k: 'bridge', label: 'Puente' },
      { g: 'line', k: 'fence', label: 'Cerca' }, { g: 'line', k: 'wall', label: 'Muro' },
      { g: 'line', k: 'cliff', label: 'Barranca' },
    ] },
    { title: 'Edificios', items: [
      { g: 'bbrush', label: 'Pincel de edificios', ico: '🏙️' },
      { g: 'place', k: 'house', label: 'Casa' }, { g: 'place', k: 'cabin', label: 'Cabaña' },
      { g: 'place', k: 'church', label: 'Iglesia' }, { g: 'place', k: 'inn', label: 'Hostería' },
      { g: 'place', k: 'store', label: 'Almacén' }, { g: 'place', k: 'school', label: 'Escuela' },
      { g: 'place', k: 'mill', label: 'Molino' }, { g: 'place', k: 'tower', label: 'Torre' },
      { g: 'place', k: 'camp', label: 'Camping' },
    ] },
    { title: 'Naturaleza (sello)', items: [
      { g: 'stamp', k: 'tree', label: 'Árbol' }, { g: 'stamp', k: 'pine', label: 'Pino' },
      { g: 'stamp', k: 'bush', label: 'Arbusto' }, { g: 'stamp', k: 'bigtree', label: 'Árbol gigante' },
      { g: 'stamp', k: 'sakura', label: 'Cerezo' }, { g: 'stamp', k: 'rocks', label: 'Rocas' },
      { g: 'stamp', k: 'hill', label: 'Loma' }, { g: 'stamp', k: 'mountain', label: 'Cerro' },
      { g: 'stamp', k: 'cactus', label: 'Cactus' },
    ] },
    { title: 'Plaza y paseos', items: [
      { g: 'place', k: 'plaza', label: 'Plaza' }, { g: 'place', k: 'fountain', label: 'Fuente' },
      { g: 'place', k: 'garden', label: 'Huerta' }, { g: 'place', k: 'pool', label: 'Pileta' },
      { g: 'place', k: 'waterfall', label: 'Cascada' }, { g: 'place', k: 'lookout', label: 'Mirador' },
    ] },
    { title: 'Gente y detalles', items: [
      { g: 'place', k: 'grill', label: 'Asador' }, { g: 'place', k: 'dog', label: 'Perro' },
      { g: 'place', k: 'horse', label: 'Caballo' }, { g: 'place', k: 'car', label: 'Auto' },
      { g: 'place', k: 'bench', label: 'Banco' }, { g: 'place', k: 'sign', label: 'Cartel' },
      { g: 'place', k: 'compass', label: 'Rosa de vientos' },
    ] },
    TEXTS,
  ]);
  let ALL = [];
  const curGroups = () => (S.scale === 'town' ? GROUPS_TOWN : GROUPS);
  const nameOf = (g, k) => (ALL.find((i) => i.g === g && i.k === k) || {}).label || ({ bldg: 'Edificio' })[g] || '';

  const SIZE = {
    terrain: { min: 6, max: 160, step: 1, label: 'Pincel', fmt: (v) => v + 'px' },
    line: { min: 0.4, max: 3, step: 0.1, label: 'Grosor', fmt: (v) => v.toFixed(1) + '×' },
    stamp: { min: 0.4, max: 3, step: 0.05, label: 'Tamaño', fmt: (v) => v.toFixed(1) + '×' },
    place: { min: 0.4, max: 3, step: 0.05, label: 'Tamaño', fmt: (v) => v.toFixed(1) + '×' },
    label: { min: 10, max: 140, step: 1, label: 'Letra', fmt: (v) => v + 'px' },
    erase: { min: 8, max: 140, step: 1, label: 'Goma', fmt: (v) => v + 'px' },
  };
  const sizes = { terrain: 40, line: 1, stamp: 1, place: 1.5, erase: 30, label: { title: 72, region: 44, place: 22, water: 30 } };
  const HINTS = {
    select: 'Hacé clic en algo para elegirlo y arrastralo para moverlo. Doble clic en un texto para editarlo, o en una calle o río para ponerle nombre. Supr lo borra.',
    pan: 'Arrastrá para mover el mapa. Rueda del mouse: zoom. También podés arrastrar con clic derecho o con la barra espaciadora.',
    erase: 'Pasá la goma sobre montañas, lugares, caminos o textos para borrarlos. Para el terreno pintá con Tierra o Agua.',
    terrain: 'Pintá arrastrando. Los bordes se suavizan solos. Con [ y ] cambiás el tamaño del pincel.',
    line: 'Dibujá arrastrando; el trazo se suaviza al soltar. Los ríos empiezan finos y se ensanchan hacia donde terminás. Calles y ríos se llevan los edificios y árboles que pisan.',
    stamp: 'Clic para poner uno. Arrastrá para sembrar una cordillera o un grupo entero.',
    place: 'Clic para colocarlo; mientras mantenés apretado lo podés acomodar.',
    label: 'Clic donde quieras el texto, escribilo y apretá Enter. Con Mover podés reubicarlo o rotarlo.',
  };
  let tool = { g: 'terrain', k: 'grass' };
  let angle = 0;
  let stampMode = 'single';
  sizes.area = 90;
  sizes.density = 2;
  const DENS = ['', 'Casitas', 'Barrio', 'Centro', 'Edificios', 'Torres'];
  HINTS.bbrush = 'Pintá arrastrando y se generan edificios solos, alineados con la calle más cercana (sin pisar calles ni agua). Más densidad = edificios más grandes y altos, con lugar para más gente.';
  document.getElementById('dens').addEventListener('input', (e) => {
    sizes.density = +e.target.value; document.getElementById('densVal').textContent = DENS[sizes.density];
  });
  HINTS.stampBrush = 'Pintá arrastrando: llena la zona de montañas, colinas o árboles sin encimarlos. Sobre el agua no pone nada (salvo rocas).';
  for (const b of document.querySelectorAll('#modeSeg button')) {
    b.onclick = () => { stampMode = b.dataset.mode; refreshOpts(); schedule(); };
  }
  document.getElementById('area').addEventListener('input', (e) => {
    sizes.area = +e.target.value; document.getElementById('areaVal').textContent = sizes.area + 'px'; schedule();
  });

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

  function buildPalette() {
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
  function refreshPreviews() { for (const it of ALL) if (it.canvas) preview(it.canvas, it); }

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
  function buildSkins() {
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
  function refreshSkinCards() { for (const b of $('skinMenu').children) skinCard(b.querySelector('canvas'), MW.SKINS[b.dataset.id]); }
  function markSkin() {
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
  function markScale() { for (const b of $('scaleSeg').children) b.classList.toggle('on', b.dataset.scale === S.scale); }
  function setScale(sc, quiet) {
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
  for (const b of $('scaleSeg').children) b.onclick = () => setScale(b.dataset.scale);

  // ------------------------------------------------------------ opciones de herramienta
  function setTool(g, k) {
    tool = { g: g, k: k };
    if (g !== 'select') select(null);
    for (const it of ALL) it.el.classList.toggle('on', it.g === g && it.k === k);
    canvas.style.cursor = g === 'pan' ? 'grab' : g === 'select' ? 'default' : 'crosshair';
    refreshOpts(); schedule();
  }

  function curSize() {
    if (tool.g === 'label') return sizes.label[tool.k];
    return sizes[tool.g];
  }
  function selSize(o) { return o.t === 'label' ? o.size : o.t === 'line' ? o.w || 1 : o.s; }

  function refreshOpts() {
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
    const a = selected && selected.t === 'label' ? Math.round(((selected.angle || 0) * 180) / Math.PI) : angle;
    $('angle').value = a; $('angleVal').textContent = a + '°';
    const isStamp = tool.g === 'stamp', brush = isStamp && stampMode === 'brush', bb = tool.g === 'bbrush';
    $('modeRow').style.display = isStamp ? '' : 'none';
    $('areaRow').style.display = brush || bb ? '' : 'none';
    $('densRow').style.display = bb ? '' : 'none';
    $('dens').value = sizes.density; $('densVal').textContent = DENS[sizes.density];
    if (bb) $('hint').textContent = HINTS.bbrush;
    $('area').value = sizes.area; $('areaVal').textContent = sizes.area + 'px';
    for (const b of document.querySelectorAll('#modeSeg button')) b.classList.toggle('on', b.dataset.mode === stampMode);
    $('hint').textContent = (brush ? HINTS.stampBrush : HINTS[tool.g]) || '';
  }

  // Pincel de edificios: genera manzanas alineadas con la calle más cercana.
  // Densidad 1..5: tamaño de planta, separación y cantidad de pisos.
  const DPARAM = [null,
    { min: 13, max: 20, gap: 16, fl: [1, 1], big: 0 },
    { min: 16, max: 26, gap: 11, fl: [1, 2], big: 0.1 },
    { min: 20, max: 34, gap: 8, fl: [2, 4], big: 0.3 },
    { min: 26, max: 44, gap: 6, fl: [4, 9], big: 0.7 },
    { min: 32, max: 56, gap: 5, fl: [9, 24], big: 1 },
  ];
  const STREETS = { street: 1, dirt: 1, road: 1, highway: 1, trail: 1, bridge: 1, river: 1, creek: 1, wall: 1, fence: 1 };
  function genBuildings(p) {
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

  // Pincel de sellos: llena un círculo con sellos separados entre sí
  function stampSpacing(k) {
    const f = k === 'hill' ? 1.3 : k === 'tree' || k === 'pine' || k === 'cactus' || k === 'sakura' ? 0.55 : k === 'rocks' ? 0.8 : k === 'bigtree' ? 2 : 1;
    return 30 * sizes.stamp * f;
  }
  function brushStamps(p) {
    const rad = sizes.area, k = tool.k, sp = stampSpacing(k);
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

  let sizeHist = false;
  $('size').addEventListener('input', (e) => {
    const v = +e.target.value;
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
    if (selected && selected.t === 'label') {
      if (!sizeHist) { pushHistory(); sizeHist = true; }
      selected.angle = (v * Math.PI) / 180; R.dirty = true; schedule();
    } else angle = v;
  });
  $('angle').addEventListener('change', () => { sizeHist = false; changed(); });

  // ------------------------------------------------------------ historial
  const undoStack = [], redoStack = [];
  const ser = (objs) => JSON.stringify(objs, (k, v) => (k[0] === '_' ? undefined : v));
  const snap = () => ({ o: ser(S.objects), g: S.terrain.grid.slice() });
  function pushHistory() {
    undoStack.push(snap()); if (undoStack.length > 60) undoStack.shift();
    redoStack.length = 0; updUndo();
  }
  function restore(s) {
    S.objects = JSON.parse(s.o); S.terrain.setGrid(s.g.slice()); S.lineRev++;
    select(null); R.dirty = true; schedule(); changed();
  }
  function undo() { if (!undoStack.length) return; redoStack.push(snap()); restore(undoStack.pop()); updUndo(); toast('Deshecho' + (undoStack.length ? ' · ' + undoStack.length + ' más' : ' · nada más para deshacer')); }
  function redo() { if (!redoStack.length) return; undoStack.push(snap()); restore(redoStack.pop()); updUndo(); toast('Rehecho' + (redoStack.length ? ' · ' + redoStack.length + ' más' : '')); }
  function updUndo() { $('bUndo').disabled = !undoStack.length; $('bRedo').disabled = !redoStack.length; }

  // ------------------------------------------------------------ guardado
  const KEY = 'mapworld.autosave.v1';
  let saveTimer = 0;
  function changed() { clearTimeout(saveTimer); saveTimer = setTimeout(autosave, 700); setUnsaved(true); }
  // Indicador de cambios sin guardar en archivo: punto en Guardar y en el título de la pestaña
  const UNSAVED_KEY = 'mapworld.unsaved.v1';
  let unsaved = false;
  function setUnsaved(v) {
    if (v !== unsaved) { unsaved = v; try { localStorage.setItem(UNSAVED_KEY, v ? '1' : '0'); } catch (e) { /* sin almacenamiento */ } }
    $('bSave').classList.toggle('unsaved', v);
    $('bSave').title = 'Guardar el mapa en un archivo (Ctrl+S)' + (v ? ' · hay cambios sin guardar en archivo' : '');
    document.title = (v ? '• ' : '') + (S.name || 'Mapa') + ' — MapWorld';
  }
  function mapData() {
    return { app: 'MapWorld', v: 1, name: S.name, w: S.w, h: S.h, skin: S.skin, scale: S.scale, mpp: S.mpp || null, terrain: S.terrain.encode(), objects: JSON.parse(ser(S.objects)) };
  }
  function autosave() { saveTimer = 0; try { localStorage.setItem(KEY, JSON.stringify(mapData())); } catch (e) { /* sin almacenamiento */ } }
  function loadData(d) {
    if (!d || d.app !== 'MapWorld' || !d.terrain) throw new Error('Archivo no válido');
    S.name = d.name || 'Mi mundo'; $('mapName').value = S.name;
    S.skin = MW.SKINS[d.skin] ? d.skin : 'pergamino';
    S.terrain.setGrid(MW.Terrain.decode(d.terrain, S.terrain.grid.length));
    S.objects = Array.isArray(d.objects) ? d.objects : [];
    S.mpp = d.mpp || null;
    S.lineRev++; select(null); markSkin(); setScale(d.scale, true); refreshPreviews(); R.dirty = true; schedule();
  }
  function download(blob, name) {
    if (window.AndroidBridge) { // dentro del APK de Android: guardar vía la app nativa en Descargas
      const rd = new FileReader();
      rd.onload = () => { try { window.AndroidBridge.save(String(rd.result).split(',')[1], name, blob.type || 'application/octet-stream'); } catch (e) { toast('No pude guardar el archivo'); } };
      rd.readAsDataURL(blob); return;
    }
    const a =document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  const fileName = () => (S.name || 'mapa').replace(/[\\/:*?"<>|]+/g, '').trim() || 'mapa';

  $('bSave').onclick = () => {
    download(new Blob([JSON.stringify(mapData())], { type: 'application/json' }), fileName() + '.mapworld.json');
    setUnsaved(false);
    toast('Mapa guardado en Descargas');
  };
  $('bOpen').onclick = () => $('fileIn').click();
  function openFile(f) {
    const rd = new FileReader();
    rd.onload = () => {
      try { pushHistory(); loadData(JSON.parse(rd.result)); changed(); setUnsaved(false); fit(); toast('Mapa abierto: «' + S.name + '» · Ctrl+Z para volver'); }
      catch (err) { undoStack.pop(); updUndo(); toast('No pude abrir ese archivo'); }
    };
    rd.readAsText(f);
  }
  $('fileIn').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    openFile(f); e.target.value = '';
  };
  // Arrastrar un .mapworld.json sobre la ventana lo abre
  const hasFiles = (e) => e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0;
  let dragN = 0;
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); dragN++; document.body.classList.add('dropping'); });
  window.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  window.addEventListener('dragleave', (e) => { if (!hasFiles(e)) return; if (--dragN <= 0) { dragN = 0; document.body.classList.remove('dropping'); } });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); dragN = 0; document.body.classList.remove('dropping');
    const f = e.dataTransfer.files[0]; if (f) openFile(f);
  });
  $('bExport').onclick = () => {
    toast('Generando imagen…');
    setTimeout(() => {
      const c = document.createElement('canvas'), k = 2; c.width = W * k; c.height = H * k;
      const ctx = c.getContext('2d'); ctx.setTransform(k, 0, 0, k, 0, 0);
      R.draw(ctx);
      c.toBlob((b) => { download(b, fileName() + '.png'); toast('Imagen guardada en Descargas'); }, 'image/png');
    }, 30);
  };
  $('mapName').addEventListener('input', (e) => { S.name = e.target.value; changed(); });

  // ------------------------------------------------------------ mapas nuevos / generador
  function buildWorld(type, bias, seed) {
    bias = bias || {};
    const T = S.terrain, gw = T.gw, gh = T.gh, g = new Uint8Array(gw * gh);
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

  // ------------------------------------------------------------ pueblo al azar
  function generateTown() {
    const seed = (Math.random() * 1e6) | 0, rnd = MW.rng(seed), T = S.terrain, gw = T.gw, gh = T.gh, g = new Uint8Array(gw * gh);
    for (let j = 0; j < gh; j++) {
      for (let i = 0; i < gw; i++) {
        const x = i * MW.CELL, y = j * MW.CELL, n = MW.fbm(i / 45, j / 45, seed, 4);
        const edge = 1 - Math.min(1, Math.min(x, W - x, y, H - y) / 420);
        g[j * gw + i] = n + 0.3 * edge > 0.63 ? 3 : n < 0.37 ? 0 : 2;
      }
    }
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
          if (!free(cx, cy, bd / 2 - 1) || T.kindAt(cx, cy) === 1) continue;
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
    put('camp', 1.3, 'Camping ' + pick(['Los Pinos', 'El Arroyo', 'Las Lajas']), 600, (x, y) => T.kindAt(x, y) === 3 || T.kindAt(x, y) === 2);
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
      const x = 30 + rnd() * (W - 60), y = 60 + rnd() * (H - 90), k = T.kindAt(x, y);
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

    pushHistory();
    S.terrain.setGrid(g);
    S.objects = [creek].concat(streets, bridges, bldgs, stamps, pois, objs, labels);
    S.name = labels[0].text; $('mapName').value = S.name;
    setScale('town', true);
    S.lineRev++; select(null); R.dirty = true; schedule(); changed();
  }

  function generate(type) {
    if (type === 'town') { generateTown(); return; }
    setScale('world', true);
    const w = buildWorld(type, null, (Math.random() * 1e6) | 0);
    if (type === 'continent' || type === 'archi') {
      w.objs.push({ id: MW.uid(), t: 'place', kind: 'compass', x: W - 160, y: H - 170, s: 1 });
      w.objs.push({ id: MW.uid(), t: 'label', kind: 'title', text: S.name || 'Mi mundo', x: W / 2, y: 95, size: 72, angle: 0 });
    }
    pushHistory();
    S.terrain.setGrid(w.g); S.objects = w.objs; S.lineRev++;
    select(null); R.dirty = true; schedule(); changed();
  }

  // ------------------------------------------------------------ plantillas
  function applyTemplate(tpl) {
    const seed = (Math.random() * 1e6) | 0, rnd = MW.rng(seed + 77), T = S.terrain;
    const w = buildWorld(tpl.land, tpl.bias, seed);
    pushHistory();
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

    S.objects = lines.concat(objs, extras, placed, labels);
    S.skin = MW.SKINS[tpl.skin] ? tpl.skin : S.skin;
    S.name = tpl.name; $('mapName').value = S.name;
    S.lineRev++; select(null); markSkin(); setScale('world', true); refreshPreviews(); R.dirty = true; schedule(); changed();
  }

  function buildTemplates() {
    const box = $('tplList');
    for (const tpl of MW.TEMPLATES) {
      const sk = MW.SKINS[tpl.skin], b = document.createElement('button');
      b.innerHTML = '<span>' + tpl.ico + '</span><div><b>' + tpl.name + '</b><small><i class="sw">' +
        sk.swatch.map((c) => '<i style="background:' + c + '"></i>').join('') + '</i> ' + sk.name + '</small></div>';
      b.onclick = () => { $('modal').classList.add('hidden'); applyTemplate(tpl); toast('Plantilla: ' + tpl.name + ' (otro clic = otro mundo distinto)'); };
      box.appendChild(b);
    }
  }
  function buildExamples() {
    const box = $('exList');
    for (const ex of MW.EXAMPLES || []) {
      const sk = MW.SKINS[ex.skin], b = document.createElement('button');
      b.title = ex.desc;
      b.innerHTML = '<span>' + ex.ico + '</span><div><b>' + ex.name + '</b><small class="exDesc">' + ex.desc + '</small><small><i class="sw">' +
        sk.swatch.map((c) => '<i style="background:' + c + '"></i>').join('') + '</i> ' + sk.name + '</small></div>';
      b.onclick = () => openExample(ex, b);
      box.appendChild(b);
    }
  }
  async function openExample(ex, btn) {
    if (btn.classList.contains('loading')) return;
    btn.classList.add('loading');
    try {
      const r = await fetch('examples/' + ex.id + '.mapworld.json');
      if (!r.ok) throw new Error(r.status);
      const d = await r.json();
      $('modal').classList.add('hidden');
      pushHistory(); loadData(d); changed(); setUnsaved(false); fit();
      toast('Ejemplo: «' + ex.name + '» · Ctrl+Z para volver');
    } catch (e) {
      toast('No pude abrir el ejemplo (¿hay conexión?)');
    } finally { btn.classList.remove('loading'); }
  }
  $('bNew').onclick = () => {
    // Si el mapa actual tiene cambios sin guardar en archivo, avisar y ofrecer guardarlo antes de reemplazarlo
    $('newWarnName').textContent = '«' + (S.name || 'Mapa') + '»';
    $('newWarn').classList.toggle('hidden', !unsaved);
    $('modal').classList.remove('hidden');
  };
  $('newSaveFirst').onclick = () => { $('bSave').click(); $('newWarn').classList.add('hidden'); };
  $('modalClose').onclick = () => $('modal').classList.add('hidden');
  $('bAbout').onclick = () => $('aboutModal').classList.remove('hidden');
  $('aboutClose').onclick = () => $('aboutModal').classList.add('hidden');
  $('aboutModal').onclick = (e) => { if (e.target.id === 'aboutModal') $('aboutModal').classList.add('hidden'); };
  $('aboutKeys').onclick = () => { $('aboutModal').classList.add('hidden'); $('keysModal').classList.remove('hidden'); };
  $('keysClose').onclick = () => $('keysModal').classList.add('hidden');
  $('keysModal').onclick = (e) => { if (e.target.id === 'keysModal') $('keysModal').classList.add('hidden'); };
  for (const b of document.querySelectorAll('[data-new]')) {
    b.onclick = () => { $('modal').classList.add('hidden'); generate(b.dataset.new); toast('¡Mapa nuevo listo!'); };
  }

  // ------------------------------------------------------------ vista
  function resize() {
    dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    schedule();
  }
  function fit() {
    const r = canvas.getBoundingClientRect(), pad = Math.min(40, r.width * 0.04, r.height * 0.04);
    view.z = Math.min((r.width - pad * 2) / W, (r.height - pad * 2) / H);
    view.ox = (r.width - W * view.z) / 2; view.oy = (r.height - H * view.z) / 2;
    schedule();
  }
  function zoomAt(sx, sy, f) {
    const z = MW.clamp(view.z * f, 0.12, 5);
    view.ox = sx - ((sx - view.ox) * z) / view.z; view.oy = sy - ((sy - view.oy) * z) / view.z; view.z = z;
    schedule();
  }
  function screenPt(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function toMap(e) { const p = screenPt(e); return { x: (p.x - view.ox) / view.z, y: (p.y - view.oy) / view.z, sx: p.x, sy: p.y }; }

  // ---- rendimiento: capa viva y modo borrador
  // Lo que se arrastra o se agrega con un pincel no se mete en el mapa en cada movimiento (eso obliga a
  // redibujar todo): se dibuja encima, en la capa viva, y el mapa se rehace una sola vez al soltar.
  // fresh = objeto nuevo (todavía no está en el mapa dibujado, no hace falta rehacerlo para sacarlo).
  function live(o, fresh) {
    if (R.hidden.has(o)) { schedule(); return; }
    R.hidden.add(o);
    if (!fresh) { draftOn(); R.dirty = true; }
    schedule();
  }
  // Mientras se pinta o se arrastra, el mapa se dibuja a la resolución de la pantalla (no a la completa):
  // se ve igual y cuesta hasta 4 veces menos. Al quedarse quieto un momento vuelve a la completa.
  let hiresTimer = 0;
  function draftOn() {
    clearTimeout(hiresTimer); hiresTimer = 0;
    const r = MW.clamp(Math.ceil(view.z * dpr * 4) / 4, 0.5, MW.RES);
    if (r < R.res) { R.res = r; R.dirty = true; }
  }
  function hires() {
    hiresTimer = 0;
    if (drag && drag.type !== 'pan') { hiresTimer = setTimeout(hires, 350); return; }
    if (R.res !== MW.RES) { R.res = MW.RES; R.dirty = true; schedule(); }
  }
  function settle() {
    if (R.hidden.size) { R.hidden.clear(); R.dirty = true; }
    if (R.res !== MW.RES && !hiresTimer) hiresTimer = setTimeout(hires, 350);
    schedule();
  }
  function drawLive(ctx, sk) {
    const list = [...R.hidden], maxY = (o) => { let m = -1e9; for (let i = 1; i < o.pts.length; i += 2) if (o.pts[i] > m) m = o.pts[i]; return m; };
    const key = (o) => (o.t === 'line' ? -2e9 : o.t === 'bldg' ? -1e9 + maxY(o) : o.t === 'label' ? 2e9 : o.y);
    list.sort((a, b) => key(a) - key(b));
    for (const o of list) {
      D.withProps(ctx, o, () => D.object(ctx, sk, o));
      if (o.t === 'line' && o.name) D.withProps(ctx, o, () => D.lineName(ctx, sk, o));
    }
  }

  let raf = 0;
  function schedule() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame() {
    raf = 0;
    if (!drag && (R.hidden.size || (R.res !== MW.RES && !hiresTimer))) settle(); // p. ej. un pellizco cortó el trazo
    R.update();
    const ctx = vctx, cw = canvas.width / dpr, ch = canvas.height / dpr;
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

  function overlays(ctx) {
    const sk = MW.SKINS[S.skin], px = 1 / view.z;
    if (drag && drag.type === 'line' && drag.pts.length >= 4) {
      D.line(ctx, sk, { kind: tool.k, pts: drag.pts, w: sizes.line, seed: 1 });
    }
    if (selected) {
      ctx.save();
      ctx.strokeStyle = '#e7a33c'; ctx.lineWidth = 2 * px; ctx.setLineDash([6 * px, 4 * px]);
      const o = selected;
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
    const stampBrush = (tool.g === 'stamp' && stampMode === 'brush') || tool.g === 'bbrush';
    if (cursor && (tool.g === 'terrain' || tool.g === 'erase' || stampBrush) && !(drag && drag.type === 'pan')) {
      const r = tool.g === 'terrain' ? sizes.terrain : stampBrush ? sizes.area : sizes.erase;
      ctx.beginPath(); ctx.arc(cursor.x, cursor.y, r, 0, Math.PI * 2);
      ctx.lineWidth = 3 * px; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.stroke();
      ctx.lineWidth = 1.4 * px; ctx.strokeStyle = tool.g === 'erase' ? '#ff9d7a' : '#fff6dc'; ctx.stroke();
    }
  }

  // ------------------------------------------------------------ selección y búsqueda
  function hitCircle(o) {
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
  function hitTest(p) {
    const objs = S.objects;
    for (let i = objs.length - 1; i >= 0; i--) if (objs[i].t === 'label' && hits(objs[i], p, 0)) return objs[i];
    const pts = objs.filter((o) => o.t === 'stamp' || o.t === 'place').sort((a, b) => b.y - a.y);
    for (const o of pts) if (hits(o, p, 0)) return o;
    for (let i = objs.length - 1; i >= 0; i--) if (objs[i].t === 'bldg' && hits(objs[i], p, 0)) return objs[i];
    for (let i = objs.length - 1; i >= 0; i--) if (objs[i].t === 'line' && hits(objs[i], p, 0)) return objs[i];
    return null;
  }
  function select(o) { selected = o; refreshOpts(); schedule(); if (MW.props) MW.props.update(); }
  function removeObj(o) {
    const i = S.objects.indexOf(o);
    if (i >= 0) { S.objects.splice(i, 1); if (o.t === 'line' || o.t === 'bldg') S.lineRev++; }
    if (selected === o) select(null);
    R.dirty = true; schedule();
  }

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
      const o = { id: MW.uid(), t: 'label', kind: tool.k, text: text, x: st.p.x, y: st.p.y, size: sizes.label[tool.k], angle: (angle * Math.PI) / 180 };
      S.objects.push(o);
    }
    R.dirty = true; schedule(); changed();
  }
  li.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); closeLabel(true); }
    else if (e.key === 'Escape') closeLabel(false);
    e.stopPropagation();
  });
  li.addEventListener('blur', () => closeLabel(true));

  // ------------------------------------------------------------ acciones de dibujo
  const PAINT_PAD = 96;
  function paintSeg(a, b) {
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
      if (selected && S.objects.indexOf(selected) < 0) select(null);
    }
    // Solo se redibuja el recuadro que tocó el pincel, con margen para lo que cambia alrededor:
    // el borde suavizado, la costa y los árboles y matas que se acomodan cerca.
    const m = r * 1.22 + PAINT_PAD * (S.scale === 'town' ? 1.3 : 1);
    if (full) R.dirty = true;
    else R.dirtyRect(Math.min(a.x, b.x) - m, Math.min(a.y, b.y) - m, Math.max(a.x, b.x) + m, Math.max(a.y, b.y) + m);
    schedule();
  }
  function addStamp(x, y) {
    const o = { id: MW.uid(), t: 'stamp', kind: tool.k, x: x, y: y, s: sizes.stamp * (0.88 + Math.random() * 0.24), seed: (Math.random() * 1e6) | 0 };
    S.objects.push(o); live(o, true);
  }
  function eraseAt(p) {
    const r = sizes.erase;
    const victims = S.objects.filter((o) => !o.lock && hits(o, p, r));
    if (!victims.length) return;
    if (!drag.hist) { pushHistory(); drag.hist = true; }
    for (const o of victims) removeObj(o);
  }

  // Una calle o un río nuevo se lleva los edificios, árboles y lugares que pisa (mitad del ancho por tipo).
  const CLEAR = { river: 5.5, creek: 2.4, street: 5, dirt: 4.5, road: 3.5, highway: 5.5, trail: 2 };
  function clearUnder(l) {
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
    if (selected && S.objects.indexOf(selected) < 0) select(null);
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
  function addBridges(nl) {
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

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // Dos dedos (celular): zoom con pellizco y paneo; cancelan el trazo que haya empezado el primer dedo
  const touches = new Map();
  let pinch = null, downHist = 0;
  function pinchInfo() {
    const r = canvas.getBoundingClientRect(), [a, b] = [...touches.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top };
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.size === 2) {
        // lo que alcanzó a hacer el primer dedo se deshace sin dejar rastro en el historial
        drag = null;
        if (undoStack.length > downHist) { const s0 = undoStack[downHist]; undoStack.length = downHist; restore(s0); updUndo(); }
        const i = pinchInfo();
        pinch = { d: i.d, mx: (i.x - view.ox) / view.z, my: (i.y - view.oy) / view.z, z: view.z };
      }
      if (touches.size >= 2) return;
    }
    if (liState) { closeLabel(true); return; }
    downHist = undoStack.length;
    canvas.setPointerCapture(e.pointerId);
    const p = toMap(e);
    if (e.button === 1 || e.button === 2 || spaceDown || tool.g === 'pan') {
      drag = { type: 'pan', sx: e.clientX, sy: e.clientY, ox: view.ox, oy: view.oy };
      canvas.style.cursor = 'grabbing'; return;
    }
    if (e.button !== 0) return;
    switch (tool.g) {
      case 'terrain': pushHistory(); drag = { type: 'paint', last: p }; paintSeg(p, p); break;
      case 'line': drag = { type: 'line', pts: [p.x, p.y] }; break;
      case 'stamp':
        pushHistory();
        if (stampMode === 'brush') { brushStamps(p); drag = { type: 'sbrush', last: p }; }
        else { addStamp(p.x, p.y); drag = { type: 'scatter', last: p }; }
        break;
      case 'place': {
        pushHistory();
        const o = { id: MW.uid(), t: 'place', kind: tool.k, x: p.x, y: p.y, s: sizes.place };
        S.objects.push(o); live(o, true);
        drag = { type: 'move', obj: o, last: p, hist: true };
        break;
      }
      case 'label': openLabel(p, null); break;
      case 'bbrush': pushHistory(); genBuildings(p); drag = { type: 'bbrush', last: p }; break;
      case 'erase': draftOn(); drag = { type: 'erase', hist: false }; eraseAt(p); break;
      case 'select': {
        const o = hitTest(p); select(o);
        if (o) drag = { type: 'move', obj: o, last: p, hist: false };
        break;
      }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) {
      if (touches.size < 2) return;
      const i = pinchInfo();
      view.z = MW.clamp(pinch.z * i.d / pinch.d, 0.12, 5);
      view.ox = i.x - pinch.mx * view.z; view.oy = i.y - pinch.my * view.z;
      schedule(); return;
    }
    const p = toMap(e);
    cursor = p;
    if (!drag) { if (tool.g === 'terrain' || tool.g === 'erase' || tool.g === 'bbrush' || (tool.g === 'stamp' && stampMode === 'brush')) schedule(); return; }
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
  });
  function endDrag() {
    if (!drag) return;
    const d = drag; drag = null;
    settle();
    if (d.type === 'pan') { canvas.style.cursor = tool.g === 'pan' ? 'grab' : tool.g === 'select' ? 'default' : 'crosshair'; return; }
    if (d.type === 'line') {
      if (d.pts.length >= 4 && MW.polyLength(d.pts) > 8) {
        let pts = MW.chaikin(MW.simplify(d.pts, 1.3), 2).map((v) => Math.round(v * 10) / 10);
        pushHistory();
        const nl = { id: MW.uid(), t: 'line', kind: tool.k, pts: pts, w: sizes.line, seed: (Math.random() * 1e6) | 0 };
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
  canvas.addEventListener('pointerup', pointerEnd);
  canvas.addEventListener('pointercancel', pointerEnd);
  canvas.addEventListener('pointerleave', () => { cursor = null; schedule(); });
  canvas.addEventListener('dblclick', (e) => {
    if (tool.g !== 'select') return;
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

  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' && t.type !== 'range')) return;
    const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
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
    else if (!ctrl && !e.altKey && ({ v: 'select', h: 'pan', e: 'erase' })[k]) { const g = ({ v: 'select', h: 'pan', e: 'erase' })[k]; setTool(g, ALL.find((i) => i.g === g).k); }
    else if (e.key === '?') { $('keysModal').classList.toggle('hidden'); }
    else if (e.key === 'Escape') { select(null); $('modal').classList.add('hidden'); $('aboutModal').classList.add('hidden'); $('keysModal').classList.add('hidden'); }
    else if (e.key === ' ' && !spaceDown) { spaceDown = true; canvas.style.cursor = 'grab'; e.preventDefault(); }
    else if ((e.key === '[' || e.key === ']') && SIZE[tool.g]) {
      const cfg = SIZE[tool.g], f = e.key === ']' ? 1.15 : 1 / 1.15;
      let v = MW.clamp(curSize() * f, cfg.min, cfg.max);
      v = cfg.step >= 1 ? Math.round(v) : Math.round(v * 100) / 100;
      if (tool.g === 'label') sizes.label[tool.k] = v; else sizes[tool.g] = v;
      refreshOpts(); schedule();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ') { spaceDown = false; canvas.style.cursor = tool.g === 'pan' ? 'grab' : tool.g === 'select' ? 'default' : 'crosshair'; }
  });
  let fitted = false;
  new ResizeObserver(() => {
    const r = canvas.getBoundingClientRect();
    if (r.width < 50 || r.height < 50) return;
    resize();
    if (!fitted) { fitted = true; fit(); }
  }).observe(canvas);

  let toastT = 0;
  function toast(msg) {
    const el = $('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // API para otros módulos (importar mundo real)
  MW.app = {
    replaceWorld(grid, objects, name, skin, scale) {
      pushHistory();
      S.terrain.setGrid(grid); S.objects = objects;
      if (skin && MW.SKINS[skin]) S.skin = skin;
      S.name = name || S.name; $('mapName').value = S.name;
      S.lineRev++; select(null); markSkin(); setScale(scale || 'world', true); refreshPreviews(); R.dirty = true; fit(); changed();
    },
    toast: toast,
    skin: () => S.skin,
    // para el panel de propiedades
    sel: () => selected,
    select: select,
    tool: () => tool.g,
    hist: pushHistory,
    remove: (o) => { removeObj(o); changed(); },
    objects: () => S.objects,
    dirty(lines, save) { if (lines) S.lineRev++; R.dirty = true; schedule(); if (save) changed(); refreshOpts(); },
    names() {
      const m = { house: 'Casa', big: 'Edificio grande', church: 'Iglesia' };
      for (const grp of GROUPS.concat(GROUPS_TOWN)) for (const it of grp.items) if (it.k && !m[it.k]) m[it.k] = it.label;
      return m;
    },
  };

  // ------------------------------------------------------------ inicio
  buildSkins(); buildPalette(); buildTemplates(); buildExamples(); markScale(); setTool('terrain', 'grass'); updUndo();
  let loaded = false;
  try { const raw = localStorage.getItem(KEY); if (raw) { loadData(JSON.parse(raw)); loaded = true; } } catch (e) { /* nada guardado */ }
  if (!loaded) { generate('continent'); undoStack.length = 0; updUndo(); setUnsaved(false); }
  else { let u = false; try { u = localStorage.getItem(UNSAVED_KEY) === '1'; } catch (e) { /* nada */ } setUnsaved(u); }
  if (loaded) toast('Se recuperó «' + S.name + '» de tu última sesión');
  // Guardar ya mismo al cerrar u ocultar la app (el autoguardado espera 700 ms y se podía perder lo último)
  const flush = () => { if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; autosave(); } };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  if (document.fonts) {
    Promise.all(MW.FONTS.map((f) => document.fonts.load(f).catch(() => null))).then(() => { R.dirty = true; refreshPreviews(); refreshSkinCards(); schedule(); });
  }
})(window.MW);
