// Historial de deshacer / rehacer: cada tipo de cambio tiene que volver exactamente al estado anterior
// (objetos y su orden, grilla, mundo, nombre, estilo, escala y mpp) y rehacerse igual.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { History, diffGrid, patchGrid, ser, type MapState, type Change } from '../app/js/history.ts';
import { Terrain, KIND_INDEX } from '../app/js/terrain.ts';
import { migrate, openMap, newWorld, newMap, type MapObject } from '../app/js/format.ts';
// @ts-ignore: módulo .js sin tipos
import { townData, templateObjects } from '../app/js/editor/generate.js';
import { MW } from '../app/js/mw.ts';

const W = 2400, H = 1600;

// El mapa abierto, como MW.state: se modifica en el lugar, igual que en el editor
function abrir(example = 'skye') {
  const T = new Terrain(W, H, 1);
  const { doc, map, terrain, objects } = openMap(migrate(JSON.parse(
    readFileSync(new URL(`../app/public/examples/${example}.mapworld.json`, import.meta.url), 'utf-8'))));
  T.setGrid(Terrain.decode(terrain, T.grid.length));
  const st: MapState = { objects, grid: T.grid, doc, name: map.name, skin: map.skin, scale: map.scale, mpp: map.mpp ?? null };
  return { T, st, h: new History(T.gw) };
}
type Mapa = ReturnType<typeof abrir>;
const foto = ({ st }: Mapa) => ({ objects: st.objects.map(ser), grid: Buffer.from(st.grid).toString('base64'),
  doc: st.doc, name: st.name, skin: st.skin, scale: st.scale, mpp: st.mpp });
function poner(m: Mapa, c: Change | null) {
  expect(c).not.toBeNull();
  Object.assign(m.st, c!.meta, { objects: c!.objects });
  if (c!.grid) { m.T.setGrid(c!.grid); m.st.grid = m.T.grid; }
}
const deshacer = (m: Mapa) => poner(m, m.h.undo(m.st));
const rehacer = (m: Mapa) => poner(m, m.h.redo(m.st));
const paso = (m: Mapa, editar: () => void) => { m.h.push(m.st); editar(); };

/** Hace la edición y comprueba deshacer y rehacer, dos veces. */
function idaYVuelta(m: Mapa, editar: () => void) {
  const antes = foto(m);
  paso(m, editar);
  const despues = foto(m);
  for (let n = 0; n < 2; n++) {
    deshacer(m); expect(foto(m)).toEqual(antes);
    rehacer(m); expect(foto(m)).toEqual(despues);
  }
}
const nuevo = (id: string): MapObject => ({ id, t: 'stamp', kind: 'tree', x: 10, y: 20, s: 1, seed: 3 });
const pintar = (m: Mapa, x: number, y: number, kind: keyof typeof KIND_INDEX) => m.T.paint(x, y, 60, KIND_INDEX[kind]);

describe('cada tipo de cambio', () => {
  const casos: [string, (m: Mapa) => void][] = [
    ['agregar al final', (m) => { m.st.objects.push(nuevo('a'), nuevo('b')); }],
    ['agregar en el medio', (m) => { m.st.objects.splice(3, 0, nuevo('a')); }],
    ['borrar uno', (m) => { m.st.objects.splice(5, 1); }],
    ['borrar varios (lista nueva)', (m) => { m.st.objects = m.st.objects.filter((_, i) => i % 3 !== 0); }],
    ['vaciar', (m) => { m.st.objects = []; }],
    ['modificar en el lugar', (m) => { const o = m.st.objects[2] as any; o.x = 123; o.color = '#ff0000'; o.lock = true; }],
    ['mover un trazo', (m) => { const o = m.st.objects.find((o) => o.pts)!; for (let i = 0; i < o.pts!.length; i++) o.pts![i] += 5; }],
    ['quitar una propiedad', (m) => { delete (m.st.objects[0] as any).seed; }],
    ['cambiar el orden', (m) => { m.st.objects.push(m.st.objects.shift()!); m.st.objects.reverse(); }],
    ['agregar, borrar y modificar juntos', (m) => {
      m.st.objects.splice(1, 4); m.st.objects.splice(7, 0, nuevo('a')); (m.st.objects[9] as any).x = 1; m.st.objects.push(nuevo('b'));
    }],
    ['pincelada de terreno', (m) => { for (let x = 300; x < 900; x += 20) pintar(m, x, 500, 'forest'); }],
    ['pincelada de agua que se lleva objetos', (m) => { pintar(m, 1200, 800, 'water'); m.st.objects.splice(0, 2); }],
    ['pintar en las esquinas', (m) => { pintar(m, 0, 0, 'snow'); pintar(m, W - 1, H - 1, 'waste'); }],
    ['nombre', (m) => { m.st.name = 'Otro'; }],
    ['estilo', (m) => { m.st.skin = 'cyberpunk'; }],
    ['escala', (m) => { m.st.scale = 'town'; }],
    ['mpp', (m) => { m.st.mpp = 2.5; }],
    ['reemplazar el mundo (mapa nuevo)', (m) => {
      const t = townData(m.T);
      m.T.setGrid(t.g); m.st.grid = m.T.grid; m.st.objects = t.objects as MapObject[];
      Object.assign(m.st, { name: t.name, scale: 'town', mpp: 0.5, doc: newWorld(newMap({ name: t.name, w: W, h: H, skin: m.st.skin })) });
    }],
    ['plantilla', (m) => { m.st.objects = templateObjects(m.T, MW.TEMPLATES[0]) as MapObject[]; m.st.grid = m.T.grid; }],
    ['abrir otro mundo', (m) => { const o = abrir('toscana'); m.T.setGrid(o.st.grid.slice()); Object.assign(m.st, o.st, { grid: m.T.grid }); }],
  ];
  for (const [nombre, editar] of casos) {
    it(nombre, () => { const m = abrir(); idaYVuelta(m, () => editar(m)); });
  }
});

describe('pasos', () => {
  it('varios pasos seguidos: se deshacen y rehacen todos en orden', () => {
    const m = abrir(), fotos = [foto(m)];
    paso(m, () => m.st.objects.push(nuevo('a'))); fotos.push(foto(m));
    paso(m, () => pintar(m, 600, 600, 'desert')); fotos.push(foto(m));
    paso(m, () => { m.st.objects.splice(0, 3); }); fotos.push(foto(m));
    paso(m, () => { (m.st.objects[0] as any).x += 7; }); fotos.push(foto(m));
    expect(m.h.undoCount).toBe(4);
    for (let i = 3; i >= 0; i--) { deshacer(m); expect(foto(m)).toEqual(fotos[i]); }
    expect(m.h.undo(m.st)).toBeNull();
    expect(m.h.redoCount).toBe(4);
    for (let i = 1; i <= 4; i++) { rehacer(m); expect(foto(m)).toEqual(fotos[i]); }
    expect(m.h.redo(m.st)).toBeNull();
  });

  it('un gesto entero es un paso, y lo que se cambia después sin abrir otro va con él', () => {
    const m = abrir(), antes = foto(m);
    paso(m, () => { for (let x = 100; x < 500; x += 10) pintar(m, x, 300, 'forest'); });
    m.st.name = 'Renombrado'; // escribir el nombre no abre un paso (igual que antes)
    deshacer(m);
    expect(foto(m)).toEqual(antes);
  });

  it('cambiar nombre o estilo después de deshacer no se pisa al seguir deshaciendo', () => {
    const m = abrir();
    paso(m, () => m.st.objects.push(nuevo('a')));
    paso(m, () => m.st.objects.push(nuevo('b')));
    deshacer(m);
    m.st.skin = 'oeste';
    deshacer(m);
    expect(m.st.skin).toBe('oeste');
  });

  it('una edición nueva borra lo que había para rehacer', () => {
    const m = abrir();
    paso(m, () => m.st.objects.push(nuevo('a')));
    deshacer(m);
    paso(m, () => m.st.objects.push(nuevo('b')));
    expect(m.h.redoCount).toBe(0);
  });

  it('tope de pasos', () => {
    const m = abrir(), h = new History(m.T.gw, 60);
    const n = m.st.objects.length;
    for (let i = 0; i < 70; i++) { h.push(m.st); m.st.objects.push(nuevo('n' + i)); }
    expect(h.undoCount).toBe(60);
    let c, k = 0;
    while ((c = h.undo(m.st))) { poner(m, c); k++; }
    expect(k).toBe(60);
    expect(m.st.objects.length).toBe(n + 10);
  });

  it('cancel: el paso de algo que falló no cuenta', () => {
    const m = abrir(), antes = foto(m);
    paso(m, () => m.st.objects.push(nuevo('a')));
    m.h.push(m.st); m.h.cancel();
    expect(m.h.undoCount).toBe(1);
    deshacer(m); expect(foto(m)).toEqual(antes);
  });

  it('rollback: deshace lo del primer dedo sin dejarlo para rehacer, también con el historial lleno', () => {
    const m = abrir(), h = new History(m.T.gw, 3);
    for (let i = 0; i < 3; i++) { h.push(m.st); m.st.objects.push(nuevo('n' + i)); }
    const antes = foto(m), mark = h.mark;
    h.push(m.st); pintar(m, 500, 500, 'water'); m.st.objects.push(nuevo('x'));
    for (const c of h.rollback(m.st, mark)) poner(m, c);
    expect(foto(m)).toEqual(antes);
    expect(h.redoCount).toBe(0);
    expect(h.rollback(m.st, h.mark)).toEqual([]);
  });

  it('las cachés de dibujo (_) no cuentan como cambio ni se guardan', () => {
    const m = abrir();
    paso(m, () => { (m.st.objects[0] as any)._w = 99; (m.st.objects[1] as any).x = 5; });
    const c = m.h.undo(m.st)!;
    expect((c.objects[0] as any)._w).toBe(99); // el que no cambió sigue siendo el mismo objeto
    expect(c.objects[1]).not.toBe(m.st.objects[1]);
  });

  it('el terreno guarda solo el recuadro tocado', () => {
    const m = abrir(), a = m.st.grid.slice();
    pintar(m, 600, 600, 'snow');
    const d = diffGrid(a, m.st.grid, m.T.gw)!;
    expect(d.w).toBeLessThanOrEqual(40);
    expect(d.h).toBeLessThanOrEqual(40);
    expect(patchGrid(m.st.grid, d, m.T.gw)).toEqual(a);
    expect(diffGrid(a, a, m.T.gw)).toBeNull();
  });
});
