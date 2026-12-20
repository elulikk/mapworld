// @ts-check
// MapWorld — editor: contexto compartido (estado del mapa, renderizador, vista y estado de la edición).
import { MW } from '../mw.ts';
import '../util.ts';
import '../terrain.ts';
import '../skins.js';
import '../draw.js';
import '../render.js';
import { newWorld, newMap } from '../format.ts';

export { MW };
export const W = 2400, H = 1600;
export const D = MW.draw;
// Los elementos del HTML siempre existen: $ no devuelve null y deja usar .value, .disabled, etc.
// sin castear (se ajusta cuando el editor pase a .ts).
/** @type {(id: string) => HTMLElement & Record<string, any>} */
export const $ = (id) => /** @type {any} */ (document.getElementById(id));

/** @type {import('./types.ts').EditorState} */
export const S = { w: W, h: H, skin: 'pergamino', name: 'Mi mundo', scale: 'world', terrain: new MW.Terrain(W, H, 1), objects: [], lineRev: 0,
  doc: newWorld(newMap({ name: 'Mi mundo', w: W, h: H, skin: 'pergamino' })) };
MW.state = S;
export const R = new MW.Renderer(S);
export const canvas = /** @type {HTMLCanvasElement} */ ($('view'));
export const vctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
export const view = MW.view = { z: 0.5, ox: 0, oy: 0 };

// Estado de la edición que comparten los módulos del editor
/** @type {import('./types.ts').EditState} */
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

/** @type {ReturnType<typeof setTimeout> | undefined} */
let toastT;
/** @param {string} msg */
export function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200);
}
