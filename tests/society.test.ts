import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { unpackWorld, upgradeSave, type SaveData } from '../src/app/save';
import type { People } from '../src/sim/folk';
import { Journey } from '../src/sim/journey';
import { Reporter, worldNumber } from '../src/sim/report';
import type { Talk } from '../src/sim/society';
import { World } from '../src/sim/world';
import type { Edition } from '../src/text/saga/paper';
import { trail } from '../src/text/saga/talk';
import { newSaga, Teller } from '../src/text/saga/teller';

/** One village watched for more than a year, day by day, in the world that comes with the app. */
const talks = new Map<string, Talk>(), lines: { who: number; text: string }[] = [], papers: Edition[] = [], deeds = new Set<string>(), rumours = new Map<number, string>();
let p: People, w: World, trip: Journey, say: Teller, broken = 0, twists = 0, steps = 0, left = '';
beforeAll(async () => {
  const q = await unpackWorld(new Blob([readFileSync('public/worlds/village.world')])), save = upgradeSave(q.save) as SaveData;
  w = new World(save.world, q.terrain); trip = new Journey(w, new Reporter(w)); say = new Teller(newSaga(), worldNumber(w.state.seed));
  p = w.state.folk.list.find((x) => x.gone < 0 && x.villages.some((v) => v.cell === save.view.spot))!;
  w.state.folk.watch = save.view.spot;
  for (let d = 0; d < 260 && papers.length < 34; d++) {
    w.advance(1440); w.folk.drain();
    for (const x of p.deeds) deeds.add(`${x.kind}${x.tick}/${x.a}`);
    const now = trip.folkOf(p);
    for (const t of p.talks ?? []) { const k = `${t.tick}/${t.seed}`; if (talks.has(k)) continue; talks.set(k, t); const s = say.dialogue(now, t); for (const l of s?.lines ?? []) { lines.push({ who: l.who.id, text: l.text }); if (/[{}[\]|]|undefined/.test(l.text + s!.end)) left = l.text + s!.end; } }
    for (const u of p.rumours ?? []) {
      rumours.set(u.id, trail(now, u)?.truth ?? '-'); steps = Math.max(steps, u.path.length);
      u.path.forEach((s, i) => { if (!i) { if (s.by || JSON.stringify(s.claim) !== JSON.stringify(u.truth)) broken++; return; } const own = u.path.slice(0, i).filter((x) => x.to === s.by).at(-1); if (!own) { broken++; return; } const same = JSON.stringify(own.claim) === JSON.stringify(s.claim); if (same === !!s.twist) broken++; if (s.twist) twists++; });
    }
    const e = say.paper(now, w.state.tick); if (e && e.no !== papers.at(-1)?.no) papers.push(structuredClone(e));
  }
}, 120000);

describe('people who speak', () => {
  it('every rumour can be followed back to what really happened', () => {
    expect(rumours.size).toBeGreaterThan(3); expect(broken).toBe(0); expect(twists).toBeGreaterThan(5); expect(steps).toBeGreaterThan(3);
  });
  it('conversations leave no holes in the text and seldom repeat', () => {
    expect(left).toBe(''); expect(lines.length).toBeGreaterThan(200);
    const last = lines.slice(-200).map((l) => l.text); expect(new Set(last).size / last.length).toBeGreaterThan(0.8);
  });
  it('30 papers in a row: every item hangs on something real, no sentence comes back', () => {
    expect(papers.length).toBeGreaterThanOrEqual(30);
    const all = papers.flatMap((e) => [...(e.lead ? [e.lead] : []), ...e.items]), texts = all.map((i) => i.text);
    for (const i of all) { expect(i.text + i.title).not.toMatch(/[{}[\]|]|undefined/); if (i.deed) expect(deeds.has(i.deed)).toBe(true); else if (i.rumour) expect(rumours.has(i.rumour)).toBe(true); else expect(i.tick).toBeLessThanOrEqual(w.state.tick); }
    const twice = texts.filter((t, i) => texts.indexOf(t) !== i); expect(twice.length, twice.join('\n')).toBeLessThanOrEqual(2);
    const shape = papers.map((e) => [e.lead?.kind, ...e.items.map((i) => i.kind)].join()); shape.forEach((s, i) => expect(shape.slice(Math.max(0, i - 15), i)).not.toContain(s));
  });
  it('a voice can be told from the others without the name', () => {
    // learn the words of each one from half of what they said, and guess who said the rest
    const words = (t: string): string[] => t.replace(/[^א-ת ]/g, ' ').split(/\s+/).filter(Boolean), bag = new Map<number, Map<string, number>>(), test: typeof lines = [];
    lines.forEach((l, i) => { if (i % 3 === 0) { test.push(l); return; } const b = bag.get(l.who) ?? new Map<string, number>(); for (const q of words(l.text)) b.set(q, (b.get(q) ?? 0) + 1); bag.set(l.who, b); });
    const V = new Set(lines.flatMap((l) => words(l.text))).size, size = new Map([...bag].map(([k, b]) => [k, [...b.values()].reduce((a, c) => a + c, 0)]));
    const rank = test.filter((l) => bag.has(l.who)).map((l) => [...bag].map(([k, b]) => [k, words(l.text).reduce((s, q) => s + Math.log(((b.get(q) ?? 0) + 0.2) / (size.get(k)! + V * 0.2)), 0)] as const).sort((a, b) => b[1] - a[1]).findIndex(([k]) => k === l.who));
    const top = rank.filter((r) => r === 0).length / rank.length, chance = 1 / bag.size;
    console.log(`voice: first guess ${(top * 100).toFixed(0)}%, by chance ${(chance * 100).toFixed(0)}%, lines ${lines.length}`);
    expect(top).toBeGreaterThan(chance * 3);
  });
  it('a meeting in front of us is a real one', () => {
    const [a, b] = p.persons.filter((q) => (w.state.tick - q.born) / 525600 > 18), t = w.folk.encounter(p, a!.id, b!.id);
    if (t) { expect([a!.id, b!.id]).toContain(t.a); expect(p.talks!.at(-1)).toBe(t); }
  });
});
