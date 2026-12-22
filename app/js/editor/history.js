// @ts-check
// MapWorld — editor: deshacer / rehacer sobre el mapa abierto. El historial guarda cambios, no copias
// (ver ../history.ts); acá se aplican al estado, a la interfaz y al autoguardado.
import { MW, $, S, R, E, toast } from './ctx.js';
import { History } from '../history.ts';
import { select } from './tools.js';
import { schedule } from './view.js';
import { changed } from './files.js';
import { markSkin, setScale, refreshPreviews } from './ui.js';

const hist = new History(S.terrain.gw);

/** @returns {import('../history.ts').MapState} */
const state = () => ({ objects: S.objects, grid: S.terrain.grid, doc: S.doc, name: S.name, skin: S.skin, scale: S.scale, mpp: S.mpp || null });

/** Abrir un paso: llamarlo antes de modificar el mapa. Todo lo que cambie hasta el próximo entra en este. */
export function pushHistory() { hist.push(state()); updUndo(); }
/** Lo que se iba a hacer falló sin cambiar nada: el paso recién abierto no cuenta. */
export function cancelHistory() { hist.cancel(); updUndo(); }
export function clearHistory() { hist.clear(); updUndo(); }
export const historyMark = () => hist.mark;
/** Deshacer sin dejar rastro lo hecho desde la marca. @param {number} mark */
export function rollbackHistory(mark) {
  const list = hist.rollback(state(), mark);
  for (const c of list) restore(c);
  updUndo();
}

/** @param {import('../history.ts').Change} c */
function restore(c) {
  const m = c.meta;
  S.objects = c.objects; if (c.grid) S.terrain.setGrid(c.grid);
  if (m.doc) S.doc = m.doc;
  if (m.mpp !== undefined) S.mpp = m.mpp;
  S.lineRev++;
  if (m.name !== undefined) { S.name = m.name; $('mapName').value = S.name; }
  if (m.skin !== undefined && MW.SKINS[m.skin]) { S.skin = m.skin; markSkin(); refreshPreviews(); }
  if (m.scale !== undefined && m.scale !== S.scale) setScale(m.scale, true);
  select(null); R.dirty = true; schedule(); changed();
}
// Deshacer en medio de un gesto (Ctrl+Z pintando o arrastrando) lo corta: lo que siguiera no quedaría en el historial
function cutDrag() { if (E.drag && E.drag.type !== 'pan' && E.drag.type !== 'line') E.drag = null; }
export function undo() {
  if (!hist.undoCount) return;
  cutDrag(); restore(/** @type {import('../history.ts').Change} */ (hist.undo(state()))); updUndo();
  const n = hist.undoCount;
  toast('Deshecho' + (n ? ' · ' + n + ' más' : ' · nada más para deshacer'));
}
export function redo() {
  if (!hist.redoCount) return;
  cutDrag(); restore(/** @type {import('../history.ts').Change} */ (hist.redo(state()))); updUndo();
  const n = hist.redoCount;
  toast('Rehecho' + (n ? ' · ' + n + ' más' : ''));
}
export function updUndo() { $('bUndo').disabled = !hist.undoCount; $('bRedo').disabled = !hist.redoCount; }
