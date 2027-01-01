// Lives without graphics: node X.mjs <file.world> <places> <seconds> [thoughts|lives|memories|all]
import { readFileSync } from 'node:fs';
import { unpackWorld, type SaveData } from '../src/app/save';
import { Stage, type Arena } from '../src/life/stage';
import { Reporter } from '../src/sim/report';
import { World } from '../src/sim/world';
import { lifeStory, memories, temperText, thought } from '../src/text/saga/mind';
import { whyText } from '../src/text/saga/why';
const [file, places, secs, what = 'all'] = process.argv.slice(2);
const q = await unpackWorld(new Blob([readFileSync(file!)])), w = new World((q.save as SaveData).world, q.terrain), rep = new Reporter(w), b = w.bio;
const sea: Arena = { w: 1080, h: 700, medium: 'water', bottom: 688, floor: () => 520, solid: () => false, rocks: [], perches: [], vents: [{ x: 400, y: 500, r: 9 }] }, land: Arena = { ...sea, medium: 'air', floor: () => 470, vents: [] };
const at = [...Array(b.n).keys()].filter((c) => rep.residents(c).some((r) => r.genome[0]! > 3)).filter((_, i, l) => i % Math.max(1, Math.floor(l.length / Number(places))) === 0).slice(0, Number(places));
const tally: Record<string, number> = {}; let lives = 0, lines = 0;
for (const c of at) {
  const s = new Stage(b.sea[c] ? sea : land, 'l' + c, false); s.fill(rep.residents(c));
  const sky = { night: false, rain: false, sea: !!b.sea[c] };
  console.log(`\n== ${b.sea[c] ? 'ים' : 'יבשה'} ${c}: ${s.kinds.map((k) => k.name).join(', ')}`);
  for (let i = 0; i < Number(secs) * 20; i++) {
    sky.night = Math.sin(i / 20 / 30) < -0.4; s.step(1 / 20, sky.night ? 1 : 0);
    for (const a of s.agents) if (i % 20 === 0 && a.mind && !a.dead) tally[a.why] = (tally[a.why] ?? 0) + 1;
    if ((what === 'thoughts' || what === 'all') && i % 160 === 80) { const l = s.agents.filter((a) => a.mind && !a.dead), a = l[(i * 7) % Math.max(1, l.length)]; if (a) { const t = thought(a, s, sky, i); if (t) { lines++; console.log(`[${a.mind!.level}] ${a.k.name} (${whyText(a, s)}): ${t}`); } } }
    if (what === 'lives' || what === 'all') for (const n of s.notes) if (n.what === 'death' && n.a.mind && n.a.mind.life.length > 2 && lives < 200) { lives++; console.log(`* ${n.a.k.name} [${n.a.mind.level}] ${temperText(n.a)}: ${lifeStory(n.a)}`); }
    s.notes.length = 0;
  }
  if (what === 'memories' || what === 'all') for (const a of s.agents.filter((q) => q.mind && q.mind.mem.length > 1).slice(0, 4)) console.log(`~ ${a.k.name}: ${memories(a, s.time).map((m) => m.text + ` (${m.clear.toFixed(1)})`).join(' | ')}`);
}
console.log(JSON.stringify(tally), lives, lines);
