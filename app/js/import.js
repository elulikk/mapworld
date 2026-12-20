'use strict';
// MapWorld — importar un lugar real desde OpenStreetMap (datos libres, licencia ODbL).
// 1) el usuario encuadra una zona en un mapa Leaflet; 2) se descargan los datos con Overpass;
// 3) se convierten a terreno MapWorld (costas, agua, biomas) y a objetos (ríos, rutas, pueblos, picos, textos).
(function (MW) {
  const W = 2400, H = 1600, CELL = MW.CELL, GW = Math.ceil(W / CELL), GH = Math.ceil(H / CELL);
  const ASPECT = W / H, TOWN_KM = 6;
  const ENDPOINTS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  ];
  const $ = (id) => document.getElementById(id);
  let map = null, leafletReady = null, busy = false;

  // ------------------------------------------------------------ interfaz
  function loadLeaflet() {
    if (window.L) return Promise.resolve();
    if (leafletReady) return leafletReady;
    leafletReady = new Promise((res, rej) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet'; css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
      document.head.appendChild(css);
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
      s.onload = () => res();
      s.onerror = () => { leafletReady = null; rej(new Error('sin conexión')); };
      document.head.appendChild(s);
    });
    return leafletReady;
  }

  function status(msg, err) { const el = $('realStatus'); el.textContent = msg || ''; el.classList.toggle('err', !!err); }

  function layoutFrame() {
    const wrap = $('realMap').getBoundingClientRect(), f = $('realFrame');
    const fw = Math.min(wrap.width * 0.9, wrap.height * 0.9 * ASPECT), fh = fw / ASPECT;
    f.style.width = fw + 'px'; f.style.height = fh + 'px';
    f.style.left = (wrap.width - fw) / 2 + 'px'; f.style.top = (wrap.height - fh) / 2 + 'px';
  }

  function frameBounds() {
    const f = $('realFrame'), x = f.offsetLeft, y = f.offsetTop, w = f.offsetWidth, h = f.offsetHeight;
    const nw = map.containerPointToLatLng([x, y]), se = map.containerPointToLatLng([x + w, y + h]);
    let west = nw.lng, east = se.lng;
    while (west < -180) { west += 360; east += 360; }
    while (west >= 180) { west -= 360; east -= 360; }
    return { n: nw.lat, s: se.lat, w: west, e: east };
  }
  function sizeKm(b) {
    const mid = ((b.n + b.s) / 2) * Math.PI / 180;
    return { w: (b.e - b.w) * 111.32 * Math.cos(mid), h: (b.n - b.s) * 110.57 };
  }
  function updSize() {
    if (!map) return;
    const k = sizeKm(frameBounds()), el = $('realSize');
    let txt = 'Zona: ' + fmtKm(k.w) + ' × ' + fmtKm(k.h);
    if (k.w > 450) txt += ' — demasiado grande, acercá el mapa';
    else if (k.w > 160) txt += ' — grande: solo costas, lagos, ríos y ciudades';
    else if (k.w > 40) txt += ' — suma bosques, rutas y pueblos';
    else if (k.w >= TOWN_KM) txt += ' — suma calles, arroyos y parques';
    else txt += ' — 🏘️ modo Pueblo: edificios, calles con nombre, árboles y lugares';
    el.textContent = txt;
    $('realImport').disabled = busy || k.w > 450;
  }
  const fmtKm = (v) => (v >= 10 ? Math.round(v) : v.toFixed(1)) + ' km';

  async function open() {
    $('realModal').classList.remove('hidden');
    const sel = $('realSkin');
    if (!sel.options.length) for (const id of MW.SKIN_ORDER) sel.add(new Option(MW.SKINS[id].name, id));
    sel.value = MW.app.skin();
    status('');
    try { await loadLeaflet(); } catch (e) { status('No pude cargar el mapa del mundo. ¿Hay conexión a internet?', true); return; }
    if (!map) {
      map = L.map('realMap', { worldCopyJump: true, zoomSnap: 0.25 }).setView([-41.13, -71.4], 9);
      // Los servidores de mosaicos de OSM bloquean páginas abiertas como archivo local (sin "Referer"),
      // así que en ese caso se usa el mapa base de Esri, que lo permite.
      if (location.protocol === 'file:') {
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
          attribution: 'Mosaicos © Esri', maxZoom: 18,
        }).addTo(map);
      } else {
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 18,
        }).addTo(map);
      }
      map.on('move zoom', updSize);
      window.addEventListener('resize', () => { if (!$('realModal').classList.contains('hidden')) { map.invalidateSize(); layoutFrame(); updSize(); } });
    }
    setTimeout(() => { map.invalidateSize(); layoutFrame(); updSize(); }, 60);
  }
  function close() { $('realModal').classList.add('hidden'); }

  async function search() {
    const q = $('realSearch').value.trim();
    if (!q || !map) return;
    status('Buscando…');
    let hit = null;
    try { hit = await searchNominatim(q); } catch (e) { /* probamos con Photon */ }
    if (!hit) { try { hit = await searchPhoton(q); } catch (e) { /* sin resultado */ } }
    if (!hit) { status('No encontré "' + q + '" (o no hay conexión). Probá con otro nombre.', true); return; }
    if (hit.bounds) map.fitBounds(hit.bounds, { padding: [30, 30], maxZoom: 14 });
    else map.setView(hit.center, 12);
    $('realName').value = hit.name;
    status('');
  }

  async function searchNominatim(q) {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=es&q=' + encodeURIComponent(q));
    if (!r.ok) throw new Error(r.status);
    const res = await r.json();
    if (!res.length) return null;
    const bb = res[0].boundingbox.map(Number); // [s, n, w, e]
    return { bounds: [[bb[0], bb[2]], [bb[1], bb[3]]], name: res[0].display_name.split(',')[0] };
  }
  async function searchPhoton(q) {
    const r = await fetch('https://photon.komoot.io/api/?limit=1&q=' + encodeURIComponent(q));
    if (!r.ok) throw new Error(r.status);
    const f = ((await r.json()).features || [])[0];
    if (!f) return null;
    const p = f.properties || {}, c = f.geometry.coordinates, ex = p.extent; // extent: [oeste, norte, este, sur]
    return {
      bounds: ex ? [[ex[3], ex[0]], [ex[1], ex[2]]] : null,
      center: [c[1], c[0]], name: p.name || q,
    };
  }

  // ------------------------------------------------------------ descarga (Overpass)
  function buildQuery(b, km) {
    const bb = [b.s, b.w, b.n, b.e].map((v) => v.toFixed(5)).join(',');
    const q = [];
    const wr = (f) => q.push('way' + f + ';', 'relation' + f + ';');
    if (km < TOWN_KM) { // escala Pueblo
      q.push('way["natural"="coastline"];', 'way["waterway"];', 'way["building"];', 'way["highway"];', 'way["barrier"~"^(fence|wall|hedge)$"];');
      wr('["natural"="water"]'); wr('["waterway"="riverbank"]');
      wr('["landuse"~"^(forest|grass|meadow|farmland|orchard|allotments)$"]');
      wr('["natural"~"^(wood|wetland|sand|beach|bare_rock|scree|grassland|heath)$"]');
      wr('["leisure"~"^(park|garden|pitch|swimming_pool)$"]');
      q.push('node["natural"~"^(tree|peak)$"];', 'node["waterway"="waterfall"];', 'node["place"];', 'node["shop"];',
        'node["amenity"~"^(place_of_worship|restaurant|cafe|bar|school|fountain|bench|fuel|ice_cream)$"];',
        'node["tourism"~"^(hotel|guest_house|hostel|chalet|viewpoint|camp_site|attraction|information|museum)$"];',
        'way["tourism"~"^(camp_site|hotel|guest_house|hostel)$"];', 'way["amenity"~"^(place_of_worship|school|restaurant|cafe)$"];');
      return '[out:json][timeout:150][bbox:' + bb + '];(' + q.join('') + ');out geom qt;';
    }
    q.push('way["natural"="coastline"];');
    wr('["natural"="water"]'); wr('["waterway"="riverbank"]'); wr('["natural"="glacier"]');
    q.push('way["waterway"="river"];');
    q.push('node["place"~"^(city|town|sea|ocean|state)$"];', 'node["natural"~"^(peak|volcano)$"];');
    if (km < 160) {
      wr('["landuse"="forest"]'); wr('["natural"="wood"]');
      wr('["natural"~"^(wetland|sand|beach|bare_rock|scree|desert)$"]');
      q.push('way["highway"~"^(motorway|trunk|primary)$"];', 'node["place"="village"];', 'node["natural"="bay"]["name"];');
    }
    if (km < 40) {
      wr('["landuse"~"^(grass|meadow)$"]'); wr('["natural"~"^(grassland|heath)$"]'); wr('["leisure"="park"]');
      q.push('way["highway"~"^(secondary|tertiary)$"];', 'way["waterway"="stream"];', 'node["place"="hamlet"];', 'node["historic"="castle"];');
    }
    if (km < 8) q.push('way["highway"~"^(residential|unclassified|track|path)$"];');
    return '[out:json][timeout:150][bbox:' + bb + '];(' + q.join('') + ');out geom qt;';
  }

  async function overpass(query) {
    let last = null;
    for (let i = 0; i < ENDPOINTS.length; i++) {
      try {
        const r = await fetch(ENDPOINTS[i], {
          method: 'POST', body: 'data=' + encodeURIComponent(query),
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        });
        if (!r.ok) throw new Error('el servidor respondió ' + r.status);
        return await r.json();
      } catch (e) {
        last = e;
        if (i < ENDPOINTS.length - 1) status('Servidor ocupado, probando otro… (' + (i + 2) + '/' + ENDPOINTS.length + ')');
      }
    }
    throw last;
  }

  // ------------------------------------------------------------ conversión
  function polyClass(t) {
    if (t.natural === 'water' || t.waterway === 'riverbank' || t.leisure === 'swimming_pool') return 'water';
    if (t.leisure === 'pitch' || t.leisure === 'garden' || /^(farmland|orchard|allotments)$/.test(t.landuse || '')) return 'grass';
    if (t.natural === 'glacier') return 'snow';
    if (t.landuse === 'forest' || t.natural === 'wood') return 'forest';
    if (t.natural === 'wetland') return 'swamp';
    if (t.natural === 'sand' || t.natural === 'beach' || t.natural === 'desert') return 'desert';
    if (t.natural === 'bare_rock' || t.natural === 'scree') return 'waste';
    if (t.landuse === 'grass' || t.landuse === 'meadow' || t.natural === 'grassland' || t.natural === 'heath' || t.leisure === 'park') return 'grass';
    return null;
  }
  function roadClass(h) {
    if (h === 'motorway' || h === 'trunk') return ['highway', 0.9];
    if (h === 'primary') return ['road', 1.1];
    if (h === 'secondary' || h === 'tertiary') return ['road', 0.8];
    if (h === 'track' || h === 'path') return ['trail', 0.8];
    return ['road', 0.55];
  }
  // Escala Pueblo: ancho real en metros convertido a píxeles del mapa (mpp = metros por píxel)
  function roadClassTown(t, mpp) {
    const h = t.highway;
    if (/^(path|footway|steps|cycleway|bridleway|pedestrian|corridor)$/.test(h)) return ['trail', MW.clamp(1.6 / mpp / 1.2, 0.7, 2.2)];
    const m = /^(motorway|trunk|primary)/.test(h) ? 12 : /^(secondary|tertiary)/.test(h) ? 9 : h === 'service' ? 4.5 : h === 'track' ? 4 : 7;
    const px = m / mpp;
    if (t.bridge && t.bridge !== 'no') return ['bridge', MW.clamp(px / 12, 0.5, 3)];
    const unpaved = h === 'track' || /^(unpaved|dirt|gravel|ground|earth|grass|sand|compacted|fine_gravel|pebblestone)$/.test(t.surface || '');
    return unpaved ? ['dirt', MW.clamp(px / 8, 0.4, 3)] : ['street', MW.clamp(px / 9, 0.4, 3)];
  }
  function poiIcon(t) {
    if (t.waterway === 'waterfall') return 'waterfall';
    const a = t.amenity, tr = t.tourism;
    if (a === 'place_of_worship') return 'church';
    if (a === 'school') return 'school';
    if (a === 'fountain') return 'fountain';
    if (a === 'bench') return 'bench';
    if (a === 'fuel') return 'car';
    if (/^(restaurant|cafe|bar|ice_cream)$/.test(a || '') || t.shop) return 'store';
    if (/^(hotel|guest_house|hostel|chalet)$/.test(tr || '')) return 'inn';
    if (tr === 'viewpoint') return 'lookout';
    if (tr === 'camp_site') return 'camp';
    if (/^(attraction|information|museum)$/.test(tr || '')) return 'sign';
    return null;
  }

  // Une tramos que comparten extremos en líneas (o anillos) más largos.
  function joinChains(lines, rings) {
    const key = (p) => Math.round(p[0] * 4) + ',' + Math.round(p[1] * 4);
    const pool = lines.filter((l) => l.length >= 2), used = new Uint8Array(pool.length), ends = new Map();
    const add = (k, i) => { let a = ends.get(k); if (!a) ends.set(k, (a = [])); a.push(i); };
    pool.forEach((l, i) => { add(key(l[0]), i); add(key(l[l.length - 1]), i); });
    const out = [];
    for (let i = 0; i < pool.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      let chain = pool[i].slice();
      for (let pass = 0; pass < 2; pass++) {
        for (;;) {
          if (rings && chain.length > 2 && key(chain[0]) === key(chain[chain.length - 1])) break;
          const end = chain[chain.length - 1], ek = key(end), cand = ends.get(ek) || [];
          let found = false;
          for (const j of cand) {
            if (used[j]) continue;
            used[j] = 1; found = true;
            const l = pool[j];
            chain = chain.concat(key(l[0]) === ek ? l.slice(1) : l.slice(0, -1).reverse());
            break;
          }
          if (!found) break;
        }
        if (rings) break;
        chain.reverse();
      }
      out.push(chain);
    }
    return out;
  }

  function rasterCtx() {
    const c = document.createElement('canvas'); c.width = GW; c.height = GH;
    const ctx = c.getContext('2d'); ctx.scale(1 / CELL, 1 / CELL);
    return ctx;
  }
  function readMask(ctx, thr) {
    const d = ctx.getImageData(0, 0, GW, GH).data, m = new Uint8Array(GW * GH);
    for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] >= thr ? 1 : 0;
    return m;
  }
  function fillPolys(list) {
    const ctx = rasterCtx(); ctx.fillStyle = '#000';
    for (const p of list) {
      ctx.beginPath();
      for (const r of p.rings) { r.forEach((pt, i) => (i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1]))); ctx.closePath(); }
      ctx.fill('evenodd');
    }
    return readMask(ctx, 128);
  }

  // Costas: en OSM la tierra queda a la izquierda del sentido de la línea y el agua a la derecha.
  // Se siembra agua/tierra a cada lado y se expanden ambas a la vez sin cruzar la línea de costa.
  // Las costas cerradas (islas e islotes enteros dentro de la zona) se rellenan directo como tierra: sembrar
  // a los costados de un islote chico deja semillas de tierra en el mar, que se expandían en franjas.
  function coastWater(coastWays) {
    if (!coastWays.length) return null;
    const chains = joinChains(coastWays, true), coast = [], islands = [];
    for (const c of chains) {
      const a = c[0], z = c[c.length - 1];
      (c.length > 3 && Math.hypot(a[0] - z[0], a[1] - z[1]) < 0.5 ? islands : coast).push(c);
    }
    const lab = new Uint8Array(GW * GH);
    if (coast.length) raceCoast(coast, lab); else lab.fill(1);
    if (islands.length) {
      const ctx = rasterCtx(); ctx.fillStyle = '#000';
      for (const r of islands) { ctx.beginPath(); r.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); }
      const m = readMask(ctx, 110);
      for (let k = 0; k < m.length; k++) if (m[k]) lab[k] = 2;
    }
    return lab;
  }
  // Costas abiertas (cruzan el borde de la zona): la línea de costa parte el mapa en regiones; cada región
  // es agua o tierra según la mayoría de las semillas sembradas a cada lado de la costa (agua a la derecha).
  // Votar por región evita que unas pocas semillas del lado equivocado (estrechos, penínsulas finas)
  // se expandan por el mar abierto en franjas.
  function raceCoast(coast, lab) {
    const N = GW * GH, ctx = rasterCtx();
    ctx.strokeStyle = '#000'; ctx.lineWidth = CELL * 1.6; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const g of coast) { ctx.beginPath(); g.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); }
    const bar = readMask(ctx, 40), q = new Int32Array(N), comp = new Int32Array(N).fill(-1);
    // 1. regiones separadas por la costa
    let nc = 0;
    for (let s = 0; s < N; s++) {
      if (bar[s] || comp[s] >= 0) continue;
      let qh = 0, qt = 0; comp[s] = nc; q[qt++] = s;
      while (qh < qt) {
        const k = q[qh++], i = k % GW;
        if (i > 0 && !bar[k - 1] && comp[k - 1] < 0) { comp[k - 1] = nc; q[qt++] = k - 1; }
        if (i < GW - 1 && !bar[k + 1] && comp[k + 1] < 0) { comp[k + 1] = nc; q[qt++] = k + 1; }
        if (k >= GW && !bar[k - GW] && comp[k - GW] < 0) { comp[k - GW] = nc; q[qt++] = k - GW; }
        if (k < N - GW && !bar[k + GW] && comp[k + GW] < 0) { comp[k + GW] = nc; q[qt++] = k + GW; }
      }
      nc++;
    }
    // 2. votos de las semillas
    const wv = new Float32Array(nc), lv = new Float32Array(nc);
    const vote = (x, y, arr) => {
      const i = Math.floor(x / CELL), j = Math.floor(y / CELL);
      if (i < 0 || j < 0 || i >= GW || j >= GH) return;
      const c = comp[j * GW + i]; if (c >= 0) arr[c]++;
    };
    for (const g of coast) {
      for (let s = 1; s < g.length; s++) {
        const a = g[s - 1], b = g[s], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
        if (L < 0.01) continue;
        const rx = -dy / L, ry = dx / L, steps = Math.max(1, Math.ceil(L / (CELL * 2)));
        for (let t = 0; t < steps; t++) {
          const f = (t + 0.5) / steps, mx = a[0] + dx * f, my = a[1] + dy * f;
          vote(mx + rx * CELL * 1.6, my + ry * CELL * 1.6, wv);
          vote(mx - rx * CELL * 1.6, my - ry * CELL * 1.6, lv);
        }
      }
    }
    // 3. cada región toma su mayoría; la línea de costa y las regiones sin votos, la del vecino más cercano
    let qh = 0, qt = 0;
    for (let k = 0; k < N; k++) {
      const c = comp[k];
      if (c >= 0 && wv[c] + lv[c] > 0) { lab[k] = wv[c] >= lv[c] ? 1 : 2; q[qt++] = k; }
    }
    while (qh < qt) {
      const k = q[qh++], v = lab[k], i = k % GW;
      const nb = [i > 0 ? k - 1 : -1, i < GW - 1 ? k + 1 : -1, k - GW, k + GW];
      for (const n of nb) {
        if (n < 0 || n >= N || lab[n]) continue;
        lab[n] = v; q[qt++] = n;
      }
    }
    if (!qt) lab.fill(1);
  }

  function convert(data, b, km) {
    const mY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)), yN = mY(b.n), yS = mY(b.s);
    const P = (p) => [((p.lon - b.w) / (b.e - b.w)) * W, ((yN - mY(p.lat)) / (yN - yS)) * H];
    const geo = (arr) => (arr || []).filter(Boolean).map(P);
    const polys = { water: [], forest: [], grass: [], desert: [], snow: [], swamp: [], waste: [] };
    const coast = [], rivers = [], streams = [], roads = [], nodes = [], bldgs = [], fences = [], poiWays = [];
    const town = km < TOWN_KM, mpp = (km * 1000) / W;

    for (const e of data.elements || []) {
      const t = e.tags || {};
      if (e.type === 'node') { if (e.tags) nodes.push(e); continue; }
      const cls = polyClass(t);
      if (e.type === 'way') {
        const g = geo(e.geometry);
        if (g.length < 2) continue;
        if (town && (t.amenity || t.tourism || t.shop)) poiWays.push({ g: g, t: t });
        if (town && t.building) {
          const b = t.building;
          bldgs.push({ g: g, kind: /church|chapel|cathedral/.test(b) || t.amenity === 'place_of_worship' ? 'church'
            : /^(yes|house|residential|detached|cabin|hut|bungalow|semidetached_house|farm)$/.test(b) ? 'house' : 'big' });
        } else if (t.natural === 'coastline') coast.push(g);
        else if (cls) polys[cls].push({ rings: [g], name: t['name:es'] || t.name });
        else if (t.waterway === 'river') rivers.push({ pts: g, name: t.name || '' });
        else if (t.waterway === 'stream' || (town && /^(canal|ditch|drain)$/.test(t.waterway || ''))) streams.push({ pts: g, name: t.name || '' });
        else if (t.highway) roads.push({ pts: g, name: town ? t.name || '' : '', cls: town ? roadClassTown(t, mpp) : roadClass(t.highway) });
        else if (town && t.barrier) fences.push({ pts: g, kind: t.barrier === 'wall' ? 'wall' : 'fence' });
      } else if (e.type === 'relation' && cls) {
        const ways = (e.members || []).filter((m) => m.type === 'way' && m.geometry).map((m) => geo(m.geometry));
        polys[cls].push({ rings: joinChains(ways, true), name: t['name:es'] || t.name });
      }
    }

    // ---- terreno
    const lab = coastWater(coast), M = {};
    for (const k in polys) M[k] = polys[k].length ? fillPolys(polys[k]) : null;
    const g = new Uint8Array(GW * GH), order = ['grass', 'waste', 'desert', 'forest', 'swamp', 'snow'];
    for (let k = 0; k < g.length; k++) {
      let v = 0;
      if (lab && lab[k] === 1) v = 1;
      else for (const c of order) if (M[c] && M[c][k]) v = MW.KIND_INDEX[c];
      if (M.water && M.water[k]) v = 1;
      g[k] = v;
    }
    const isWater = (x, y) => {
      const i = MW.clamp((x / CELL) | 0, 0, GW - 1), j = MW.clamp((y / CELL) | 0, 0, GH - 1);
      return g[j * GW + i] === 1;
    };

    // ---- líneas
    const lines = [];
    const inside = (p, m) => p[0] > -m && p[1] > -m && p[0] < W + m && p[1] < H + m;
    function addLine(kind, pts, w, extra) {
      const keep = pts.map((p) => inside(p, 40));
      let run = [];
      const flush = () => {
        if (run.length >= 4) {
          let flat = MW.simplify(run, 1.3);
          if (MW.polyLength(flat) > 14) {
            flat = flat.map((v) => Math.round(v * 10) / 10);
            lines.push(Object.assign({ id: MW.uid(), t: 'line', kind: kind, pts: flat, w: w, seed: (Math.random() * 1e6) | 0 }, extra));
          }
        }
        run = [];
      };
      for (let i = 0; i < pts.length; i++) {
        if (keep[i] || keep[i - 1] || keep[i + 1]) run.push(pts[i][0], pts[i][1]);
        else flush();
      }
      flush();
    }
    const byName = (list) => {
      const groups = new Map();
      for (const l of list) { const k = l.name + '|' + (l.cls ? l.cls.join() : ''); let a = groups.get(k); if (!a) groups.set(k, (a = [])); a.push(l); }
      return groups;
    };
    const nm = (s) => (town && s ? { name: s } : {});
    const rw = town ? MW.clamp(15 / mpp / 10, 1, 5) : km > 100 ? 0.9 : 1.2, cw = town ? MW.clamp(3 / mpp / 1.6, 1, 4) : 0.8;
    for (const [, grp] of byName(rivers)) for (const c of joinChains(grp.map((r) => r.pts), false)) addLine('river', c, rw, Object.assign({ taper: false }, nm(grp[0].name)));
    for (const [, grp] of byName(streams)) for (const c of joinChains(grp.map((r) => r.pts), false)) addLine('creek', c, cw, nm(grp[0].name));
    const roadLines = [];
    for (const [, grp] of byName(roads)) {
      const cls = grp[0].cls;
      for (const c of joinChains(grp.map((r) => r.pts), false)) roadLines.push({ c: c, cls: cls, name: grp[0].name });
    }
    roadLines.sort((a, b2) => b2.cls[1] - a.cls[1]);
    for (const r of roadLines.slice(0, 3000)) addLine(r.cls[0], r.c, r.cls[1], nm(r.name));
    for (const f of fences.slice(0, 800)) addLine(f.kind, f.pts, f.kind === 'wall' ? 0.6 : 0.8);

    // edificios con su forma real
    const bobjs = [];
    for (const b of bldgs) {
      if (bobjs.length >= 6000) break;
      const g2 = b.g.slice();
      if (g2.length > 3 && g2[0][0] === g2[g2.length - 1][0] && g2[0][1] === g2[g2.length - 1][1]) g2.pop();
      if (g2.length < 3 || !g2.some((p) => inside(p, 0))) continue;
      const flat = [];
      for (const p of g2) flat.push(Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10);
      bobjs.push({ id: MW.uid(), t: 'bldg', kind: b.kind, pts: flat });
    }

    // ---- nodos: pueblos, picos y nombres
    const objs = [], labels = [];
    const nameOf = (t) => t['name:es'] || t.name || '';
    const inMap = (x, y, m) => x > m && y > m + 20 && x < W - m && y < H - m;
    const far = (list, x, y, d) => list.every((o) => Math.hypot(o.x - x, o.y - y) > d);

    const RANK = { city: 4, town: 3, village: 2, hamlet: 1 };
    const placed = [];
    if (town) {
      // nombres de barrios / parajes
      for (const n of nodes.filter((n) => n.tags.place && nameOf(n.tags))) {
        const p = P(n);
        if (!inMap(p[0], p[1], 120) || !far(labels, p[0], p[1], 260)) continue;
        labels.push({ id: MW.uid(), t: 'label', kind: 'region', text: nameOf(n.tags), x: p[0], y: p[1], size: 30, angle: 0 });
      }
      // lugares de interés: íconos (nodos) y nombres (nodos y edificios)
      const pois = nodes.filter((n) => poiIcon(n.tags)).map((n) => { const p = P(n); return { x: p[0], y: p[1], t: n.tags, icon: true }; })
        .concat(poiWays.map((w) => {
          let x = 0, y = 0; for (const p of w.g) { x += p[0]; y += p[1]; }
          return { x: x / w.g.length, y: y / w.g.length, t: w.t, icon: w.t.tourism === 'camp_site' };
        }));
      let benches = 0;
      for (const p of pois) {
        if (!inMap(p.x, p.y, 20)) continue;
        const kind = poiIcon(p.t);
        if (p.icon && kind) {
          if (kind === 'bench' && ++benches > 25) continue;
          if (!far(placed, p.x, p.y, 16)) continue;
          placed.push({ id: MW.uid(), t: 'place', kind: kind, x: p.x, y: p.y + 6, s: kind === 'bench' ? 0.8 : 1.1 });
        }
        const name = nameOf(p.t);
        if (name && kind !== 'bench' && far(labels, p.x, p.y + 20, 70)) {
          labels.push({ id: MW.uid(), t: 'label', kind: 'place', text: name, x: p.x, y: p.y + 20, size: 14, angle: 0 });
        }
      }
      // árboles sueltos
      const ts = MW.clamp(9 / mpp / 14, 0.6, 2.4), trees = [];
      for (const n of nodes.filter((n) => n.tags.natural === 'tree')) {
        if (trees.length >= 800) break;
        const p = P(n);
        if (!inMap(p[0], p[1], 10) || isWater(p[0], p[1]) || !far(trees, p[0], p[1], 6)) continue;
        trees.push({ id: MW.uid(), t: 'stamp', kind: n.tags.leaf_type === 'needleleaved' ? 'pine' : 'tree', x: p[0], y: p[1] + 4 * ts, s: ts, seed: (Math.random() * 1e6) | 0 });
      }
      objs.push.apply(objs, trees);
    }
    const towns = town ? [] : nodes.filter((n) => RANK[n.tags.place] && nameOf(n.tags))
      .map((n) => { const p = P(n); return { x: p[0], y: p[1], t: n.tags, r: RANK[n.tags.place] + (n.tags.capital ? 0.5 : 0), pop: +n.tags.population || 0 }; })
      .filter((n) => inMap(n.x, n.y, 50))
      .sort((a, b2) => b2.r - a.r || b2.pop - a.pop);
    for (const n of towns) {
      if (placed.length >= 45 || !far(placed, n.x, n.y, n.r >= 4 ? 110 : 75)) continue;
      const big = n.t.place === 'city', kind = big && n.t.capital ? 'castle' : big ? 'city' : n.t.place === 'town' ? 'village' : 'dot';
      placed.push({ id: MW.uid(), t: 'place', kind: kind, x: n.x, y: n.y, s: big ? 1.4 : 1.2 });
      labels.push({ id: MW.uid(), t: 'label', kind: 'place', text: nameOf(n.t), x: n.x, y: n.y + (kind === 'dot' ? 22 : 20), size: { 4: 26, 3: 22, 2: 19, 1: 16 }[Math.floor(n.r)], angle: 0 });
    }
    for (const n of town ? [] : nodes.filter((n) => n.tags.historic === 'castle' && nameOf(n.tags))) {
      const p = P(n);
      if (!inMap(p[0], p[1], 50) || !far(placed, p[0], p[1], 70) || placed.length > 55) continue;
      placed.push({ id: MW.uid(), t: 'place', kind: 'castle', x: p[0], y: p[1], s: 1.1 });
    }

    const peaks = nodes.filter((n) => n.tags.natural === 'peak' || n.tags.natural === 'volcano')
      .map((n) => { const p = P(n); return { x: p[0], y: p[1], t: n.tags, ele: parseFloat(n.tags.ele) || 0 }; })
      .filter((n) => inMap(n.x, n.y, 40) && !isWater(n.x, n.y))
      .sort((a, b2) => b2.ele - a.ele);
    const stamps = [];
    let named = 0;
    for (const n of peaks) {
      if (stamps.length >= 150 || !far(stamps, n.x, n.y, 38) || !far(placed, n.x, n.y, 45)) continue;
      const kind = n.t.natural === 'volcano' ? 'volcano' : n.ele >= 2800 ? 'peak' : 'mountain';
      stamps.push({ id: MW.uid(), t: 'stamp', kind: kind, x: n.x, y: n.y + 12, s: (town ? 2.5 : 1) * (0.8 + Math.min(0.6, n.ele / 6000)), seed: (Math.random() * 1e6) | 0 });
      if (named < 6 && nameOf(n.t) && far(labels, n.x, n.y + 26, 90)) {
        labels.push({ id: MW.uid(), t: 'label', kind: 'place', text: nameOf(n.t), x: n.x, y: n.y + 26, size: 16, angle: 0 });
        named++;
      }
    }

    for (const n of nodes.filter((n) => /^(sea|ocean)$/.test(n.tags.place) || n.tags.natural === 'bay')) {
      const p = P(n);
      if (!nameOf(n.tags) || !inMap(p[0], p[1], 120) || !far(labels, p[0], p[1], 200)) continue;
      labels.push({ id: MW.uid(), t: 'label', kind: 'water', text: nameOf(n.tags), x: p[0], y: p[1], size: n.tags.natural === 'bay' ? 22 : 32, angle: -0.08 });
    }
    for (const p of polys.water) {
      if (!p.name) continue;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const r of p.rings) for (const q of r) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
      const cx = (MW.clamp(x0, 0, W) + MW.clamp(x1, 0, W)) / 2, cy = (MW.clamp(y0, 0, H) + MW.clamp(y1, 0, H)) / 2;
      if (x1 - x0 < 140 || y1 - y0 < 40 || !inMap(cx, cy, 80) || !isWater(cx, cy) || !far(labels, cx, cy, 160)) continue;
      labels.push({ id: MW.uid(), t: 'label', kind: 'water', text: p.name, x: cx, y: cy, size: MW.clamp(Math.round((x1 - x0) / 14), 18, 34), angle: 0 });
    }
    const regions = nodes.filter((n) => n.tags.place === 'state' && nameOf(n.tags)).slice(0, 6);
    for (const n of regions) {
      const p = P(n);
      if (!inMap(p[0], p[1], 150) || !far(labels, p[0], p[1], 220)) continue;
      labels.push({ id: MW.uid(), t: 'label', kind: 'region', text: nameOf(n.tags), x: p[0], y: p[1], size: 36, angle: 0 });
    }

    objs.push({ id: MW.uid(), t: 'place', kind: 'compass', x: W - 160, y: H - 170, s: 1 });
    labels.push({ id: MW.uid(), t: 'label', kind: 'place', text: 'Datos © OpenStreetMap', x: 190, y: H - 42, size: 14, angle: 0 });

    const stats = town
      ? bobjs.length + ' edificios, ' + lines.length + ' calles y arroyos, ' + placed.length + ' lugares'
      : placed.length + ' lugares, ' + lines.length + ' ríos y caminos, ' + stamps.length + ' montañas';
    return { g: g, objs: lines.concat(bobjs, stamps, objs, placed, labels), stats: stats, scale: town ? 'town' : 'world', empty: !(data.elements || []).length };
  }

  // ------------------------------------------------------------ importar
  async function doImport() {
    if (busy || !map) return;
    const b = frameBounds(), km = sizeKm(b).w;
    if (km > 450) { status('La zona es demasiado grande. Acercá el mapa.', true); return; }
    if (b.e > 180) { status('Esa zona cruza la línea de cambio de fecha; corré un poco el mapa.', true); return; }
    busy = true; updSize();
    status(km > 80 ? 'Descargando datos de OpenStreetMap… (una zona grande puede tardar 1 o 2 minutos)' : 'Descargando datos de OpenStreetMap…');
    try {
      const data = await overpass(buildQuery(b, km));
      status('Dibujando el mapa…');
      await new Promise((r) => setTimeout(r, 30));
      const res = convert(data, b, km);
      if (res.empty) { status('No encontré datos en esa zona. Probá con otra.', true); return; }
      MW.state.mpp = (km * 1000) / W; // metros por píxel, para estimar la capacidad de los edificios
      MW.app.replaceWorld(res.g, res.objs, $('realName').value.trim() || 'Mi lugar', $('realSkin').value, res.scale);
      close();
      MW.app.toast('¡Listo! ' + res.stats + (data.remark ? ' (incompleto: zona muy cargada)' : ''));
    } catch (e) {
      status('No se pudo descargar (' + e.message + '). Probá de nuevo en un rato o con una zona más chica.', true);
    } finally {
      busy = false; updSize();
    }
  }

  $('bReal').onclick = open;
  $('realCancel').onclick = close;
  $('realGo').onclick = search;
  $('realImport').onclick = doImport;
  $('realSearch').addEventListener('keydown', (e) => { if (e.key === 'Enter') search(); e.stopPropagation(); });
  $('realName').addEventListener('keydown', (e) => e.stopPropagation());
  MW.importer = { convert: convert, buildQuery: buildQuery };
})(window.MW);
