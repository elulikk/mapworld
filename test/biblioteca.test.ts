// Biblioteca de mundos (IndexedDB): guardar, listar, abrir, borrar, el último abierto y el paso
// del autoguardado viejo de localStorage. IndexedDB y localStorage simulados en Node.
import { describe, it, expect, beforeEach } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { readFileSync } from 'node:fs';
import { saveWorld, loadWorld, listWorlds, deleteWorld, loadLast, getLast, getMeta, _reset } from '../app/js/store.ts';
import { migrate, newWorld, newMap, currentMap } from '../app/js/format.ts';

class MemStorage {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}
const g = globalThis as any;
const ejemplo = () => JSON.parse(readFileSync(new URL('../app/public/examples/skye.mapworld.json', import.meta.url), 'utf-8'));
const mundo = (name: string) => newWorld(newMap({ name, w: 2400, h: 1600, skin: 'pergamino', terrain: 'AAA=' }));

beforeEach(() => {
  g.indexedDB = new IDBFactory();
  g.localStorage = new MemStorage();
  _reset();
});

describe('biblioteca', () => {
  it('guarda, lista del más nuevo al más viejo y abre', async () => {
    const a = mundo('Norte'), b = mundo('Sur');
    await saveWorld(a, { thumb: 'data:x', unsaved: true });
    await new Promise((r) => setTimeout(r, 5));
    await saveWorld(b);
    const list = await listWorlds();
    expect(list.map((m) => m.name)).toEqual(['Sur', 'Norte']);
    expect(list[1]).toMatchObject({ id: a.id, maps: 1, thumb: 'data:x', unsaved: true });
    expect(await loadWorld(a.id)).toEqual(a);
    expect(await loadWorld('no-existe')).toBeNull();
    expect(getLast()).toBe(b.id);
  });

  it('guardar de nuevo reemplaza el mundo y conserva la miniatura si no se pasa otra', async () => {
    const a = mundo('Norte');
    await saveWorld(a, { thumb: 'data:1' });
    a.name = 'Norte 2';
    await saveWorld(a);
    expect(await listWorlds()).toHaveLength(1);
    expect(await getMeta(a.id)).toMatchObject({ name: 'Norte 2', thumb: 'data:1', unsaved: false });
    expect((await loadWorld(a.id))!.name).toBe('Norte 2');
  });

  it('un mundo grande (más que el tope de localStorage) se guarda igual', async () => {
    const a = mundo('Grande');
    a.maps[0].layers[0].objects = Array.from({ length: 60000 }, (_, i) => ({ id: 'o' + i, t: 'stamp' as const, kind: 'tree', x: i, y: i, note: 'x'.repeat(100) }));
    await saveWorld(a);
    expect(JSON.stringify(a).length).toBeGreaterThan(5e6);
    expect((await loadWorld(a.id))!.maps[0].layers[0].objects).toHaveLength(60000);
  });

  it('borrar saca el mundo y su ficha, y olvida que era el último', async () => {
    const a = mundo('A');
    await saveWorld(a);
    await deleteWorld(a.id);
    expect(await listWorlds()).toEqual([]);
    expect(await loadWorld(a.id)).toBeNull();
    expect(getLast()).toBeNull();
  });
});

describe('arranque (loadLast)', () => {
  it('sin nada guardado da null', async () => {
    expect(await loadLast()).toBeNull();
  });

  it('abre el último mundo abierto, o si no está, el más reciente', async () => {
    const a = mundo('A'), b = mundo('B');
    await saveWorld(a);
    await new Promise((r) => setTimeout(r, 5));
    await saveWorld(b);
    g.localStorage.setItem('mapworld.last', a.id);
    expect((await loadLast())!.world.id).toBe(a.id);
    g.localStorage.setItem('mapworld.last', 'borrado');
    expect((await loadLast())!.world.id).toBe(b.id);
  });

  for (const key of ['mapworld.autosave.v1', 'mapworld.autosave.v2']) {
    it('pasa el autoguardado viejo (' + key + ') a la biblioteca y lo borra de localStorage', async () => {
      const d = key.endsWith('v1') ? ejemplo() : migrate(ejemplo());
      g.localStorage.setItem(key, JSON.stringify(d));
      g.localStorage.setItem('mapworld.unsaved.v1', '1');
      const r = await loadLast();
      expect(r!.world.name).toBe('Isla de Skye');
      expect(r!.meta!.unsaved).toBe(true);
      expect(g.localStorage.getItem(key)).toBeNull();
      expect(g.localStorage.getItem('mapworld.unsaved.v1')).toBeNull();
      const list = await listWorlds();
      expect(list.map((m) => m.id)).toEqual([r!.world.id]);
      // al volver a arrancar sale de la biblioteca, el mismo mundo
      _reset();
      const r2 = await loadLast();
      expect(r2!.world).toEqual(r!.world);
      expect(currentMap(r2!.world).terrain).toBe(ejemplo().terrain);
    });
  }

  it('sin IndexedDB guarda y arranca desde localStorage, como antes', async () => {
    g.indexedDB = { open() { throw new Error('no hay'); } };
    _reset();
    const a = mundo('Sin base');
    expect(await saveWorld(a)).toBe(true);
    expect(await listWorlds()).toEqual([]);
    expect((await loadLast())!.world).toEqual(a);
  });
});
