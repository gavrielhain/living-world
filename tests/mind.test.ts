import { describe, expect, it } from 'vitest';
import { Mind, soundMind } from '../src/life/mind';
import { Stage, type Agent, type Arena } from '../src/life/stage';
import { Reporter } from '../src/sim/report';
import { COUNT, T, type Trait } from '../src/sim/traits';
import { becauseText, lifeStory, memories, musing, temperText } from '../src/text/saga/mind';
import { grown } from './helpers';

const water: Arena = { w: 1080, h: 700, medium: 'water', bottom: 688, floor: () => 520, solid: () => false, rocks: [], perches: [], vents: [] };
const clean = (t: string): void => { expect(t).not.toMatch(/[{}#|]|undefined|NaN|\s{2}/); };
/** Real species of a real world, given the brains that later ages give. */
const w = grown('אורן', 250), rep = new Reporter(w);
function wise(seed: string): ReturnType<Reporter['residents']> {
  const c = [...Array(w.bio.n).keys()].filter((i) => w.bio.sea[i]).sort((a, b) => w.bio.s.count[b]! - w.bio.s.count[a]!)[seed.length]!;
  const gift: Partial<Record<Trait, number>> = { jobs: 3, muscle: 2, fins: 2, size: 7, eyes: 3, nerves: 3, brain: 4, memory: 2, care: 2, herd: 1, sex: 2, voice: 1 };
  return rep.residents(c).map((r, i) => { const g = Array.from(r.genome) as typeof r.genome; if (i < 3) for (const [k, v] of Object.entries(gift)) g[T[k as Trait]] = v!; return { ...r, genome: g }; });
}
describe('a mind', () => {
  it('has genes to come from', () => expect(COUNT).toBeGreaterThan(60));
  it('keeps, joins, fades and forgets', () => {
    const kind = { id: 3, mode: 'swim', v: (k: string) => (k === 'nerves' ? 3 : k === 'brain' ? 4 : k === 'memory' ? 1 : 0) } as unknown as ConstructorParameters<typeof Mind>[1], m = new Mind(7, kind, 3);
    const bite = { what: 'hurt' as const, who: 9, name: 'א', other: 0, x: 100, y: 100, feel: -1, from: 'self' as const, by: 0 };
    expect(m.fear(9)).toBe(0);
    m.keep({ ...bite, at: 0 }, 1000); const calm = m.wary(8);
    expect(m.fear(9)).toBeGreaterThan(0.4); expect(m.wary(9)).toBeGreaterThan(calm); expect(m.dread(110, 100, 1000)).toBeGreaterThan(0.5); expect(m.dread(600, 100, 1000)).toBe(0);
    m.keep({ ...bite, at: 30, x: 120 }, 1000); expect(m.mem.length).toBe(1); expect(m.mem[0]!.times).toBe(2);
    m.recall(5000, () => 1); expect(m.mem.length).toBe(0);
    for (let i = 0; i < 90; i++) m.keep({ ...bite, who: i, at: 5000 + i }, 1000);
    expect(m.mem.length).toBeLessThan(40); expect(m.recall(5090, () => 1).length).toBe(5);
  });
  it('fills a life that can be read, and the words are whole', () => {
    let lives = 0, learned = 0, causes = 0; const thoughts = new Set<string>();
    for (const seed of ['a', 'bb', 'ccc']) {
      const s = new Stage(water, seed); s.fill(wise(seed));
      for (let i = 0; i < 20 * 260; i++) {
        s.step(1 / 20, Math.sin(i / 700) > 0.5 ? 1 : 0);
        if (i % 50) { s.notes.length = 0; continue; }
        for (const a of s.agents) {
          if (!a.mind) continue;
          const t = musing(a, s, { night: false, rain: false, sea: true }); clean(t); if (t) thoughts.add(t);
          const b = becauseText(a, s); clean(b); if (b) causes++;
          clean(temperText(a)); for (const m of memories(a, s.time)) { clean(m.text); learned++; }
          if (a.mind.life.length > 2) { const l = lifeStory(a); clean(l); expect(l.length).toBeGreaterThan(40); lives++; }
        }
      }
    }
    expect(lives).toBeGreaterThan(50); expect(thoughts.size).toBeGreaterThan(60); expect(learned).toBeGreaterThan(100); expect(causes).toBeGreaterThan(20);
  }, 60000);
  it('comes back from the save as the same one', () => {
    const s = new Stage(water, 'save'); s.fill(wise('dd'));
    for (let i = 0; i < 20 * 90; i++) s.step(1 / 20);
    const a = s.agents.filter((q) => q.mind && !q.dead).sort((x, y) => y.mind!.mem.length - x.mind!.mem.length)[0] as Agent, was = s.mindOf(a)!, back = soundMind(JSON.parse(JSON.stringify(was)))!;
    const t = new Stage(water, 'later'); t.fill(wise('dd'));
    const b = t.adopt(t.kinds.find((k) => k.id === a.k.id)!, a.id, back)!;
    expect(b.mind!.temper).toEqual(a.mind!.temper); expect(b.mind!.mem.length).toBe(a.mind!.mem.length); expect(lifeStory(b)).toBe(lifeStory(a)); expect(b.sex).toBe(a.sex); expect(b.age / b.span).toBeCloseTo(a.age / a.span, 2);
    for (let i = 0; i < 200; i++) t.step(1 / 20);
  }, 30000);
  it('a damaged memory is forgotten, and nothing else is lost', () => { for (const q of [null, 4, {}, { mem: 1 }, { mem: [], life: [], seen: [], age: NaN }]) expect(soundMind(q)).toBeUndefined(); });
});
