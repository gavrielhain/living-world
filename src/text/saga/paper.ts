import type { Deed, People, Person, Village } from '../../sim/folk';
import { heard, type Talk } from '../../sim/society';
import { hash2 } from '../../sim/rng';
import { count, span } from '../grammar';
import { OVER, STOLEN } from './folk-lines';
import { CRIER_NAME, GOODS, HEAD, PAPER_NAME, PAPER_SUB, SMALL, TAIL } from './paper-lines';
import { claimText, common, gendered, type Scene } from './talk';
import { fill, type Slots } from './words';

/**
 * The daily paper of a village. The editor looks at everything since the last edition, decides what matters most,
 * and fills the page with whatever there really is to tell: no event, no item. Each item remembers what it came from.
 */
export interface Item { kind: string; title: string; text: string; /** the moment it speaks about */ tick: number; /** people in it */ who: number[]; rumour?: number; deed?: string }
export interface Edition { no: number; tick: number; name: string; sub: string; village: string; lead?: Item; items: Item[] }
export interface Papers { no: number; last: number; list: Edition[]; /** kinds of small items printed lately, and things already told */ kinds: string[]; told: string[]; /** how the last pages were built */ shapes?: string[]; /** exact words printed lately */ texts?: string[] }
export const newPapers = (): Papers => ({ no: 0, last: 0, list: [], kinds: [], told: [] });
export interface Desk { say: (pool: readonly string[] | undefined, s: Slots, f?: ReadonlySet<string>, apart?: number) => string; deed: (d: Deed) => string; scene: (t: Talk) => Scene | null }
const DAY = 1440, YEAR = 525600;
const NOUN = { quarrel: { one: 'ריב', many: 'ריבים', g: 'm' as const }, gift: { one: 'מתנה', many: 'מתנות', g: 'f' as const }, people: { one: 'אדם', many: 'אנשים', g: 'm' as const }, kid: { one: 'ילד', many: 'ילדים', g: 'm' as const }, village: { one: 'כפר', many: 'כפרים', g: 'm' as const }, mouth: { one: 'פה', many: 'פיות', g: 'm' as const } };
const key = (d: Deed): string => `${d.kind}${d.tick}/${d.a}`;

export function edition(p: People, v: Village, now: number, mem: Papers, desk: Desk): Edition | null {
  const since = Math.max(mem.last, now - 40 * DAY), fresh = p.deeds.filter((d) => d.tick > since && d.kind !== 'talk' && d.kind !== 'theft' && !mem.told.includes(key(d)) && (d.village === v.id || d.kind === 'village' || d.kind === 'empty')), talks = (p.talks ?? []).filter((t) => t.tick > since);
  const find = (id: number): Person | undefined => (id ? p.persons.find((q) => q.id === id) ?? p.legends.find((q) => q.id === id) : undefined), seed = hash2(mem.no, p.species, 31) * 1e6 | 0;
  const marks = !!p.skills.marks, hearth = p.wet ? (p.skills.fire ? 'האור' : 'האבן הגדולה') : p.skills.fire ? 'האש' : 'האבן הגדולה', over = (k?: string): string => fill((OVER[k ?? ''] ?? 'על משהו').replace('ל{hearth}', `ל${hearth.slice(1)}`), { hearth });
  const items: Item[] = [], big = [...fresh].filter((d) => !(d.kind === 'skill' && d.village !== v.id)).sort((a, b) => b.w - a.w || b.tick - a.tick), base: Slots = { v: v.name, hearth };
  const used = new Set<number>();
  const story = (d: Deed, tail: boolean): Item | null => {
    const a = find(d.a), b = find(d.b), c = find(d.c), text = desk.deed(d); if (!text) return null;
    const v2 = p.villages.find((q) => q.id === d.b), [give, take] = d.kind === 'trade' ? (d.over ?? '>').split('>') : [];
    const s: Slots = { ...base, v: p.villages.find((q) => q.id === d.village)?.name ?? v.name, v2: v2?.name, A: a?.name, B: b?.name, C: c?.name, hunter: d.hunter ? p.foes?.[d.hunter] : undefined, age: a ? String(Math.max(0, Math.round(((a.died >= 0 ? a.died : now) - a.born) / YEAR))) : undefined, gap: d.gap ? span(d.gap) : undefined, over: d.over && OVER[d.over] ? over(d.over) : undefined, give0: GOODS[give ?? '']?.[1], take0: GOODS[take ?? '']?.[1], take: GOODS[take ?? '']?.[0], give: GOODS[give ?? '']?.[0], what: undefined };
    const title = gendered(desk.say(HEAD[d.kind], s, new Set(), 40), a, b, c); if (!title) return null;
    const more = tail ? gendered(desk.say(TAIL[d.kind], s, new Set(), 90), a, b, c) : '';
    for (const q of [d.a, d.b, d.c]) used.add(q);
    mem.told.push(key(d));
    return { kind: d.kind, title, text: more ? `${text} ${more}` : text, tick: d.tick, who: [d.a, d.kind === 'trade' || d.kind === 'village' ? 0 : d.b, d.c].filter((q) => !!find(q)), deed: key(d), ...(d.rumour ? { rumour: d.rumour } : {}) };
  };
  let lead: Item | undefined;
  for (const d of big.slice(0, 6)) { const q = story(d, true); if (q) { lead = q; break; } }
  const second = big.filter((d) => d.kind !== lead?.kind && !mem.told.includes(key(d)) && d.w >= 0.4);
  const ago = (k: string): number => { const i = mem.kinds.lastIndexOf(k); return i < 0 ? 99 : mem.kinds.length - i; };
  const rows: [string, () => Item | null][] = [];
  for (const d of second.slice(0, 3)) rows.push([`deed-${d.kind}`, () => story(d, false)]);
  const small = (kind: keyof typeof SMALL, s: Slots, who: Person | undefined, other: Person | undefined, tick: number, f: string[] = [], more: Partial<Item> = {}): Item | null => {
    const k = SMALL[kind], slots: Slots = { ...base, who: who?.name, other: other?.name, ...s }, flags = new Set([p.wet ? 'wet' : 'dry', ...f]);
    const text = gendered(desk.say(k.text, slots, flags, 25), who, other), title = gendered(desk.say(k.title, slots, flags, 20), who, other);
    return text && title ? { kind, title, text, tick, who: [who?.id ?? 0, other?.id ?? 0].filter(Boolean), ...more } : null;
  };
  const aired = new Set<Talk>();
  const quoteOf = (t: Talk, who: number): string => { if (aired.has(t)) return ''; const s = desk.scene(t), l = s?.lines.find((q) => q.who.id === who)?.text; return l && l.length < 110 ? l : ''; };
  const pick = <X,>(list: X[], n: number): X | undefined => list[Math.floor(hash2(seed, n, 7) * list.length)];
  const u = pick((p.rumours ?? []).filter((q) => !q.over && q.path.length > 2 && q.path[q.path.length - 1]!.tick > since), 1);
  if (u) {
    const c = common(p, u), claim = claimText(p, c, u.truth.kind as never, 0), k = `r${u.id}=`, was = mem.told.find((q) => q.startsWith(k))?.slice(k.length);
    if (claim && was !== claim) rows.push([was ? 'grown' : 'rumour', () => { mem.told = mem.told.filter((q) => !q.startsWith(k)); mem.told.push(k + claim); return small(was ? 'grown' : 'rumour', { claim, claim0: was, n: count(Math.max(2, new Set(u.path.map((q) => q.to)).size), NOUN.people), gap: span(Math.max(DAY, now - u.tick)) }, find(c.a), undefined, u.tick, [], { rumour: u.id }); }]);
    else if (u.path.length > 6 && !mem.told.includes(`n${u.id}`)) rows.push(['mouths', () => { mem.told.push(`n${u.id}`); return small('mouths', { n: count(u.path.length, NOUN.mouth), gap: span(Math.max(DAY, now - u.tick)) }, undefined, undefined, u.tick, [], { rumour: u.id }); }]);
  }
  const lost = pick(p.secrets.filter((q) => (q.kind ?? 'theft') === 'theft' && now - q.tick < 60 * DAY && !heard2(p, q.a, q.b) && !mem.told.includes(`l${q.tick}`)), 2);
  if (lost) rows.push(['lost', () => (mem.told.push(`l${lost.tick}`), small)('lost', { stolen: STOLEN[lost.over], stolen0: STOLEN[lost.over]?.replace(/^את /, '') }, find(lost.b), undefined, lost.tick)]);
  const by = (aim: Talk['aim'], out?: Talk['out']): Talk[] => talks.filter((t) => t.aim === aim && (!out || t.out === out) && find(t.a) && find(t.b));
  const ask = pick(by('ask', 'no'), 3), GOOD: Record<string, string> = { food: 'משהו לאכול', fish: 'דג', tool: 'להב אבן', shade: 'מקום בפינה המוגנת', beads: 'מחרוזת צדפים', rope: 'חבל', salt: 'מלח', help: 'עזרה עם הקיר' };
  if (ask) rows.push(['wanted', () => small('wanted', { thing: GOOD[ask.over ?? 'food'] }, find(ask.a), find(ask.b), ask.tick)]);
  const open = pick(talks.filter((t) => ['boast', 'ask', 'trade', 'comfort', 'sorry'].includes(t.aim)), 4);
  if (open) rows.push(['quote', () => { const line = quoteOf(open, hash2(seed, 5, 5) < 0.5 ? open.a : open.b), who = find(line === quoteOf(open, open.a) ? open.a : open.b); return line ? small('quote', { line }, who, find(who?.id === open.a ? open.b : open.a), open.tick) : null; }]);
  const adv = pick(by('advice', 'yes'), 6); if (adv) rows.push([adv.b === p.lead ? 'elder' : 'advice', () => { const line = quoteOf(adv, adv.b); return line ? small(adv.b === p.lead ? 'elder' : 'advice', { line }, find(adv.b), find(adv.a), adv.tick) : null; }]);
  const kid = pick(by('child'), 7); if (kid) rows.push(['child', () => { const line = quoteOf(kid, kid.a); return line ? small('child', { line }, find(kid.a), find(kid.b), kid.tick) : null; }]);
  const row = pick(fresh.filter((d) => d.kind === 'quarrel'), 8); if (row) rows.push(['letter', () => small('letter', { over: over(row.over) }, find(hash2(seed, 9, 1) < 0.5 ? row.a : row.b), find(hash2(seed, 9, 1) < 0.5 ? row.b : row.a), row.tick)]);
  const n = (k: Deed['kind']): number => fresh.filter((d) => d.kind === k).length;
  if (n('quarrel') && n('gift') > 1) rows.push(['mood', () => small('mood', { quarrels: count(n('quarrel'), NOUN.quarrel), gifts: count(n('gift'), NOUN.gift) }, undefined, undefined, now)]);
  const kids = p.persons.filter((q) => (now - q.born) / YEAR < 7).length;
  if (ago('births') > 26) rows.push(['births', () => small('births', { souls: String(Math.max(p.persons.length, v.size)), seats: String(p.persons.length), kids: kids > 1 ? String(kids) : undefined }, undefined, undefined, now)]);
  const old = pick(p.deeds.filter((d) => now - d.tick > 90 * DAY && ['wed', 'feud', 'lead', 'skill', 'taken', 'secret', 'cleared', 'caught'].includes(d.kind) && !mem.told.includes(`m${key(d)}`)), 10);
  if (old) rows.push(['memory', () => { const t = desk.deed({ ...old, w: 1 }); mem.told.push(`m${key(old)}`); return t ? small('memory', { old: t, gap: span(now - old.tick) }, undefined, undefined, old.tick, [now - old.tick > 300 * YEAR ? 'far' : 'near'], { who: [old.a, old.b].filter((q) => !!find(q)) }) : null; }]);
  const loud = [...talks.reduce((m, t) => m.set(t.a, (m.get(t.a) ?? 0) + 1), new Map<number, number>())].sort((a, b) => b[1] - a[1])[0];
  if (loud && loud[1] > 3 && find(loud[0])) rows.push(['talker', () => small('talker', { n: String(loud[1]) }, find(loud[0]), undefined, now)]);
  const deal = pick(by('trade'), 11); if (deal) rows.push(['market', () => small('market', { thing: GOOD[deal.over ?? 'food'] }, find(deal.a), find(deal.b), deal.tick, [deal.out === 'no' ? 'off' : 'done'])]);
  const warn = pick(talks.filter((t) => t.aim === 'warn' && t.hunter && p.foes?.[t.hunter]), 12); if (warn) rows.push(['danger', () => small('danger', { hunter: p.foes![warn.hunter!] }, find(warn.a), undefined, warn.tick)]);
  if (p.temp !== undefined && ago('weather') > 9) rows.push(['weather', () => small('weather', { temp: String(Math.round(p.temp!)) }, undefined, undefined, now, [p.temp! < 9 ? 'cold' : p.temp! > 24 ? 'hot' : 'mild'])]);
  const pair = pick(fresh.filter((d) => d.kind === 'court' && !mem.told.includes(key(d))), 13); if (pair) rows.push(['couple', () => small('couple', {}, find(pair.a), find(pair.b), pair.tick)]);
  const gave = pick(fresh.filter((d) => d.kind === 'gift' && !mem.told.includes(key(d))), 14); if (gave) rows.push(['thanks', () => small('thanks', {}, find(gave.a), find(gave.b), gave.tick)]);
  const line = pick(talks.filter((t) => t.aim === 'boast' || t.aim === 'child'), 15); if (line) rows.push(['guess', () => { const q = quoteOf(line, line.a); return q ? small('guess', { line: q }, find(line.a), undefined, line.tick) : null; }]);
  // those who live here, as they are to each other right now
  const grown = p.persons.filter((q) => (now - q.born) / YEAR > 15), f = (a: Person, b: Person): number => a.feel[b.id] ?? 0, ageOf = (q: Person): number => Math.floor((now - q.born) / YEAR), once = (k: string, go: () => Item | null) => (): Item | null => { mem.told.push(k); return go(); }, newly = (k: string): boolean => !mem.told.includes(k);
  const pairs = grown.flatMap((a, i) => grown.slice(i + 1).map((b) => [a, b, f(a, b) + f(b, a)] as const));
  const foes = pick(pairs.filter(([a, b, v2]) => v2 < -0.9 && newly(`t${a.id}/${b.id}`)), 21); if (foes) rows.push(['tension', once(`t${foes[0].id}/${foes[1].id}`, () => small('tension', {}, foes[0], foes[1], now))]);
  const pals = pick(pairs.filter(([a, b, v2]) => v2 > 1.1 && a.mate !== b.id && newly(`b${a.id}/${b.id}`)), 22); if (pals) rows.push(['bond', once(`b${pals[0].id}/${pals[1].id}`, () => small('bond', {}, pals[0], pals[1], now))]);
  const dear = [...grown].map((q) => [q, p.persons.reduce((s, o) => s + f(o, q), 0)] as const).sort((a, b) => b[1] - a[1])[0]; if (dear && dear[1] > 2.5 && newly(`o${dear[0].id}`)) rows.push(['loved', once(`o${dear[0].id}`, () => small('loved', {}, dear[0], undefined, now))]);
  const spoke = new Set(talks.flatMap((t) => [t.a, t.b])), still = talks.length > 8 ? pick(grown.filter((q) => !spoke.has(q.id) && !fresh.some((d) => d.a === q.id || d.b === q.id)), 23) : undefined; if (still) rows.push(['quiet', () => small('quiet', {}, still, undefined, now)]);
  const party = pick(p.persons.filter((q) => ageOf(q) > 1 && Math.floor((mem.last - q.born) / YEAR) < ageOf(q) && mem.last > 0), 24); if (party) rows.push(ageOf(party) === 16 ? ['young', () => small('young', { age: String(ageOf(party)) }, party, undefined, now)] : ['birthday', () => small('birthday', { age: String(ageOf(party)) }, party, undefined, now, [ageOf(party) < 12 ? 'child' : ageOf(party) > 50 ? 'old' : ''])]);
  const gone = pick(p.legends.filter((q) => q.died > 0 && now - q.died > 300 * DAY && now - q.died < 40 * YEAR && newly(`g${q.id}`)), 25); if (gone) rows.push(['missed', once(`g${gone.id}`, () => small('missed', { gap: span(now - gone.died) }, gone, undefined, gone.died))]);
  const others = p.villages.filter((q) => q.lost < 0 && q !== v).sort((a, b) => b.size - a.size), far = pick(others.slice(0, 5), 26); if (far && ago('roads') > 20) rows.push(['roads', () => small('roads', { far: far.name, clan: p.name.replace(/^בני /, ''), m: count(others.length + 1, NOUN.village), souls: String(Math.max(12, far.size)), here: String(Math.max(12, v.size)) }, undefined, undefined, now)]);
  const ma = pick(grown.filter((q) => p.persons.filter((k) => k.ma === q.id || k.pa === q.id).length > 2 && newly(`f${q.id}`)), 27); if (ma) rows.push(['family', once(`f${ma.id}`, () => small('family', { n: count(p.persons.filter((k) => k.ma === ma.id || k.pa === ma.id).length, NOUN.kid) }, ma, undefined, now))]);
  const heard1 = pick(talks.filter((t) => !['gossip', 'confide', 'blame'].includes(t.aim)), 28); if (heard1) rows.push(['scene', () => { const s = desk.scene(heard1); if (!s || s.lines.reduce((n2, l) => n2 + l.text.length, 0) > 190) return null; const l = s.lines.map((q) => `${q.who.name}: "${q.text}"`); return small('scene', { l1: l[0], l2: l[1], l3: l[2] }, s.lines[0]!.who, s.lines[1]!.who, heard1.tick); }]);
  // what was not in the last papers comes first, so that no two pages are built alike
  const order = rows.map((q, i) => ({ q, r: Math.min(40, ago(q[0])) + (q[0].startsWith('deed') ? 16 : 0) + hash2(seed, i, 3) * 12 })).sort((a, b) => b.r - a.r);
  const room = 3 + Math.floor(hash2(seed, 2, 2) * 3), shape = (): string => [lead?.kind, ...items.map((q) => q.kind)].join();
  for (const { q } of order) { if (items.length >= room && !mem.shapes?.includes(shape())) break; if (items.some((w) => w.kind === q[0])) continue; const t = q[1](); if (t && mem.texts?.includes(t.text)) continue; if (t) for (const w of [open, adv, kid, line, heard1]) if (w && (t.text.includes(quoteOf(w, w.a) || '§') || t.text.includes(quoteOf(w, w.b) || '§'))) aired.add(w); if (t && t.who.filter((w) => items.some((z) => z.who.includes(w))).length < 2) { items.push(t); mem.kinds.push(q[0]); } }
  if (items.length + (lead ? 1 : 0) < 3) return null; // a thin day waits for tomorrow
  for (let i = 0; i < 9 && mem.shapes?.includes(shape()); i++) { if (i === 4) items.reverse(); else items.push(items.shift()!); }
  while (items.length > 1 && mem.shapes?.includes(shape())) items.pop(); // a shorter page rather than the same page
  (mem.shapes ??= []).push(shape()); if (mem.shapes.length > 16) mem.shapes.shift();
  mem.no++; mem.last = now; if (mem.kinds.length > 60) mem.kinds.splice(0, mem.kinds.length - 60); if (mem.told.length > 160) mem.told.splice(0, mem.told.length - 160);
  const names = marks ? PAPER_NAME : CRIER_NAME;
  (mem.texts ??= []).push(...[...(lead ? [lead] : []), ...items].map((q) => q.text)); if (mem.texts.length > 200) mem.texts.splice(0, mem.texts.length - 200);
  const e: Edition = { no: mem.no, tick: now, name: fill(names[(p.species * 7 + p.since % 97) % names.length]!, { v: v.name }), sub: desk.say(marks ? PAPER_SUB.marks : PAPER_SUB.voice, {}, new Set(), 0), village: v.name, ...(lead ? { lead } : {}), items };
  mem.list.push(e); if (mem.list.length > 12) mem.list.shift();
  return e;
}
/** Does the one it was taken from already know who took it? */
const heard2 = (p: People, a: number, b: number): boolean => (p.rumours ?? []).some((u) => u.truth.a === a && u.truth.b === b && !!heard(u, b));
