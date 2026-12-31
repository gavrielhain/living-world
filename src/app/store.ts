import { checkTerrain, upgradeSave, type SaveData, type StoredTerrain, type WorldMeta } from './save';

/** IndexedDB. Each world keeps its last 3 saves, plus up to 3 backups taken before updates. */
const DB = 'living-world';
const KEEP = 3;
interface SaveRow { key: string; id: string; slot: string; savedAt: number; data: SaveData }

const req = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = (t: IDBTransaction): Promise<void> => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = () => no(t.error); t.onabort = () => no(t.error); });

export class Store {
  private constructor(private readonly db: IDBDatabase) {}
  static async open(): Promise<Store> {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      // only ever add stores here; never delete one
      if (!db.objectStoreNames.contains('worlds')) db.createObjectStore('worlds', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('terrain')) db.createObjectStore('terrain', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('saves')) db.createObjectStore('saves', { keyPath: 'key' }).createIndex('id', 'id');
    };
    const db = await req(r);
    db.onversionchange = () => db.close();
    return new Store(db);
  }
  async worlds(): Promise<WorldMeta[]> {
    const all = await req(this.db.transaction('worlds').objectStore('worlds').getAll() as IDBRequest<WorldMeta[]>);
    return all.sort((a, b) => b.played - a.played);
  }
  async addWorld(meta: WorldMeta, terrain: StoredTerrain, save: SaveData): Promise<void> {
    const t = this.db.transaction(['worlds', 'terrain', 'saves'], 'readwrite', { durability: 'strict' });
    t.objectStore('worlds').put(meta);
    t.objectStore('terrain').put(terrain);
    t.objectStore('saves').put({ key: `${meta.id}/0`, id: meta.id, slot: '0', savedAt: save.savedAt, data: save } satisfies SaveRow);
    await done(t);
  }
  private rows(id: string): Promise<SaveRow[]> {
    return req(this.db.transaction('saves').objectStore('saves').index('id').getAll(id) as IDBRequest<SaveRow[]>);
  }
  /** Overwrites the oldest of the three rolling saves, never the newest. */
  async save(id: string, data: SaveData): Promise<void> {
    const t = this.db.transaction(['worlds', 'saves'], 'readwrite', { durability: 'strict' });
    const saves = t.objectStore('saves');
    const rows = (await req(saves.index('id').getAll(id) as IDBRequest<SaveRow[]>)).filter((r) => !r.slot.startsWith('backup'));
    const used = new Set(rows.map((r) => r.slot));
    let slot = ['0', '1', '2'].slice(0, KEEP).find((s) => !used.has(s));
    slot ??= rows.sort((a, b) => a.savedAt - b.savedAt)[0]!.slot;
    saves.put({ key: `${id}/${slot}`, id, slot, savedAt: data.savedAt, data } satisfies SaveRow);
    const meta = await req(t.objectStore('worlds').get(id) as IDBRequest<WorldMeta | undefined>);
    if (meta) t.objectStore('worlds').put({ ...meta, played: data.savedAt });
    await done(t);
  }
  /** A copy that rolling saves never touch. Read back to be sure it is really there. */
  async backup(id: string, data: SaveData, version: string): Promise<void> {
    const slot = `backup-${version}`;
    const t = this.db.transaction('saves', 'readwrite', { durability: 'strict' });
    const saves = t.objectStore('saves');
    saves.put({ key: `${id}/${slot}`, id, slot, savedAt: data.savedAt, data } satisfies SaveRow);
    const old = (await req(saves.index('id').getAll(id) as IDBRequest<SaveRow[]>)).filter((r) => r.slot.startsWith('backup') && r.slot !== slot).sort((a, b) => b.savedAt - a.savedAt);
    for (const r of old.slice(KEEP - 1)) saves.delete(r.key);
    await done(t);
    const back = (await this.rows(id)).find((r) => r.slot === slot);
    if (!back || back.data.world.tick !== data.world.tick) throw new Error('backup check failed');
  }
  /** Newest save that loads; damaged or unreadable ones are skipped but kept. */
  async load(id: string): Promise<{ terrain: StoredTerrain; save: SaveData; skipped: number }> {
    const terrain = await req(this.db.transaction('terrain').objectStore('terrain').get(id) as IDBRequest<StoredTerrain>);
    checkTerrain(terrain);
    const rows = (await this.rows(id)).sort((a, b) => b.savedAt - a.savedAt);
    let skipped = 0;
    for (const r of rows) {
      try { return { terrain, save: upgradeSave(r.data), skipped }; } catch (e) { console.warn('save skipped', r.key, e); skipped++; }
    }
    throw new Error('no readable save');
  }
  async rename(id: string, name: string): Promise<void> {
    const t = this.db.transaction('worlds', 'readwrite');
    const m = await req(t.objectStore('worlds').get(id) as IDBRequest<WorldMeta>);
    t.objectStore('worlds').put({ ...m, name });
    await done(t);
  }
  /** Only ever called after the player confirms. */
  async remove(id: string): Promise<void> {
    const rows = await this.rows(id);
    const t = this.db.transaction(['worlds', 'terrain', 'saves'], 'readwrite');
    t.objectStore('worlds').delete(id);
    t.objectStore('terrain').delete(id);
    for (const r of rows) t.objectStore('saves').delete(r.key);
    await done(t);
  }
}
