import { describe, it, expect } from 'vitest';
import { clamp, rng, hash, noise, fbm, simplify, chaikin, resample, polyLength, distToPoly, hexRGB, rgba } from '../app/js/util.ts';
import { MW } from '../app/js/mw.ts';

describe('util', () => {
  it('clamp', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });
  it('rng es repetible con la misma semilla y da valores en [0,1)', () => {
    const a = rng(42), b = rng(42), c = rng(43);
    const xs = Array.from({ length: 100 }, a), ys = Array.from({ length: 100 }, b);
    expect(xs).toEqual(ys);
    expect(Array.from({ length: 100 }, c)).not.toEqual(xs);
    expect(xs.every((v) => v >= 0 && v < 1)).toBe(true);
  });
  it('hash, noise y fbm quedan en [0,1] y son repetibles', () => {
    for (let i = 0; i < 200; i++) {
      const x = i * 0.37, y = i * 0.91;
      for (const v of [hash(i, i * 3, 7), noise(x, y, 5), fbm(x, y, 5, 4)]) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
      expect(noise(x, y, 5)).toBe(noise(x, y, 5));
    }
  });
  it('noise con período se repite', () => {
    expect(noise(0.3, 0.6, 1, 8)).toBeCloseTo(noise(8.3, 8.6, 1, 8), 12);
  });
  it('simplify saca los puntos alineados y deja los extremos', () => {
    expect(simplify([0, 0, 1, 0, 2, 0, 3, 0, 4, 0], 0.1)).toEqual([0, 0, 4, 0]);
    expect(simplify([0, 0, 2, 5, 4, 0], 0.1)).toEqual([0, 0, 2, 5, 4, 0]);
  });
  it('chaikin conserva los extremos y suma puntos', () => {
    const p = chaikin([0, 0, 10, 10, 20, 0], 2);
    expect(p.slice(0, 2)).toEqual([0, 0]);
    expect(p.slice(-2)).toEqual([20, 0]);
    expect(p.length).toBeGreaterThan(6);
  });
  it('resample deja los puntos a paso constante', () => {
    const q = resample([0, 0, 100, 0], 10);
    for (let i = 2; i < q.length - 2; i += 2) expect(q[i] - q[i - 2]).toBeCloseTo(10, 9);
    expect(q.slice(-2)).toEqual([100, 0]);
  });
  it('polyLength y distToPoly', () => {
    expect(polyLength([0, 0, 3, 4, 3, 10])).toBe(11);
    expect(distToPoly([0, 0, 10, 0], 5, 3)).toBe(3);
    expect(distToPoly([0, 0, 10, 0], -4, 3)).toBe(5);
    expect(distToPoly([1, 1], 4, 5)).toBe(5);
  });
  it('colores', () => {
    expect(hexRGB('#ff8000')).toEqual([255, 128, 0]);
    expect(rgba('#000000', 0.5)).toBe('rgba(0,0,0,0.5)');
  });
  it('quedan colgadas en MW para los módulos .js', () => {
    expect(MW.clamp).toBe(clamp);
    expect(MW.chaikin).toBe(chaikin);
  });
});
