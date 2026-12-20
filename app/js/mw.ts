// MapWorld — espacio de nombres compartido. Cada módulo agrega lo suyo (MW.Terrain, MW.draw, …).
// También queda en globalThis.MW para la consola y el banco de pruebas local.
// Los módulos ya pasados a TypeScript exportan sus funciones con nombre (preferir eso en código nuevo)
// y además las cuelgan acá para los módulos .js que todavía usan MW.
import type * as Util from './util.ts';
import type * as Ter from './terrain.ts';

export interface MWSpace {
  // util.ts
  clamp: typeof Util.clamp;
  lerp: typeof Util.lerp;
  uid: typeof Util.uid;
  rng: typeof Util.rng;
  hash: typeof Util.hash;
  noise: typeof Util.noise;
  fbm: typeof Util.fbm;
  simplify: typeof Util.simplify;
  chaikin: typeof Util.chaikin;
  resample: typeof Util.resample;
  polyLength: typeof Util.polyLength;
  distToPoly: typeof Util.distToPoly;
  hexRGB: typeof Util.hexRGB;
  rgba: typeof Util.rgba;
  // terrain.ts
  CELL: typeof Ter.CELL;
  KINDS: typeof Ter.KINDS;
  KIND_INDEX: Record<string, number>; // los .js lo indexan con cualquier texto
  Terrain: typeof Ter.Terrain;
  // Lo demás (skins, dibujo, render, editor…) todavía no tiene tipos
  [key: string]: any;
}

export const MW = {} as MWSpace;
(globalThis as any).MW = MW;
