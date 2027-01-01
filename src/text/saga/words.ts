import { hash2 } from '../../sim/rng';
import type { Kin, Spot } from '../../sim/report';
import type { Env } from '../../art/vent-field';
import { allNamePieces } from './names';

/** Small Hebrew tools for the storyteller. Names of species are masculine, so everything around them is too. */
const NEW = new Set(allNamePieces().flatMap((q) => q.split(' ')));
/** "סנפירנים כחולים" -> "הסנפירנים הכחולים"; "חדי־עין" -> "חדי־העין". Names that are already definite stay. */
export function the(name: string): string {
  const w = name.split(' ');
  if (w.length < 2 || !NEW.has(w[0]!)) return name;
  const def = (q: string): string => (q.includes('־') ? q.replace('־', '־ה') : `ה${q}`);
  return [`ה${w[0]}`, def(w[1]!), ...w.slice(2)].join(' ');
}
export type Slots = Record<string, string | undefined>;
/** Fills {x}. After ב, ל, כ the article of a definite phrase melts: ב + הסנפירנים = בסנפירנים. */
export function fill(line: string, s: Slots): string {
  return line.replace(/([בלכ])?\{(\w+)\}/g, (_m, p: string | undefined, k: string, at: number) => {
    const t = s[k] ?? '', before = at ? line[at - 1]! : ' ';
    if (!p) return t;
    // only a real prefix melts the article, not the last letter of a word
    return /[\s"(\-–.,:ושמה]/.test(before) && /^ה/.test(t) && DEF.has(k) ? p + t.slice(1) : p + t;
  }).replace(/\s+([.,:;?!])/g, '$1').replace(/\s{2,}/g, ' ').replace(/\.\./g, '.').trim();
}
/** Slots that hold a definite phrase. */
const DEF = new Set(['s', 'f', 'x', 'h', 'a', 'b', 'c', 'n']);
/** Names of people also live in A, B, C, but those never carry an article. */
export const needs = (line: string): string[] => [...line.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!);

const SEAS = ['ים הנוצות', 'ים הצללים', 'ים הענבר', 'הים החלק', 'ים הפעמונים', 'ים הברזל', 'ים המלחשים', 'הים הכפול', 'ים השעון', 'ים הגחלים', 'ים המראות', 'הים הצר', 'ים היונק', 'ים החוטים', 'הים האיטי', 'ים העקבות', 'ים הקשתות', 'ים הזכוכית', 'ים השומרים', 'הים הרחוק', 'ים הכפתורים', 'ים הלחישה', 'ים האבק', 'ים המפתחות'];
const LANDS = ['ארץ הסכינים', 'ארץ הגב', 'כף היד', 'ארץ האבק', 'ארץ השלושה', 'ארץ הכרית', 'השולחן', 'ארץ הלהבים', 'ארץ השער', 'ארץ הקערה', 'ארץ העוגן', 'ארץ הנעליים', 'ארץ הצוואר', 'ארץ הכתף', 'ארץ המסרק', 'ארץ הרשת', 'ארץ הפטיש', 'ארץ הענפים', 'ארץ הקשת', 'ארץ התרמיל', 'ארץ הלוח', 'ארץ הפתח', 'ארץ השן', 'ארץ המדף'];
/** Every stretch of sea and land has one name for the whole life of the planet. */
export function region(seed: number, lat: number, lon: number, sea: boolean): string {
  const list = sea ? SEAS : LANDS, a = Math.floor((lat + 1.6) / 0.55), b = Math.floor((lon + 3.2) / (a === 0 || a === 5 ? 2.2 : 1.1));
  return list[Math.floor(hash2(a * 7 + b, seed % 997, sea ? 5 : 6) * list.length)]!;
}
const AT: Record<Env, string> = { vent: 'ליד', reef: 'בשוניות של', shoal: 'ברדודים של', deep: 'במעמקי', slope: 'במדרונות של', shore: 'בחופי', forest: 'ביערות של', plain: 'בערבות של', desert: 'במדבריות של', tundra: 'בשלגים של' };
const FROM: Record<Env, string> = { vent: 'מהמים החמים של', reef: 'מהשוניות של', shoal: 'מהרדודים של', deep: 'ממעמקי', slope: 'מהמדרונות של', shore: 'מחופי', forest: 'מהיערות של', plain: 'מהערבות של', desert: 'מהמדבריות של', tundra: 'מהשלגים של' };
const nameOf = (seed: number, s: Spot): string => (s.env === 'vent' && s.name ? `ארובות "${s.name}"` : region(seed, s.lat, s.lon, s.elev <= 0));
export const atPlace = (seed: number, s: Spot): string => `${AT[s.env]} ${nameOf(seed, s)}`;
export const fromPlace = (seed: number, s: Spot): string => `${FROM[s.env]} ${nameOf(seed, s)}`;
export const placeTitle = (seed: number, s: Spot): string => (s.env === 'vent' && s.name ? s.name : region(seed, s.lat, s.lon, s.elev <= 0));
/** The usual slots of one species: {s} them, {o} one of them, {so} that one. */
export const who = (k: Kin | undefined, key = ''): Slots => (k ? { [`s${key}`]: the(k.many), [`o${key}`]: k.one, [`t${key}`]: the(k.one) } : {});
for (const k of ['sf', 'sx', 'sh', 'sr', 'sn', 't', 'tx', 'sq', 'region', 'shunter']) DEF.add(k);
export const allRegions = (): string[] => [...SEAS, ...LANDS];
