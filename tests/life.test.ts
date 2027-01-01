import { describe, expect, it } from 'vitest';
import { FIRST } from '../src/sim/genes';
import { AGE_YEARS } from '../src/sim/life';
import { World } from '../src/sim/world';

const busiest = (w: World): number => w.life.home([...w.life.s.strains].sort((a, b) => b.total - a.total)[0]!);

describe('life', () => {
  it('natural selection is measurable: the first cell loses to its own descendants', () => {
    for (const seed of ['גחלת', 'c', 'e5']) {
      const w = World.create(seed);
      for (let i = 0; i < 1500; i++) w.age();
      const old = w.life.add([...FIRST], 0, [], 0);
      const mine = w.life.s.pops.at(-1)!;
      // half of every place is handed to the ancestor
      w.life.s.pops.slice(0, -1).forEach((p) => p.forEach((v, j) => { mine[j]! += v / 2; p[j] = v / 2; }));
      w.life.count();
      const before = old.total / w.life.s.total;
      for (let i = 0; i < 60; i++) w.age();
      const after = old.total / w.life.s.total;
      console.info(seed, `ancestor share ${before.toFixed(2)} -> ${after.toFixed(3)}`);
      expect(before).toBeCloseTo(0.5, 1);
      expect(after).toBeLessThan(0.3);
    }
  }, 60000);

  it('zoom levels agree: looking closely neither creates nor destroys anyone', () => {
    const w = World.create('c');
    for (let i = 0; i < 500; i++) w.age();
    w.advance(1440);
    const cell = busiest(w), j = w.life.at[cell]!;
    const before = w.life.s.pops.map((p) => p[j]!);
    w.crew.open(cell);
    expect(w.crew.s.list.length).toBeGreaterThan(8);
    w.life.s.pops.forEach((p, k) => expect(Math.abs(p[j]! - before[k]!)).toBeLessThanOrEqual(before[k]! * 1e-5 + 1e-8));
    w.crew.close();
    w.life.s.pops.forEach((p, k) => expect(Math.abs(p[j]! - before[k]!)).toBeLessThanOrEqual(before[k]! * 1e-5 + 1e-8));
  }, 60000);

  it('same seed and same actions give the same world, also through a save', () => {
    const a = World.create('same'), b = World.create('same');
    const act = (w: World, chunk: number): World => {
      for (let i = 0; i < 120; i++) w.age();
      const cell = busiest(w);
      w.crew.open(cell);
      w.crew.keep(w.crew.s.list[0]!.id, true);
      for (let t = 0; t < 7200; t += chunk) w.advance(chunk);
      const again = new World(structuredClone(w.state), w.terrain);
      again.advance(1440);
      again.crew.close();
      again.advance(1440);
      for (let i = 0; i < 40; i++) again.age(AGE_YEARS / 10);
      again.advance(360);
      return again;
    };
    expect(act(a, 7200).state).toEqual(act(b, 90).state);
  }, 60000);
});
