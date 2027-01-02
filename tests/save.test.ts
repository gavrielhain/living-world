import 'fake-indexeddb/auto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { Archive } from '../src/app/archive';
import { FORMAT, KIND, OLD_KIND, packWorld, unpackJson, upgradeSave, type SaveData, type WorldMeta } from '../src/app/save';
import { Store } from '../src/app/store';
import { nextEvening } from '../src/valley/evening';
import { Life } from '../src/valley/life';
const DIR = 'tests/saves'; let life: Life;
const meta = (id: string): WorldMeta => ({ id, name: 'עולם ' + id, created: 1, played: 1 }), save = (at: number): SaveData => ({ format: FORMAT, app: 'test', savedAt: at, state: life.pack(), look: { x: 80.5, z: 12, near: true, who: 3 } });
const file = (f: string): Blob => new Blob([readFileSync(`${DIR}/${f}`)]), run = (l: Life, seconds: number): void => { for (let i = 0; i < seconds * 20; i++) l.step(0.05); };
beforeAll(() => { life = Life.begin(5); run(life, 90); nextEvening(life); run(life, 40); });
describe('saves', () => {
  it('keeps three rolling saves and always opens the newest', async () => { const s = await Store.open(); await s.addWorld(meta('a'), save(10)); for (let i = 1; i <= 6; i++) { run(life, 1); await s.save('a', save(10 + i)); } const got = await s.load('a'); expect(got.save.savedAt).toBe(16); expect(got.save.state).toEqual(life.pack()); expect(got.save.look).toEqual(save(0).look); });
  it('falls back to the previous save when the newest is damaged, and does not delete it', async () => { const s = await Store.open(); await s.addWorld(meta('b'), save(10)); await s.save('b', save(11)); const bad = save(12); bad.state.beasts[2]!.x = NaN; await s.save('b', bad); const got = await s.load('b'); expect(got.save.savedAt).toBe(11); expect(got.skipped).toBe(1); expect((await s.load('b')).skipped).toBe(1); });
  it('a backup is never overwritten by ordinary saves', async () => { const s = await Store.open(); await s.addWorld(meta('c'), save(10)); await s.backup('c', save(11), '0.1.0'); const poison = save(0); (poison.state as { deeds: unknown }).deeds = null; for (let i = 12; i < 20; i++) await s.save('c', { ...poison, savedAt: i }); expect((await s.load('c')).save.savedAt).toBe(11); });
  it('deleting one world leaves the others alone', async () => { const s = await Store.open(); await s.remove('b'); expect((await s.worlds()).map((w) => w.id).sort()).toEqual(['a', 'c']); await expect(s.load('b')).rejects.toThrow(); await s.load('a'); });
  it('export and import return the same world, which then lives on identically', async () => { const before = save(50), o = await unpackJson(await packWorld(meta('d'), before)); expect(o.kind).toBe(KIND); const back = upgradeSave(o.save); expect(back).toEqual(before); const twin = new Life(structuredClone(back.state)), orig = new Life(structuredClone(before.state)); run(twin, 30); run(orig, 30); expect(twin.pack()).toEqual(orig.pack()); });
  it('refuses rubbish, old worlds and saves from the future instead of guessing', () => { expect(() => upgradeSave(null)).toThrow(); expect(() => upgradeSave({ ...save(1), format: FORMAT + 1 })).toThrow('newer'); expect(() => upgradeSave({ ...save(1), format: 3 })).toThrow('another world'); });
  it('has a real save of every format ever published', async () => { const mine = `${DIR}/format-${FORMAT}.world`; if (!existsSync(mine)) writeFileSync(mine, Buffer.from(await (await packWorld(meta('fixture'), save(1000))).arrayBuffer())); expect(readdirSync(DIR).filter((f) => f.endsWith('.world')).length).toBe(FORMAT); });
  it('opens the saves of this world, whatever their format', async () => { for (const f of readdirSync(DIR)) { const o = await unpackJson(file(f)); if (o.kind !== KIND) continue; const l = new Life(upgradeSave(o.save).state), t = l.s.time; run(l, 20); expect(l.s.time).toBeCloseTo(t + 20, 3); expect(l.s.beasts.every((b) => Number.isFinite(b.x + b.z + b.head))).toBe(true); } });
  it('the worlds of the old app stay in the archive, whole, and can leave it as a file and come back', async () => {
    const a = await Archive.open(); let n = 0; for (const f of readdirSync(DIR)) { const o = await unpackJson(file(f)); if (o.kind !== OLD_KIND) continue; n++; const m = await a.add(structuredClone(o)), again = await unpackJson(await a.pack(m.id)); expect((again.terrain as { height: string }).height).toBe((o.terrain as { height: string }).height); const was = (o.save as { world: Record<string, unknown> }).world, now = (again.save as { world: Record<string, unknown> }).world; expect(now.tick).toBe(was.tick); expect(now.seed).toBe(was.seed); await a.add(again); await new Promise((r) => setTimeout(r, 3)); } expect(n).toBe(3); expect((await a.worlds()).length).toBe(6);
  });
});
