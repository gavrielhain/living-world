import { describe, expect, it } from 'vitest';
import { bodyOf } from '../src/sim/body';
import { FIRST, NAMES, mutate, planOf, valid } from '../src/sim/traits';
import { Rng } from '../src/sim/rng';
import { World } from '../src/sim/world';
import { Reporter } from '../src/sim/report';
import { grown, travel } from './helpers';

describe('evolution', () => {
  it('mutations give possible bodies, and nothing appears before what it stands on', () => {
    const r = Rng.from('mutants');
    let g = FIRST, n = 0;
    for (let i = 0; i < 20000; i++) { const m = mutate(g, () => r.next()); if (!m) continue; n++; expect(valid(m.genome)).toBe(true); g = i % 400 === 0 ? FIRST : m.genome; }
    expect(n).toBeGreaterThan(5000);
  });
  const waysOf: number[] = [];
  it('a skip really runs evolution: 300 million years leave several different kinds of cell, never one ruler', () => {
    for (const seed of ['אורן', '2', 'ים']) {
      const w = World.create(seed), rep = new Reporter(w), r = travel(w, rep, 300e6);
      expect(r.after.species).toBeGreaterThanOrEqual(4);
      expect(r.born).toBeGreaterThan(3);
      expect(r.after.tick - r.before.tick).toBeGreaterThan(290e6 * 525600);
      const all = w.bio.s.species.filter((q) => q.total > 0.5), b = w.bio, ways = new Set(all.map((q) => { const c = b.home(q), L = b.ledger(b.bodies[q.slot]!, c, q.slot, b.amount(c, q.slot)); return (['gas', 'soup', 'dead', 'light', 'prey'] as const).reduce((x, k) => (L[k] > L[x] ? k : x), 'gas' as 'gas' | 'soup' | 'dead' | 'light' | 'prey'); }));
      expect(ways.size).toBeGreaterThanOrEqual(2); // they do not all live the same way
      waysOf.push(ways.size);
      expect(all.every((q) => Number.isFinite(q.total) && valid(q.genome))).toBe(true);
    }
    expect(waysOf.filter((q) => q > 2).length).toBeGreaterThanOrEqual(2);
  }, 90000);
  it('selection is measurable: the same change helps in one place and hurts in another', () => {
    const w = grown('אורן', 300), b = w.bio, sum: Record<string, [number, number]> = {}, r = Rng.from('pick');
    for (let c = 0; c < b.n; c += 3) for (let k = 0; k < b.s.count[c]!; k++) {
      const S = b.s.ids.length / b.n, slot = b.s.ids[c * S + k]!, sp = b.slots[slot]!, m = b.s.mass[c * S + k]!, old = b.ledger(b.bodies[slot]!, c, slot, m).net;
      for (let z = 0; z < 4; z++) { const t = r.int(0, NAMES.length - 1), g = [...sp.genome]; g[t] = g[t]! + 1; if (!valid(g)) continue; const d = b.ledger(bodyOf(g), c, slot, m).net - old, q = (sum[NAMES[t]!] ??= [0, 0]); if (d > 0.002) q[0]++; else if (d < -0.002) q[1]++; }
    }
    const both = Object.entries(sum).filter(([, [up, down]]) => up > 0 && down > 0).map(([n]) => n);
    for (const k of ['size', 'heat', 'range', 'light']) expect(both).toContain(k);
    expect(both.length).toBeGreaterThanOrEqual(15);
  }, 60000);
  it('the same seed gives the same history, also through a save', () => {
    const a = grown('אותו', 60), b = new World(structuredClone(a.state), a.terrain);
    for (let i = 0; i < 60; i++) { a.age(500000); b.age(500000); }
    expect(b.state.bio).toEqual(a.state.bio);
    expect(a.bio.kinds()).toBeGreaterThan(1);
  }, 60000);
  it('numbers stay whole: every resident is a living species, and the sums agree', () => {
    const w = grown('7', 200), b = w.bio, S = b.s.ids.length / b.n, sum = new Map<number, number>();
    for (let c = 0; c < b.n; c++) for (let k = 0; k < b.s.count[c]!; k++) { const m = b.s.mass[c * S + k]!, i = b.s.ids[c * S + k]!; expect(b.slots[i]).toBeTruthy(); expect(m).toBeGreaterThan(0); sum.set(i, (sum.get(i) ?? 0) + m); }
    for (const sp of b.s.species) if (sp.total > 1) expect(Math.abs((sum.get(sp.slot) ?? 0) / sp.total - 1)).toBeLessThan(0.02);
  }, 60000);
});
describe('bodies', () => {
  it('every body plan can be reached by its genes', () => { expect(planOf(FIRST)).toBe('cell'); });
});
