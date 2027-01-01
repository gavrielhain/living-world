import type { Spot, Terrain } from '../sim/terrain';
import type { WorldState } from '../sim/world';
import { newStoryMemory, type StoryMemory } from '../text/story/teller';
import { newPlaceMemory, type PlaceMemory } from '../text/places';

/**
 * Save format. Rules that must never be broken:
 *  - FORMAT only goes up, and every step gets a function in MIGRATIONS.
 *  - A save that fails to load is left exactly as it was.
 *  - tests/saves/ keeps a real save of every format ever published.
 */
export const FORMAT = 2;

export interface ViewState { z: number; lat: number; lon: number; vent: number; fx: number; fy: number; px: number; py: number; spot: number }
export const newView = (): ViewState => ({ z: 0, lat: 0.2, lon: 0, vent: -1, fx: 0, fy: 0, px: 0, py: 0, spot: -1 });

export interface SaveData {
  format: number;
  app: string;
  savedAt: number;
  world: WorldState;
  view: ViewState;
  paused: boolean;
  places: PlaceMemory;
  story: StoryMemory;
  chronicle: Entry[];
  speed: number;
}
/** One told piece of history. */
export interface Entry { tick: number; kind: string; text: string; title?: string; cell: number; strain: number; weight: number }
export interface StoredTerrain { id: string; height: Int16Array; volcanoes: Spot[]; vents: Spot[]; landShare: number }
export interface WorldMeta { id: string; name: string; seed: string; created: number; played: number }

type Raw = Record<string, unknown>;
/** MIGRATIONS[n] turns a format-n save into format n+1. */
const MIGRATIONS: Record<number, (s: Raw) => Raw> = {
  // 0.1 had climate only. Life is missing on purpose: the first cell wakes up when the world opens.
  1: (s) => ({ ...s, story: newStoryMemory(), chronicle: [], speed: 0 }),
};

export function upgradeSave(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') throw new Error('save is not an object');
  let s = raw as Raw;
  let f = Number(s.format);
  if (!Number.isInteger(f) || f < 1) throw new Error('save has no format');
  if (f > FORMAT) throw new Error('save is from a newer version');
  while (f < FORMAT) {
    const step = MIGRATIONS[f];
    if (!step) throw new Error(`no migration from ${f}`);
    s = step(structuredClone(s));
    f = Number((s.format = f + 1));
  }
  return check(s as unknown as SaveData);
}

const nums = (v: unknown, n: number, what: string): Float32Array => {
  const a = v instanceof Float32Array ? v : Array.isArray(v) ? Float32Array.from(v as number[]) : null;
  if (!a || a.length !== n || !a.every(Number.isFinite)) throw new Error(`bad ${what}`);
  return a;
};
function check(s: SaveData): SaveData {
  const w = s.world;
  if (!w || typeof w.seed !== 'string' || !Number.isFinite(w.tick) || w.tick < 0) throw new Error('bad world');
  if (!Array.isArray(w.rng) || w.rng.length !== 4 || !w.rng.every(Number.isFinite)) throw new Error('bad rng');
  const n = w.temp?.length ?? 0;
  if (n < 1000) throw new Error('bad cells');
  w.temp = nums(w.temp, n, 'temp');
  w.ice = nums(w.ice, n, 'ice');
  w.wet = nums(w.wet, n, 'wet');
  s.view = { ...newView(), ...s.view };
  for (const k of Object.keys(s.view) as (keyof ViewState)[]) if (!Number.isFinite(s.view[k])) s.view[k] = newView()[k];
  const sea = w.life?.pops;
  if (w.life) {
    const { strains, gone } = w.life;
    if (!Array.isArray(strains) || !Array.isArray(gone) || !Array.isArray(sea) || sea.length !== strains.length) throw new Error('bad life');
    w.life.dead = nums(w.life.dead, w.life.dead?.length ?? 0, 'remains');
    w.life.pops = sea.map((p) => nums(p, w.life.dead.length, 'population'));
    if (w.life.pops.some((p) => p.some((v) => v < 0))) throw new Error('bad population');
    for (const q of [...strains, ...gone]) if (!Number.isInteger(q.id) || !Array.isArray(q.genome) || !q.genome.every(Number.isFinite)) throw new Error('bad strain');
    if (!w.crew || !Array.isArray(w.crew.list) || !Array.isArray(w.crew.kept)) throw new Error('bad crew');
  }
  s.places ??= newPlaceMemory();
  s.story ??= newStoryMemory();
  s.chronicle ??= [];
  if (!Number.isFinite(s.speed)) s.speed = 0;
  return s;
}

export function checkTerrain(t: StoredTerrain): Terrain {
  if (!(t?.height instanceof Int16Array) || t.height.length !== 1024 * 512) throw new Error('bad terrain');
  return { height: t.height, volcanoes: t.volcanoes, vents: t.vents, landShare: t.landShare };
}

// ---- export / import: one gzip file that holds the whole world
const b64 = (a: ArrayBufferView): string => {
  const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string): ArrayBuffer => {
  const b = atob(s);
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u.buffer;
};
const pipe = async (data: Blob, t: CompressionStream | DecompressionStream): Promise<Blob> => new Response(data.stream().pipeThrough(t as never)).blob();

export async function packWorld(meta: WorldMeta, terrain: StoredTerrain, save: SaveData): Promise<Blob> {
  const json = JSON.stringify({ kind: 'living-world', meta, terrain: { ...terrain, height: b64(terrain.height) }, save }, (_k, v: unknown) => (v instanceof Float32Array ? { f32: b64(v) } : v));
  return pipe(new Blob([json]), new CompressionStream('gzip'));
}
export async function unpackWorld(file: Blob): Promise<{ meta: WorldMeta; terrain: StoredTerrain; save: unknown }> {
  const text = await (await pipe(file, new DecompressionStream('gzip'))).text();
  const o = JSON.parse(text, (_k, v) => (v && typeof v === 'object' && typeof v.f32 === 'string' ? new Float32Array(unb64(v.f32)) : v));
  if (o?.kind !== 'living-world') throw new Error('not a world file');
  // files from 0.1 kept the three climate arrays as bare text
  const f32 = (v: unknown): unknown => (typeof v === 'string' ? new Float32Array(unb64(v)) : v);
  o.terrain.height = new Int16Array(unb64(o.terrain.height));
  const w = o.save.world;
  for (const k of ['temp', 'ice', 'wet']) w[k] = f32(w[k]);
  return o;
}
