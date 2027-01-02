import type { Kind } from '../valley/beast';
import type { State } from '../valley/life';
/**
 * Save format. Rules that must never be broken:
 *  - FORMAT only goes up, and every step gets a function in MIGRATIONS.
 *  - A save that fails to load is left exactly as it was.
 *  - tests/saves/ keeps a real save of every format ever published.
 * Formats 1 to 3 belong to the world before this one. They live on in the archive (archive.ts) and are never changed.
 */
export const FORMAT = 4;
export interface Look { x: number; z: number; near: boolean; who: number }
export interface SaveData { format: number; app: string; savedAt: number; state: State; look: Look }
export interface WorldMeta { id: string; name: string; created: number; played: number }
type Raw = Record<string, unknown>;
const MIGRATIONS: Record<number, (s: Raw) => Raw> = {};
const KINDS: Kind[] = ['trike', 'rex', 'edmo', 'anky', 'quetz'];
export function upgradeSave(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') throw new Error('save is not an object'); let s = raw as Raw, f = Number(s.format);
  if (!Number.isInteger(f) || f < 4) throw new Error('save of another world'); if (f > FORMAT) throw new Error('save is from a newer version');
  while (f < FORMAT) { const step = MIGRATIONS[f]; if (!step) throw new Error(`no migration from ${f}`); s = step(structuredClone(s)); f = Number((s.format = f + 1)); }
  return check(s as unknown as SaveData);
}
function check(s: SaveData): SaveData {
  const w = s.state; if (!w || ![w.land, w.dice, w.time, w.evening, w.dusk, w.ids, w.rain, w.wet, w.counts, w.months].every(Number.isFinite)) throw new Error('bad world');
  for (const k of ['beasts', 'people', 'deeds', 'plants', 'cleared'] as const) if (!Array.isArray(w[k])) throw new Error('bad ' + k);
  for (const b of w.beasts) if (!KINDS.includes(b.kind) || typeof b.name !== 'string' || ![b.id, b.x, b.z, b.y, b.head, b.v, b.size, b.age, b.hunger, b.thirst, b.tired, b.hp, b.meat].every(Number.isFinite) || !Array.isArray(b.wounds) || !Array.isArray(b.path) || !b.did) throw new Error('bad animal');
  for (const p of w.people) if (!KINDS.includes(p.kind) || !Number.isInteger(p.id)) throw new Error('bad name'); for (const d of w.deeds) if (typeof d.what !== 'string' || !Number.isFinite(d.n)) throw new Error('bad deed');
  const l = s.look; s.look = l && [l.x, l.z, l.who].every(Number.isFinite) ? l : { x: 62, z: 14, near: false, who: w.hero ?? 0 }; return s;
}
// ---- export / import: one gzip file that holds the whole world
const pipe = async (data: Blob, t: CompressionStream | DecompressionStream): Promise<Blob> => new Response(data.stream().pipeThrough(t as never)).blob();
export const packJson = (o: object, as?: (k: string, v: unknown) => unknown): Promise<Blob> => pipe(new Blob([JSON.stringify(o, as)]), new CompressionStream('gzip'));
export const unpackJson = async (f: Blob): Promise<Raw> => JSON.parse(await (await pipe(f, new DecompressionStream('gzip'))).text()) as Raw;
export const KIND = 'living-world-2', OLD_KIND = 'living-world';
export const packWorld = (meta: WorldMeta, save: SaveData): Promise<Blob> => packJson({ kind: KIND, meta, save });
