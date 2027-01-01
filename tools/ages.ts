// Runs worlds without graphics and prints what evolved. Bundle: npx rolldown tools/ages.ts --file X.mjs --platform node
// Usage: node X.mjs [--table] [--pace n] [--end millions] seed...
import { World } from '../src/sim/world';
import { planOf } from '../src/sim/traits';

const args = process.argv.slice(2);
const opt = (k: string, d: number): number => { const i = args.indexOf(k); return i < 0 ? d : Number(args.splice(i, 2)[1]); };
const table = args.includes('--table') && !!args.splice(args.indexOf('--table'), 1);
const pace = opt('--pace', 1), end = opt('--end', 3800);
for (const seed of args) {
  const w = World.create(seed), t0 = Date.now();
  w.bio.s.pace = pace;
  const steps = end * 2, at = (tick: number): number => Math.round(tick / 525600 / 1e6);
  let early = 0, ways = 0, rules = 0, dyings = 0, hold = 0, longest = 0, last = 0;
  const marks = new Set([100, 300, 500, 1000, 1500, 2000, 2500, 3000, 3500, 3800]);
  const firsts: string[] = [], other: string[] = [], series: number[] = [];
  for (let i = 1; i <= steps; i++) {
    w.age(500000);
    for (const e of w.bio.events.splice(0)) {
      if (e.kind === 'dying') dyings++;
      if (e.kind === 'first') firsts.push(`${e.key}@${at(e.tick)}`);
      else if (e.kind === 'rule') { rules++; longest = Math.max(longest, i - hold); hold = i; } else if (e.kind === 'dying' || e.kind === 'meteor' || e.kind === 'rust' || e.kind === 'oxygen' || e.kind === 'landfall' || e.kind === 'green') other.push(`${e.kind}${e.key ?? ''}@${at(e.tick)}`);
    }
    if (i === 600) { early = w.bio.kinds(); ways = new Set(w.bio.s.species.filter((q) => q.total > 0.5).map((q) => { const c = w.bio.home(q), L = w.bio.ledger(w.bio.bodies[q.slot]!, c, q.slot, w.bio.amount(c, q.slot)); return (['gas', 'soup', 'dead', 'light', 'prey'] as const).reduce((a, k) => (L[k] > L[a] ? k : a), 'gas' as 'gas' | 'soup' | 'dead' | 'light' | 'prey'); })).size; }
    if (i % 200 === 0) series.push(w.bio.kinds());
    if (!table && marks.has(i / 2)) {
      const plans: Record<string, number> = {};
      for (const q of w.bio.s.species) if (q.total > 0.5) { const p = planOf(q.genome); plans[p] = (plans[p] ?? 0) + 1; }
      const top = [...w.bio.s.species].sort((a, b) => b.total - a.total)[0];
      const p = w.bio.s.pages.at(-1)!;
      console.log(`${String(i / 2).padStart(4)}M kinds ${w.bio.kinds()}/${w.bio.s.species.length} made ${w.bio.s.next - 1} mass ${w.bio.s.total.toFixed(0)} rank ${p.rank.toFixed(0)} O2 ${(w.state.air.oxygen * 100).toFixed(1)}% Fe ${w.state.air.iron.toFixed(2)} T ${p.temp.toFixed(0)} ice ${(p.ice * 100).toFixed(0)}% top ${top ? planOf(top.genome) : '-'} ${(p.top * 100).toFixed(0)}% [${(() => { const r = { light: 0, graze: 0, hunt: 0, other: 0 }; for (const q of w.bio.s.species) { if (q.total <= 0.5) continue; const b = w.bio.bodies[q.slot]!; const c = w.bio.home(q), L = w.bio.ledger(b, c, q.slot, 1), m = Math.max(L.light, L.prey, L.gas, L.soup, L.dead); if (m === L.light) r.light++; else if (m === L.prey) { if (b.hunt >= Math.max(b.graze, b.filter)) r.hunt++; else r.graze++; } else r.other++; } return `L${r.light} G${r.graze} H${r.hunt} o${r.other}`; })()}] ${Object.entries(plans).map(([a, b]) => a + b).join(' ')}`);
    }
    last = i;
  }
  longest = Math.max(longest, last - hold);
  const f = (k: string): number => w.bio.s.firsts.find((q) => q.key === k)?.tick ?? -1;
  const yes = (k: string): string => (f(k) < 0 ? '-' : String(at(f(k))));
  const animal = w.bio.s.firsts.filter((q) => q.key === 'nerves' || q.key === 'eye').length;
  const land = ['landfilm', 'fern', 'tree', 'landbug', 'beast'].map(f).filter((q) => q >= 0);
  const plants = ['fern', 'tree'].map(f).filter((q) => q >= 0), beasts = ['landbug', 'beast'].map(f).filter((q) => q >= 0), folk = w.state.folk.list;
  if (table) console.log(JSON.stringify({ seed, early, ways, wings: yes('wings'), flower: yes('flower'), dyings, landplant: plants.length ? at(Math.min(...plants)) : '-', landanimal: beasts.length ? at(Math.min(...beasts)) : '-', village: folk.some((p) => p.villages.length) ? at(Math.min(...folk.filter((p) => p.villages.length).map((p) => p.since))) : '-', peoples: folk.length, living: folk.filter((p) => p.gone < 0).length, dry: folk.filter((p) => !p.wet).length, ashore: w.bio.s.species.filter((q) => q.total > 0.5 && ['bug', 'snail', 'worm', 'beast', 'flyer', 'folk'].includes(planOf(q.genome)) && w.elev[w.bio.home(q)]! > 0).length, villages: folk.reduce((a, p) => a + p.villages.filter((v) => v.lost < 0).length, 0), body: yes('body'), nerves: animal ? yes('nerves') : '-', eye: yes('eye'), land: land.length ? at(Math.min(...land)) : '-', beast: yes('beast'), brain: yes('brain'), tools: yes('tools'), speech: yes('speech'), kinds: w.bio.kinds(), series, rules, longest: longest / 2, o2: +w.state.air.oxygen.toFixed(3), sec: Math.round((Date.now() - t0) / 1000) }));
  else console.log(`== ${seed} ${firsts.join(' ')}\n   ${other.join(' ')}\n   rules ${rules} longest ${longest / 2}M  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
