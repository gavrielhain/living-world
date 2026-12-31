import { describe, expect, it } from 'vitest';
import { World, grid } from '../src/sim/world';

const stats = (w: World) => {
  const { temp, ice, wet } = w.state;
  let mean = 0, area = 0, iceS = 0, wetS = 0;
  for (let i = 0; i < w.g.n; i++) { mean += temp[i]!; area += w.elev[i]! > 0 ? 1 : 0; iceS += ice[i]!; wetS += wet[i]!; }
  const n = w.g.n;
  return { mean: mean / n, min: Math.min(...temp), max: Math.max(...temp), land: area / n, ice: iceS / n, wet: wetS / n, vents: w.terrain.vents.length, volc: w.terrain.volcanoes.length };
};

describe('planet', () => {
  it('covers the sphere with about four thousand linked cells', () => {
    const g = grid();
    expect(g.n).toBe(4002);
    for (let i = 0; i < g.n; i++) expect([...g.near.slice(i * 6, i * 6 + 6)].filter((q) => q >= 0).length).toBeGreaterThanOrEqual(5);
  });
  it('gives different, sane planets for different seeds', () => {
    const seen = new Set<string>();
    for (const seed of ['1', '2', '3', '4', '5', 'שלום']) {
      const w = World.create(seed);
      const s = stats(w);
      console.info(seed, Object.entries(s).map(([k, v]) => `${k}=${v.toFixed(2)}`).join(' '));
      expect(w.state.temp.every(Number.isFinite)).toBe(true);
      expect(s.mean).toBeGreaterThan(-5);
      expect(s.mean).toBeLessThan(45);
      expect(s.max).toBeLessThan(75);
      expect(s.land).toBeGreaterThan(0.08);
      expect(s.land).toBeLessThan(0.45);
      expect(s.vents).toBeGreaterThanOrEqual(8);
      seen.add(s.land.toFixed(4) + s.mean.toFixed(3));
    }
    expect(seen.size).toBe(6);
  }, 60000);
  it('is deterministic, and one long step equals many short ones', () => {
    const a = World.create('same'), b = World.create('same');
    a.advance(100000);
    for (let i = 0; i < 1000; i++) b.advance(100);
    expect(b.state.tick).toBe(a.state.tick);
    expect(b.state.temp).toEqual(a.state.temp);
    expect(b.state.ice).toEqual(a.state.ice);
    expect(b.terrain.height).toEqual(a.terrain.height);
  }, 60000);
});
