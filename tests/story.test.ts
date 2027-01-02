import { describe, expect, it } from 'vitest';
import { tell } from '../src/story/teller';
import { nextEvening } from '../src/valley/evening';
import { EVENING, Life } from '../src/valley/life';
describe('stories', () => {
  it.each([31, 32, 33])('are whole, and grow only from what happened (valley %i)', (seed) => {
    const L = Life.begin(seed); for (let e = 0; e < 3; e++) { for (let i = 0; i < (EVENING / 3) * 15; i++) L.step(1 / 15); nextEvening(L); } let n = 0;
    for (const p of L.s.people) {
      const s = tell(L.s, p.id)!, lines = s.chapters.flatMap((c) => c.text), flat = [s.title, ...s.chapters.map((c) => c.title), ...lines].join('\n'); n++; expect(flat).not.toMatch(/[{}<>|%]|undefined|NaN|  /); expect(s.title.length).toBeGreaterThan(3); expect(new Set(lines).size).toBe(lines.length); expect(new Set(s.chapters.map((c) => c.title)).size).toBe(s.chapters.length); for (const c of s.chapters) { expect(c.title).toBeTruthy(); expect(c.text.length).toBeGreaterThan(0); }
      expect(tell(L.s, p.id)).toEqual(s); if (p.kind !== 'rex') expect(flat).not.toMatch(/טירנוזאורוס: כוח גדול/); if (!s.ended) expect(L.s.deeds.some((d) => d.what === 'died' && d.who === p.id)).toBe(false); for (const o of L.s.people) if (o.id !== p.id && flat.includes(` ${o.name} `)) expect(L.s.deeds.some((d) => (d.who === p.id && d.to === o.id) || (d.who === o.id) || d.to === o.id) || [p.mother, p.father].includes(o.id) || o.mother === p.id || o.father === p.id).toBe(true);
    }
    expect(n).toBeGreaterThan(14);
  }, 60000);
});
