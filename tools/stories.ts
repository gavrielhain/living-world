// Writing samples from real simulations. Bundle: npx rolldown tools/stories.ts --file X.mjs --platform node
// node X.mjs era <seed> <millions,millions,...>   chapters after skips, as a player would read them
// node X.mjs news <seed> <millions> <count>       world news while time runs fast
// node X.mjs folk <file.world|seed> <millions> <days>   a village, day by day
import { readFileSync } from 'node:fs';
import { Narrator } from '../src/app/narrator';
import { unpackWorld, type SaveData } from '../src/app/save';
import { Journey } from '../src/sim/journey';
import { Reporter, worldNumber } from '../src/sim/report';
import { World } from '../src/sim/world';
import { newSaga } from '../src/text/saga/teller';

const [mode, seed, a, b] = process.argv.slice(2);
const load = async (s: string): Promise<World> => { if (!s.endsWith('.world')) return World.create(s); const q = await unpackWorld(new Blob([readFileSync(s)])); return new World((q.save as SaveData).world, q.terrain); };
const w = await load(seed!), rep = new Reporter(w), trip = new Journey(w, rep), say = new Narrator(newSaga(), [], worldNumber(w.state.seed));
const go = (years: number, until?: string) => { const g = trip.travel(years, until, say.teller.track); for (;;) { const q = g.next(); if (q.done) return q.value; } };
const at = (): string => `${Math.round(w.state.tick / 525600 / 1e6)} מיליון שנה`;
if (mode === 'era') for (const m of a!.split(',')) {
  const r = m === 'e' ? go(1e9, 'event') : go(Number(m) * 1e6), e = say.era(r);
  console.log(`\n### ${e.title}  (${m === 'e' ? 'עד האירוע הבא' : m + ' מיליון'}; עכשיו ${at()}, ${r.after.species} מינים)\n`);
  for (const p of e.paras) console.log(p + '\n');
} else if (mode === 'news') {
  if (Number(a)) w.age(Number(a) * 1e6 > 0 ? 1 : 1);
  for (let i = 0; i < Number(a) * 2; i++) w.age(500000);
  rep.drain(); w.folk.drain();
  for (let n = 0; n < Number(b); ) { w.age(500000); say.events(rep.drain(), trip.folkNews()); for (const f of say.firsts.splice(0)) { console.log(`${++n}. [${at()}] **${f.title}** ${f.text}`); } const c = say.next(30, false, { night: false, rain: false }); if (c) console.log(`${++n}. [${at()}] ${c.text}`); if (w.state.tick / 525600 > 5.2e9) break; }
} else if (mode === 'folk') {
  for (let i = 0; i < Number(a) * 2; i++) w.age(500000);
  rep.drain(); w.folk.drain();
  let n = 0;
  for (let d = 0; d < Number(b); d++) { w.advance(1440); say.events(rep.drain(), trip.folkNews()); const c = say.next(30, false, { night: false, rain: false }); if (c) console.log(`${++n}. [יום ${d + 1}] ${c.text}`); }
}
