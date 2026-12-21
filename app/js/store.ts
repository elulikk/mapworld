// MapWorld — biblioteca de mundos en el dispositivo (IndexedDB).
//
// Cada mundo se guarda entero (formato v2) en el almacén `worlds`, y su ficha (nombre, fecha, miniatura,
// si tiene cambios sin pasar a archivo) en `meta`, para listar la biblioteca sin leer los mundos enteros.
// localStorage queda solo para preferencias (el último mundo abierto) y como respaldo si no hay IndexedDB.
// No depende del editor: se prueba en Node con fake-indexeddb.
import { migrate, type WorldFile } from './format.ts';

export interface WorldMeta {
  id: string;
  name: string;
  /** Fecha de la última modificación (ms desde 1970). */
  updated: number;
  /** Cantidad de mapas del mundo. */
  maps: number;
  /** Miniatura (data URL), si se pudo generar. */
  thumb: string | null;
  /** Hay cambios que todavía no se guardaron en un archivo. */
  unsaved: boolean;
}

const DB_NAME = 'mapworld', DB_VERSION = 1;
const LAST_KEY = 'mapworld.last';
/** Autoguardados de antes de la biblioteca (un solo mapa en localStorage). */
const LEGACY_KEYS = ['mapworld.autosave.v2', 'mapworld.autosave.v1'];
const LEGACY_UNSAVED = 'mapworld.unsaved.v1';

const req = <T>(r: IDBRequest<T>) => new Promise<T>((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
const done = (t: IDBTransaction) => new Promise<void>((ok, fail) => { t.oncomplete = () => ok(); t.onerror = () => fail(t.error); t.onabort = () => fail(t.error); });

let dbP: Promise<IDBDatabase | null> | null = null;

/** Abre la base (una vez). Devuelve null si el navegador no tiene IndexedDB o no deja usarla. */
export function openDB(): Promise<IDBDatabase | null> {
  if (!dbP) {
    dbP = new Promise((ok) => {
      let r: IDBOpenDBRequest;
      try { r = indexedDB.open(DB_NAME, DB_VERSION); } catch { ok(null); return; }
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('worlds')) db.createObjectStore('worlds', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'id' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
      r.onblocked = () => ok(null);
    });
  }
  return dbP;
}

/** Para los tests: olvida la conexión abierta. */
export function _reset(): void { dbP = null; }

const ls = (): Storage | null => { try { return globalThis.localStorage || null; } catch { return null; } };

/** Guarda un mundo (y su ficha). Devuelve false si no hay dónde guardarlo. */
export async function saveWorld(w: WorldFile, opt: { thumb?: string | null; unsaved?: boolean } = {}): Promise<boolean> {
  const db = await openDB();
  if (!db) { // respaldo: un solo mundo en localStorage, como antes
    try { ls()?.setItem(LEGACY_KEYS[0], JSON.stringify(w)); return true; } catch { return false; }
  }
  // La ficha vieja se lee antes (en su propia transacción: no se espera nada dentro de la de escritura)
  const old = opt.thumb === undefined ? await getMeta(w.id) : null;
  const meta: WorldMeta = {
    id: w.id, name: w.name, updated: Date.now(), maps: w.maps.length,
    thumb: opt.thumb !== undefined ? opt.thumb : old?.thumb ?? null,
    unsaved: opt.unsaved ?? false,
  };
  const t = db.transaction(['worlds', 'meta'], 'readwrite');
  t.objectStore('worlds').put(w);
  t.objectStore('meta').put(meta);
  await done(t);
  setLast(w.id);
  return true;
}

/** Lee un mundo guardado (ya validado con migrate) o null si no está. */
export async function loadWorld(id: string): Promise<WorldFile | null> {
  const db = await openDB();
  if (!db) return null;
  const w = await req(db.transaction('worlds').objectStore('worlds').get(id));
  return w ? migrate(w) : null;
}

/** Fichas de todos los mundos, del más reciente al más viejo. */
export async function listWorlds(): Promise<WorldMeta[]> {
  const db = await openDB();
  if (!db) return [];
  const all = (await req(db.transaction('meta').objectStore('meta').getAll())) as WorldMeta[];
  return all.sort((a, b) => b.updated - a.updated);
}

export async function getMeta(id: string): Promise<WorldMeta | null> {
  const db = await openDB();
  if (!db) return null;
  return ((await req(db.transaction('meta').objectStore('meta').get(id))) as WorldMeta | undefined) || null;
}

export async function deleteWorld(id: string): Promise<void> {
  const db = await openDB();
  if (!db) return;
  const t = db.transaction(['worlds', 'meta'], 'readwrite');
  t.objectStore('worlds').delete(id);
  t.objectStore('meta').delete(id);
  await done(t);
  if (getLast() === id) ls()?.removeItem(LAST_KEY);
}

export function getLast(): string | null { try { return ls()?.getItem(LAST_KEY) || null; } catch { return null; } }
function setLast(id: string) { try { ls()?.setItem(LAST_KEY, id); } catch { /* sin almacenamiento */ } }

/**
 * El mundo para arrancar: el último abierto, o el más reciente. Si la biblioteca está vacía y hay un
 * autoguardado de antes (localStorage), lo pasa a la biblioteca y borra el viejo. null si no hay nada.
 */
export async function loadLast(): Promise<{ world: WorldFile; meta: WorldMeta | null } | null> {
  const db = await openDB();
  if (db) {
    const last = getLast();
    let w = last ? await loadWorld(last).catch(() => null) : null;
    if (!w) {
      const list = await listWorlds();
      for (const m of list) { w = await loadWorld(m.id).catch(() => null); if (w) break; }
    }
    if (w) return { world: w, meta: await getMeta(w.id) };
  }
  // Autoguardado de antes de la biblioteca (o sin IndexedDB, el respaldo)
  const store = ls();
  for (const k of LEGACY_KEYS) {
    let w: WorldFile;
    try { const raw = store?.getItem(k); if (!raw) continue; w = migrate(JSON.parse(raw)); } catch { continue; }
    const unsaved = store?.getItem(LEGACY_UNSAVED) === '1';
    if (db && (await saveWorld(w, { unsaved }))) {
      for (const kk of LEGACY_KEYS) store?.removeItem(kk);
      store?.removeItem(LEGACY_UNSAVED);
    }
    return { world: w, meta: { id: w.id, name: w.name, updated: Date.now(), maps: w.maps.length, thumb: null, unsaved } };
  }
  return null;
}
