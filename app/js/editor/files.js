// @ts-check
// MapWorld — editor: autoguardado en la biblioteca del dispositivo, abrir y guardar archivos, arrastrar y
// soltar, exportar PNG.
import { MW, W, H, $, S, R, toast } from './ctx.js';
import { migrate, openMap, saveMap, newWorld, newMap, FormatError } from '../format.ts';
import { saveWorld, loadLast } from '../store.ts';
import { pushHistory, undoStack, updUndo } from './history.js';
import { select } from './tools.js';
import { schedule, fit } from './view.js';
import { markSkin, setScale, refreshPreviews } from './ui.js';

/** @type {ReturnType<typeof setTimeout> | 0} */
let saveTimer = 0;
/** Hubo un cambio en el mapa: se autoguarda en un momento. */
export function changed() { setUnsaved(true); queueSave(); }
/** Autoguardar en un momento (sin marcar cambios: p. ej. para registrar que ya se guardó en archivo). */
export function queueSave() { clearTimeout(saveTimer); saveTimer = setTimeout(autosave, 700); }

// Indicador de cambios sin guardar en archivo: punto en Guardar y en el título de la pestaña.
// Se recuerda en la ficha de cada mundo de la biblioteca.
let unsaved = false;
export const isUnsaved = () => unsaved;
/** @param {boolean} v */
export function setUnsaved(v) {
  unsaved = v;
  $('bSave').classList.toggle('unsaved', v);
  $('bSave').title = 'Guardar el mapa en un archivo (Ctrl+S)' + (v ? ' · hay cambios sin guardar en archivo' : '');
  document.title = (v ? '• ' : '') + (S.name || 'Mapa') + ' — MapWorld';
}

/** El mapa abierto como archivo (formato v2, con los demás mapas del mundo si los hay). */
export function mapData() {
  return saveMap(S.doc, { name: S.name, skin: S.skin, scale: S.scale, mpp: S.mpp || null, terrain: S.terrain.encode(), objects: S.objects });
}
// Mapa nuevo (generado, plantilla, lugar real): es otro mundo, con ids nuevos
export function startWorld() {
  S.doc = newWorld(newMap({ name: S.name, w: W, h: H, skin: S.skin, scale: S.scale }));
  S.mpp = null; // la escala real es de cada lugar importado (import.js la pone después)
}
// Miniatura del mapa para la biblioteca (del lienzo ya dibujado, sin el papel)
function thumb() {
  try {
    const c = document.createElement('canvas'); c.width = 240; c.height = Math.round((240 * H) / W);
    /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')).drawImage(R.cache, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.7);
  } catch (e) { return null; }
}
// Las escrituras van en fila: una no puede pisar a otra más nueva
/** @type {Promise<unknown>} */
let saving = Promise.resolve();
let warned = false;
function autosave() {
  saveTimer = 0;
  const data = mapData(), opt = { thumb: thumb(), unsaved };
  saving = saving.then(() => saveWorld(data, opt)).then((ok) => {
    if (!ok && !warned) { warned = true; toast('No pude guardar en este dispositivo: guardá el mapa en un archivo'); }
  }, () => { if (!warned) { warned = true; toast('No pude guardar en este dispositivo: guardá el mapa en un archivo'); } });
  return saving;
}
// Guardar ya mismo (al cerrar u ocultar la app, o antes de cambiar de mundo). Espera a que termine.
export function flush() { if (saveTimer) { clearTimeout(saveTimer); autosave(); } return saving; }

// d viene de JSON.parse, de cualquier versión: migrate lo valida y lo pasa a v2 (lanza FormatError si no sirve)
/** @param {unknown} d */
export function loadData(d) {
  const { doc, map, terrain, objects } = openMap(migrate(d));
  S.doc = doc;
  S.name = map.name; $('mapName').value = S.name;
  S.skin = MW.SKINS[map.skin] ? map.skin : 'pergamino';
  S.terrain.setGrid(MW.Terrain.decode(terrain, S.terrain.grid.length));
  S.objects = objects;
  S.mpp = map.mpp;
  S.lineRev++; select(null); markSkin(); setScale(map.scale, true); refreshPreviews(); R.dirty = true; schedule();
}

// Recupera el último mundo de la biblioteca (o el autoguardado de versiones anteriores). Devuelve si había uno.
export async function loadAutosave() {
  try {
    const r = await loadLast();
    if (!r) return false;
    loadData(r.world);
    setUnsaved(!!(r.meta && r.meta.unsaved));
    return true;
  } catch (e) { return false; }
}

/** @param {Blob} blob @param {string} name */
function download(blob, name) {
  if (window.AndroidBridge) { // dentro del APK de Android: guardar vía la app nativa en Descargas
    const rd = new FileReader();
    rd.onload = () => { try { window.AndroidBridge?.save(String(rd.result).split(',')[1], name, blob.type || 'application/octet-stream'); } catch (e) { toast('No pude guardar el archivo'); } };
    rd.readAsDataURL(blob); return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const fileName = () => (S.name || 'mapa').replace(/[\\/:*?"<>|]+/g, '').trim() || 'mapa';

/** @param {Blob} f */
function openFile(f) {
  const rd = new FileReader();
  rd.onload = () => {
    try { flush(); pushHistory(); loadData(JSON.parse(String(rd.result))); changed(); setUnsaved(false); fit(); toast('Mapa abierto: «' + S.name + '» · Ctrl+Z para volver'); }
    catch (err) { undoStack.pop(); updUndo(); toast(err instanceof FormatError ? err.message : 'No pude abrir ese archivo'); }
  };
  rd.readAsText(f);
}

export function initFiles() {
  $('bSave').onclick = () => {
    download(new Blob([JSON.stringify(mapData())], { type: 'application/json' }), fileName() + '.mapworld.json');
    setUnsaved(false); queueSave();
    toast('Mapa guardado en Descargas');
  };
  $('fileIn').onchange = () => {
    const inp = $('fileIn'), f = inp.files[0]; if (!f) return;
    openFile(f); inp.value = '';
  };
  // Arrastrar un .mapworld.json sobre la ventana lo abre
  /** @param {DragEvent} e */
  const hasFiles = (e) => e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0;
  let dragN = 0;
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; e.preventDefault(); dragN++; document.body.classList.add('dropping'); });
  window.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); /** @type {DataTransfer} */ (e.dataTransfer).dropEffect = 'copy'; });
  window.addEventListener('dragleave', (e) => { if (!hasFiles(e)) return; if (--dragN <= 0) { dragN = 0; document.body.classList.remove('dropping'); } });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); dragN = 0; document.body.classList.remove('dropping');
    const f = e.dataTransfer?.files[0]; if (f) openFile(f);
  });
  $('bExport').onclick = () => {
    toast('Generando imagen…');
    setTimeout(() => {
      const c = document.createElement('canvas'), k = 2; c.width = W * k; c.height = H * k;
      const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); ctx.setTransform(k, 0, 0, k, 0, 0);
      R.draw(ctx);
      c.toBlob((b) => { if (!b) return; download(b, fileName() + '.png'); toast('Imagen guardada en Descargas'); }, 'image/png');
    }, 30);
  };
  $('mapName').addEventListener('input', () => { S.name = $('mapName').value; changed(); });
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
}
