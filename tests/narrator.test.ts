import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Narrator } from '../src/app/narrator';
import type { Entry } from '../src/app/save';
import { Reporter } from '../src/sim/report';
import { World } from '../src/sim/world';
import { newStoryMemory } from '../src/text/story/teller';

/** The real narrator beside really simulated cells, exactly as the app runs it. */
it('fifty texts in a row beside living cells never repeat and always say something', () => {
  const out: string[] = [];
  for (const [seed, ages] of [['גחלת', 30], ['e5', 900]] as const) {
    const w = World.create(seed), r = new Reporter(w), book: Entry[] = [], mem = newStoryMemory();
    const n = new Narrator(mem, book, 5);
    for (let i = 0; i < ages; i++) w.age();
    w.advance(1440);
    r.drain();
    const g = w.life.glow();
    const places = [...g.keys()].filter((c) => g[c]! > 0).sort((a, b) => g[b]! - g[a]!);
    const said: string[] = [];
    let at = -1;
    for (let sec = 0; said.length < 50 && sec < 2400; sec += 0.5) {
      const go = Math.floor(sec / 300); // a new place every five minutes
      if (go !== at) { at = go; w.crew.open(places[Math.floor((places.length - 1) * [0, 0.5, 0.02, 0.8, 0.1, 0.95, 0.3, 0.6][at % 8]!)]!); n.entered(); }
      if (sec % 300 === 20) w.crew.keep(w.crew.s.list.at(-1)?.id ?? 0, true);
      w.advance(sec % 300 < 150 ? 6 : 60);
      n.tales(r.drain());
      n.crew(structuredClone(r.crew()), sec);
      w.crew.news = [];
      const c = n.next(0.5, true);
      if (c) said.push(c.text);
    }
    out.push(`\n# ${seed}\n`, ...said.map((x, i) => `${i + 1}. ${x}`));
    if (process.env.LW_STORY) writeFileSync(process.env.LW_STORY, out.join('\n'));
    expect(said.length).toBe(50);
    expect(new Set(said).size).toBe(50);
    for (const x of said) expect(x).not.toMatch(/[{}#|]|undefined|NaN/);
  }
}, 60000);
