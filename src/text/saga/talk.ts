import type { People, Person } from '../../sim/folk';
import { heard, type Claim, type Rumour, type Secret, type SecretKind, type Talk, type Telling } from '../../sim/society';
import { hash2 } from '../../sim/rng';
import type { Kin } from '../../sim/report';
import { span } from '../grammar';
import { OVER, STOLEN } from './folk-lines';
import { CHARGE, CLAIM, EARLY, LOVE_OF, OWN, SECRET_CARD, SECRET_OUT, TALK, TIC, TWIST } from './talk-lines';
import { fill, type Slots } from './words';

/**
 * Conversations. The simulation decides who spoke with whom, what each wanted and what came of it;
 * here it gets words. A voice is made of the temper, one small habit of the tongue and one beloved subject,
 * and these stay with a person for life, so that one can be known without the name.
 */
export interface Said { who: Person; text: string }
export interface Scene { lines: Said[]; end: string; tick: number; talk: Talk }
type Say = (pool: readonly string[] | undefined, slots: Slots, flags: ReadonlySet<string>, apart?: number) => string;

const YEAR = 525600, THING: Record<string, [string, string, string]> = { food: ['קצת אוכל', 'האוכל', 'יש אולי משהו לאכול'], fish: ['דג אחד', 'הדג', 'נשאר דג'], tool: ['להב אבן', 'הלהב', 'הלהב שלך פנוי'], beads: ['מחרוזת צדפים', 'המחרוזת', 'המחרוזת ההיא, אפשר'], shade: ['מקום בפינה המוגנת', 'המקום המוגן', 'יש מקום גם לי'], rope: ['חבל', 'החבל', 'יש לך חבל שלם'], salt: ['קצת מלח', 'המלח', 'נשאר מלח'], help: ['עזרה עם הקיר', 'העזרה', 'יש לך יד פנויה'] };
export const gendered = (t: string, a?: Person, b?: Person, c?: Person, x?: Person): string => t.replace(/\[(?:([234]):)?([^|\]]*)\|([^\]]*)\]/g, (_m, w: string | undefined, m: string, f: string) => ((w === '2' ? b : w === '3' ? c : w === '4' ? x : a)?.sex === 'f' ? f : m));
const find = (p: People, id: number): Person | undefined => (id ? p.persons.find((q) => q.id === id) ?? p.legends.find((q) => q.id === id) : undefined);
const plain = (pool: readonly string[], n: number): string => pool[Math.abs(n) % pool.length]!;
const habit = (q: Person, n: number, of: number): number => Math.floor(hash2(q.id, n, 77) * of);
export const subject = (q: Person): string => LOVE_OF[habit(q, 2, LOVE_OF.length)]!.name;
const SOMEONE: Person = { id: 0, name: 'מישהו', sex: 'm', born: 0, ma: 0, pa: 0, mate: 0, temper: 'shy', home: 0, died: -1, fame: 0, feel: {}, kids: 0 };

/** One claim in words; without a name it is always "someone". */
export function claimText(p: People, c: Claim, kind: SecretKind = c.kind as SecretKind, n = 0): string {
  const who = c.a ? find(p, c.a) : SOMEONE, x = find(p, c.b), pool = CLAIM[kind]?.[Math.min(4, c.size)];
  if (!who || !x || !pool) return '';
  return gendered(fill(plain(pool, n), { c: who.name, x: x.name, stolen: STOLEN[c.over] ?? 'משהו' }), undefined, undefined, who, x);
}
/** A habit of the tongue, a hesitation, a shout: the same words sound different from another mouth. */
function voice(q: Person, t: string, n: number, last: boolean, early: boolean, marked: boolean): string {
  if (!t || early) return t;
  const r = hash2(q.id, n, 5), tic = TIC[habit(q, 1, TIC.length)]!;
  if (q.temper === 'shy' && r < 0.3 && !t.startsWith('אה') && !t.includes('…')) t = t.replace(/^([א-ת]+) /, '$1… $1 ');
  if (!marked && r > 0.45 && t.length < 90) t = tic.p ? tic.p + t : tic.s!.startsWith(' אבל') && t.includes('אבל') ? t : /[?!]$/.test(t) ? t : t + tic.s!;
  if (last && hash2(q.id, n, 9) < 0.2) { const l = LOVE_OF[habit(q, 2, LOVE_OF.length)]!.lines; t = `${t} ${l[n % l.length]!}`; }
  return t;
}
const flagsOf = (p: People, q: Person, o: Person, tick: number, more: string[]): Set<string> => {
  const y = (tick - q.born) / YEAR, f = q.feel[o.id] ?? 0;
  return new Set([q.temper, p.wet ? 'wet' : 'dry', ...(p.skills.fire ? ['lit'] : []), ...(y > 44 ? ['old'] : y < 20 ? ['young'] : []), ...(q.id === p.lead ? ['lead'] : []), ...(q.mate === o.id ? ['mate'] : []), ...(f > 0.5 ? ['close'] : f < -0.2 ? ['cold'] : []), ...more]);
};
/** Words for a conversation that took place. Null when one of the two is long forgotten. */
export function scene(p: People, t: Talk, say: Say, hunterName?: string): Scene | null {
  const a = find(p, t.a), b = find(p, t.b), set = TALK[t.aim];
  if (!a || !b || !set.open.length) return null;
  const u = t.rumour ? p.rumours?.find((q) => q.id === t.rumour) : undefined, step = u && t.step !== undefined ? u.path[t.step] : undefined;
  const others = p.persons.filter((q) => q !== a && q !== b && (t.tick - q.born) / YEAR > 12), c = (t.aim === 'gossip' && !t.c ? SOMEONE : find(p, t.c && t.aim !== 'blame' ? t.c : 0)) ?? others[t.seed % Math.max(1, others.length)];
  const early = !p.skills.songs && !p.skills.marks && Object.keys(p.skills).length < 2, thing = THING[t.over ?? 'food'] ?? THING.food!, k = t.secret;
  const claim = step ? claimText(p, step.claim, u!.truth.kind as SecretKind, t.seed) : '';
  if (t.aim === 'gossip' && !claim) return null;
  // whoever lost the thing says "from me", and to their face it is "from you"
  const victim = u && step ? find(p, step.claim.b) : undefined, mine = victim && (victim === a ? ['לי', 'שלי', 'אותי'] : victim === b ? ['לך', 'שלך', 'אותך'] : undefined);
  const said = mine ? claim.replace(`ל${victim.name}`, mine[0]!).replace(`של ${victim.name}`, mine[1]!).replace(`את ${victim.name}`, mine[2]!) : claim;
  if (t.aim === 'warn' && !hunterName) return null;
  const gd = (s: string, me: Person, you: Person): string => gendered(s, me, you, c);
  const s0: Slots = { c: c?.name, thing: thing[0], thing0: thing[1], thing2: thing[2], claim: said || undefined, hunter: hunterName, hearth: p.wet ? (p.skills.fire ? 'האור' : 'האבן הגדולה') : p.skills.fire ? 'האש' : 'האבן הגדולה', stolen: STOLEN[t.over ?? ''] ?? 'משהו', ago: span(Math.max(1440, t.ago ?? 1440)), v: p.villages.find((v) => v.id === a.home)?.name };
  s0.over = t.over && OVER[t.over] ? fill(OVER[t.over]!.replace('ל{hearth}', '{hearth}'), s0) : 'על משהו';
  const guilty = t.aim === 'blame' && t.c === 1, mark = [...(t.over ? [t.over] : []), ...(t.aim === 'blame' ? [guilty ? 'guilty' : 'clean'] : [])];
  if (t.over && t.over !== 'shade' && t.over !== 'help') mark.push('item');
  const fa = flagsOf(p, a, b, t.tick, mark), fb = flagsOf(p, b, a, t.tick, mark), dull = early ? EARLY[t.aim] : undefined;
  const sa: Slots = { ...s0, you: b.name, ...(k ? { own: gd(fill(plain(OWN[k], t.seed), s0), a, b), charge: gd(fill(plain(CHARGE[k], t.seed), s0), a, b) } : {}) }, sb: Slots = { ...s0, you: a.name };
  const out = t.out, answers = dull ? (out === 'no' ? dull.no : dull.yes) : set[out], lines: Said[] = [];
  // everyone has their own half of the words
  const add = (me: Person, you: Person, pool: readonly string[], s: Slots, f: Set<string>, n: number, last: boolean): void => { const q = say(pool.filter((l, i) => hash2(me.id, i, l.length) < 0.5), s, f, 90) || say(pool, s, f, 240) || (n === 3 ? '' : say(pool, s, f, 0)); if (q) lines.push({ who: me, text: gd(voice(me, q, t.seed + n, last && hash2(t.seed, n, 8) < 0.7, !!dull, lines.some((l) => l.who === me)), me, you) }); };
  add(a, b, dull?.open ?? set.open, sa, fa, 1, false);
  if (/צל |צל\.|ברחו|תפסתי/.test(lines[0]?.text ?? '')) fb.add('shadow');
  add(b, a, answers, sb, fb, 2, true);
  if (!dull && set.back[out].length && hash2(t.seed, t.a, 3) < 0.75) add(a, b, set.back[out], sa, fa, 3, true);
  if (lines.length < 2) return null;
  const known = new Set<string>([...fa, ...(t.aim === 'blame' ? [guilty ? 'true' : 'false'] : []), b.temper === 'loyal' ? 'keep' : b.temper === 'merry' || b.temper === 'sly' ? 'leak' : '']);
  const real = u ? find(p, u.truth.a) : undefined;
  const end = set.end[out].length ? gd(say(set.end[out], { ...s0, A: a.name, B: b.name, real: real?.name }, known, 60), a, b) : t.aim === 'gossip' && step ? twistText(p, u!, step) : '';
  return { lines, end, tick: t.tick, talk: t };
}
/** What the teller changed, for us who know. */
export function twistText(p: People, u: Rumour, s: Telling): string {
  const by = find(p, s.by); if (!s.twist || !by) return '';
  const real = find(p, u.truth.a), c = find(p, s.claim.a);
  return `${by.name} ${gendered(fill(plain(TWIST[s.twist]!, s.tick), { c: c?.name ?? 'מישהו', real: real?.name ?? 'מישהו' }), by)}.`;
}
export interface Trail { truth: string; steps: { from?: Person; to?: Person; text: string; twist: string; believed: boolean; tick: number }[]; gap: number; open: boolean }
/** The way a rumour went, beside what really happened. */
export function trail(p: People, u: Rumour): Trail | null {
  const truth = claimText(p, { ...u.truth, size: 0 }); if (!truth) return null;
  const steps = u.path.flatMap((s, i) => { const to = find(p, s.to), from = find(p, s.by), text = claimText(p, s.claim, u.truth.kind as SecretKind, i); return to && text ? [{ ...(from ? { from } : {}), to, text, twist: twistText(p, u, s), believed: s.believed, tick: s.tick }] : []; });
  return { truth, steps, gap: u.path.length, open: !u.over };
}
/** The version that reached someone last, and the one most people hold now. */
export const common = (p: People, u: Rumour): Claim => {
  const votes = new Map<string, [Claim, number]>();
  for (const q of p.persons) { const h = heard(u, q.id); if (h?.believed) { const k = `${h.claim.a}/${h.claim.b}/${h.claim.size}`, v = votes.get(k); if (v) v[1]++; else votes.set(k, [h.claim, 1]); } }
  return [...votes.values()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? u.path[u.path.length - 1]!.claim;
};
export function secretLine(p: People, s: Secret): string {
  const a = find(p, s.a), c = find(p, s.b);
  return a && c ? gendered(fill(SECRET_CARD[s.kind ?? 'theft'], { c: c.name, stolen: STOLEN[s.over] ?? 'משהו' }), a) : '';
}
export const outPool = (k: SecretKind | undefined): string[] => (k && k !== 'theft' ? SECRET_OUT[k] : []);
export type HunterOf = (id: number) => string | undefined;
export const hunterNamer = (who: ReadonlyMap<number, Kin> | undefined): HunterOf => (id) => { const k = who?.get(id); return k ? k.one : undefined; };
