'use strict';
// MapWorld — panel de propiedades del objeto elegido (estilo Illustrator):
// tipo, texto/nombre, posición, tamaño, rotación, espejado, opacidad, color, capa, duplicar, bloquear y borrar.
(function (MW) {
  const D = MW.draw, A = MW.app, box = document.getElementById('props');
  const TYPE = { stamp: 'Relieve / árbol', place: 'Lugar', line: 'Línea', label: 'Texto', bldg: 'Edificio' };
  const KINDS = {
    stamp: Object.keys(D.STAMPS),
    place: Object.keys(D.PLACES).filter((k) => k !== 'compass'),
    line: ['river', 'creek', 'road', 'trail', 'highway', 'wall', 'border', 'cliff', 'street', 'dirt', 'fence', 'bridge'],
    label: ['title', 'region', 'place', 'water'],
    bldg: ['house', 'big', 'church'],
  };
  const SZ = { size: [8, 160, 1, 'Letra'], w: [0.2, 6, 0.05, 'Grosor'], s: [0.2, 5, 0.05, 'Tamaño'] };
  let cur = null, hist = false, NAMES = null;

  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#808080');
  const sizeKey = (o) => (o.t === 'label' ? 'size' : o.t === 'line' ? 'w' : o.t === 'bldg' ? null : 's');
  const pointLike = (o) => o.t === 'stamp' || o.t === 'place' || o.t === 'label';

  function center(o) {
    if (!o.pts) return [o.x, o.y];
    let x = 0, y = 0;
    const n = o.pts.length / 2;
    for (let i = 0; i < o.pts.length; i += 2) { x += o.pts[i]; y += o.pts[i + 1]; }
    return [x / n, y / n];
  }
  function shift(o, dx, dy) {
    if (o.pts) for (let i = 0; i < o.pts.length; i += 2) { o.pts[i] += dx; o.pts[i + 1] += dy; }
    else { o.x += dx; o.y += dy; }
  }
  function rotatePts(o, deg) {
    const c = center(o), a = (deg * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
    for (let i = 0; i < o.pts.length; i += 2) {
      const dx = o.pts[i] - c[0], dy = o.pts[i + 1] - c[1];
      o.pts[i] = Math.round((c[0] + dx * cs - dy * sn) * 10) / 10;
      o.pts[i + 1] = Math.round((c[1] + dx * sn + dy * cs) * 10) / 10;
    }
  }
  // color actual (del objeto o del estilo) para mostrar en el selector
  function curColor(o) {
    if (o.color) return o.color;
    const sk = MW.SKINS[A.skin()];
    if (o.t === 'label') return (sk.label[o.kind] || sk.label.place).color;
    if (o.t === 'bldg') return o.kind === 'church' ? sk.c.accent : o.kind === 'big' ? sk.c.roof2 : sk.c.roof;
    if (o.kind === 'river') return sk.river.fill;
    const L = sk.paths[o.kind] || (D.LINE_DEFAULT[o.kind] && D.LINE_DEFAULT[o.kind](sk));
    return L && L.length ? L[L.length - 1].color : sk.ink;
  }

  function get(o, f) {
    switch (f) {
      case 'x': return Math.round(center(o)[0]);
      case 'y': return Math.round(center(o)[1]);
      case 'rot': return Math.round((((o.t === 'label' ? o.angle : o.rot) || 0) * 180) / Math.PI);
      case 'alpha': return o.alpha == null ? 1 : o.alpha;
      case 'flip': return !!o.flip;
      case 'color': return hex(curColor(o));
      case 'text': return o.text || '';
      case 'name': return o.name || '';
      case 'kind': return o.kind;
      case 'fl': return o.fl || 1;
      default: return o[f] == null ? (f === 's' || f === 'w' ? 1 : 24) : Math.round(o[f] * 100) / 100;
    }
  }
  function set(o, f, v) {
    switch (f) {
      case 'x': { const c = center(o); shift(o, +v - c[0], 0); break; }
      case 'y': { const c = center(o); shift(o, 0, +v - c[1]); break; }
      case 'rot': { const r = (+v * Math.PI) / 180; if (o.t === 'label') o.angle = r; else if (r) o.rot = r; else delete o.rot; break; }
      case 'alpha': if (+v >= 1) delete o.alpha; else o.alpha = +v; break;
      case 'flip': if (v) o.flip = true; else delete o.flip; break;
      case 'color': o.color = v; break;
      case 'text': o.text = v; break;
      case 'name': if (v) o.name = v; else delete o.name; break;
      case 'kind': o.kind = v; break;
      case 'fl': { const n = MW.clamp(Math.round(+v) || 1, 1, 40); if (n > 1) o.fl = n; else delete o.fl; break; }
      default: if (!isNaN(+v) && +v > 0) o[f] = +v;
    }
  }

  const row = (label, html, two) => '<div class="pRow"><label>' + label + '</label><div class="' + (two ? 'two' : '') + '">' + html + '</div></div>';

  function build(o) {
    NAMES = NAMES || A.names();
    const nm = (k) => NAMES[k] || k, h = [];
    h.push('<div class="pHead"><b>' + TYPE[o.t] + '</b><span>' + esc(nm(o.kind)) + (o.lock ? ' 🔒' : '') + '</span></div>');
    if (o.kind !== 'compass') {
      h.push(row('Tipo', '<select data-f="kind">' + KINDS[o.t].map((k) => '<option value="' + k + '">' + esc(nm(k)) + '</option>').join('') + '</select>'));
    }
    if (o.t === 'label') h.push(row('Texto', '<input data-f="text" spellcheck="false">'));
    if (o.t === 'line') h.push(row('Nombre', '<input data-f="name" placeholder="(sin nombre)" spellcheck="false">'));
    h.push(row('X / Y', '<input type="number" data-f="x" step="1"><input type="number" data-f="y" step="1">', true));
    const sk = sizeKey(o);
    if (sk) {
      const r = SZ[sk], at = ' min="' + r[0] + '" max="' + r[1] + '" step="' + r[2] + '"';
      h.push(row(r[3], '<input type="range" data-f="' + sk + '"' + at + '><input type="number" data-f="' + sk + '"' + at + '>', true));
    }
    if (o.t === 'bldg') {
      h.push(row('Pisos', '<input type="range" data-f="fl" min="1" max="40" step="1"><input type="number" data-f="fl" min="1" max="40" step="1">', true));
      h.push(row('Capacidad', '<b id="pCap"></b>'));
    }
    if (pointLike(o)) h.push(row('Rotación', '<input type="range" data-f="rot" min="-180" max="180" step="1"><input type="number" data-f="rot" step="1">', true));
    else h.push(row('Rotar', '<button data-a="rotl">↺ 15°</button><button data-a="rotr">↻ 15°</button>', true));
    if (o.t === 'stamp' || o.t === 'place') h.push(row('Espejar', '<label class="chk"><input type="checkbox" data-f="flip"> horizontal</label>'));
    h.push(row('Opacidad', '<input type="range" data-f="alpha" min="0.05" max="1" step="0.05">', true));
    if (o.t === 'label' || o.t === 'line' || o.t === 'bldg') h.push(row('Color', '<input type="color" data-f="color"><button data-a="nocolor">Del estilo</button>', true));
    h.push(row('Capa', '<button data-a="front">⬆ Al frente</button><button data-a="back">⬇ Atrás</button>', true));
    h.push('<div class="pActs"><button data-a="dup" title="Ctrl+D">⧉ Duplicar</button><button data-a="lock">' + (o.lock ? '🔓 Soltar' : '🔒 Bloquear') +
      '</button><button data-a="del" class="danger" title="Supr">🗑 Borrar</button></div>');
    box.innerHTML = h.join('');

    for (const el of box.querySelectorAll('[data-f]')) {
      const f = el.dataset.f, ev = el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(ev, () => {
        if (!cur) return;
        if (!hist) { A.hist(); hist = true; }
        set(cur, f, el.type === 'checkbox' ? el.checked : el.value);
        A.dirty(cur.t === 'line' || cur.t === 'bldg' || f === 'kind', false);
        if (f === 'kind') { build(cur); }
        values(el);
        if (ev === 'change') done();
      });
      if (ev === 'input') el.addEventListener('change', done);
      el.addEventListener('keydown', (e) => e.stopPropagation());
    }
    for (const b of box.querySelectorAll('[data-a]')) b.onclick = () => action(b.dataset.a);
  }
  function done() { hist = false; A.dirty(false, true); }

  function values(except) {
    if (!cur) return;
    for (const el of box.querySelectorAll('[data-f]')) {
      if (el === except || el === document.activeElement && el.type !== 'range') continue;
      const v = get(cur, el.dataset.f);
      if (el.type === 'checkbox') el.checked = v; else if (String(el.value) !== String(v)) el.value = v;
    }
    const cap = document.getElementById('pCap');
    if (cap && cur.t === 'bldg') cap.textContent = '≈ ' + D.bldgPeople(cur, MW.state.mpp || 0.8) + ' personas';
  }

  function action(a) {
    const o = cur;
    if (!o) return;
    if (a === 'del') { A.hist(); A.remove(o); return; }
    if (a === 'dup') { duplicate(); return; }
    A.hist();
    const objs = A.objects();
    if (a === 'front') o.z = Math.max(0, ...objs.map((x) => x.z || 0)) + 1;
    else if (a === 'back') o.z = Math.min(0, ...objs.map((x) => x.z || 0)) - 1;
    else if (a === 'lock') { if (o.lock) delete o.lock; else o.lock = true; }
    else if (a === 'nocolor') delete o.color;
    else if (a === 'rotl' || a === 'rotr') rotatePts(o, a === 'rotl' ? -15 : 15);
    A.dirty(o.t === 'line' || o.t === 'bldg', true);
    build(o); values();
  }

  function duplicate() {
    const o = cur || A.sel();
    if (!o) return;
    A.hist();
    const c = JSON.parse(JSON.stringify(o, (k, v) => (k[0] === '_' ? undefined : v)));
    c.id = MW.uid(); delete c.lock;
    shift(c, 24, 24);
    A.objects().push(c);
    A.dirty(true, true);
    A.select(c);
    if (A.toast) A.toast('Objeto duplicado · Ctrl+Z para deshacer');
  }

  let nudgeHist = false;
  function nudge(dx, dy, fresh) {
    const o = cur || A.sel();
    if (!o || o.lock) return;
    if (fresh || !nudgeHist) { A.hist(); nudgeHist = true; }
    shift(o, dx, dy);
    A.dirty(o.t === 'line' || o.t === 'bldg', true);
    values();
  }

  function update() {
    const o = A.sel();
    if (!o || A.tool() !== 'select') { box.classList.add('hidden'); cur = null; return; }
    box.classList.remove('hidden');
    if (o !== cur) { cur = o; hist = false; nudgeHist = false; build(o); }
    values();
  }

  MW.props = { update: update, duplicate: duplicate, nudge: nudge };
})(window.MW);
