// @ts-check
// MapWorld — editor: ventana «Mis mundos» (la biblioteca del dispositivo): abrir y borrar mundos guardados.
import { $, S, toast } from './ctx.js';
import { listWorlds, loadWorld, deleteWorld } from '../store.ts';
import { flush, loadData, setUnsaved, changed } from './files.js';
import { pushHistory, undoStack, updUndo } from './history.js';
import { fit } from './view.js';

const esc = (/** @type {string} */ s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** «hace un rato», «ayer», o la fecha */
function when(/** @type {number} */ t) {
  const d = new Date(t), now = new Date(), min = (now.getTime() - t) / 60000;
  if (min < 1) return 'recién';
  if (min < 60) return 'hace ' + Math.round(min) + ' min';
  const day = (/** @type {Date} */ x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((day(now) - day(d)) / 864e5);
  const hm = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  if (days === 0) return 'hoy ' + hm;
  if (days === 1) return 'ayer ' + hm;
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: days > 300 ? 'numeric' : undefined });
}

async function render() {
  await flush(); // que el mundo abierto aparezca con lo último
  const list = await listWorlds(), box = $('worldsList');
  box.innerHTML = '';
  $('worldsEmpty').classList.toggle('hidden', list.length > 0);
  for (const m of list) {
    const cur = m.id === S.doc.id, el = document.createElement('div');
    el.className = 'world' + (cur ? ' current' : '');
    el.innerHTML = '<button class="open">' +
      (m.thumb ? '<img alt="" src="' + esc(m.thumb) + '">' : '<span class="noThumb">🗺️</span>') +
      '<span class="info"><b>' + esc(m.name || 'Sin nombre') + '</b><small>' + when(m.updated) +
      (m.maps > 1 ? ' · ' + m.maps + ' mapas' : '') + (m.unsaved ? ' · sin archivo' : '') + '</small></span></button>' +
      (cur ? '<span class="badge">Abierto</span>' : '<button class="del" title="Borrar este mundo del dispositivo">🗑</button>');
    /** @type {HTMLButtonElement} */ (el.querySelector('.open')).onclick = () => open(m.id);
    const del = /** @type {HTMLButtonElement | null} */ (el.querySelector('.del'));
    if (del) del.onclick = async () => {
      if (!confirm('¿Borrar «' + (m.name || 'Sin nombre') + '» de este dispositivo? No se puede deshacer.')) return;
      await deleteWorld(m.id);
      toast('Se borró «' + (m.name || 'Sin nombre') + '»');
      render();
    };
    box.appendChild(el);
  }
}

/** @param {string} id */
async function open(id) {
  $('worldsModal').classList.add('hidden');
  if (id === S.doc.id) return;
  await flush();
  const w = await loadWorld(id).catch(() => null);
  if (!w) { toast('No pude abrir ese mundo'); return; }
  const meta = (await listWorlds()).find((m) => m.id === id);
  pushHistory();
  try { loadData(w); }
  catch (e) { undoStack.pop(); updUndo(); toast('No pude abrir ese mundo'); return; }
  changed(); setUnsaved(!!(meta && meta.unsaved)); fit();
  toast('Abierto: «' + S.name + '» · Ctrl+Z para volver');
}

export function openLibrary() {
  $('worldsModal').classList.remove('hidden');
  render();
}

export function initLibrary() {
  $('bOpen').onclick = openLibrary;
  $('worldsFile').onclick = () => { $('worldsModal').classList.add('hidden'); $('fileIn').click(); };
  $('worldsClose').onclick = () => $('worldsModal').classList.add('hidden');
  $('worldsModal').onclick = (/** @type {MouseEvent} */ e) => { if (e.target === $('worldsModal')) $('worldsModal').classList.add('hidden'); };
}
