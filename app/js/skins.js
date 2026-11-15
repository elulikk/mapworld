'use strict';
// MapWorld — skins. El mapa (terreno + objetos) es siempre el mismo; un skin solo define
// cómo se pinta: colores, tintas, tipografías y textura del papel.
(function (MW) {
  const rgba = MW.rgba;

  // Anillos de costa: [distancia, grosor, opacidad] -> lista de trazos recortados al agua.
  function rings(ink, water, specs) {
    const out = [];
    for (const [d, w, a] of specs) out.push([2 * d + w, rgba(ink, a)], [2 * d - w, water]);
    return out;
  }

  MW.SKINS = {};

  // ---------- Pergamino: tinta sepia sobre papel envejecido ----------
  (function () {
    const paper = '#ead8ae', ink = '#4a3423', water = '#d2d6c3', wink = '#4f6d7c';
    const serif = '"IM Fell English", Georgia, serif';
    MW.SKINS.pergamino = {
      id: 'pergamino', name: 'Pergamino', swatch: [paper, water, ink],
      ink: ink, lw: 1.25, hatch: true, feather: 9,
      paper: { tex: '#dbc38f', grain: 0.55, stain: ['#a07a42', 0.55], burn: 'rgba(122,78,28,0.17)', deckle: true },
      frame: { color: ink, w: 2.4, inset: 26, inner: 0.9, gap: 6 },
      terrain: {
        land: { fill: paper },
        grass: { fill: '#e2d8a3', glyph: { stroke: rgba(ink, 0.5), lw: 0.9 } },
        forest: { fill: '#dad29d', glyph: { fill: '#d6d39b', stroke: ink, lw: 0.9 } },
        desert: { fill: '#f1dfae', glyph: { stroke: rgba(ink, 0.5), lw: 0.9 } },
        snow: { fill: '#f5f0e3', glyph: { stroke: rgba(wink, 0.55), lw: 0.9 } },
        swamp: { fill: '#d3cca1', glyph: { stroke: rgba(ink, 0.6), lw: 0.9 } },
        waste: { fill: '#d5c1a0', glyph: { stroke: rgba(ink, 0.6), lw: 0.9 } },
        water: {
          fill: water, coast: [1.7, ink],
          strokes: rings(wink, water, [[22, 1.1, 0.26], [13, 1.2, 0.4], [5.5, 1.3, 0.6]]),
          glyph: { stroke: rgba(wink, 0.45), lw: 1 },
        },
      },
      river: { fill: water, bank: ink, lw: 1.1, stream: [[1.6, wink]] },
      paths: {
        road: [{ w: 2, color: ink, dash: [7, 4.5] }],
        trail: [{ w: 1.8, color: ink, dash: [0.1, 4.6], cap: 'round' }],
        highway: [{ w: 5.2, color: ink }, { w: 2.8, color: '#f0e2ba' }],
        wall: [{ w: 4.8, color: ink }, { w: 2.2, color: paper, dash: [4, 3.5] }],
        border: [{ w: 1.9, color: '#9a3324', dash: [9, 4, 2, 4] }],
        cliff: { line: [1.6, ink], tick: [1, ink] },
      },
      c: {
        mtn: '#ecdeb9', mtnShade: '#cdb98e', snow: '#f8f4e9', hill: '#e7dab0', rock: '#dccba5',
        tree: '#d0d19b', treeShade: rgba(ink, 0.55), pine: '#c5ca94', trunk: ink,
        wall: '#f0e3bf', roof: '#b9583e', roof2: '#8d7350', accent: '#a23b2a', dark: '#3a2a1c',
        lava: '#c9592f', smoke: rgba(ink, 0.5), sail: '#f4ebd2', wood: '#a98559',
      },
      label: {
        region: { font: '"IM Fell English SC", Georgia, serif', color: '#7a2c1d', spacing: 0.22, halo: rgba(paper, 0.6) },
        place: { font: serif, color: ink, halo: rgba(paper, 0.72) },
        water: { font: serif, italic: true, color: '#46667a', spacing: 0.08, halo: rgba(water, 0.6) },
        title: { font: '"Uncial Antiqua", "IM Fell English SC", Georgia, serif', color: ink, halo: rgba(paper, 0.6) },
      },
    };
  })();

  // ---------- Aventura: mapa colorido de videojuego ----------
  (function () {
    const ink = '#33261a', water = '#3d8fd1', font = '"Fredoka", "Trebuchet MS", system-ui, sans-serif';
    MW.SKINS.aventura = {
      id: 'aventura', name: 'Aventura', swatch: ['#9fd468', water, '#f1dc90'],
      ink: ink, lw: 1.7, hatch: false, feather: 7,
      paper: { tex: '#e3ead6', grain: 0.35, stain: null, burn: 'rgba(30,50,20,0.07)', deckle: false },
      frame: { color: '#4a3320', w: 9, inset: 4.5, inner: 2, gap: 9, innerColor: '#f2d48a' },
      terrain: {
        land: { fill: '#c9de8c' },
        grass: { fill: '#9fd468', glyph: { stroke: '#63a83f', lw: 1.4 } },
        forest: { fill: '#74bd5a', glyph: { fill: '#3f9a48', stroke: '#236b33', lw: 1.2 } },
        desert: { fill: '#f1dc90', glyph: { stroke: '#cfb262', lw: 1.4 } },
        snow: { fill: '#f3f9fc', glyph: { stroke: '#bcd3e2', lw: 1.4 } },
        swamp: { fill: '#8fb382', glyph: { stroke: '#4e7a52', lw: 1.3 } },
        waste: { fill: '#a99b8e', glyph: { stroke: '#7a6c62', lw: 1.3 } },
        water: {
          fill: water, coast: [2.3, '#4a3a22'],
          strokes: [[124, '#4797d6'], [72, '#56a5e0'], [36, '#74bcec'], [12, '#eefaff'], [6, '#8fcdf2']],
          glyph: { stroke: 'rgba(200,232,250,0.75)', lw: 1.5 },
        },
      },
      river: { fill: '#74bcec', bank: '#2c6ca8', lw: 1.5, stream: [[4.2, '#2c6ca8'], [2.2, '#74bcec']] },
      paths: {
        road: [{ w: 7, color: '#6b4a2b' }, { w: 4.4, color: '#e4c78e' }],
        trail: [{ w: 3.2, color: '#7d5a33', dash: [0.1, 7.5], cap: 'round' }],
        highway: [{ w: 10, color: '#4d4a47' }, { w: 7, color: '#d9d5cd' }, { w: 1.2, color: '#8b867f', dash: [6, 6] }],
        wall: [{ w: 7, color: '#3f3a36' }, { w: 4, color: '#b9b2a8', dash: [5, 3] }],
        border: [{ w: 3, color: '#e8413a', dash: [10, 5, 2, 5] }],
        cliff: { line: [3, '#6b4a2b'], tick: [1.8, '#6b4a2b'] },
      },
      c: {
        mtn: '#aaa49b', mtnShade: '#7f786f', snow: '#ffffff', hill: '#8cc35e', rock: '#9f988f',
        tree: '#43a04c', treeShade: '#2c7a3a', pine: '#2f8550', trunk: '#6b4a2b',
        wall: '#f1e6cf', roof: '#d8503a', roof2: '#4f7fc4', accent: '#e8413a', dark: '#2a1f17',
        lava: '#ff7a2f', smoke: 'rgba(95,95,95,0.65)', sail: '#ffffff', wood: '#9a6a3a',
      },
      label: {
        region: { font: font, weight: 700, color: '#ffffff', spacing: 0.12, upper: true, halo: 'rgba(40,30,20,0.82)' },
        place: { font: font, weight: 600, color: '#2c2118', halo: 'rgba(255,255,255,0.88)' },
        water: { font: font, weight: 600, italic: true, color: '#eaf6ff', spacing: 0.06, halo: 'rgba(25,70,120,0.75)' },
        title: { font: font, weight: 700, color: '#ffe08a', halo: 'rgba(60,35,10,0.9)' },
      },
    };
  })();

  // ---------- Reino Oscuro: tinta dorada sobre pizarra ----------
  (function () {
    const ink = '#cbb074', land = '#272b37', water = '#141720', cinzel = '"Cinzel", Georgia, serif';
    const halo = 'rgba(15,17,24,0.82)';
    MW.SKINS.oscuro = {
      id: 'oscuro', name: 'Reino Oscuro', swatch: [land, water, ink],
      ink: ink, lw: 1.2, hatch: true, feather: 9,
      paper: { tex: '#c4c4d2', grain: 0.5, stain: ['#000008', 0.45], burn: 'rgba(0,0,10,0.3)', deckle: false },
      frame: { color: ink, w: 2.2, inset: 22, inner: 0.9, gap: 6 },
      terrain: {
        land: { fill: land },
        grass: { fill: '#27342f', glyph: { stroke: rgba(ink, 0.4), lw: 0.9 } },
        forest: { fill: '#1f302b', glyph: { fill: '#1a2925', stroke: rgba(ink, 0.8), lw: 0.9 } },
        desert: { fill: '#37322e', glyph: { stroke: rgba(ink, 0.45), lw: 0.9 } },
        snow: { fill: '#3b4152', glyph: { stroke: 'rgba(190,200,225,0.5)', lw: 0.9 } },
        swamp: { fill: '#22312f', glyph: { stroke: rgba(ink, 0.5), lw: 0.9 } },
        waste: { fill: '#302429', glyph: { stroke: 'rgba(200,110,95,0.55)', lw: 0.9 } },
        water: {
          fill: water, coast: [1.6, ink],
          strokes: rings(ink, water, [[22, 1.1, 0.14], [13, 1.2, 0.24], [5.5, 1.3, 0.4]]),
          glyph: { stroke: rgba(ink, 0.25), lw: 1 },
        },
      },
      river: { fill: '#1a2231', bank: ink, lw: 1, stream: [[1.5, '#7f97c4']] },
      paths: {
        road: [{ w: 2, color: ink, dash: [7, 4.5] }],
        trail: [{ w: 1.8, color: ink, dash: [0.1, 4.6], cap: 'round' }],
        highway: [{ w: 5.2, color: ink }, { w: 2.8, color: land }],
        wall: [{ w: 4.8, color: ink }, { w: 2.2, color: land, dash: [4, 3.5] }],
        border: [{ w: 1.9, color: '#c2413f', dash: [9, 4, 2, 4] }],
        cliff: { line: [1.6, ink], tick: [1, ink] },
      },
      c: {
        mtn: '#2c3040', mtnShade: '#1a1d27', snow: '#aab2c6', hill: '#2a3142', rock: '#333848',
        tree: '#1e2e2a', treeShade: rgba(ink, 0.5), pine: '#1b2a2a', trunk: ink,
        wall: '#333949', roof: '#7c2f35', roof2: '#3d4a6b', accent: '#c2413f', dark: '#0c0e13',
        lava: '#e0622a', smoke: rgba(ink, 0.4), sail: '#3b4153', wood: '#5a4a35',
      },
      label: {
        region: { font: cinzel, weight: 700, color: '#e3c98b', spacing: 0.25, upper: true, halo: halo },
        place: { font: cinzel, color: '#d9cba6', halo: halo },
        water: { font: '"IM Fell English", Georgia, serif', italic: true, color: '#8094b8', spacing: 0.08, halo: halo },
        title: { font: '"Cinzel Decorative", "Cinzel", Georgia, serif', weight: 700, color: '#e3c98b', halo: halo },
      },
    };
  })();

  // ---------- Fábrica: para sumar un skin nuevo alcanza con colores y fuentes ----------
  // Cualquier campo que falte se completa a partir de la tinta, la tierra y el agua.
  MW.makeSkin = function (p) {
    const ink = p.ink, land = p.land, water = p.water, wave = p.wave || ink, B = p.biome;
    const gl = (k, a) => ({ stroke: (p.glyphs && p.glyphs[k]) || rgba(ink, a || 0.5), lw: p.glw || 0.9 });
    const L = p.labels || {};
    const lab = (k, d) => Object.assign({ halo: p.halo || rgba(land, 0.7) }, d, L[k]);
    const sk = {
      id: p.id, name: p.name, swatch: p.swatch || [land, water, ink],
      ink: ink, lw: p.lw || 1.2, hatch: !!p.hatch, glow: p.glow || null, pixel: p.pixel || 0,
      paper: Object.assign({ tex: '#ffffff', grain: 0, stain: null, burn: 'rgba(0,0,0,0.08)' }, p.paper),
      frame: Object.assign({ color: ink, w: 2.2, inset: 22, inner: 0.9, gap: 6 }, p.frame),
      terrain: {
        land: { fill: land },
        grass: { fill: B.grass, glyph: gl('grass', 0.45) },
        forest: { fill: B.forest, glyph: Object.assign(gl('forest', 1), { fill: p.treeFill || B.forest }) },
        desert: { fill: B.desert, glyph: gl('desert', 0.45) },
        snow: { fill: B.snow, glyph: gl('snow', 0.4) },
        swamp: { fill: B.swamp, glyph: gl('swamp', 0.55) },
        waste: { fill: B.waste, glyph: gl('waste', 0.55) },
        water: {
          fill: water, coast: p.coast || [1.6, ink],
          strokes: p.waterStrokes || rings(wave, water, [[22, 1.1, 0.22], [13, 1.2, 0.35], [5.5, 1.3, 0.55]]),
          glyph: { stroke: p.waveGlyph || rgba(wave, 0.4), lw: 1 },
        },
      },
      river: Object.assign({ fill: water, bank: ink, lw: 1.1, stream: [[1.6, wave]] }, p.river),
      paths: Object.assign({
        road: [{ w: 2, color: ink, dash: [7, 4.5] }],
        trail: [{ w: 1.8, color: ink, dash: [0.1, 4.6], cap: 'round' }],
        highway: [{ w: 5.2, color: ink }, { w: 2.8, color: land }],
        wall: [{ w: 4.8, color: ink }, { w: 2.2, color: land, dash: [4, 3.5] }],
        border: [{ w: 1.9, color: p.accent || '#9a3324', dash: [9, 4, 2, 4] }],
        cliff: { line: [1.6, ink], tick: [1, ink] },
      }, p.paths),
      c: Object.assign({
        mtn: land, mtnShade: rgba(ink, 0.25), snow: '#ffffff', hill: land, rock: land,
        tree: B.forest, treeShade: rgba(ink, 0.5), pine: B.forest, trunk: ink,
        wall: land, roof: p.accent || '#a23b2a', roof2: ink, accent: p.accent || '#a23b2a', dark: '#1a1410',
        lava: '#d9622b', smoke: rgba(ink, 0.45), sail: '#f4ebd2', wood: '#8a5a30', meat: '#9c3b24', dog: '#a8743f', cactus: '#6f8f3e', blossom: '#f2b5c8',
      }, p.c),
    };
    const f = p.fonts;
    sk.label = {
      title: lab('title', { font: f.title, weight: f.titleW || 400, color: ink }),
      region: lab('region', { font: f.region || f.title, weight: f.regionW || 400, color: ink, spacing: 0.18, upper: true }),
      place: lab('place', { font: f.place, weight: f.placeW || 400, color: ink }),
      water: lab('water', { font: f.water || f.place, italic: true, color: wave, spacing: 0.08, halo: rgba(water, 0.6) }),
    };
    MW.SKINS[sk.id] = sk;
    return sk;
  };

  const ORB = '"Orbitron", "Inter", sans-serif', SE = '"Special Elite", "Courier New", monospace';
  const RYE = '"Rye", Georgia, serif', INTER = '"Inter", "Segoe UI", sans-serif', FELL = '"IM Fell English", Georgia, serif';

  MW.makeSkin({
    id: 'cyberpunk', name: 'Cyberpunk', swatch: ['#121626', '#ff2bd6', '#29e6ff'],
    ink: '#29e6ff', land: '#121626', water: '#06080f', wave: '#29e6ff', accent: '#ff2bd6', hatch: true, lw: 1.1,
    glow: 'rgba(41,230,255,0.85)',
    biome: { grass: '#14262b', forest: '#10222a', desert: '#241a2e', snow: '#1f2a44', swamp: '#132420', waste: '#2a1020' },
    glyphs: { grass: 'rgba(41,230,255,0.3)', forest: '#29e6ff', desert: 'rgba(255,43,214,0.45)', snow: 'rgba(159,182,255,0.5)', swamp: 'rgba(61,255,168,0.45)', waste: 'rgba(255,43,106,0.55)' },
    treeFill: '#0d1c24', coast: [1.8, '#29e6ff'], waveGlyph: 'rgba(41,230,255,0.18)',
    waterStrokes: rings('#ff2bd6', '#06080f', [[24, 1, 0.18], [14, 1.1, 0.3], [6, 1.2, 0.5]]),
    river: { fill: '#0b1630', bank: '#29e6ff', stream: [[1.6, '#29e6ff']] },
    paper: { tex: '#cfd6ff', grain: 0.22, burn: 'rgba(0,0,12,0.4)' },
    frame: { color: '#ff2bd6', w: 2, inset: 18, innerColor: '#29e6ff' },
    paths: {
      road: [{ w: 2.4, color: '#ff2bd6' }],
      trail: [{ w: 1.8, color: '#29e6ff', dash: [0.1, 5], cap: 'round' }],
      highway: [{ w: 6.5, color: '#ff2bd6' }, { w: 3.4, color: '#121626' }, { w: 1, color: '#ffe94a', dash: [6, 6] }],
      wall: [{ w: 4.5, color: '#29e6ff' }, { w: 2, color: '#121626', dash: [4, 3] }],
      border: [{ w: 2, color: '#ffe94a', dash: [9, 4, 2, 4] }],
    },
    c: {
      mtn: '#1b2033', mtnShade: '#0e1120', snow: '#c9d6ff', hill: '#18263a', rock: '#232a3e', tree: '#0f2a30', treeShade: 'rgba(41,230,255,0.5)',
      pine: '#0e2630', trunk: '#29e6ff', wall: '#1e2438', roof: '#ff2bd6', roof2: '#29e6ff', accent: '#ffe94a', dark: '#05060b',
      lava: '#ff2b6a', smoke: 'rgba(255,43,214,0.35)', sail: '#2a3150', wood: '#3a2f55', meat: '#ff4fa0', dog: '#5a6a9a', cactus: '#1f5a4a',
    },
    fonts: { title: ORB, titleW: 700, regionW: 700, place: ORB, placeW: 500 },
    halo: 'rgba(6,8,15,0.85)',
    labels: { title: { color: '#ff2bd6' }, region: { color: '#29e6ff', spacing: 0.25 }, place: { color: '#d8f8ff' }, water: { color: '#8a9cff', halo: 'rgba(6,8,15,0.85)' } },
  });

  MW.makeSkin({
    id: 'steampunk', name: 'Steampunk', swatch: ['#cfae78', '#5f7f78', '#b8652f'],
    ink: '#3b2414', land: '#cfae78', water: '#5f7f78', wave: '#2f4a45', accent: '#b8652f', hatch: true, lw: 1.3,
    biome: { grass: '#c3ad73', forest: '#b39f68', desert: '#dcbc84', snow: '#e9e2cf', swamp: '#a49a6c', waste: '#b48d68' },
    treeFill: '#a99a5e', coast: [2, '#3b2414'],
    paper: { tex: '#b98c55', grain: 0.6, stain: ['#6b3f1a', 0.6], burn: 'rgba(70,35,10,0.3)' },
    frame: { color: '#8a5a24', w: 7, inset: 10, inner: 1.6, gap: 9, innerColor: '#c9a043' },
    paths: {
      road: [{ w: 4, color: '#3b2414' }, { w: 2, color: '#e2c690' }],
      highway: [{ w: 7, color: '#3b2414', dash: [1.6, 4] }, { w: 1.8, color: '#3b2414' }],
    },
    c: {
      mtn: '#c9a77a', mtnShade: '#9a774c', snow: '#efe8d8', hill: '#bfa16c', rock: '#a88a62', tree: '#a39a5e', pine: '#8f8a55',
      wall: '#d9c39a', roof: '#b8652f', roof2: '#c9a043', dark: '#2a180c', smoke: 'rgba(70,60,50,0.55)', sail: '#e8dcc0', wood: '#7a4a24',
    },
    fonts: { title: '"Cinzel Decorative", Georgia, serif', titleW: 700, region: SE, place: SE, water: FELL },
    labels: { title: { color: '#7a3c14' }, region: { color: '#5a2e12' } },
  });

  MW.makeSkin({
    id: 'moderno', name: 'Moderno', swatch: ['#f1eee8', '#9fcbe0', '#fcd36b'],
    ink: '#7a7f87', land: '#f1eee8', water: '#9fcbe0', wave: '#3b7ea1', accent: '#ea4335', lw: 1,
    biome: { grass: '#d4ecc6', forest: '#b1dba5', desert: '#f5e6c4', snow: '#ffffff', swamp: '#c3dccd', waste: '#e2ddd5' },
    glyphs: { grass: 'rgba(120,180,100,0.45)', forest: '#6faa66', desert: 'rgba(200,170,110,0.5)', snow: 'rgba(150,170,190,0.4)', swamp: 'rgba(90,140,120,0.5)', waste: 'rgba(150,140,130,0.5)' },
    treeFill: '#93c98a', coast: [1, '#86b6cc'], waveGlyph: 'rgba(255,255,255,0)',
    waterStrokes: [[34, '#a9d1e4'], [14, '#b7dae9']],
    river: { fill: '#9fcbe0', bank: '#86b6cc', lw: 1, stream: [[2, '#9fcbe0']] },
    paper: { grain: 0, burn: 'rgba(0,0,0,0)' },
    frame: { color: '#c3c7cc', w: 1.5, inset: 12, inner: 0, gap: 0 },
    paths: {
      road: [{ w: 5, color: '#d3d6da' }, { w: 3.6, color: '#ffffff' }],
      trail: [{ w: 1.6, color: '#9aa0a6', dash: [4, 3] }],
      highway: [{ w: 8, color: '#e3a21a' }, { w: 6, color: '#fcd36b' }],
      wall: [{ w: 4, color: '#8d939a' }],
      border: [{ w: 2, color: '#a142f4', dash: [8, 4] }],
      cliff: { line: [1.4, '#9aa0a6'], tick: [1, '#b5b9be'] },
    },
    c: {
      mtn: '#dedad2', mtnShade: '#c4bfb5', hill: '#c9e2b8', rock: '#c8c4bc', tree: '#8cc884', treeShade: '#5e9a58', pine: '#6fb27a',
      trunk: '#8d6e63', wall: '#ffffff', roof: '#ea4335', roof2: '#4285f4', accent: '#ea4335', dark: '#3c4043',
      lava: '#f57c00', smoke: 'rgba(120,120,120,0.45)', sail: '#ffffff', wood: '#a1887f', cactus: '#7cb87a',
    },
    fonts: { title: INTER, titleW: 700, regionW: 700, place: INTER, placeW: 600 },
    halo: 'rgba(255,255,255,0.9)',
    labels: { title: { color: '#3c4043' }, region: { color: '#70757a', spacing: 0.22 }, place: { color: '#3c4043' }, water: { color: '#3b7ea1', halo: 'rgba(255,255,255,0.6)' } },
  });

  MW.makeSkin({
    id: 'oeste', name: 'Lejano Oeste', swatch: ['#e9c28a', '#eab06b', '#5a2e17'],
    ink: '#5a2e17', land: '#e9c28a', water: '#6fa3ab', wave: '#2f5a62', accent: '#b23a1e', hatch: true, lw: 1.3,
    biome: { grass: '#d6c27f', forest: '#b9ad6a', desert: '#eab06b', snow: '#f2eadb', swamp: '#a8a76e', waste: '#c98f5e' },
    treeFill: '#ada35f', coast: [1.8, '#5a2e17'],
    paper: { tex: '#c98c4e', grain: 0.55, stain: ['#7a3a12', 0.5], burn: 'rgba(110,50,15,0.32)' },
    frame: { w: 3, inset: 22, inner: 1, gap: 6 },
    paths: { highway: [{ w: 7, color: '#5a2e17', dash: [1.6, 4] }, { w: 1.8, color: '#5a2e17' }] },
    c: {
      mtn: '#e0a86c', mtnShade: '#b97a45', snow: '#f5ede0', hill: '#d9ae72', rock: '#c48a5a', tree: '#a8a35f', pine: '#8e8d50',
      wall: '#e8cfa2', roof: '#9b3d1f', roof2: '#6b4a2b', dark: '#2b170b', wood: '#7a4a24', cactus: '#6e8f42',
    },
    fonts: { title: RYE, region: RYE, place: SE, water: FELL },
    labels: { title: { color: '#5a2e17' }, region: { color: '#8a2c14', spacing: 0.14 } },
  });

  const MINCHO = '"Shippori Mincho", "Yu Mincho", serif', PIX = '"Press Start 2P", monospace';

  MW.makeSkin({
    id: 'japones', name: 'Japonés', swatch: ['#f3ead8', '#2f5d72', '#c8371f'],
    ink: '#1f1a17', land: '#f3ead8', water: '#dfe7e4', wave: '#2f5d72', accent: '#c8371f', hatch: true, lw: 1.2,
    biome: { grass: '#ece4c6', forest: '#dfe2c4', desert: '#f2e3c2', snow: '#fbf8f1', swamp: '#dcdcc0', waste: '#e2d6c4' },
    treeFill: '#d6dcb5',
    waterStrokes: rings('#2f5d72', '#dfe7e4', [[34, 1, 0.16], [25, 1, 0.24], [16, 1.1, 0.34], [7, 1.2, 0.5]]),
    paper: { tex: '#e8dcc2', grain: 0.35, stain: ['#b89a6a', 0.3], burn: 'rgba(90,60,30,0.12)' },
    frame: { color: '#c8371f', w: 3, inset: 22, inner: 1, innerColor: '#1f1a17' },
    c: {
      mtn: '#f1ebde', mtnShade: '#cfc6b3', snow: '#ffffff', hill: '#ece4c6', rock: '#ddd4c2', tree: '#d6dcb5', pine: '#c9d1a8',
      wall: '#f6f0e2', roof: '#c8371f', roof2: '#2b2b2b', dark: '#1f1a17', wood: '#6b4a35', blossom: '#f4b6c8',
    },
    fonts: { title: MINCHO, titleW: 700, regionW: 700, place: MINCHO, placeW: 500 },
    labels: { region: { color: '#c8371f', spacing: 0.3 } },
  });

  MW.makeSkin({
    id: 'pixel', name: 'Pixel 8-bit', swatch: ['#78c850', '#3878e8', '#f8d838'], pixel: 5,
    ink: '#1b1b2f', land: '#a8e070', water: '#3878e8', wave: '#f8f8f8', accent: '#e83838', lw: 2,
    biome: { grass: '#78c850', forest: '#3f9b3f', desert: '#f0d878', snow: '#f8f8f8', swamp: '#6a9a6a', waste: '#a08070' },
    glyphs: { grass: '#4f9a30', forest: '#1b4a1b', desert: '#c8a040', snow: '#a8c8e8', swamp: '#2f5a3f', waste: '#6a4a3a' },
    glw: 2, treeFill: '#2f7f2f', coast: [3, '#1b1b2f'], waveGlyph: 'rgba(248,248,248,0.7)',
    waterStrokes: [[64, '#4890f0'], [26, '#68a8f8'], [9, '#f8f8f8']],
    river: { fill: '#58a0f8', bank: '#1b1b2f', lw: 2, stream: [[5, '#1b1b2f'], [3, '#58a0f8']] },
    paper: { grain: 0, burn: 'rgba(0,0,0,0)' },
    frame: { color: '#1b1b2f', w: 10, inset: 5, inner: 3, gap: 10, innerColor: '#f8d838' },
    paths: {
      road: [{ w: 7, color: '#1b1b2f' }, { w: 4, color: '#e8c070' }],
      trail: [{ w: 3.5, color: '#1b1b2f', dash: [4, 6] }],
      highway: [{ w: 10, color: '#1b1b2f' }, { w: 6.5, color: '#b8b8b8' }],
      wall: [{ w: 8, color: '#1b1b2f' }, { w: 5, color: '#a8a8a8', dash: [6, 4] }],
      border: [{ w: 3.5, color: '#e83838', dash: [10, 6] }],
      cliff: { line: [3, '#1b1b2f'], tick: [2, '#1b1b2f'] },
    },
    c: {
      mtn: '#b8a890', mtnShade: '#7a6a58', snow: '#ffffff', hill: '#60b040', rock: '#a0a0a0', tree: '#38a038', treeShade: '#1b5a1b',
      pine: '#2f8a4f', trunk: '#7a4a24', wall: '#f8f0d8', roof: '#e83838', roof2: '#3878e8', dark: '#1b1b2f', wood: '#a06030',
    },
    fonts: { title: PIX, place: PIX, region: PIX, water: PIX },
    halo: 'rgba(27,27,47,0.95)',
    labels: {
      title: { color: '#f8d838' }, region: { color: '#ffffff', spacing: 0.05 }, place: { color: '#ffffff' },
      water: { color: '#ffffff', italic: false, spacing: 0.02, halo: 'rgba(27,27,47,0.9)' },
    },
  });

  // Temática de los edificios en cada estilo (ver D.building en town.js):
  // ink = dibujado a tinta, toon = colorido, slate = pizarra, neon, brass = cobre y remaches,
  // flat = bloques modernos, plank = tablones de madera, japan = tejas oscuras con aleros.
  const BSTYLE = { pergamino: 'ink', aventura: 'toon', oscuro: 'slate', cyberpunk: 'neon', steampunk: 'brass', moderno: 'flat', oeste: 'plank', japones: 'japan', pixel: 'toon' };
  for (const id in BSTYLE) MW.SKINS[id].bstyle = BSTYLE[id];

  MW.SKIN_ORDER = ['pergamino', 'aventura', 'oscuro', 'cyberpunk', 'steampunk', 'moderno', 'oeste', 'japones', 'pixel'];
  MW.FONTS = [
    '500 20px "Shippori Mincho"', '700 20px "Shippori Mincho"', '400 20px "Press Start 2P"',
    '700 20px "Orbitron"', '500 20px "Orbitron"', '400 20px "Rye"', '400 20px "Special Elite"', '600 20px "Inter"', '700 20px "Inter"',
    '400 20px "IM Fell English"', 'italic 400 20px "IM Fell English"', '400 20px "IM Fell English SC"',
    '400 20px "Uncial Antiqua"', '400 20px "Cinzel"', '700 20px "Cinzel"', '700 20px "Cinzel Decorative"',
    '600 20px "Fredoka"', '700 20px "Fredoka"',
  ];
})(window.MW);
