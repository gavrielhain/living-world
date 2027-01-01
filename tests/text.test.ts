import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RELEASES } from '../src/changelog';
import { World } from '../src/sim/world';
import { hasGlyph, measure, wrap } from '../src/text/font';
import { partOfDay, sinceText, yearsAgo } from '../src/text/hebrew';
import { allPlaceText, describePlace, newPlaceMemory, PLACE_PIECES, type PlaceFacts, type PlaceKind } from '../src/text/places';

describe('text', () => {
  it('the typeface can draw every string in the app', () => {
    // every quoted Hebrew string in the source; code inside ${…} is read as code of its own
    const parts = (src: string): string[] => { const out: string[] = []; for (let hit = true; hit;) { hit = false; src = src.replace(/\$\{([^{}]*)\}/g, (_, code: string) => { hit = true; out.push(code); return ''; }); } return [src, ...out]; };
    const ui = ['main', 'director', 'life-ui', 'folk-ui', 'narrator'].flatMap((f) => parts(readFileSync(`src/app/${f}.ts`, 'utf8'))).flatMap((t) => [...t.matchAll(/(['`"])((?:(?!\1)[^\n])*[א-ת](?:(?!\1)[^\n])*)\1/g)].map((m) => m[2]!.replace(/\\n/g, ''))).filter((t) => !t.includes('(אותו שם') && !/[<>_`[\]]|=>/.test(t)); // the hint drawn by the browser
    expect(ui.length).toBeGreaterThan(60);
    const all = [...allPlaceText(), ...RELEASES.flatMap((r) => r.notes), ...ui, 'קרח: 40% -12° 3,800'];
    const missing = new Set(all.flatMap((t) => [...t]).filter((c) => c !== ' ' && !hasGlyph(c)));
    expect([...missing]).toEqual([]);
  });
  it('wrapped lines fit', () => {
    for (const t of allPlaceText()) for (const l of wrap(t, 236)) expect(measure(l)).toBeLessThanOrEqual(236);
  });
  it('numbers and time read naturally', () => {
    expect(yearsAgo(3.8e9)).toBe('לפני 3.8 מיליארד שנה');
    expect(yearsAgo(541e6)).toBe('לפני 541 מיליון שנה');
    expect(yearsAgo(2)).toBe('לפני שנתיים');
    expect(yearsAgo(7)).toBe('לפני 7 שנים');
    expect(sinceText(48 * 3600e3)).toBe('שלשום');
    expect(sinceText(12 * 24 * 3600e3)).toBe('לפני 12 יום');
    expect(partOfDay(12)).toBe('צהריים');
  });
  it('real places: truthful, and the same visit does not repeat a text', () => {
    const w = World.create('שלום');
    const mem = newPlaceMemory();
    const said: string[] = [];
    for (let i = 0; i < 100; i++) {
      const c = (i * 611) % w.g.n;
      const e = w.elev[c]!, ice = w.state.ice[c]!, lat = w.lat[c]!;
      const kind: PlaceKind = e < 0 ? (ice > 0.45 ? 'seaIce' : e < -3200 ? 'deep' : e < -220 ? 'open' : 'shallow') : ice > 0.45 ? 'landIce' : e > 2300 ? 'mountain' : e < 90 ? 'coast' : w.state.wet[c]! > 0.42 ? 'wet' : 'dry';
      const f: PlaceFacts = { kind, temp: w.state.temp[c]!, metres: Math.abs(e), night: i % 2 === 1, polar: Math.abs(lat) > 1.1, tropic: Math.abs(lat) < 0.4, windy: Math.abs(lat) > 0.7 && Math.abs(lat) < 1.05 };
      const t = describePlace(c, f, mem);
      expect(describePlace(c, f, mem)).toBe(t); // the same place keeps its words
      said.push(`${kind} ${Math.round(f.temp)}° ${f.night ? 'לילה' : 'יום'} | ${t}`);
    }
    if (process.env.LW_SAMPLES) writeFileSync(process.env.LW_SAMPLES, `# 100 תיאורי מקומות מעולם "שלום"\n\nנוצרו מהסימולציה, מתוך ${PLACE_PIECES} קטעים.\n\n` + said.map((l, i) => `${i + 1}. ${l}`).join('\n') + '\n');
    const openings = said.map((s) => s.split('| ')[1]!);
    expect(new Set(openings.slice(0, 20)).size).toBe(20);
  }, 30000);
});
