// @ts-check
// MapWorld — editor: arranque. Conecta los módulos, publica MW.app para importar y propiedades,
// y abre el último mapa (o genera un continente nuevo).
import { MW, $, S, R, E, toast } from './ctx.js';
import { kindNames } from './catalog.js';
import { pushHistory, undoStack, updUndo } from './history.js';
import { changed, setUnsaved, loadAutosave, initFiles, startWorld, flush } from './files.js';
import { select, removeObj } from './tools.js';
import { schedule, fit } from './view.js';
import { buildSkins, buildPalette, markSkin, markScale, setScale, setTool, refreshOpts, refreshPreviews, refreshSkinCards, initUi } from './ui.js';
import { generate, initDialogs } from './dialogs.js';
import { initInput } from './input.js';
import { initLibrary } from './library.js';

initUi(); initFiles(); initLibrary(); initDialogs(); initInput();

// Versión en Acerca de (sale de package.json): «v2.1», o «v2.1.3» si hay parche
$('appVer').textContent = 'v' + __APP_VERSION__.replace(/\.0$/, '');

// API para otros módulos (importar mundo real, panel de propiedades)
MW.app = {
  /**
   * @param {Uint8Array} grid @param {import('./types.ts').MapObject[]} objects @param {string} name
   * @param {string} [skin] @param {import('./types.ts').Scale} [scale]
   */
  replaceWorld(grid, objects, name, skin, scale) {
    flush(); pushHistory();
    S.terrain.setGrid(grid); S.objects = objects;
    if (skin && MW.SKINS[skin]) S.skin = skin;
    S.name = name || S.name; $('mapName').value = S.name; startWorld();
    S.lineRev++; select(null); markSkin(); setScale(scale || 'world', true); refreshPreviews(); R.dirty = true; fit(); changed();
  },
  toast: toast,
  skin: () => S.skin,
  // para el panel de propiedades
  sel: () => E.selected,
  select: select,
  tool: () => E.tool.g,
  hist: pushHistory,
  /** @param {import('./types.ts').MapObject} o */
  remove: (o) => { removeObj(o); changed(); },
  objects: () => S.objects,
  /** @param {boolean} [lines] @param {boolean} [save] */
  dirty(lines, save) { if (lines) S.lineRev++; R.dirty = true; schedule(); if (save) changed(); refreshOpts(); },
  names: kindNames,
};

// ------------------------------------------------------------ inicio
buildSkins(); buildPalette(); markScale(); setTool('terrain', 'grass'); updUndo();
// El último mundo sale de la biblioteca del dispositivo (IndexedDB, asíncrona); si no hay, uno nuevo
loadAutosave().then((loaded) => {
  if (!loaded) { generate('continent'); undoStack.length = 0; updUndo(); setUnsaved(false); }
  else toast('Se recuperó «' + S.name + '» de tu última sesión');
});
if (document.fonts) {
  Promise.all(MW.FONTS.map((/** @type {string} */ f) => document.fonts.load(f).catch(() => null))).then(() => { R.dirty = true; refreshPreviews(); refreshSkinCards(); schedule(); });
}
