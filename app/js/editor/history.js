// @ts-check
// MapWorld — editor: historial de deshacer / rehacer (copias del terreno y de los objetos).
import { $, S, R, toast } from './ctx.js';
import { select } from './tools.js';
import { schedule } from './view.js';
import { changed } from './files.js';

/** @typedef {{ o: string, g: Uint8Array, d: import('./types.ts').WorldFile }} Snapshot copia de los objetos (JSON), de la grilla y el mundo al que pertenecen */
/** @type {Snapshot[]} */
export const undoStack = [];
/** @type {Snapshot[]} */
export const redoStack = [];
// Los campos que empiezan con _ son cachés de dibujo: no se guardan
/** @param {import('./types.ts').MapObject[]} objs */
export const ser = (objs) => JSON.stringify(objs, (k, v) => (k[0] === '_' ? undefined : v));
/** @returns {Snapshot} */
const snap = () => ({ o: ser(S.objects), g: S.terrain.grid.slice(), d: S.doc }); // S.doc no se modifica: se reemplaza

export function pushHistory() {
  undoStack.push(snap()); if (undoStack.length > 60) undoStack.shift();
  redoStack.length = 0; updUndo();
}
/** @param {Snapshot} s */
export function restore(s) {
  S.objects = JSON.parse(s.o); S.terrain.setGrid(s.g.slice()); S.doc = s.d; S.lineRev++;
  select(null); R.dirty = true; schedule(); changed();
}
export function undo() { if (!undoStack.length) return; redoStack.push(snap()); restore(/** @type {Snapshot} */ (undoStack.pop())); updUndo(); toast('Deshecho' + (undoStack.length ? ' · ' + undoStack.length + ' más' : ' · nada más para deshacer')); }
export function redo() { if (!redoStack.length) return; undoStack.push(snap()); restore(/** @type {Snapshot} */ (redoStack.pop())); updUndo(); toast('Rehecho' + (redoStack.length ? ' · ' + redoStack.length + ' más' : '')); }
export function updUndo() { $('bUndo').disabled = !undoStack.length; $('bRedo').disabled = !redoStack.length; }
