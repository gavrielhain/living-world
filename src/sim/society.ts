import type { Rng } from './rng';
import type { Deed, DeedKind, People, Person, Village } from './folk';

/**
 * What passes between people by mouth: secrets, conversations and rumours.
 * The true event is always kept beside what is told about it. Each teller may
 * change one thing, for a reason of their own, and every step is written down,
 * so that a story can be followed back to the one who bent it.
 */
export type SecretKind = 'theft' | 'love' | 'broke' | 'hoard' | 'fear' | 'boast' | 'grudge' | 'gift' | 'song' | 'sick' | 'promise' | 'friends';
export interface Secret { kind?: SecretKind; a: number; b: number; over: string; tick: number; due: number; /** who was told */ told?: number[] }
/** What is claimed: kind of thing, who did it, to whom, and how much it has grown. */
export interface Claim { kind: SecretKind | 'wed' | 'feud' | 'taken'; a: number; b: number; over: string; size: number }
export type Twist = 'grew' | 'blamed' | 'hid' | 'mixed' | 'forgot';
export interface Telling { by: number; to: number; tick: number; claim: Claim; twist?: Twist; believed: boolean }
export interface Rumour { id: number; tick: number; truth: Claim; path: Telling[]; over: number }
export type Aim = 'ask' | 'blame' | 'sorry' | 'court' | 'gossip' | 'confide' | 'boast' | 'warn' | 'comfort' | 'trade' | 'advice' | 'child' | 'deny' | 'news';
export interface Talk { tick: number; a: number; b: number; aim: Aim; out: 'yes' | 'no' | 'half'; over?: string; rumour?: number; step?: number; secret?: SecretKind; c?: number; seed: number; hunter?: number; /** how they felt when it began */ f: number; ago?: number }
export interface Ties { rng: Rng; tick: number; years: (q: Person) => number; deed: (p: People, d: Partial<Deed> & { kind: DeedKind; village: number; w: number }) => void; feel: (a: Person, b: Person, by: number) => number }

const DAY = 1440;
const THINGS = ['food', 'fish', 'tool', 'beads'];
export const warmth = (a: Person, b: Person): number => a.feel[b.id] ?? 0;
const alive = (p: People, id: number): Person | undefined => p.persons.find((q) => q.id === id);

/** A new secret, if who they are and what they feel gives a reason for one. */
export function secretOf(p: People, a: Person, t: Ties, v: Village): void {
  const r = t.rng, list = (p.secrets ??= []), y = t.years(a);
  if (list.length > 16 || list.filter((s) => s.a === a.id).length > 1 || y < 13) return;
  const others = p.persons.filter((q) => q !== a && t.years(q) > 12), b = others.length ? r.pick(others) : undefined;
  if (!b) return;
  const f = warmth(a, b), ways: [SecretKind, number, string?][] = [];
  const fond = others.filter((q) => q.sex !== a.sex && q.id !== a.mate && warmth(a, q) > 0.45 && q.ma !== a.id && a.ma !== q.id && a.pa !== q.id && q.pa !== a.id).sort((x, z) => warmth(a, z) - warmth(a, x))[0];
  if (fond && r.chance(0.3) && (fond.mate || a.mate || a.temper === 'shy')) { if (!list.some((s) => s.kind === 'love' && s.a === a.id)) { list.push({ kind: 'love', a: a.id, b: fond.id, over: 'word', tick: t.tick, due: t.tick + Math.round(r.range(40, 1400)) * DAY }); } return; }
  if (a.temper === 'greedy' || a.temper === 'sly') ways.push(['theft', 3], ['hoard', a.temper === 'greedy' ? 3 : 0.6, 'food']);
  if (a.temper === 'proud' || a.temper === 'merry') ways.push(['boast', 2, 'word'], ['song', p.skills.songs ? 1.5 : 0, 'word']);
  if (a.temper === 'proud' || a.temper === 'hot') ways.push(['fear', 1, 'shade']);
  if (f < -0.25) ways.push(['grudge', 2, 'word']);
  if (f > 0.2 && (a.temper === 'kind' || a.temper === 'shy')) ways.push(['gift', 2.5]);
  if (f > 0.35 && p.persons.some((q) => warmth(q, b) < -0.5 && (q.id === a.mate || q.ma === a.id || a.ma === q.id))) ways.push(['friends', 2, 'word']);
  if (y > 46) ways.push(['sick', 1.6, 'word']);
  ways.push(['broke', 0.8], ['promise', a.temper === 'loyal' ? 0.2 : 0.8, 'debt']);
  let n = r.next() * ways.reduce((s, w) => s + w[1], 0); const w = ways.find((q) => (n -= q[1]) <= 0) ?? ways[0]!;
  const s: Secret = { kind: w[0], a: a.id, b: b.id, over: w[2] ?? r.pick(THINGS), tick: t.tick, due: t.tick + Math.round(r.range(3, 900)) * DAY };
  list.push(s);
  if (s.kind === 'theft') t.deed(p, { kind: 'theft', a: a.id, b: b.id, over: s.over, village: v.id, w: 0.55 });
  // somebody passes by: this is how most stories begin
  const eye = others.find((q) => q !== b && r.chance(0.07));
  if (eye && s.kind !== 'sick' && s.kind !== 'grudge') spread(p, { kind: s.kind!, a: a.id, b: b.id, over: s.over, size: 0 }, eye, t);
}
/** Somebody knows something. From here it goes from mouth to mouth. */
export function spread(p: People, truth: Claim, eye: Person, t: Ties): Rumour | undefined {
  const list = (p.rumours ??= []);
  if (list.filter((q) => !q.over).length >= 5 || list.some((q) => !q.over && q.truth.kind === truth.kind && q.truth.a === truth.a && q.truth.b === truth.b)) return undefined;
  const u: Rumour = { id: p.next++, tick: t.tick, truth, path: [{ by: 0, to: eye.id, tick: t.tick, claim: { ...truth }, believed: true }], over: 0 };
  list.push(u); if (list.length > 14) list.splice(list.findIndex((q) => q.over > 0) >= 0 ? list.findIndex((q) => q.over > 0) : 0, 1);
  return u;
}
/** What this one has heard: the last version that reached them. */
export const heard = (u: Rumour, id: number): Telling | undefined => { for (let i = u.path.length - 1; i >= 0; i--) if (u.path[i]!.to === id) return u.path[i]; return undefined; };
/** Anyone who already knows the thing itself needs no rumour about it. */
const inside = (u: Rumour, id: number): boolean => u.truth.a === id;

/** One tells another. The teller may bend it: out of love, spite, pleasure, or a bad memory. */
export function tell(p: People, u: Rumour, a: Person, b: Person, t: Ties): Telling | undefined {
  const own = heard(u, a.id); if (!own || heard(u, b.id) || inside(u, b.id) || u.over || own.claim.a === b.id || own.claim.a === a.id) return undefined;
  const r = t.rng, c: Claim = { ...own.claim }; let twist: Twist | undefined;
  const who = alive(p, c.a), love = who ? warmth(a, who) : 0, foe = p.persons.filter((q) => q !== a && q !== b && q.id !== c.a && q.id !== c.b && t.years(q) > 12 && warmth(a, q) < -0.3).sort((x, y) => warmth(a, x) - warmth(a, y))[0];
  if (who && (love > 0.5 || who.id === a.mate || who.ma === a.id || who.pa === a.id || a.ma === who.id || a.pa === who.id) && c.a && r.chance(a.temper === 'loyal' ? 0.9 : 0.55)) { c.a = 0; twist = 'hid'; }
  else if (foe && c.a !== foe.id && r.chance(a.temper === 'sly' ? 0.6 : a.temper === 'hot' ? 0.25 : 0.1)) { c.a = foe.id; twist = 'blamed'; }
  else if (c.size < 4 && r.chance(a.temper === 'merry' ? 0.6 : a.temper === 'proud' || a.temper === 'hot' ? 0.4 : 0.14)) { c.size++; twist = 'grew'; }
  else if (t.tick - own.tick > 50 * DAY && (c.kind === 'theft' || c.kind === 'broke') && r.chance(0.3)) { const q = r.pick(THINGS); if (q !== c.over && THINGS.includes(c.over)) { c.over = q; twist = 'forgot'; } }
  else if (r.chance(0.05)) { const q = r.pick(p.persons); if (q.id !== c.a && q.id !== c.b && q !== b && q !== a && t.years(q) > 12) { c.b = q.id; twist = 'mixed'; } }
  const trust = 0.55 + 0.4 * warmth(b, a) - (a.temper === 'sly' ? 0.12 : 0) - c.size * 0.06 - (c.a ? Math.max(0, warmth(b, alive(p, c.a) ?? a)) * 0.35 : 0);
  const step: Telling = { by: a.id, to: b.id, tick: t.tick, claim: c, believed: r.next() < trust, ...(twist ? { twist } : {}) };
  u.path.push(step);
  // words do things: whoever believes it looks at the accused in another way
  const blamed = alive(p, c.a);
  if (step.believed && blamed && blamed !== b && BAD.has(c.kind)) t.feel(b, blamed, -(c.b === b.id ? 0.45 : 0.18) - c.size * 0.04);
  if (step.believed && blamed && blamed !== b && c.kind === 'gift') t.feel(b, blamed, 0.25);
  return step;
}
const BAD = new Set<string>(['theft', 'hoard', 'broke', 'boast', 'song', 'promise', 'fear', 'friends', 'grudge']);

/** The truth comes out. Whoever was blamed for nothing is cleared, and the one who bent the story pays. */
export function clear(p: People, kind: string, a: number, b: number, v: Village, t: Ties): void {
  for (const u of p.rumours ?? []) {
    if (u.over || u.truth.kind !== kind || u.truth.a !== a || u.truth.b !== b) continue;
    u.over = t.tick;
    const wrong = u.path.find((q) => q.claim.a && q.claim.a !== a), lie = wrong && u.path.find((q) => q.twist === 'blamed' && q.claim.a === wrong.claim.a), poor = wrong && alive(p, wrong.claim.a), liar = lie && alive(p, lie.by);
    if (!poor) continue;
    for (const s of u.path) { const q = s.believed && s.claim.a === poor.id ? alive(p, s.to) : undefined; if (q) { t.feel(q, poor, 0.4); if (liar && q !== liar) t.feel(q, liar, -0.3); } }
    if (liar) t.feel(poor, liar, -0.6);
    t.deed(p, { kind: 'cleared', a: poor.id, b: a, c: liar?.id ?? 0, village: v.id, over: u.truth.over, gap: t.tick - wrong!.tick, rumour: u.id, w: 0.85 });
  }
}
/** The day on which a secret stops being one. */
export function reveal(p: People, s: Secret, v: Village, t: Ties): void {
  const a = alive(p, s.a), b = alive(p, s.b), kind = s.kind ?? 'theft';
  if (!a || !b) return;
  const close = warmth(b, a) > 0.3;
  if (kind === 'theft') { t.feel(b, a, -0.7); t.deed(p, { kind: 'caught', a: a.id, b: b.id, village: v.id, over: s.over, gap: t.tick - s.tick, w: close ? 0.9 : 0.75 }); }
  else {
    const turn: Record<Exclude<SecretKind, 'theft'>, number> = { love: warmth(b, a) > 0.2 ? 0.2 : -0.1, broke: -0.25, hoard: -0.4, fear: 0.05, boast: -0.15, grudge: -0.5, gift: 0.5, song: -0.45, sick: 0.3, promise: -0.3, friends: 0.1 };
    t.feel(b, a, turn[kind]);
    if (kind === 'hoard') for (const q of p.persons) if (q !== a && q !== b) t.feel(q, a, -0.12);
    if (kind === 'love' && a.mate) { const m = alive(p, a.mate); if (m) { t.feel(m, a, -0.5); t.feel(m, b, -0.4); } }
    t.deed(p, { kind: 'secret', secret: kind, a: a.id, b: b.id, c: kind === 'love' ? a.mate : 0, village: v.id, over: s.over, gap: t.tick - s.tick, w: kind === 'love' ? 0.9 : 0.65 });
  }
  clear(p, kind, s.a, s.b, v, t);
}

/** Two people stop to talk. Each wants something, and what comes of it changes them. */
export function converse(p: People, a: Person, b: Person, v: Village, t: Ties): boolean {
  const r = t.rng, f = warmth(a, b), g = warmth(b, a), ya = t.years(a), yb = t.years(b);
  const say = (aim: Aim, out: Talk['out'], more: Partial<Talk> = {}, w = 0): void => {
    const list = (p.talks ??= []);
    list.push({ tick: t.tick, a: a.id, b: b.id, aim, out, seed: r.int(0, 9999), f: Math.round(f * 100) / 100, ...more }); if (list.length > 60) list.splice(0, list.length - 60);
    if (w) t.deed(p, { kind: 'talk', a: a.id, b: b.id, village: v.id, w, talk: list[list.length - 1]!.seed });
  };
  if (ya < 13 && yb > 20) { t.feel(a, b, 0.08); t.feel(b, a, 0.06); say('child', b.temper === 'hot' || b.temper === 'greedy' ? 'no' : 'yes', {}, 0.32); return true; }
  if (ya < 13 || yb < 13) return false;
  // what do they know that the other does not?
  const now = (p.rumours ?? []).filter((u) => !u.over && heard(u, a.id) && !heard(u, b.id) && !inside(u, b.id) && !inside(u, a.id) && heard(u, a.id)!.claim.a !== b.id && heard(u, a.id)!.claim.a !== a.id);
  const hurt = (p.rumours ?? []).find((u) => !u.over && BAD.has(u.truth.kind) && heard(u, a.id)?.believed && heard(u, a.id)!.claim.a === b.id && heard(u, a.id)!.claim.b === a.id && !u.path.some((q) => q.by === a.id && q.to === b.id));
  if (hurt && a.temper !== 'shy') { // straight to the face
    const c = heard(hurt, a.id)!, guilty = hurt.truth.a === b.id, owns = guilty && (b.temper === 'loyal' || b.temper === 'kind' || r.chance(0.2));
    hurt.path.push({ by: a.id, to: b.id, tick: t.tick, claim: c.claim, believed: false });
    t.feel(a, b, owns ? 0.1 : -0.2); t.feel(b, a, guilty ? -0.05 : -0.35);
    say('blame', owns ? 'yes' : 'no', { over: c.claim.over, secret: hurt.truth.kind as SecretKind, rumour: hurt.id, step: hurt.path.length - 1, c: guilty ? 1 : 0 }, guilty ? 0.6 : 0.75);
    const s = (p.secrets ?? []).find((q) => (q.kind ?? 'theft') === hurt.truth.kind && q.a === hurt.truth.a && q.b === hurt.truth.b);
    if (owns && s) { p.secrets.splice(p.secrets.indexOf(s), 1); reveal(p, s, v, t); }
    return true;
  }
  const lost = p.deeds.slice(-30).reverse().find((d) => (d.kind === 'died' || d.kind === 'taken') && d.b === b.id && t.tick - d.tick < 60 * DAY);
  if (lost && f > 0) { t.feel(b, a, 0.3); say('comfort', a.temper === 'merry' || a.temper === 'hot' ? 'half' : 'yes', { c: lost.a }, 0.6); return true; }
  const quarrel = p.deeds.slice(-40).reverse().find((d) => d.kind === 'quarrel' && t.tick - d.tick < 200 * DAY && ((d.a === a.id && d.b === b.id) || (d.a === b.id && d.b === a.id)));
  if (quarrel && f < 0.05 && r.chance(a.temper === 'proud' ? 0.1 : a.temper === 'hot' ? 0.25 : 0.5)) {
    const ok = g > -0.75 && !(b.temper === 'proud' && r.chance(0.7)); if (ok) { t.feel(a, b, 0.45); t.feel(b, a, 0.45); } else t.feel(a, b, -0.15);
    say('sorry', ok ? 'yes' : 'no', { over: quarrel.over ?? 'word', ago: t.tick - quarrel.tick }, 0.6); return true;
  }
  const danger = p.deeds.slice(-20).reverse().find((d) => d.kind === 'taken' && t.tick - d.tick < 25 * DAY);
  if (danger?.hunter && r.chance(0.35)) { t.feel(b, a, 0.1); say('warn', b.temper === 'proud' || b.temper === 'hot' ? 'half' : 'yes', { hunter: danger.hunter, c: danger.a }, 0.5); return true; }
  if (now.length && f > -0.35 && r.chance(a.temper === 'shy' ? 0.15 : a.temper === 'loyal' ? 0.4 : 0.8)) {
    const u = r.pick(now), s = tell(p, u, a, b, t);
    if (s) { say('gossip', s.believed ? 'yes' : 'no', { rumour: u.id, step: u.path.length - 1, secret: u.truth.kind as SecretKind, over: s.claim.over, c: s.claim.a }, s.twist === 'blamed' ? 0.72 : 0.55); return true; }
  }
  const own = (p.secrets ?? []).find((s) => s.a === a.id && s.b !== b.id && !s.told?.includes(b.id) && s.kind !== 'grudge');
  if (own && f > 0.5 && r.chance(0.6)) {
    (own.told ??= []).push(b.id); t.feel(b, a, 0.15); say('confide', g > 0.4 ? 'yes' : 'half', { secret: own.kind ?? 'theft', over: own.over, c: own.b }, 0.6);
    if (b.temper !== 'loyal' && r.chance(b.temper === 'sly' || b.temper === 'merry' ? 0.6 : 0.2)) spread(p, { kind: own.kind ?? 'theft', a: own.a, b: own.b, over: own.over, size: 0 }, b, t);
    return true;
  }
  const way = r.next();
  if (way < 0.3) {
    const over = r.pick(['food', 'fish', 'tool', 'shade', 'rope', 'help', 'salt']), ok = g > (b.temper === 'kind' ? -0.4 : b.temper === 'greedy' ? 0.55 : 0.05);
    t.feel(a, b, ok ? 0.18 : -0.14); if (ok) t.feel(b, a, 0.04); say('ask', ok ? 'yes' : b.temper === 'sly' ? 'half' : 'no', { over }, 0.42); return true;
  }
  if (way < 0.5) {
    const over = r.pick([...THINGS, 'rope', 'salt']), sharp = a.temper === 'greedy' || a.temper === 'sly', out = sharp && r.chance(0.5) ? 'half' : g < -0.3 ? 'no' : 'yes';
    t.feel(b, a, out === 'yes' ? 0.12 : out === 'half' ? -0.1 : 0); if (out !== 'no') t.feel(a, b, 0.08); say('trade', out, { over }, 0.45); return true;
  }
  if (way < 0.64 && (a.temper === 'proud' || a.temper === 'merry' || a.temper === 'hot')) { const ok = b.temper === 'kind' || b.temper === 'merry' || g > 0.3; t.feel(b, a, ok ? 0.08 : -0.08); say('boast', ok ? 'yes' : 'no', {}, 0.4); return true; }
  if (way < 0.78 && (b.id === p.lead || yb > ya + 15)) { t.feel(a, b, 0.14); say('advice', b.temper === 'sly' || b.temper === 'hot' ? 'half' : 'yes', {}, 0.45); return true; }
  return false;
}
/** A caravan goes out to another village of the same people, and comes back with something and with words. */
export function caravan(p: People, v: Village, dry: (cell: number) => boolean, t: Ties): void {
  const open = p.villages.filter((q) => q.lost < 0 && q !== v), grown = p.persons.filter((q) => t.years(q) > 16);
  if (!open.length || !grown.length) return;
  const to = t.rng.pick(open), a = t.rng.pick(grown); a.fame += 0.3;
  const give = dry(v.cell) ? t.rng.pick(['wood', 'fruit', 'clay']) : t.rng.pick(['shell', 'salt', 'weed']), take = dry(to.cell) ? t.rng.pick(['wood', 'fruit', 'clay', 'stone']) : t.rng.pick(['shell', 'salt', 'weed', 'stone']);
  if (give === take) return;
  v.stock = (v.stock ?? 0) + 1; to.stock = (to.stock ?? 0) + 1;
  t.deed(p, { kind: 'trade', a: a.id, b: to.id, village: v.id, over: `${give}>${take}`, w: 0.5 });
}
