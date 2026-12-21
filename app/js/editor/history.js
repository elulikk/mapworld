// @ts-check
// MapWorld — editor: historial de deshacer / rehacer (copias del terreno, de los objetos y de qué mundo es).
import { MW, $, S, R, toast } from './ctx.js';
import { select } from './tools.js';
import { schedule } from './view.js';
import { changed } from './files.js';
import { markSkin, setScale, refreshPreviews } from './ui.js';

/**
 * Copia de los objetos (JSON), de la grilla y del mundo al que pertenecen, con su nombre, estilo y escala:
 * deshacer después de abrir otro mundo tiene que volver al anterior entero, no mezclar uno con el otro.
 * @typedef {{ o: string, g: Uint8Array, d: import('./types.ts').WorldFile, name: string, skin: string,
 *   scale: import('./types.ts').Scale, mpp: number | null }} Snapshot
 */
/** @type {Snapshot[]} */
export const undoStack = [];
/** @type {Snapshot[]} */
export const redoStack = [];
// Los campos que empiezan con _ son cachés de dibujo: no se guardan
/** @param {import('./types.ts').MapObject[]} objs */
export const ser = (objs) => JSON.stringify(objs, (k, v) => (k[0] === '_' ? undefined : v));
/** @returns {Snapshot} */
const snap = () => ({ o: ser(S.objects), g: S.terrain.grid.slice(), d: S.doc, name: S.name, skin: S.skin, scale: S.scale, mpp: S.mpp || null }); // S.doc no se modifica: se reemplaza

export function pushHistory() {
  undoStack.push(snap()); if (undoStack.length > 60) undoStack.shift();
  redoStack.length = 0; updUndo();
}
/** @param {Snapshot} s */
export function restore(s) {
  S.objects = JSON.parse(s.o); S.terrain.setGrid(s.g.slice()); S.doc = s.d; S.mpp = s.mpp; S.lineRev++;
  if (s.name !== S.name) { S.name = s.name; $('mapName').value = S.name; }
  if (s.skin !== S.skin && MW.SKINS[s.skin]) { S.skin = s.skin; markSkin(); refreshPreviews(); }
  if (s.scale !== S.scale) setScale(s.scale, true);
  select(null); R.dirty = true; schedule(); changed();
}
export function undo() { if (!undoStack.length) return; redoStack.push(snap()); restore(/** @type {Snapshot} */ (undoStack.pop())); updUndo(); toast('Deshecho' + (undoStack.length ? ' · ' + undoStack.length + ' más' : ' · nada más para deshacer')); }
export function redo() { if (!redoStack.length) return; undoStack.push(snap()); restore(/** @type {Snapshot} */ (redoStack.pop())); updUndo(); toast('Rehecho' + (redoStack.length ? ' · ' + redoStack.length + ' más' : '')); }
export function updUndo() { $('bUndo').disabled = !undoStack.length; $('bRedo').disabled = !redoStack.length; }
