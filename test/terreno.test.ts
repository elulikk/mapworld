// Terreno: el recálculo incremental (solo alrededor del pincel) tiene que dar exactamente lo mismo
// que recalcular todo desde cero. Terrain.build usa Path2D, que en Node no existe: va un stub.
import { describe, it, expect, beforeAll } from 'vitest';
import { Terrain, KIND_INDEX, KINDS } from '../app/js/terrain.ts';
import { rng } from '../app/js/util.ts';

beforeAll(() => {
  (globalThis as any).Path2D ??= class { moveTo() {} quadraticCurveTo() {} closePath() {} };
});

// Construye un terreno nuevo con la misma grilla y lo calcula entero
function fresh(t: Terrain): Terrain {
  const f = new Terrain(t.w, t.h, 0);
  f.setGrid(t.grid.slice());
  f.build();
  return f;
}

function expectSame(a: Terrain, b: Terrain) {
  for (let k = 1; k < KINDS.length; k++) {
    // campo: solo importa si el bioma existe (si no, el incremental puede guardar uno viejo sin usar)
    if (b.bbox[k]) expect(a.field[k], 'campo ' + KINDS[k]).toEqual(b.field[k]);
    expect(a.bbox[k], 'recuadro ' + KINDS[k]).toEqual(b.bbox[k]);
    expect(a.loops[k], 'contorno ' + KINDS[k]).toEqual(b.loops[k]);
  }
}

describe('terreno incremental', () => {
  it('pintar con pincel da lo mismo que recalcular entero', () => {
    const t = new Terrain(480, 360, KIND_INDEX.water);
    const r = rng(42);
    t.build();
    for (let n = 0; n < 40; n++) {
      // varias pinceladas entre builds, algunas pegadas al borde del mapa
      const strokes = 1 + ((r() * 3) | 0);
      for (let s = 0; s < strokes; s++) {
        const x = r() * 520 - 20, y = r() * 400 - 20, rad = 6 + r() * 40;
        t.paint(x, y, rad, 1 + ((r() * (KINDS.length - 1)) | 0));
      }
      t.build();
      expectSame(t, fresh(t));
    }
  });

  it('build sin cambios no hace nada', () => {
    const t = new Terrain(200, 200, 1);
    expect(t.build()).toBe(true);
    expect(t.build()).toBe(false);
    expect(t.paint(100, 100, 20, 1)).toBe(false);
    expect(t.build()).toBe(false);
  });

  it('el bioma de fondo (0) no tiene contorno', () => {
    const t = new Terrain(200, 200, 0);
    t.paint(100, 100, 40, KIND_INDEX.forest);
    t.build();
    expect(t.paths[0]).toBeNull();
    expect(t.paths[KIND_INDEX.forest]).not.toBeNull();
    expect(t.loops[KIND_INDEX.forest]!.length).toBeGreaterThan(0);
  });

  it('localPath sin lazos devuelve el contorno entero', () => {
    const t = new Terrain(200, 200, 1);
    expect(t.localPath(KIND_INDEX.forest, [0, 0, 10, 10])).toBe(t.paths[KIND_INDEX.forest]);
  });
});

describe('codificación del terreno', () => {
  it('ida y vuelta con tiradas largas (más de 255 celdas iguales)', () => {
    const t = new Terrain(1600, 40, 2);
    t.paint(800, 20, 15, KIND_INDEX.snow);
    expect(Terrain.decode(t.encode(), t.grid.length)).toEqual(t.grid);
  });
  it('un bioma desconocido se lee como fondo', () => {
    const g = Terrain.decode(btoa(String.fromCharCode(3, 99, 2, 5)), 5);
    expect(Array.from(g)).toEqual([0, 0, 0, 5, 5]);
  });
});
