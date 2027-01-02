// Lives told out of real evenings. npx rolldown tools/life-stories.ts --file X.mjs --platform node && node X.mjs seed evenings [all]
import { tell } from '../src/story/teller';
import { nextEvening } from '../src/valley/evening';
import { EVENING, Life } from '../src/valley/life';
const [seed, n, all] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? 6), process.argv[4]]; const L = Life.begin(seed, process.env.REALM);
for (let e = 0; e < n; e++) { for (let i = 0; i < EVENING * 15; i++) L.step(1 / 15); if (e < n - 1) nextEvening(L); }
const s = L.pack(); const who = all ? s.people.map((p) => p.id) : [s.hero!]; for (const id of who) { const t = tell(s, id); if (!t || (all && t.chapters.length < 2 && !t.ended)) continue; console.log(`\n######## ${t.title}  (${t.name}, ${s.people.find((p) => p.id === id)!.kind}, seed ${seed}${t.ended ? ', ended' : ''})`); for (const c of t.chapters) console.log(`\n== ${c.evening}. ${c.title}\n${c.text.join('\n')}`); }
