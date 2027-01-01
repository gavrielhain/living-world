import { describe, expect, it } from 'vitest';
import { World } from '../src/sim/world';

const here = (w: World, cell: number): number => w.life.s.pops.reduce((s, p) => s + p[w.life.at[cell]!]!, 0);
const busiest = (w: World): number => w.life.home([...w.life.s.strains].sort((a, b) => b.total - a.total)[0]!);

describe('watching', () => {
  it('a place watched closely and the same place left to numbers end up alike', () => {
    for (const seed of ['c', 'e5', '2']) {
      const a = World.create(seed), b = World.create(seed);
      for (let i = 0; i < 300; i++) { a.age(); b.age(); }
      a.advance(1440); b.advance(1440);
      const cell = busiest(a);
      b.crew.open(cell);
      let sa = 0, sb = 0, born = 0, died = 0;
      for (let d = 0; d < 40; d++) { a.advance(1440); b.advance(1440); if (d >= 10) { sa += here(a, cell); sb += here(b, cell); } for (const n of b.crew.news) { if (n.what === 'born') born++; if (n.what === 'died') died++; } b.crew.news = []; }
      console.info(seed, `numbers ${(sa / 30).toFixed(2)} individuals ${(sb / 30).toFixed(2)} born ${born} died ${died} on stage ${b.crew.s.list.length}`);
      expect(sb / sa).toBeGreaterThan(0.7);
      expect(sb / sa).toBeLessThan(1.4);
      expect(born).toBeGreaterThan(20);
    }
  }, 60000);
});
