import { Journey, type SkipReport } from '../src/sim/journey';
import { Reporter } from '../src/sim/report';
import { World } from '../src/sim/world';

/** Runs a journey to its end, as the app's worker does. */
export function travel(w: World, rep: Reporter, years: number, until?: string, track: number[] = []): SkipReport {
  const g = new Journey(w, rep).travel(years, until, track);
  for (;;) { const q = g.next(); if (q.done) return q.value; }
}
export const grown = (seed: string, millions: number): World => { const w = World.create(seed); for (let i = 0; i < millions * 2; i++) { w.age(500000); w.bio.events.length = 0; } return w; };
