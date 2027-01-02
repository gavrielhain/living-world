import { OLD_KIND, packJson } from './save';
import { done, req } from './store';
/**
 * The worlds of the app before version 1.0 (save formats 1 to 3). They do not fit the real Earth, so they are kept exactly as they were:
 * they can be listed and written to a file, and a file of theirs can come back. Nothing here ever changes or deletes one.
 * The database keeps its name and its version, so that the old version still opens it if the phone ever goes back to it.
 */
const DB = 'living-world';
export interface OldMeta { id: string; name: string; seed: string; created: number; played: number }
interface OldRow { key: string; id: string; slot: string; savedAt: number; data: Record<string, unknown> }
const b64 = (a: ArrayBufferView): string => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s: string): ArrayBuffer => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const out = (_k: string, v: unknown): unknown => (v instanceof Float32Array ? { f32: b64(v) } : v instanceof Int16Array ? { i16: b64(v) } : v);
const back = (v: unknown): unknown => { if (!v || typeof v !== 'object') return v; if (ArrayBuffer.isView(v)) return v; const o = v as Record<string, unknown>; if (typeof o.f32 === 'string') return new Float32Array(unb64(o.f32)); if (typeof o.i16 === 'string') return new Int16Array(unb64(o.i16)); for (const k of Object.keys(o)) o[k] = back(o[k]); return o; };
export class Archive {
  private constructor(private readonly db: IDBDatabase) {}
  static async open(): Promise<Archive> {
    const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { const db = r.result; db.createObjectStore('worlds', { keyPath: 'id' }); db.createObjectStore('terrain', { keyPath: 'id' }); db.createObjectStore('saves', { keyPath: 'key' }).createIndex('id', 'id'); };
    const db = await req(r); db.onversionchange = () => db.close(); return new Archive(db);
  }
  async worlds(): Promise<OldMeta[]> { return (await req(this.db.transaction('worlds').objectStore('worlds').getAll() as IDBRequest<OldMeta[]>)).sort((a, b) => b.played - a.played); }
  /** The same file that the old app wrote. */
  async pack(id: string): Promise<Blob> {
    const t = this.db.transaction(['worlds', 'terrain', 'saves']), [meta, terrain, rows] = await Promise.all([req(t.objectStore('worlds').get(id)), req(t.objectStore('terrain').get(id)), req(t.objectStore('saves').index('id').getAll(id) as IDBRequest<OldRow[]>)]); const row = rows.sort((a, b) => b.savedAt - a.savedAt)[0]; if (!meta || !terrain || !row) throw new Error('not in the archive');
    return packJson({ kind: OLD_KIND, meta, terrain: { ...terrain, height: b64(terrain.height as Int16Array) }, save: row.data }, out);
  }
  /** A file of the old app comes into the archive. */
  async add(o: Record<string, unknown>): Promise<OldMeta> {
    const meta0 = o.meta as OldMeta, terrain = o.terrain as Record<string, unknown>, save = back(o.save) as Record<string, unknown>; if (o.kind !== OLD_KIND || !meta0?.name || typeof terrain?.height !== 'string' || !save?.world) throw new Error('not an old world');
    const w = save.world as Record<string, unknown>; for (const k of ['temp', 'ice', 'wet']) if (typeof w[k] === 'string') w[k] = new Float32Array(unb64(w[k] as string)); // files from 0.1 kept these three as bare text
    const id = `w${Date.now().toString(36)}i`, meta = { ...meta0, id }, at = Number(save.savedAt) || Date.now(), t = this.db.transaction(['worlds', 'terrain', 'saves'], 'readwrite', { durability: 'strict' }); t.objectStore('worlds').put(meta); t.objectStore('terrain').put({ ...terrain, id, height: new Int16Array(unb64(terrain.height)) }); t.objectStore('saves').put({ key: `${id}/0`, id, slot: '0', savedAt: at, data: save }); await done(t); return meta;
  }
}
