// @ts-check
// MapWorld — editor: catálogo de herramientas de cada escala, tamaños y textos de ayuda.

/** @typedef {import('./types.ts').ToolGroup} ToolGroup */

/** @type {ToolGroup[]} */
export const GROUPS = [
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
/** @type {ToolGroup[]} */
export const GROUPS_TOWN = BASE.concat([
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

/** @type {Record<string, import('./types.ts').SizeSpec>} */
export const SIZE = {
  terrain: { min: 6, max: 160, step: 1, label: 'Pincel', fmt: (v) => v + 'px' },
  line: { min: 0.4, max: 3, step: 0.1, label: 'Grosor', fmt: (v) => v.toFixed(1) + '×' },
  stamp: { min: 0.4, max: 3, step: 0.05, label: 'Tamaño', fmt: (v) => v.toFixed(1) + '×' },
  place: { min: 0.4, max: 3, step: 0.05, label: 'Tamaño', fmt: (v) => v.toFixed(1) + '×' },
  label: { min: 10, max: 140, step: 1, label: 'Letra', fmt: (v) => v + 'px' },
  erase: { min: 8, max: 140, step: 1, label: 'Goma', fmt: (v) => v + 'px' },
};

export const HINTS = {
  select: 'Hacé clic en algo para elegirlo y arrastralo para moverlo. Doble clic en un texto para editarlo, o en una calle o río para ponerle nombre. Supr lo borra.',
  pan: 'Arrastrá para mover el mapa. Rueda del mouse: zoom. También podés arrastrar con clic derecho o con la barra espaciadora.',
  erase: 'Pasá la goma sobre montañas, lugares, caminos o textos para borrarlos. Para el terreno pintá con Tierra o Agua.',
  terrain: 'Pintá arrastrando. Los bordes se suavizan solos. Con [ y ] cambiás el tamaño del pincel.',
  line: 'Dibujá arrastrando; el trazo se suaviza al soltar. Los ríos empiezan finos y se ensanchan hacia donde terminás. Calles y ríos se llevan los edificios y árboles que pisan.',
  stamp: 'Clic para poner uno. Arrastrá para sembrar una cordillera o un grupo entero.',
  place: 'Clic para colocarlo; mientras mantenés apretado lo podés acomodar.',
  label: 'Clic donde quieras el texto, escribilo y apretá Enter. Con Mover podés reubicarlo o rotarlo.',
  bbrush: 'Pintá arrastrando y se generan edificios solos, alineados con la calle más cercana (sin pisar calles ni agua). Más densidad = edificios más grandes y altos, con lugar para más gente.',
  stampBrush: 'Pintá arrastrando: llena la zona de montañas, colinas o árboles sin encimarlos. Sobre el agua no pone nada (salvo rocas).',
};

export const DENS = ['', 'Casitas', 'Barrio', 'Centro', 'Edificios', 'Torres'];

// Nombre visible de cada tipo de objeto (para el panel de propiedades)
export function kindNames() {
  /** @type {Record<string, string>} */
  const m = { house: 'Casa', big: 'Edificio grande', church: 'Iglesia' };
  for (const grp of GROUPS.concat(GROUPS_TOWN)) for (const it of grp.items) if (it.k && !m[it.k]) m[it.k] = it.label;
  return m;
}
