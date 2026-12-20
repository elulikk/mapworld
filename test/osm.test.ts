// Importación de OpenStreetMap: consulta y clasificación de etiquetas (la parte sin canvas).
import { describe, it, expect } from 'vitest';
import { buildQuery, polyClass, roadClass, roadClassTown, poiIcon, joinChains, TOWN_KM, type Chain } from '../app/js/osm.ts';
import { KINDS } from '../app/js/terrain.ts';

const B = { s: -41.2, w: -71.5, n: -41.1, e: -71.3 };

describe('buildQuery', () => {
  it('recuadro en el orden de Overpass (s, w, n, e) con 5 decimales', () => {
    expect(buildQuery(B, 100)).toContain('[bbox:-41.20000,-71.50000,-41.10000,-71.30000]');
  });
  it('más detalle cuanto más chica la zona', () => {
    const grande = buildQuery(B, 500), media = buildQuery(B, 30), chica = buildQuery(B, 7), pueblo = buildQuery(B, TOWN_KM - 1);
    expect(grande).not.toContain('highway');
    expect(media).toContain('secondary|tertiary');
    expect(media).not.toContain('residential');
    expect(chica).toContain('residential');
    expect(pueblo).toContain('way["building"];');
    expect(grande).not.toContain('building');
    for (const q of [grande, media, chica, pueblo]) expect(q).toMatch(/^\[out:json\].*;out geom qt;$/);
  });
});

describe('clasificación', () => {
  it('polígonos a biomas que existen', () => {
    const casos: [Record<string, string>, string | null][] = [
      [{ natural: 'water' }, 'water'], [{ waterway: 'riverbank' }, 'water'], [{ leisure: 'swimming_pool' }, 'water'],
      [{ landuse: 'forest' }, 'forest'], [{ natural: 'wood' }, 'forest'], [{ natural: 'glacier' }, 'snow'],
      [{ natural: 'wetland' }, 'swamp'], [{ natural: 'beach' }, 'desert'], [{ natural: 'scree' }, 'waste'],
      [{ landuse: 'farmland' }, 'grass'], [{ leisure: 'park' }, 'grass'], [{ building: 'yes' }, null],
    ];
    for (const [t, k] of casos) {
      expect(polyClass(t), JSON.stringify(t)).toBe(k);
      if (k) expect(KINDS).toContain(k);
    }
  });
  it('caminos en escala Mundo', () => {
    expect(roadClass('motorway')[0]).toBe('highway');
    expect(roadClass('primary')).toEqual(['road', 1.1]);
    expect(roadClass('path')[0]).toBe('trail');
    expect(roadClass('residential')).toEqual(['road', 0.55]);
  });
  it('calles en escala Pueblo: tierra, puentes y grosor acotado', () => {
    expect(roadClassTown({ highway: 'footway' }, 1)[0]).toBe('trail');
    expect(roadClassTown({ highway: 'residential', bridge: 'yes' }, 1)[0]).toBe('bridge');
    expect(roadClassTown({ highway: 'residential', bridge: 'no' }, 1)[0]).toBe('street');
    expect(roadClassTown({ highway: 'track' }, 1)[0]).toBe('dirt');
    expect(roadClassTown({ highway: 'residential', surface: 'gravel' }, 1)[0]).toBe('dirt');
    for (const mpp of [0.05, 1, 50]) {
      const w = roadClassTown({ highway: 'primary' }, mpp)[1];
      expect(w).toBeGreaterThanOrEqual(0.4);
      expect(w).toBeLessThanOrEqual(3);
    }
  });
  it('íconos de puntos de interés', () => {
    expect(poiIcon({ amenity: 'place_of_worship' })).toBe('church');
    expect(poiIcon({ shop: 'bakery' })).toBe('store');
    expect(poiIcon({ tourism: 'viewpoint' })).toBe('lookout');
    expect(poiIcon({ waterway: 'waterfall' })).toBe('waterfall');
    expect(poiIcon({ amenity: 'parking' })).toBeNull();
  });
});

describe('joinChains', () => {
  it('une tramos que comparten extremos, aunque vengan al revés', () => {
    const a: Chain = [[0, 0], [1, 0]], b: Chain = [[2, 0], [1, 0]], c: Chain = [[2, 0], [3, 1]];
    const out = joinChains([a, b, c]);
    expect(out).toHaveLength(1);
    expect(out[0]).toHaveLength(4);
    const xs = out[0].map((p) => p[0]).sort();
    expect(xs).toEqual([0, 1, 2, 3]);
  });
  it('con rings cierra un anillo y no sigue de largo', () => {
    const ring = joinChains([[[0, 0], [1, 0]], [[1, 0], [1, 1]], [[1, 1], [0, 0]], [[0, 0], [-1, -1]]], true);
    expect(ring[0][0]).toEqual(ring[0][ring[0].length - 1]);
    expect(ring).toHaveLength(2);
  });
  it('descarta tramos de un solo punto', () => {
    expect(joinChains([[[5, 5]]])).toEqual([]);
  });
});
