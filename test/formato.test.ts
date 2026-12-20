// Los mapas de ejemplo publicados tienen que abrir: formato v1, terreno que se decodifica y objetos válidos.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { MW } from '../app/js/mw.ts';
import '../app/js/terrain.ts';
import '../app/js/templates.js';

const dir = new URL('../app/public/examples/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.mapworld.json'));
const TYPES = new Set(['line', 'stamp', 'place', 'label', 'bldg']);

describe('mapas de ejemplo', () => {
  it('hay ejemplos', () => expect(files.length).toBeGreaterThan(0));
  for (const f of files) {
    it(f, () => {
      const d = JSON.parse(readFileSync(new URL(f, dir), 'utf-8'));
      expect(d.app).toBe('MapWorld');
      const T = new MW.Terrain(d.w, d.h, 0);
      const g = MW.Terrain.decode(d.terrain, T.grid.length);
      expect(g.length).toBe(T.grid.length);
      expect(g.every((v: number) => v < MW.KINDS.length)).toBe(true);
      // codificar y decodificar da la misma grilla
      T.setGrid(g);
      expect(MW.Terrain.decode(T.encode(), g.length)).toEqual(g);
      for (const o of d.objects) expect(TYPES.has(o.t)).toBe(true);
    });
  }
});

describe('terreno', () => {
  it('pintar cambia la grilla una vez y kindAt lo ve', () => {
    const T = new MW.Terrain(400, 300, 1);
    expect(T.kindAt(200, 150)).toBe(1);
    expect(T.paint(200, 150, 30, MW.KIND_INDEX.forest)).toBe(true);
    expect(T.kindAt(200, 150)).toBe(MW.KIND_INDEX.forest);
    expect(T.paint(200, 150, 30, MW.KIND_INDEX.forest)).toBe(false);
  });
});

describe('plantillas', () => {
  it('usan biomas que existen', () => {
    for (const t of MW.TEMPLATES) for (const e of t.scatter || []) for (const k of e.on) expect(MW.KIND_INDEX[k]).toBeTypeOf('number');
  });
  it('tienen nombre, ícono y lugares', () => {
    for (const t of MW.TEMPLATES) { expect(t.name).toBeTruthy(); expect(t.ico).toBeTruthy(); expect(t.places.length).toBeGreaterThan(0); }
  });
});
