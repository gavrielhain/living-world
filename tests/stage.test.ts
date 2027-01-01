import { describe, expect, it } from 'vitest';
import { Stage, type Arena } from '../src/life/stage';
import { allWhy, whyText } from '../src/text/saga/why';
import { Reporter } from '../src/sim/report';
import { grown } from './helpers';

const water: Arena = { w: 900, h: 700, medium: 'water', bottom: 688, floor: () => 520, solid: () => false, rocks: [], perches: [], vents: [{ x: 400, y: 500, r: 9 }] };
describe('the watched place', () => {
  const w = grown('אורן', 250), rep = new Reporter(w), b = w.bio;
  const places = [...Array(b.n).keys()].filter((c) => b.sea[c] && b.s.count[c]! >= 4).slice(0, 400).filter((_, i) => i % 80 === 0);
  it('has places to watch', () => expect(places.length).toBeGreaterThan(2));
  it('shows exactly those the numbers say, and nothing else', () => {
    for (const c of places) {
      const list = rep.residents(c), s = new Stage(water, 'a' + c, true);
      s.fill(list);
      const ids = new Set(list.map((q) => q.id));
      expect(s.agents.length).toBeGreaterThan(0);
      for (const a of s.agents) { expect(ids.has(a.k.id)).toBe(true); expect(a.k.genome).toEqual(list.find((q) => q.id === a.k.id)!.genome); }
      for (const q of list) expect(Math.abs(s.kinds.find((k) => k.id === q.id)!.want * s.kinds.find((k) => k.id === q.id)!.weight - q.mass)).toBeLessThan(1e-3 * (1 + q.mass));
    }
  });
  it('everyone has a reason that can be read, and nobody jumps or shakes', () => {
    let reasons = 0, turns = 0, seconds = 0;
    for (const c of places) {
      const s = new Stage(water, 'b' + c, true);
      s.fill(rep.residents(c));
      const last = new Map<number, [number, number, number]>();
      for (let i = 0; i < 30 * 30; i++) {
        s.step(1 / 30, i > 600 ? 1 : 0);
        for (const a of s.agents) {
          if (a.dead || a.gone || a.fade > 0.5) continue;
          const o = last.get(a.id);
          if (o) { const dx = Math.abs(a.x - o[0]), d = Math.hypot(Math.min(dx, water.w - dx), a.y - o[1]); expect(d, `${a.k.plan} ${a.why}`).toBeLessThan(12); if (o[2] !== a.face) turns++; }
          last.set(a.id, [a.x, a.y, a.face]);
          seconds += 1 / 30;
          if (i % 150 === 0) { const t = whyText(a, s); expect(t.length).toBeGreaterThan(3); expect(t).not.toMatch(/[{}#]|undefined/); reasons++; }
        }
      }
    }
    expect(reasons).toBeGreaterThan(50);
    expect(turns / seconds).toBeLessThan(0.6); // a body that turns back and forth all the time looks lost
  }, 60000);
  it('reasons have words', () => expect(allWhy().length).toBeGreaterThan(60));
});
