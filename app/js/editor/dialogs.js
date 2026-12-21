// MapWorld — editor: ventana de mapa nuevo (plantillas, ejemplos, desde cero), Acerca de y atajos.
import { MW, W, H, $, S, R, toast } from './ctx.js';
import { buildWorld, townData, templateObjects } from './generate.js';
import { pushHistory } from './history.js';
import { changed, loadData, setUnsaved, isUnsaved, startWorld, flush } from './files.js';
import { select } from './tools.js';
import { schedule, fit } from './view.js';
import { markSkin, setScale, refreshPreviews } from './ui.js';
import '../templates.js';
import '../examples.js';

// Cada mapa nuevo es otro mundo: antes de tocar nada, se guarda lo pendiente del mundo actual (flush)
export function generate(type) {
  flush();
  if (type === 'town') {
    const t = townData(S.terrain);
    pushHistory();
    S.terrain.setGrid(t.g);
    S.objects = t.objects;
    S.name = t.name; $('mapName').value = S.name;
    setScale('town', true); startWorld();
    S.lineRev++; select(null); R.dirty = true; schedule(); changed();
    return;
  }
  setScale('world', true);
  const w = buildWorld(S.terrain, type, null, (Math.random() * 1e6) | 0);
  if (type === 'continent' || type === 'archi') {
    w.objs.push({ id: MW.uid(), t: 'place', kind: 'compass', x: W - 160, y: H - 170, s: 1 });
    w.objs.push({ id: MW.uid(), t: 'label', kind: 'title', text: S.name || 'Mi mundo', x: W / 2, y: 95, size: 72, angle: 0 });
  }
  pushHistory(); startWorld();
  S.terrain.setGrid(w.g); S.objects = w.objs; S.lineRev++;
  select(null); R.dirty = true; schedule(); changed();
}

function applyTemplate(tpl) {
  flush();
  pushHistory();
  S.objects = templateObjects(S.terrain, tpl);
  S.skin = MW.SKINS[tpl.skin] ? tpl.skin : S.skin;
  S.name = tpl.name; $('mapName').value = S.name; startWorld();
  S.lineRev++; select(null); markSkin(); setScale('world', true); refreshPreviews(); R.dirty = true; schedule(); changed();
}

const swatch = (sk) => '<i class="sw">' + sk.swatch.map((c) => '<i style="background:' + c + '"></i>').join('') + '</i> ' + sk.name;
function buildTemplates() {
  const box = $('tplList');
  for (const tpl of MW.TEMPLATES) {
    const sk = MW.SKINS[tpl.skin], b = document.createElement('button');
    b.innerHTML = '<span>' + tpl.ico + '</span><div><b>' + tpl.name + '</b><small>' + swatch(sk) + '</small></div>';
    b.onclick = () => { $('modal').classList.add('hidden'); applyTemplate(tpl); toast('Plantilla: ' + tpl.name + ' (otro clic = otro mundo distinto)'); };
    box.appendChild(b);
  }
}
function buildExamples() {
  const box = $('exList');
  for (const ex of MW.EXAMPLES || []) {
    const sk = MW.SKINS[ex.skin], b = document.createElement('button');
    b.title = ex.desc;
    b.innerHTML = '<span>' + ex.ico + '</span><div><b>' + ex.name + '</b><small class="exDesc">' + ex.desc + '</small><small>' + swatch(sk) + '</small></div>';
    b.onclick = () => openExample(ex, b);
    box.appendChild(b);
  }
}
async function openExample(ex, btn) {
  if (btn.classList.contains('loading')) return;
  btn.classList.add('loading');
  try {
    const r = await fetch('examples/' + ex.id + '.mapworld.json');
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    $('modal').classList.add('hidden');
    flush(); pushHistory(); loadData(d); changed(); setUnsaved(false); fit();
    toast('Ejemplo: «' + ex.name + '» · Ctrl+Z para volver');
  } catch (e) {
    toast('No pude abrir el ejemplo (¿hay conexión?)');
  } finally { btn.classList.remove('loading'); }
}

export function closeModals() { for (const id of ['modal', 'aboutModal', 'keysModal', 'worldsModal']) $(id).classList.add('hidden'); }
export function toggleKeys() { $('keysModal').classList.toggle('hidden'); }

export function initDialogs() {
  buildTemplates(); buildExamples();
  $('bNew').onclick = () => {
    // Si el mapa actual tiene cambios sin guardar en archivo, avisar y ofrecer guardarlo antes de reemplazarlo
    $('newWarnName').textContent = '«' + (S.name || 'Mapa') + '»';
    $('newWarn').classList.toggle('hidden', !isUnsaved());
    $('modal').classList.remove('hidden');
  };
  $('newSaveFirst').onclick = () => { $('bSave').click(); $('newWarn').classList.add('hidden'); };
  $('modalClose').onclick = () => $('modal').classList.add('hidden');
  $('bAbout').onclick = () => $('aboutModal').classList.remove('hidden');
  $('aboutClose').onclick = () => $('aboutModal').classList.add('hidden');
  $('aboutModal').onclick = (e) => { if (e.target.id === 'aboutModal') $('aboutModal').classList.add('hidden'); };
  $('aboutKeys').onclick = () => { $('aboutModal').classList.add('hidden'); $('keysModal').classList.remove('hidden'); };
  $('keysClose').onclick = () => $('keysModal').classList.add('hidden');
  $('keysModal').onclick = (e) => { if (e.target.id === 'keysModal') $('keysModal').classList.add('hidden'); };
  for (const b of document.querySelectorAll('[data-new]')) {
    b.onclick = () => { $('modal').classList.add('hidden'); generate(b.dataset.new); toast('¡Mapa nuevo listo!'); };
  }
}
