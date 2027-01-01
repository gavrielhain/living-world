import { expect, it } from 'vitest';
import { grown } from './helpers';

// the long road, in a few worlds: bodies, and never one kind that holds everything for good
it('most worlds reach many-celled life, with many kinds at once', () => {
  let bodies = 0;
  for (const seed of ['4', '7', '1']) {
    const w = grown(seed, 2300), s = w.bio.s;
    if (s.firsts.some((f) => f.key === 'body')) bodies++;
    expect(w.bio.kinds()).toBeGreaterThan(20);
    expect(Math.max(...s.species.map((q) => q.total)) / s.total).toBeLessThan(0.8);
  }
  expect(bodies).toBeGreaterThanOrEqual(2);
}, 600000);
