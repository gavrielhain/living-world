import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RELEASES } from '../src/changelog';
import { hasGlyph, measure, wrap } from '../src/text/font';
import { FACTS } from '../src/text/facts';
import { sinceText } from '../src/text/hebrew';
import { BETWEEN, END, LINES, OPEN } from '../src/story/words';
/** every quoted Hebrew string in the source; code inside ${…} is read as code of its own */
const strings = (src: string): string[] => { const out: string[] = []; for (let hit = true; hit;) { hit = false; src = src.replace(/\$\{([^{}]*)\}/g, (_, code: string) => { hit = true; out.push(code); return ''; }); } return [src, ...out].flatMap((t) => [...t.matchAll(/(['`"])((?:(?!\1)[^\n])*[א-ת](?:(?!\1)[^\n])*)\1/g)].map((m) => m[2]!.replace(/\\n/g, ''))); };
const all = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? all(`${d}/${f.name}`) : f.name.endsWith('.ts') && f.name !== 'font.ts' ? [`${d}/${f.name}`] : []));
describe('text', () => {
  it('the typeface can draw every string in the app', () => { const seen = all('src').flatMap((f) => strings(readFileSync(f, 'utf8'))).map((t) => t.replace(/[{}<>|%]/g, '').replace(/[a-zA-Z_$=;&[\]\\`]/g, '')); expect(seen.length).toBeGreaterThan(300); const missing = new Set(seen.flatMap((t) => [...t]).filter((c) => c !== ' ' && !hasGlyph(c))); expect([...missing]).toEqual([]); });
  it('wrapped lines fit', () => { const lines = [...Object.values(LINES).flat(), ...OPEN, ...BETWEEN, ...Object.values(END).flat()].map((l) => l[0].replace(/\{([^|{}]*)\|([^|{}]*)\}/g, '$2').replace(/<([^|<>]*)\|([^|<>]*)>/g, '$2')); for (const t of [...lines, ...RELEASES[0]!.notes, ...Object.values(FACTS).flatMap((f) => [...f.facts, ...f.guess])]) for (const l of wrap(t, 236)) expect(measure(l)).toBeLessThanOrEqual(236); });
  it('numbers and time read naturally', () => { expect(sinceText(48 * 3600e3)).toBe('שלשום'); expect(sinceText(12 * 24 * 3600e3)).toBe('לפני 12 יום'); expect(sinceText(60e3)).toBe('לפני דקה'); });
});
