// A village without graphics: node X.mjs <file.world> <days> [stats|talks|papers|rumours]
import { readFileSync } from 'node:fs';
import { unpackWorld, type SaveData } from '../src/app/save';
import { Journey } from '../src/sim/journey';
import { Reporter, worldNumber } from '../src/sim/report';
import { World } from '../src/sim/world';
import { newSaga, Teller } from '../src/text/saga/teller';
import { trail } from '../src/text/saga/talk';
const [file, days, mode = 'talks', which = '0', limit = '100'] = process.argv.slice(2);
const q = await unpackWorld(new Blob([readFileSync(file!)])), w = new World((q.save as SaveData).world, q.terrain), trip = new Journey(w, new Reporter(w)), say = new Teller(newSaga(), worldNumber(w.state.seed));
const live = w.state.folk.list.filter((p) => p.gone < 0), P = live[Number(which)]!, seen = new Set<string>(), tally: Record<string, number> = {};
let n = 0;
const name = (id: number): string => { const a = P.persons.find((x) => x.id === id) ?? P.legends.find((x) => x.id === id); return a ? `${a.name} (${a.temper})` : '?'; };
console.log(`# ${P.name}, ${P.wet ? 'ים' : 'יבשה'}, ${Object.keys(P.skills).join(' ')}`);
for (let d = 0; d < Number(days) && n < Number(limit); d++) {
  w.advance(1440); w.folk.drain();
  for (const t of P.talks ?? []) { const k = `${t.tick}/${t.seed}`; if (seen.has(k)) continue; seen.add(k); tally[`${t.aim}:${t.out}`] = (tally[`${t.aim}:${t.out}`] ?? 0) + 1;
    if (mode === 'talks') { const s = say.dialogue(trip.folkOf(P), t); if (s) { n++; console.log(`\n${n}. [${t.aim}] ${name(t.a)} → ${name(t.b)}`); for (const l of s.lines) console.log(`${l.who.name}: ${l.text}`); if (s.end) console.log(`— ${s.end}`); } } }
  if (mode === 'papers') { const before = say.papers(P.species).at(-1)?.no ?? 0, e = d % 2 ? say.paper(trip.folkOf(P), w.state.tick) : null; if (e && e.no > before) { n++; console.log(`\n=== ${e.name}, גיליון ${e.no} (${e.sub})`); for (const i of [...(e.lead ? [e.lead] : []), ...e.items]) console.log(`[${i.kind}] ${i.title} | ${i.text}`); } }
}
if (mode === 'rumours') for (const p of live) for (const u of (p.rumours ?? []).filter((x) => x.path.length > 3).slice(0, 2)) { const t = trail(trip.folkOf(p), u); if (t) { console.log(`\nמה שקרה: ${t.truth}`); for (const s of t.steps) console.log(`  ${s.from?.name ?? 'ראה בעצמו'} → ${s.to?.name}: ${s.text}${s.believed ? '' : ' (לא האמין)'}${s.twist ? ` [${s.twist}]` : ''}`); } }
console.log(JSON.stringify(tally));
