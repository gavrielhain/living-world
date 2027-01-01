import 'fake-indexeddb/auto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { FORMAT, newView, packWorld, unpackWorld, upgradeSave, type SaveData, type StoredTerrain, type WorldMeta } from '../src/app/save';
import { Store } from '../src/app/store';
import { World } from '../src/sim/world';
import { newStoryMemory } from '../src/text/story/teller';
import { newPlaceMemory } from '../src/text/places';

const DIR = 'tests/saves';
let world: World;
const meta = (id: string): WorldMeta => ({ id, name: 'עולם ' + id, seed: 'בדיקה', created: 1, played: 1 });
const terrain = (id: string): StoredTerrain => ({ id, ...world.terrain });
const save = (at: number): SaveData => ({ format: FORMAT, app: 'test', savedAt: at, world: structuredClone(world.state), view: { ...newView(), z: 4, vent: 2, px: 123.5, py: 456 }, paused: true, places: newPlaceMemory(), story: newStoryMemory(), chronicle: [{ tick: 5, kind: 'rise', text: 'משהו קרה.', cell: 3, strain: 1, weight: 0.5 }], speed: 1 });

beforeAll(() => { world = World.create('בדיקה'); world.advance(5000); }, 60000);

describe('saves', () => {
  it('keeps three rolling saves and always opens the newest', async () => {
    const s = await Store.open();
    await s.addWorld(meta('a'), terrain('a'), save(10));
    for (let i = 1; i <= 6; i++) { world.advance(100); await s.save('a', save(10 + i)); }
    const got = await s.load('a');
    expect(got.save.savedAt).toBe(16);
    expect(got.save.world.tick).toBe(world.state.tick);
    expect(got.save.view).toEqual(save(0).view);
    expect(got.save.paused).toBe(true);
    expect(got.terrain.height).toEqual(world.terrain.height);
  });
  it('falls back to the previous save when the newest is damaged, and does not delete it', async () => {
    const s = await Store.open();
    await s.addWorld(meta('b'), terrain('b'), save(10));
    await s.save('b', save(11));
    const bad = save(12);
    (bad.world as { temp: unknown }).temp = [1, 2, 3];
    await s.save('b', bad);
    const got = await s.load('b');
    expect(got.save.savedAt).toBe(11);
    expect(got.skipped).toBe(1);
    expect((await s.load('b')).skipped).toBe(1);
  });
  it('a backup is never overwritten by ordinary saves', async () => {
    const s = await Store.open();
    await s.addWorld(meta('c'), terrain('c'), save(10));
    await s.backup('c', save(11), '0.1.0');
    const poison = save(0);
    (poison.world as { seed: unknown }).seed = null;
    for (let i = 12; i < 20; i++) await s.save('c', { ...poison, savedAt: i });
    expect((await s.load('c')).save.savedAt).toBe(11);
  });
  it('deleting one world leaves the others alone', async () => {
    const s = await Store.open();
    await s.remove('b');
    expect((await s.worlds()).map((w) => w.id).sort()).toEqual(['a', 'c']);
    await expect(s.load('b')).rejects.toThrow();
    await s.load('a');
  });
  it('export and import return the same world, which then lives on identically', async () => {
    const before = save(50);
    const o = await unpackWorld(await packWorld(meta('d'), terrain('d'), before));
    const back = upgradeSave(o.save);
    expect(back).toEqual(before);
    const twin = new World(structuredClone(back.world) as never, o.terrain);
    const orig = new World(structuredClone(before.world) as never, world.terrain);
    twin.advance(30000);
    orig.advance(30000);
    expect(twin.state).toEqual(orig.state);
  });
  it('refuses rubbish and saves from the future instead of guessing', () => {
    expect(() => upgradeSave(null)).toThrow();
    expect(() => upgradeSave({ ...save(1), format: FORMAT + 1 })).toThrow('newer');
    const nan = save(1);
    (nan.world.temp as Float32Array)[7] = NaN;
    expect(() => upgradeSave(nan)).toThrow();
  });
  it('opens a real save of every format ever published', async () => {
    const mine = `${DIR}/format-${FORMAT}.world`;
    if (!existsSync(mine)) writeFileSync(mine, Buffer.from(await (await packWorld(meta('fixture'), terrain('fixture'), save(1000))).arrayBuffer()));
    const files = readdirSync(DIR).filter((f) => f.endsWith('.world'));
    expect(files.length).toBe(FORMAT);
    for (const f of files) {
      const o = await unpackWorld(new Blob([readFileSync(`${DIR}/${f}`)]));
      const s = upgradeSave(o.save);
      const w = new World(s.world as never, o.terrain);
      const t = w.state.tick;
      w.advance(1440);
      expect(w.state.tick).toBe(t + 1440);
      expect(w.state.temp.every(Number.isFinite)).toBe(true);
    }
  });
});
