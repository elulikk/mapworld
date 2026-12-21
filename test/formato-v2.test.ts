// Formato de mundo v2: migración desde v1, validación, y abrir/guardar sin perder mapas ni capas.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { migrate, openMap, saveMap, currentMap, newWorld, newMap, FormatError, FORMAT_VERSION, type WorldFile, type MapObject } from '../app/js/format.ts';
import { Terrain } from '../app/js/terrain.ts';

const dir = new URL('../app/public/examples/', import.meta.url);
const ejemplos = readdirSync(dir).filter((f) => f.endsWith('.mapworld.json'));
const leer = (f: string) => JSON.parse(readFileSync(new URL(f, dir), 'utf-8'));

// Guarda sin cambios lo que se abrió
const reguardar = (w: WorldFile) => {
  const { doc, map, terrain, objects } = openMap(w);
  return saveMap(doc, { name: map.name, skin: map.skin, scale: map.scale, mpp: map.mpp, terrain, objects });
};

describe('migración desde v1', () => {
  for (const f of ejemplos) {
    it(f, () => {
      const v1 = leer(f), w = migrate(v1);
      expect(w.v).toBe(FORMAT_VERSION);
      expect(w.maps).toHaveLength(1);
      const m = w.maps[0];
      expect(w.current).toBe(m.id);
      expect(w.name).toBe(v1.name);
      expect([m.name, m.w, m.h, m.skin, m.scale, m.terrain]).toEqual([v1.name, v1.w, v1.h, v1.skin, v1.scale, v1.terrain]);
      expect(m.mpp).toBe(v1.mpp || null);
      // una sola capa con todos los objetos, en el mismo orden (el dibujo no cambia)
      expect(m.layers).toHaveLength(1);
      expect(m.layers[0]).toMatchObject({ name: 'Principal', visible: true, locked: false });
      expect(m.layers[0].objects).toEqual(v1.objects);
      // abrir y guardar sin cambios da lo mismo, y migrar un v2 no lo cambia
      expect(reguardar(w)).toEqual(w);
      expect(migrate(JSON.parse(JSON.stringify(w)))).toEqual(w);
    });
  }
  it('sin número de versión se lee como v1', () => {
    const v1 = leer(ejemplos[0]);
    delete v1.v;
    expect(migrate(v1).maps[0].layers[0].objects).toHaveLength(v1.objects.length);
  });
});

describe('validación', () => {
  const base = () => leer(ejemplos[0]);
  it('rechaza lo que no es de MapWorld', () => {
    for (const d of [null, 3, 'hola', [], {}, { app: 'Otra' }]) expect(() => migrate(d)).toThrow(FormatError);
  });
  it('rechaza versiones más nuevas con un mensaje claro', () => {
    expect(() => migrate({ ...base(), v: FORMAT_VERSION + 1 })).toThrow(/versión más nueva/);
  });
  it('rechaza un mundo sin mapas o un mapa sin terreno', () => {
    expect(() => migrate({ app: 'MapWorld', v: 2, maps: [] })).toThrow(FormatError);
    expect(() => migrate({ app: 'MapWorld', v: 2, maps: [{ name: 'x' }] })).toThrow(/mapa 1/);
    expect(() => migrate({ ...base(), terrain: undefined })).toThrow(FormatError);
  });
  it('descarta objetos rotos y arregla ids faltantes o repetidos', () => {
    const d = { ...base(), objects: [{ id: 'a', t: 'stamp', kind: 'tree', x: 1, y: 2 }, { id: 'a', t: 'place', x: 3, y: 4 }, { t: 'label', x: 0, y: 0 }, { t: 'ovni' }, null, 'x'] };
    const objs = migrate(d).maps[0].layers[0].objects;
    expect(objs.map((o) => o.t)).toEqual(['stamp', 'place', 'label']);
    expect(objs[0].id).toBe('a');
    expect(new Set(objs.map((o) => o.id)).size).toBe(3);
    expect(objs.every((o) => typeof o.id === 'string' && o.id)).toBe(true);
  });
  it('completa valores que faltan', () => {
    const w = migrate({ app: 'MapWorld', v: 2, maps: [{ terrain: '' }] });
    expect(w.maps[0]).toMatchObject({ w: 2400, h: 1600, skin: 'pergamino', scale: 'world', mpp: null });
    expect(w.maps[0].layers).toHaveLength(1);
    expect(w.current).toBe(w.maps[0].id);
  });
});

describe('abrir y guardar', () => {
  const obj = (id: string, x: number): MapObject => ({ id, t: 'stamp', kind: 'tree', x, y: 0 });
  function mundo(): WorldFile {
    const a = newMap({ name: 'Continente', w: 2400, h: 1600, skin: 'pergamino', terrain: 'AAA=' });
    const b = newMap({ name: 'Capital', w: 2400, h: 1600, skin: 'moderno', scale: 'town', terrain: 'BBB=' });
    b.layers[0].objects = [obj('b1', 1)];
    a.layers[0].objects = [obj('a1', 1), obj('a2', 2)];
    a.layers.push({ id: 'notas', name: 'Notas', visible: false, locked: true, objects: [obj('n1', 9)] });
    const w = newWorld(a);
    w.name = 'Eldmar';
    w.maps.push(b);
    return migrate(JSON.parse(JSON.stringify(w)));
  }

  it('openMap da los objetos del mapa abierto en orden de capas, con su capa', () => {
    const { objects, map, doc, terrain } = openMap(mundo());
    expect(terrain).toBe('AAA=');
    expect(objects.map((o) => o.id)).toEqual(['a1', 'a2', 'n1']);
    expect(objects[2].layer).toBe('notas');
    expect(map.terrain).toBe('');
    expect(currentMap(doc).layers.every((l) => !l.objects.length)).toBe(true);
  });

  it('guardar conserva los otros mapas, las capas y sus propiedades', () => {
    const w = mundo(), { doc, objects } = openMap(w);
    const docAntes = JSON.stringify(doc);
    objects[0].x = 50;                               // mover uno
    objects.splice(1, 1);                            // borrar otro
    objects.push({ id: 'nuevo', t: 'place', kind: 'castle', x: 5, y: 5, _w: 10 }); // nuevo: sin capa, con caché
    const out = saveMap(doc, { name: 'Continente 2', skin: 'oscuro', scale: 'world', mpp: null, terrain: 'CCC=', objects });
    expect(JSON.stringify(doc)).toBe(docAntes); // no modifica doc
    expect(out.maps[1]).toEqual(w.maps[1]);
    const m = currentMap(out);
    expect([m.name, m.skin, m.terrain]).toEqual(['Continente 2', 'oscuro', 'CCC=']);
    expect(m.layers.map((l) => [l.id, l.objects.map((o) => o.id)])).toEqual([[w.maps[0].layers[0].id, ['a1']], ['notas', ['n1', 'nuevo']]]);
    expect(m.layers[1]).toMatchObject({ visible: false, locked: true });
    expect(m.layers[0].objects[0].x).toBe(50);
    const todos = m.layers.flatMap((l) => l.objects);
    expect(todos.some((o) => 'layer' in o || '_w' in o)).toBe(false);
    expect(out.name).toBe('Eldmar'); // con varios mapas el mundo conserva su nombre
  });

  it('un objeto con una capa que no existe va a la última', () => {
    const { doc, objects } = openMap(mundo());
    objects[0].layer = 'borrada';
    const out = saveMap(doc, { name: 'C', skin: 'pergamino', scale: 'world', mpp: null, terrain: '', objects });
    expect(currentMap(out).layers[1].objects.map((o) => o.id)).toContain('a1');
  });

  it('con un solo mapa, el mundo toma el nombre del mapa', () => {
    const w = newWorld(newMap({ name: 'A', w: 10, h: 10, skin: 'pergamino' }));
    const { doc } = openMap(w);
    expect(saveMap(doc, { name: 'B', skin: 'pergamino', scale: 'world', mpp: null, terrain: '', objects: [] }).name).toBe('B');
  });

  it('el terreno guardado se puede volver a leer', () => {
    const T = new Terrain(400, 300, 1);
    T.paint(200, 150, 40, 3);
    const { doc } = openMap(newWorld(newMap({ name: 'T', w: 400, h: 300, skin: 'pergamino' })));
    const out = migrate(JSON.parse(JSON.stringify(saveMap(doc, { name: 'T', skin: 'pergamino', scale: 'world', mpp: null, terrain: T.encode(), objects: [] }))));
    expect(Terrain.decode(currentMap(out).terrain, T.grid.length)).toEqual(T.grid);
  });
});
