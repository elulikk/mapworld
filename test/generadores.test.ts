// Generadores de mapas nuevos (continente, archipiélago, pueblo, plantillas): datos válidos,
// reproducibles con la misma semilla, y sin mirar el mapa que estaba abierto.
import { describe, it, expect } from 'vitest';
import { MW } from '../app/js/mw.ts';
import { Terrain, KINDS, KIND_INDEX } from '../app/js/terrain.ts';
import { buildWorld, townData, templateObjects } from '../app/js/editor/generate.js';

const W = 2400, H = 1600;
const TYPES = new Set(['line', 'stamp', 'place', 'label', 'bldg']);
// Los ids salen de Math.random: se sacan para comparar
const sinIds = (objs: any[]) => JSON.parse(JSON.stringify(objs, (k, v) => (k === 'id' ? undefined : v)));

function objetosValidos(objs: any[]) {
  for (const o of objs) {
    expect(TYPES.has(o.t), 'tipo ' + o.t).toBe(true);
    expect(typeof o.id).toBe('string');
    if (o.t === 'line' || o.t === 'bldg') {
      expect(o.pts.length % 2).toBe(0);
      expect(o.pts.every(Number.isFinite)).toBe(true);
    } else {
      expect(Number.isFinite(o.x) && Number.isFinite(o.y), o.t + ' ' + o.kind).toBe(true);
    }
  }
}
const grillaValida = (g: Uint8Array, t: Terrain) => {
  expect(g.length).toBe(t.grid.length);
  expect(g.every((v) => v < KINDS.length)).toBe(true);
};

describe('buildWorld', () => {
  const T = new Terrain(W, H, 1);
  it('mar y tierra llenan la grilla', () => {
    expect(buildWorld(T, 'sea', null, 1).g.every((v: number) => v === KIND_INDEX.water)).toBe(true);
    expect(buildWorld(T, 'land', null, 1).g.every((v: number) => v === 0)).toBe(true);
  });
  for (const type of ['continent', 'archi']) {
    it(type + ': tiene tierra y agua, y la misma semilla da el mismo mundo', () => {
      const a = buildWorld(T, type, null, 1234), b = buildWorld(T, type, null, 1234);
      grillaValida(a.g, T);
      const agua = a.g.filter((v: number) => v === KIND_INDEX.water).length / a.g.length;
      expect(agua).toBeGreaterThan(0.2);
      expect(agua).toBeLessThan(0.95);
      expect(a.g).toEqual(b.g);
      objetosValidos(a.objs);
      expect(sinIds(a.objs)).toEqual(sinIds(b.objs));
    });
  }
});

describe('townData', () => {
  it('arma un pueblo válido y reproducible', () => {
    const T = new Terrain(W, H, 0);
    const a = townData(T, 99), b = townData(T, 99);
    grillaValida(a.g, T);
    objetosValidos(a.objects);
    expect(a.name).toMatch(/^Villa /);
    expect(a.objects.some((o: any) => o.t === 'bldg')).toBe(true);
    expect(a.objects.some((o: any) => o.t === 'line' && o.kind === 'creek')).toBe(true);
    expect(a.g).toEqual(b.g);
    expect(sinIds(a.objects)).toEqual(sinIds(b.objects));
  });
  it('no depende del mapa que estaba abierto', () => {
    // antes miraba los biomas del mapa anterior para ubicar casas, camping y árboles
    const a = townData(new Terrain(W, H, KIND_INDEX.water), 7), b = townData(new Terrain(W, H, KIND_INDEX.forest), 7);
    expect(sinIds(a.objects)).toEqual(sinIds(b.objects));
  });
});

describe('plantillas', () => {
  for (const tpl of MW.TEMPLATES) {
    it(tpl.id + ': pone el terreno y ubica los lugares con nombre', () => {
      const T = new Terrain(W, H, 1);
      const objs = templateObjects(T, tpl, 4321);
      objetosValidos(objs);
      expect(T.grid.some((v) => v !== KIND_INDEX.water)).toBe(true); // el terreno quedó puesto
      const textos = objs.filter((o: any) => o.t === 'label').map((o: any) => o.text);
      expect(textos.some((t: string) => tpl.names.includes(t))).toBe(true);
      const T2 = new Terrain(W, H, 1);
      expect(sinIds(templateObjects(T2, tpl, 4321))).toEqual(sinIds(objs));
    });
  }
});
