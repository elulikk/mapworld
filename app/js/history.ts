// MapWorld — historial de deshacer / rehacer: cada paso guarda lo que cambió, no una copia del mapa.
// No depende del editor ni del DOM (corre en Node); editor/history.js lo conecta con el mapa abierto.
//
// Las ediciones no se describen a mano: muchas arrastran efectos (el agua se lleva árboles, una calle
// limpia lo que pisa y arma puentes), así que el comando sale de comparar el mapa antes y después.
// push() abre un paso antes de editar; se cierra solo cuando se abre el siguiente o al deshacer, así
// entra todo el gesto (una pincelada o un arrastre entero es un paso). En memoria quedan los cambios de
// cada paso y una sola copia del mapa (head): la base contra la que se compara el paso abierto.
import type { MapObject, Scale, WorldFile } from './format.ts';

/** Lo que el historial mira del mapa abierto (MW.state sirve, con `grid: terrain.grid`). */
export interface MapState {
  objects: MapObject[];
  grid: Uint8Array;
  /** Mundo del mapa: no se modifica en el lugar, se reemplaza (alcanza con guardar la referencia). */
  doc: WorldFile;
  name: string;
  skin: string;
  scale: Scale;
  mpp: number | null;
}
const META = ['doc', 'name', 'skin', 'scale', 'mpp'] as const;
export type Meta = Pick<MapState, (typeof META)[number]>;

/** Objeto y su JSON al momento de mirarlo (el objeto se puede modificar después; el texto no). */
interface Item { o: MapObject; s: string }
interface Capture extends Meta { items: Item[]; grid: Uint8Array }

/** Posición en la lista y JSON del objeto. */
type Entry = [number, string];
/** Recuadro de la grilla que cambió, con el XOR de antes y después comprimido (pares cantidad, valor). */
export interface GridDiff { x: number; y: number; w: number; h: number; rle: Uint8Array }
/** Un paso del historial: cómo pasar del estado de antes al de después (y al revés). */
export interface Command {
  /** Objetos que estaban antes y ya no (posición de antes). */
  removed: Entry[];
  /** Objetos nuevos (posición de después). */
  added: Entry[];
  /** Objetos modificados: posición antes y después, JSON antes y después. */
  changed: [number, number, string, string][];
  grid: GridDiff | null;
  /** Solo lo que cambió: [antes, después]. */
  meta: { [K in keyof Meta]?: [Meta[K], Meta[K]] };
}

/** Lo que hay que poner en el mapa al deshacer o rehacer. */
export interface Change {
  objects: MapObject[];
  /** Grilla nueva (una copia propia), o null si el terreno no cambia. */
  grid: Uint8Array | null;
  meta: Partial<Meta>;
}

// Los campos que empiezan con _ son cachés de dibujo: no se guardan
export const ser = (v: unknown): string => JSON.stringify(v, (k, x) => (k[0] === '_' ? undefined : x));

function capture(st: MapState, prev: Capture | null): Capture {
  const old = new Map<MapObject, string>();
  if (prev) for (const it of prev.items) old.set(it.o, it.s);
  const items = st.objects.map((o) => {
    const s = ser(o), was = old.get(o);
    return { o, s: was === s ? was : s }; // el mismo texto una sola vez en memoria
  });
  return { items, grid: st.grid.slice(), doc: st.doc, name: st.name, skin: st.skin, scale: st.scale, mpp: st.mpp };
}

export function diffGrid(a: Uint8Array, b: Uint8Array, gw: number): GridDiff | null {
  let x0 = gw, x1 = -1, y0 = -1, y1 = -1;
  for (let p = 0; p < a.length; p++) {
    if (a[p] === b[p]) continue;
    const x = p % gw, y = (p / gw) | 0;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y0 < 0) y0 = y;
    y1 = y;
  }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, out: number[] = [];
  let n = 0, v = -1;
  for (let y = y0; y <= y1; y++) {
    for (let p = y * gw + x0, end = p + w; p < end; p++) {
      const d = a[p] ^ b[p];
      if (d === v && n < 255) { n++; continue; }
      if (n) out.push(n, v);
      v = d; n = 1;
    }
  }
  out.push(n, v);
  return { x: x0, y: y0, w, h, rle: Uint8Array.from(out) };
}

/** Aplica la diferencia sobre una copia de la grilla (el XOR sirve igual para deshacer y rehacer). */
export function patchGrid(g: Uint8Array, d: GridDiff, gw: number): Uint8Array {
  const out = g.slice();
  let c = 0;
  for (let i = 0; i < d.rle.length; i += 2) {
    for (let n = 0; n < d.rle[i]; n++, c++) out[(d.y + ((c / d.w) | 0)) * gw + d.x + (c % d.w)] ^= d.rle[i + 1];
  }
  return out;
}

function diff(a: Capture, b: Capture, gw: number): Command {
  const cmd: Command = { removed: [], added: [], changed: [], grid: diffGrid(a.grid, b.grid, gw), meta: {} };
  const at = new Map<MapObject, number>();
  a.items.forEach((it, i) => at.set(it.o, i));
  const kept = new Uint8Array(a.items.length);
  let last = -1;
  b.items.forEach((it, j) => {
    const i = at.get(it.o);
    // los que siguen tienen que conservar el orden; uno que cambió de lugar cuenta como quitado y agregado
    if (i === undefined || i <= last) { cmd.added.push([j, it.s]); return; }
    last = i; kept[i] = 1;
    if (a.items[i].s !== it.s) cmd.changed.push([i, j, a.items[i].s, it.s]);
  });
  a.items.forEach((it, i) => { if (!kept[i]) cmd.removed.push([i, it.s]); });
  for (const k of META) if (a[k] !== b[k]) (cmd.meta as any)[k] = [a[k], b[k]];
  return cmd;
}

/** Aplica el comando hacia atrás (deshacer) o hacia adelante (rehacer) sobre `from`. */
function apply(from: Capture, cmd: Command, back: boolean, gw: number): { head: Capture; change: Change } {
  const out = back ? cmd.added : cmd.removed, inn = back ? cmd.removed : cmd.added;
  const gone = new Set(out.map((e) => e[0]));
  const stay = from.items.filter((_, i) => !gone.has(i));
  const fresh = new Map(inn);
  const changed = new Map(cmd.changed.map(([i, j, was, is]) => (back ? [i, was] : [j, is])));
  const items: Item[] = [];
  const make = (s: string): Item => ({ o: JSON.parse(s), s });
  for (let pos = 0, k = 0; pos < stay.length + fresh.size; pos++) {
    const add = fresh.get(pos), mod = changed.get(pos);
    if (add !== undefined) items.push(make(add));
    else if (mod !== undefined) { items.push(make(mod)); k++; }
    else items.push(stay[k++]);
  }
  const meta: Partial<Meta> = {};
  for (const k of META) { const m = cmd.meta[k]; if (m) (meta as any)[k] = m[back ? 0 : 1]; }
  const grid = cmd.grid ? patchGrid(from.grid, cmd.grid, gw) : null;
  const head: Capture = { ...from, ...meta, items, grid: grid || from.grid };
  return { head, change: { objects: items.map((it) => it.o), grid: grid && grid.slice(), meta } };
}

export class History {
  private done: Command[] = [];
  private undone: Command[] = [];
  private head: Capture | null = null;
  /** Hay un paso abierto: lo que cambie desde head es parte de él. */
  private open = false;
  private pushes = 0;
  /** Ancho de la grilla en celdas, y tope de pasos. */
  private gw: number;
  private limit: number;

  constructor(gw: number, limit = 60) { this.gw = gw; this.limit = limit; }

  get undoCount(): number { return this.done.length + (this.open ? 1 : 0); }
  get redoCount(): number { return this.undone.length; }
  /** Marca para rollback(). */
  get mark(): number { return this.pushes; }

  // Cierra el paso abierto (si hay) y deja head igual al mapa actual
  private sync(st: MapState): Capture {
    const now = capture(st, this.head);
    if (this.open) { this.done.push(diff(this.head!, now, this.gw)); this.open = false; }
    return (this.head = now);
  }

  /** Abre un paso: llamarlo antes de modificar el mapa. */
  push(st: MapState): void {
    this.sync(st);
    this.open = true; this.pushes++;
    this.undone.length = 0;
    if (this.done.length >= this.limit) this.done.shift();
  }
  /** Descarta el paso abierto sin tocar el mapa (lo que se iba a hacer falló antes de cambiar nada). */
  cancel(): void { this.open = false; }
  clear(): void { this.done.length = 0; this.undone.length = 0; this.head = null; this.open = false; }

  undo(st: MapState): Change | null {
    if (!this.undoCount) return null;
    const from = this.sync(st), cmd = this.done.pop()!;
    const r = apply(from, cmd, true, this.gw);
    this.head = r.head; this.undone.push(cmd);
    return r.change;
  }
  redo(st: MapState): Change | null {
    if (!this.undone.length) return null;
    const from = this.sync(st), cmd = this.undone.pop()!;
    const r = apply(from, cmd, false, this.gw);
    this.head = r.head; this.done.push(cmd);
    return r.change;
  }
  /**
   * Deshace los pasos abiertos desde `mark` sin dejar rastro (ni para rehacer): el segundo dedo de un
   * pellizco cancela lo que alcanzó a hacer el primero. Devuelve los cambios a aplicar, en orden.
   */
  rollback(st: MapState, mark: number): Change[] {
    const out: Change[] = [];
    for (let n = this.pushes - mark; n > 0 && this.undoCount; n--) {
      const c = this.undo(st)!;
      this.undone.pop(); out.push(c);
      st = { ...st, ...c.meta, objects: c.objects, grid: c.grid || st.grid };
    }
    this.pushes = mark;
    return out;
  }
}
