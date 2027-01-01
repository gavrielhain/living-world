import { describe, expect, it } from 'vitest';
import { World } from '../src/sim/world';

/** Long runs, shared by several test files so that they run side by side. */
export const eras = (seeds: string[]): void => void describe('eras', () => {
  it.each(seeds)('seed %s: lives on for 250 million years without exploding, dying out or freezing into one strain', (seed) => {
    const w = World.create(seed);
    w.advance(1440 * 60);
    expect(w.life.s.total).toBeGreaterThan(5);
    const first = w.life.s.strains[0]!.id;
    let low = 1e9, high = 0;
    for (let i = 0; i < 2500; i++) { w.age(); if (i > 100) { low = Math.min(low, w.life.s.total); high = Math.max(high, w.life.s.total); } }
    const top = [...w.life.s.strains].sort((a, b) => b.total - a.total)[0]!;
    console.info(seed, `total ${low.toFixed(0)}..${high.toFixed(0)}`, `strains ${w.life.s.strains.length}`, `top ${((top.total / w.life.s.total) * 100).toFixed(0)}%`, top.genome.join(''));
    expect(low).toBeGreaterThan(1);
    expect(high).toBeLessThan(1e5);
    expect(top.total / w.life.s.total).toBeLessThan(0.97);
    expect(w.life.s.strains.length).toBeGreaterThan(5);
    expect(top.id).not.toBe(first);
    for (const p of w.life.s.pops) expect(p.every((v) => Number.isFinite(v) && v >= 0)).toBe(true);
    // every living strain can be traced back to the first cell
    for (const st of w.life.s.strains) expect(w.life.line(st.id).at(-1)!.id).toBe(first);
    expect(w.state.temp.every(Number.isFinite)).toBe(true);
  }, 120000);
});
