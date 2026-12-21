// MapWorld — formato de archivo (.mapworld.json) y migración entre versiones.
//
// v2 (actual): un mundo contiene mapas; cada mapa tiene su terreno y capas; cada capa tiene objetos.
//   { app: 'MapWorld', v: 2, id, name, current, maps: [{ id, name, w, h, skin, scale, mpp, terrain,
//     layers: [{ id, name, visible, locked, objects: [{ id, t, … }] }] }] }
// v1: un solo mapa con todos los objetos juntos: { app, v: 1, name, w, h, skin, scale, mpp, terrain, objects }.
//
// Todo lo que se abre pasa por migrate(), que acepta cualquier versión conocida, valida y devuelve v2.
// El editor todavía edita un mapa a la vez con una lista plana de objetos: openMap() la arma (cada objeto
// lleva `layer`, el id de su capa) y saveMap() la vuelve a repartir, conservando los demás mapas del mundo.
// No depende del DOM: corre en Node (tests).
import { uid } from './util.ts';

export const FORMAT_VERSION = 2;

/** Tipo de objeto del mapa. */
export type ObjType = 'line' | 'stamp' | 'place' | 'label' | 'bldg';
const OBJ_TYPES: ReadonlySet<string> = new Set<ObjType>(['line', 'stamp', 'place', 'label', 'bldg']);

/**
 * Objeto del mapa (trazo, sello, lugar, texto o edificio). Por ahora solo los campos comunes tienen tipo;
 * el resto depende del tipo. Los campos que empiezan con _ son cachés de dibujo y no se guardan.
 */
export interface MapObject {
  id: string;
  t: ObjType;
  kind?: string;
  /** Capa a la que pertenece (solo en memoria; en el archivo los objetos van dentro de su capa). */
  layer?: string;
  [key: string]: any;
}

/** Escala del mapa: mundo (continentes) o pueblo (calles y edificios). */
export type Scale = 'world' | 'town';

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  objects: MapObject[];
}

export interface MapDoc {
  id: string;
  name: string;
  w: number;
  h: number;
  skin: string;
  scale: Scale;
  /** Metros por unidad del mapa (solo en mapas de lugares reales). */
  mpp: number | null;
  /** Grilla de biomas en RLE + base64 (Terrain.encode). */
  terrain: string;
  layers: Layer[];
}

export interface WorldFile {
  app: 'MapWorld';
  v: 2;
  id: string;
  name: string;
  /** Id del mapa abierto. */
  current: string;
  maps: MapDoc[];
}

/** Archivo v1 (hasta MapWorld v2.1). */
export interface MapFileV1 {
  app: 'MapWorld';
  v: 1;
  name: string;
  w: number;
  h: number;
  skin: string;
  scale?: Scale;
  mpp?: number | null;
  terrain: string;
  objects: MapObject[];
}

/** Error de formato con un mensaje para mostrarle al usuario. */
export class FormatError extends Error {}

const isObj = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, def: string) => (typeof v === 'string' && v ? v : def);
const posNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Capa nueva vacía. */
export function newLayer(name = 'Principal'): Layer {
  return { id: uid(), name, visible: true, locked: false, objects: [] };
}

/** Mapa nuevo vacío, con una capa. */
export function newMap(o: { name: string; w: number; h: number; skin: string; scale?: Scale; terrain?: string }): MapDoc {
  return { id: uid(), name: o.name, w: o.w, h: o.h, skin: o.skin, scale: o.scale || 'world', mpp: null, terrain: o.terrain || '', layers: [newLayer()] };
}

/** Mundo nuevo con un mapa. */
export function newWorld(map: MapDoc): WorldFile {
  return { app: 'MapWorld', v: 2, id: uid(), name: map.name, current: map.id, maps: [map] };
}

/**
 * Acepta un archivo de cualquier versión conocida (ya parseado) y devuelve un mundo v2 válido.
 * Descarta los objetos rotos (sin tipo conocido) y les pone id a los que no tienen o lo repiten.
 * Lanza FormatError si no es un archivo de MapWorld o es de una versión más nueva.
 */
export function migrate(d: unknown): WorldFile {
  if (!isObj(d) || d.app !== 'MapWorld') throw new FormatError('No es un archivo de MapWorld');
  const v = d.v === undefined ? 1 : d.v;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) throw new FormatError('Archivo no válido');
  if (v > FORMAT_VERSION) throw new FormatError('Este mapa es de una versión más nueva de MapWorld: actualizá la app para abrirlo');
  const w = v === 1 ? fromV1(d) : d;
  return validate(w);
}

function fromV1(d: Record<string, any>): Record<string, any> {
  if (typeof d.terrain !== 'string') throw new FormatError('Archivo no válido');
  const name = str(d.name, 'Mi mundo');
  const map = {
    id: uid(), name, w: d.w, h: d.h, skin: d.skin, scale: d.scale, mpp: d.mpp, terrain: d.terrain,
    layers: [{ ...newLayer(), objects: Array.isArray(d.objects) ? d.objects : [] }],
  };
  return { app: 'MapWorld', v: 2, id: uid(), name, current: map.id, maps: [map] };
}

function validate(d: Record<string, any>): WorldFile {
  if (!Array.isArray(d.maps) || !d.maps.length) throw new FormatError('Archivo no válido: el mundo no tiene mapas');
  const ids = new Set<string>();
  const fresh = (id: unknown) => {
    let s = typeof id === 'string' && id ? id : uid();
    while (ids.has(s)) s = uid();
    ids.add(s);
    return s;
  };
  const maps: MapDoc[] = d.maps.map((m: unknown, i: number): MapDoc => {
    if (!isObj(m) || typeof m.terrain !== 'string') throw new FormatError('Archivo no válido: el mapa ' + (i + 1) + ' está dañado');
    const layersIn = Array.isArray(m.layers) && m.layers.length ? m.layers : [newLayer()];
    const layers = layersIn.map((l: unknown): Layer => {
      const L = isObj(l) ? l : {};
      const objects: MapObject[] = [];
      for (const o of Array.isArray(L.objects) ? L.objects : []) {
        if (!isObj(o) || !OBJ_TYPES.has(o.t)) continue;
        const c = { ...o, id: fresh(o.id) } as MapObject;
        delete c.layer;
        objects.push(c);
      }
      return { id: fresh(L.id), name: str(L.name, 'Capa'), visible: L.visible !== false, locked: L.locked === true, objects };
    });
    return {
      id: fresh(m.id),
      name: str(m.name, 'Mapa ' + (i + 1)),
      w: posNum(m.w) ? m.w : 2400,
      h: posNum(m.h) ? m.h : 1600,
      skin: str(m.skin, 'pergamino'),
      scale: m.scale === 'town' ? 'town' : 'world',
      mpp: posNum(m.mpp) ? m.mpp : null,
      terrain: m.terrain,
      layers,
    };
  });
  const current = maps.some((m) => m.id === d.current) ? d.current : maps[0].id;
  return { app: 'MapWorld', v: 2, id: str(d.id, uid()), name: str(d.name, maps[0].name), current, maps };
}

/** El mapa abierto del mundo. */
export function currentMap(w: WorldFile): MapDoc {
  return w.maps.find((m) => m.id === w.current) || w.maps[0];
}

/**
 * Prepara el mapa abierto para editarlo: devuelve sus objetos en una lista plana (en orden de capas,
 * cada uno con `layer`), su terreno, y el mundo sin esos objetos ni el terreno (se rearma al guardar con
 * saveMap). Ojo: `map` es el mapa sin terreno ni objetos; el terreno es `terrain`.
 */
export function openMap(w: WorldFile): { doc: WorldFile; map: MapDoc; terrain: string; objects: MapObject[] } {
  const map = currentMap(w), objects: MapObject[] = [];
  for (const l of map.layers) for (const o of l.objects) objects.push({ ...o, layer: l.id });
  const bare: MapDoc = { ...map, terrain: '', layers: map.layers.map((l) => ({ ...l, objects: [] })) };
  return { doc: { ...w, maps: w.maps.map((m) => (m === map ? bare : m)) }, map: bare, terrain: map.terrain, objects };
}

/** Lo que el editor tiene del mapa abierto. */
export interface MapEdit {
  name: string;
  skin: string;
  scale: Scale;
  mpp: number | null;
  terrain: string;
  /** Lista plana: cada objeto va a su capa (`layer`); sin capa o con una que no existe, a la última. */
  objects: MapObject[];
}

/**
 * Arma el archivo para guardar: el mundo `doc` (de openMap) con el mapa abierto actualizado.
 * No modifica doc ni los objetos; saca los campos que empiezan con _ (cachés de dibujo).
 */
export function saveMap(doc: WorldFile, e: MapEdit): WorldFile {
  const map = currentMap(doc);
  const layers: Layer[] = map.layers.map((l) => ({ ...l, objects: [] }));
  const byId = new Map(layers.map((l) => [l.id, l] as const)), last = layers[layers.length - 1];
  const objs: MapObject[] = JSON.parse(JSON.stringify(e.objects, (k, v) => (k[0] === '_' ? undefined : v)));
  for (const o of objs) {
    const l = (o.layer && byId.get(o.layer)) || last;
    delete o.layer;
    l.objects.push(o);
  }
  const updated: MapDoc = { ...map, name: e.name, skin: e.skin, scale: e.scale, mpp: e.mpp, terrain: e.terrain, layers };
  const maps = doc.maps.map((m) => (m === map ? updated : m));
  // Con un solo mapa, el mundo se llama como el mapa
  return { ...doc, name: maps.length === 1 ? e.name : doc.name, maps };
}
