// MapWorld — editor: contexto compartido (estado del mapa, renderizador, vista y estado de la edición).
import { MW } from '../mw.js';
import '../util.js';
import '../terrain.js';
import '../skins.js';
import '../draw.js';
import '../render.js';

export { MW };
export const W = 2400, H = 1600;
export const D = MW.draw;
export const $ = (id) => document.getElementById(id);

export const S = MW.state = { w: W, h: H, skin: 'pergamino', name: 'Mi mundo', scale: 'world', terrain: new MW.Terrain(W, H, 1), objects: [], lineRev: 0 };
export const R = new MW.Renderer(S);
export const canvas = $('view'), vctx = canvas.getContext('2d');
export const view = MW.view = { z: 0.5, ox: 0, oy: 0 };

// Estado de la edición que comparten los módulos del editor
export const E = {
  dpr: window.devicePixelRatio || 1,
  selected: null, // objeto elegido
  drag: null,     // gesto en curso (pintar, trazar, mover, desplazar…)
  cursor: null,   // posición del puntero en el mapa
  spaceDown: false,
  tool: { g: 'terrain', k: 'grass' },
  angle: 0,       // ángulo de los textos nuevos (grados)
  stampMode: 'single',
};

// Tamaños de cada herramienta (los cambian los deslizadores y [ ])
export const sizes = { terrain: 40, line: 1, stamp: 1, place: 1.5, erase: 30, label: { title: 72, region: 44, place: 22, water: 30 }, area: 90, density: 2 };

let toastT = 0;
export function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200);
}
