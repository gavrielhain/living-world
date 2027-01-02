import { clamp } from '../gfx/m34';
import { small, type Beast, type Kind } from './beast';
import { WIDTH } from './land';
import { Life } from './life';
/** How many of each kind the valley can feed, and how few make others come. Estimates, not measured facts. */
const MOST: Record<Kind, number> = { trike: 8, edmo: 9, rex: 3, anky: 2, quetz: 3 }, FEW: Record<Kind, number> = { trike: 4, edmo: 4, rex: 1, anky: 1, quetz: 2 };
/** Years: when it is grown enough to have young, and how long it may live. */
const SPAN: Record<Kind, [number, number]> = { trike: [8, 33], edmo: [6, 24], rex: [14, 29], anky: [9, 32], quetz: [6, 26] };
/** The sun sets, months go by, and we come back on another evening. What happened meanwhile is told in deeds, like everything else. */
export function nextEvening(L: Life): number {
  const s = L.s, d = L.d, months = Math.round(d.in(4, 8)), K = Object.keys(MOST) as Kind[]; s.evening++; s.dusk = 0; s.months += months; s.rain = s.wet = 0; L.lead = undefined; L.event('evening', 0, months);
  const end = (b: Beast, how: 'wounds' | 'age' | 'alone'): void => { const by = [...b.wounds].reverse().find((w) => w.who)?.who; L.die(b, how, how === 'wounds' ? L.get(by) : undefined); };
  for (const b of L.alive) { b.age += months / 12; const mom = b.did.guardian ?? b.mother; if (b.hp < 0.35 && d.next() < (b.kind === 'rex' ? 0.2 : 0.5)) end(b, 'wounds'); else if (b.age > SPAN[b.kind][1] && d.next() < 0.45) end(b, 'age'); else if (b.age < 1.3 && b.mother && !L.get(mom) && d.next() < 0.5) end(b, 'alone'); }
  for (const b of s.beasts.filter((q) => q.dead)) L.forget(b);
  for (const b of s.beasts) { b.size = Math.max(b.size, Life.grown(b.kind, b.age)); if (b.did.small && !small(b)) { delete b.did.small; L.deed('grew', b); } else if (small(b)) b.did.small = 1; }
  for (const k of K) {
    const all = (): Beast[] => s.beasts.filter((b) => b.kind === k); let list = all();
    if (list.length > MOST[k] - 1) { const go = list.filter((b) => b.male && b.age > SPAN[k][0] * 0.7 && b.id !== s.hero).sort((a, b) => a.age - b.age)[0]; if (go) { L.deed('left', go); L.forget(go); } } list = all();
    const dads = list.filter((b) => b.male && b.age >= SPAN[k][0]); let born = 0; if (dads.length) for (const m of list) { if (m.male || m.age < SPAN[k][0] || born >= (k === 'edmo' ? 2 : 1) || all().length >= MOST[k] || list.some((c) => c.mother === m.id && c.age < (k === 'rex' ? 4 : 1.5)) || d.next() > (k === 'rex' ? 0.3 : 0.62)) continue; const c = L.add(k, m.x, m.z, { age: clamp(months / 12, 0.3, 0.7), mother: m.id, father: d.pick(dads).id, born: s.evening }); c.did.small = 1; L.deed('born', c, m); born++; }
    for (let n = all().length; n < FEW[k]; n++) { const has = all(), male = has.length ? !has.some((b) => b.male && b.age >= SPAN[k][0]) || (has.some((b) => !b.male) && d.next() < 0.4) : d.next() < 0.5; L.deed('came', L.add(k, 60, 15, { male, age: d.in(SPAN[k][0] + 1, SPAN[k][0] + 9) })); }
  }
  settle(L); return months;
}
/** Everyone in a new place: each herd together, each young one near its mother, and the hunters far from all. */
function settle(L: Life): void {
  const s = L.s, d = L.d, a = d.in(38, 80), b = a + d.in(48, 66), flip = d.next() < 0.5, at: Record<Kind, number> = { trike: flip ? a : b, edmo: flip ? b : a, anky: (a + b) / 2, rex: d.next() < 0.5 && a > 60 ? 12 : WIDTH - 18, quetz: d.in(40, 180) }, taken: [number, number][] = [];
  L.land.things.forEach((t) => { if (t.food !== undefined) t.food = 1; if (t.burnt && d.next() < 0.4) delete t.burnt; }); L.steps = []; L.puffs = []; L.blood = []; L.bolts = []; L.glows = []; L.frames.clear();
  for (const c of [...s.beasts].sort((p, q) => q.size - p.size)) {
    const m = L.get(c.did.guardian ?? c.mother), near = m && c.size < 0.75, cx = near ? m.x : at[c.kind], cz = near ? m.z : 15; let p: [number, number] = [cx, cz]; for (let i = 0; i < 30; i++) { const r = near ? 7 : 8 + i * 0.5; p = L.ways.open(clamp(cx + d.in(-r, r) * 1.6, 8, WIDTH - 8), clamp(cz + d.in(-r, r), 4, 27)); if (!taken.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < 6.5)) break; } taken.push(p);
    Object.assign(c, { x: p[0], z: p[1], y: 0, v: 0, spin: 0, head: d.next() < 0.5 ? d.in(-0.4, 0.4) : Math.PI + d.in(-0.4, 0.4), hunger: c.kind === 'rex' ? d.in(0.38, 0.6) : d.in(0.25, 0.7), thirst: d.in(0.1, 0.65), tired: d.in(0, 0.5), wind: 1, hp: Math.max(c.hp, d.in(0.85, 1)), fear: 0, act: 'idle', until: 0, next: s.time + d.in(0.1, 2), path: [], waits: 0, frozen: 0, tries: 0 }); delete c.goal; delete c.danger; delete c.blow; for (const w of c.wounds) w.fresh = 0; for (const k of ['again', 'struck', 'grief', 'strayed', 'nograze', 'nodrink', 'nofeed', 'played', 'hops']) delete c.did[k];
    if (c.kind === 'quetz' && d.next() < 0.5) { c.y = 12; c.v = 10; c.hunger = 0.2; c.goal = { what: 'fly', x: WIDTH - c.x, z: 30, run: 1, there: false, since: s.time, why: c.male ? 'דואה על האוויר החם ומחפש מזון מלמעלה' : 'דואה על האוויר החם ומחפשת מזון מלמעלה' }; }
  }
}
