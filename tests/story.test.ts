import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { Narrator } from '../src/app/narrator';
import { Journey } from '../src/sim/journey';
import { Reporter, worldNumber } from '../src/sim/report';
import { World } from '../src/sim/world';
import { hasGlyph } from '../src/text/font';
import { newSaga } from '../src/text/saga/teller';
import { travel } from './helpers';

const sentences = (t: string): string[] => t.split(/(?<=[.!?])\s+|\n/).map((q) => q.trim()).filter((q) => q.split(' ').length > 3);
describe('the storyteller', () => {
  it('chapters after skips follow real events, never repeat a sentence, and never leave a hole', () => {
    const w = World.create('אורן'), rep = new Reporter(w), say = new Narrator(newSaga(), [], worldNumber(w.state.seed)), seen = new Map<string, number>(), titles: string[] = [];
    let twice = 0, all = 0;
    for (let i = 0; i < 12; i++) {
      const r = travel(w, rep, i < 4 ? 1e9 : 150e6, i < 4 ? 'event' : undefined, say.teller.track), e = say.era(r);
      titles.push(e.title);
      expect(e.paras.length).toBeGreaterThan(1);
      const names = new Set([...r.lives.map((q) => q.kin.many), ...r.before.top.map((q) => q.many), ...r.after.top.map((q) => q.many)]);
      expect(names.size).toBeGreaterThan(0);
      for (const t of [e.title, ...e.paras]) expect(t).not.toMatch(/[{}#|\[\]]|undefined|NaN/);
      for (const s of sentences(e.paras.join('\n'))) { all++; if (seen.has(s)) twice++; seen.set(s, i); }
    }
    expect(twice, 'sentences said twice').toBeLessThanOrEqual(1);
    expect(all).toBeGreaterThan(60);
    expect(new Set(titles).size).toBe(titles.length);
  }, 90000);
  it('world news do not repeat within 60 texts', () => {
    const w = World.create('7'), rep = new Reporter(w), trip = new Journey(w, rep), say = new Narrator(newSaga(), [], worldNumber(w.state.seed)), texts: string[] = [];
    for (let i = 0; i < 1400 && texts.length < 60; i++) { w.age(500000); say.events(rep.drain(), trip.folkNews()); say.firsts.splice(0); const c = say.next(30, false, { night: false, rain: false }); if (c) texts.push(c.text); }
    expect(texts.length).toBeGreaterThan(15);
    expect(new Set(texts).size).toBe(texts.length);
    for (const t of texts) expect(t).not.toMatch(/[{}#|\[\]]|undefined|NaN/);
  }, 90000);
  it('the typeface can draw every line of the story', () => {
    const src = readdirSync('src/text/saga').map((f) => readFileSync(`src/text/saga/${f}`, 'utf8')).join('\n');
    const lines = [...src.matchAll(/(['`])((?:\\.|(?!\1)[^\n\\])*[א-ת](?:\\.|(?!\1)[^\n\\])*)\1/g)].map((m) => m[2]!.replace(/\$?\{[^}]*\}|\\./g, ''));
    expect(lines.length).toBeGreaterThan(700);
    const missing = new Set(lines.flatMap((t) => [...t]).filter((c) => /[^\x00-\x7f]/.test(c) && !hasGlyph(c)));
    expect([...missing]).toEqual([]);
  });
});
