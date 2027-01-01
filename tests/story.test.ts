import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { hasGlyph } from '../src/text/font';
import { count, crowd, N, pre, span, years } from '../src/text/grammar';
import { allNames } from '../src/text/names';
import { CHANGE_LINE, GENE_LABEL } from '../src/text/story/genes';
import { SENTENCE_GAP, SHAPE_GAP, Teller, allStoryLines, newStoryMemory, type Tale, type TaleStrain } from '../src/text/story/teller';
import { Reporter } from '../src/sim/report';
import { World } from '../src/sim/world';

it('grammar: numbers, time and prefixes', () => {
  expect([1, 2, 3, 11, 20, 25].map((n) => count(n, N.year))).toEqual(['שנה אחת', 'שנתיים', 'שלוש שנים', 'אחת עשרה שנה', 'עשרים שנה', 'עשרים וחמש שנה']);
  expect([1, 2, 4, 12].map((n) => count(n, N.cell))).toEqual(['תא אחד', 'שני תאים', 'ארבעה תאים', 'שנים עשר תאים']);
  expect([1000, 2000, 5000, 40000, 500000, 1e6, 3e6, 42e6, 1e9, 1.5e9].map(years)).toEqual(['אלף שנה', 'אלפיים שנה', 'חמשת אלפים שנה', 'ארבעים אלף שנה', 'חצי מיליון שנה', 'מיליון שנה', 'שלושה מיליון שנה', 'ארבעים ושניים מיליון שנה', 'מיליארד שנה', '1.5 מיליארד שנה']);
  expect([30, 600, 1440, 2160, 4320].map(span)).toEqual(['פחות משעה', 'עשר שעות', 'יום', 'יום וחצי', 'שלושה ימים']);
  expect([pre('ב', 'הים'), pre('ל', 'התנור'), pre('מ', 'הים'), pre('ב', 'בני האש')]).toEqual(['בים', 'לתנור', 'מהים', 'בבני האש']);
  expect([1e-9, 2e-9, 3e-4, 0.5, 2, 340].map(crowd)).toEqual(['תא אחד', 'שני תאים', '300 אלף תאים', '500 מיליון תאים', 'שני מיליארד תאים', '340 מיליארד תאים']);
});
it('the typeface can draw every line and name', () => {
  const all = [...allStoryLines(), ...allNames(), ...Object.values(CHANGE_LINE).flat(), ...Object.values(GENE_LABEL).flatMap((g) => Object.values(g))];
  const missing = new Set(all.flatMap((t) => [...t.replace(/^#[^|]*\|/, '').replace(/\{[^}]*\}/g, '')]).filter((c) => !hasGlyph(c)));
  expect([...missing]).toEqual([]);
  console.info('story pieces', allStoryLines().length, 'names', allNames().length);
});

it('real histories are told without repeating a sentence or a structure', () => {
  const out: string[] = [];
  for (const seed of ['גחלת', 'c', 'e5']) {
    const w = World.create(seed), r = new Reporter(w), t = new Teller(newStoryMemory(), 5);
    const texts: string[] = [];
    let all: Tale[] = [];
    let before: TaleStrain | undefined, from = w.state.tick, mark = 0;
    for (let i = 1; i <= 2400; i++) {
      w.age();
      const news = r.drain();
      all.push(...news);
      for (const e of news) if (e.weight >= 0.5) { const x = t.tell(e); if (x) texts.push(x); }
      if (i % 600 === 0) {
        const top = [...w.life.s.strains].sort((a, b) => b.total - a.total)[0]!;
        const after = r.strain(top.id)!;
        const era = t.era({ from, to: w.state.tick, years: 6e7, events: all.slice(mark), ...(before ? { before } : {}), after, total: w.life.s.total, kinds: w.life.s.strains.filter((q) => q.total > w.life.s.total * 0.01).length, born: 9, gone: 7 });
        out.push(`\n## ${era.title}\n${era.paras.join('\n\n')}\n`);
        from = w.state.tick; mark = all.length; before = after; all = all.slice();
      }
    }
    out.push(`\n# ${seed}\n`, ...texts.map((x, i) => `${i + 1}. ${x}`));
    if (process.env.LW_STORY) writeFileSync(process.env.LW_STORY, out.join('\n'));
    // the promise: 200 texts without the same sentence, 15 without the same structure
    const mem = t.mem;
    for (let i = 0; i < mem.told.length; i++) for (const h of mem.told[i]!) for (let k = i + 1; k < mem.told.length && k < i + SENTENCE_GAP; k++) expect(mem.told[k]!.includes(h)).toBe(false);
    expect(new Set(mem.shapes).size).toBe(Math.min(SHAPE_GAP, mem.shapes.length));
    for (const x of texts) { expect(x).not.toMatch(/[{}#|]|undefined|NaN/); expect(x.length).toBeGreaterThan(8); }
  }
}, 60000);

it('joins events only when the older one really happened, and never overtakes the dead', () => {
  let joined = 0, told = 0;
  for (const seed of ['גחלת', 'e5']) {
    const w = World.create(seed), r = new Reporter(w), t = new Teller(newStoryMemory(), 9);
    const gone = new Set<number>(), when: Record<string, number[]> = {};
    for (let i = 0; i < 1500; i++) {
      w.age();
      for (const e of r.drain()) {
        t.note(e);
        if (e.kind === 'rule') expect(!!e.vacant).toBe(gone.has(e.other!.id));
        for (const q of e.ties ?? []) {
          expect(q.gap).toBeGreaterThanOrEqual(0);
          const from = ({ ash: 'eruption', after: 'crash', thaw: 'iceDown', room: 'extinct', back: 'iceDown', ice: 'iceUp' } as Record<string, string>)[q.key];
          if (from) expect(when[from]).toContain(e.tick - q.gap);
          if (e.kind === 'rise' && q.key === 'king') expect(gone.has(e.other!.id)).toBe(false);
        }
        (when[e.kind] ??= []).push(e.tick);
        if (e.kind === 'extinct') gone.add(e.strain!.id);
        if (e.weight >= 0.5 && t.tell(e)) { told++; if (t.mem.shapes.at(-1)!.includes('J')) joined++; }
      }
    }
  }
  expect(joined / told).toBeGreaterThan(0.35);
}, 60000);
