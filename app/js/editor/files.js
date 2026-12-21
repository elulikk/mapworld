// @ts-check
// MapWorld — editor: autoguardado, abrir y guardar archivos, arrastrar y soltar, exportar PNG.
import { MW, W, H, $, S, R, toast } from './ctx.js';
import { migrate, openMap, saveMap, newWorld, newMap, FormatError } from '../format.ts';
import { pushHistory, undoStack, updUndo } from './history.js';
import { select } from './tools.js';
import { schedule, fit } from './view.js';
import { markSkin, setScale, refreshPreviews } from './ui.js';

// El autoguardado va en v2; el de v1 (hasta MapWorld v2.1) se lee si no hay otro
const KEY = 'mapworld.autosave.v2', KEY_V1 = 'mapworld.autosave.v1';
/** @type {ReturnType<typeof setTimeout> | 0} */
let saveTimer = 0;
export function changed() { clearTimeout(saveTimer); saveTimer = setTimeout(autosave, 700); setUnsaved(true); }

// Indicador de cambios sin guardar en archivo: punto en Guardar y en el título de la pestaña
const UNSAVED_KEY = 'mapworld.unsaved.v1';
let unsaved = false;
export const isUnsaved = () => unsaved;
/** @param {boolean} v */
export function setUnsaved(v) {
  if (v !== unsaved) { unsaved = v; try { localStorage.setItem(UNSAVED_KEY, v ? '1' : '0'); } catch (e) { /* sin almacenamiento */ } }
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
}
function autosave() { saveTimer = 0; try { localStorage.setItem(KEY, JSON.stringify(mapData())); } catch (e) { /* sin almacenamiento */ } }
// Guardar ya mismo (al cerrar u ocultar la app: el autoguardado espera 700 ms y se podía perder lo último)
export function flush() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; autosave(); } }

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

// Recupera el último mapa de la sesión anterior. Devuelve si había uno.
export function loadAutosave() {
  let loaded = false;
  try { const raw = localStorage.getItem(KEY) || localStorage.getItem(KEY_V1); if (raw) { loadData(JSON.parse(raw)); loaded = true; } } catch (e) { /* nada guardado */ }
  if (loaded) { let u = false; try { u = localStorage.getItem(UNSAVED_KEY) === '1'; } catch (e) { /* nada */ } setUnsaved(u); }
  return loaded;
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
    try { pushHistory(); loadData(JSON.parse(String(rd.result))); changed(); setUnsaved(false); fit(); toast('Mapa abierto: «' + S.name + '» · Ctrl+Z para volver'); }
    catch (err) { undoStack.pop(); updUndo(); toast(err instanceof FormatError ? err.message : 'No pude abrir ese archivo'); }
  };
  rd.readAsText(f);
}

export function initFiles() {
  $('bSave').onclick = () => {
    download(new Blob([JSON.stringify(mapData())], { type: 'application/json' }), fileName() + '.mapworld.json');
    setUnsaved(false);
    toast('Mapa guardado en Descargas');
  };
  $('bOpen').onclick = () => $('fileIn').click();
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
