import type { Happening, Kin, Spot } from '../../sim/report';
import { hash2 } from '../../sim/rng';
import type { PeopleNews, SkipReport } from '../../sim/sim.worker';
import { planOf, T, type Genome, type Trait } from '../../sim/traits';
import type { Note } from '../../life/stage';
import { N, count, span as spanText, word, years } from '../grammar';
import { yearsAgo } from '../hebrew';
import { nickname } from '../names';
import { AFTER_FALL, ANSWER, CHALLENGE, COST, DYNASTY, FAMILY, FAMILY_END, FAMILY_MANY, FAMILY_SAME, FIGHT, GAIN, HOLD, HOOK, LOST, OPEN, QUIET_TIME, REASON, STRUGGLE, SURVIVE, TITLE, TURN, TURN_FALL, TURN_RULE, WIN, WORLD } from './era-lines';
import { FIRST_STORY, FIRST_TITLE } from './firsts';
import { AGAIN, DEED, MOURN, MOURN_ALONE, OVER, SKILL, SKILL_NAME, SKILL_WET, STOLEN, THING } from './folk-lines';
import { PLAN_WORD } from './names';
import { GOODS } from './paper-lines';
import { edition, newPapers, type Edition, type Papers } from './paper';
import { outPool, scene, type Scene } from './talk';
import type { People } from '../../sim/folk';
import type { Talk } from '../../sim/society';
import { EMPTY, KEPT, MOMENT, NEWS, QUIET_TIE, SCENE, SCENE_NEAR } from './news-lines';
import { atPlace, fill, fromPlace, placeTitle, the, who, type Slots } from './words';

/**
 * The storyteller. Facts come only from the simulation; this file decides what matters about them,
 * from whose side to look, and how to say it. Its memory lives in the save, so nothing is said twice in a row
 * and old acquaintances are remembered after billions of years.
 */
export interface Line { id: number; many: string; from: string; tick: number; told: number; mine?: boolean }
/** Who lives in the place we look at, as far as its description cares. */
export interface Here { one: string; many: string; moves: boolean; rooted: boolean; herd: boolean; main: string }
export const hereOf = (q: { one: string; many: string; genome: Genome; main: string }): Here => {
  const v = (k: Trait): number => q.genome[T[k]]!, plan = planOf(q.genome), rooted = v('root') > 0 || plan === 'film' || plan === 'sponge';
  return { one: q.one, many: q.many, rooted, moves: !rooted && (v('muscle') > 0 || (plan === 'cell' && v('tail') > 0)), herd: v('herd') > 1, main: q.main };
};
export interface Saga {
  n: number;
  used: number[]; // hashes of the last sentences
  shapes: string[]; // the last structures
  lines: Line[]; // families we follow over the ages
  said?: number[]; // hashes of whole sentences told in chapters
  ask?: { id: number; many: string; tick: number; share: number }; // whom the last chapter ended with
  told: Record<string, number>;
  papers?: Record<number, Papers>; // the last editions of every village paper
}
export const newSaga = (): Saga => ({ n: 0, used: [], shapes: [], lines: [], told: {} });
/** What the lines about these genes describe makes no sense for a body that is rooted in the ground. */
const MOVERS = new Set<Trait>(['axis', 'tail', 'muscle', 'fins', 'legs', 'wings', 'hunt', 'graze', 'herd', 'hide', 'hands', 'jaws', 'arms', 'smell', 'eyes', 'ears', 'voice', 'nerves', 'brain', 'memory', 'care', 'speech', 'tools', 'blood', 'fur', 'burrow', 'gut', 'filter', 'display']);
const KEEP_USED = 620, YEAR = 525600;
const h = (s: string): number => { let q = 2166136261; for (let i = 0; i < s.length; i++) q = Math.imul(q ^ s.charCodeAt(i), 16777619); return q >>> 0; };
const lv = (k: Kin | undefined, t: Trait): number => k?.genome[T[t]] ?? 0;
const pct = (q: number): string => (q > 0.94 ? 'כמעט כל מה שחי' : q > 0.68 ? 'שלושה רבעים מכל החיים' : q > 0.58 ? 'שני שלישים מכל החיים' : q > 0.44 ? 'חצי מכל החיים' : q > 0.29 ? 'שליש מכל החיים' : q > 0.22 ? 'רבע מכל החיים' : q > 0.17 ? 'חמישית מכל החיים' : q > 0.085 ? 'עשירית מכל החיים' : q > 0.03 ? 'אחד מכל עשרים יצורים' : 'חלק קטן מהעולם');
const share = (q: number): string => (q > 0.9 ? 'כמעט כולו' : q > 0.68 ? 'שלושה רבעים' : q > 0.58 ? 'שני שלישים' : q > 0.44 ? 'חצי' : q > 0.29 ? 'שליש' : q > 0.22 ? 'רבע' : q > 0.17 ? 'חמישית' : q > 0.085 ? 'עשירית' : 'שוליים דקים');
const DULL: Trait[] = ['heat', 'range', 'press', 'haste', 'copy', 'size', 'store', 'cost' as Trait];

export class Teller {
  private readonly usedSet: Set<number>;
  constructor(readonly s: Saga, private readonly seed: number) {
    this.usedSet = new Set(s.used);
  }
  /** The freshest line whose conditions hold and whose slots are all known. */
  say(pool: readonly string[] | undefined, slots: Slots, flags: ReadonlySet<string> = new Set(), apart = 0): string {
    if (!pool?.length) return '';
    let best = '', rank = -1, id = 0;
    for (const raw of pool) {
      const m = /^((?:#\w+\s*)*)\|?([\s\S]*)$/.exec(raw)!, conds = [...m[1]!.matchAll(/#(\w+)/g)].map((q) => q[1]!), body = m[2]!;
      if (!conds.every((c) => flags.has(c))) continue;
      if ([...body.matchAll(/\{(\w+)\}/g)].some((q) => slots[q[1]!] === undefined || slots[q[1]!] === '')) continue;
      const k = h(raw), at = this.usedSet.has(k) ? this.s.used.lastIndexOf(k) : -1;
      if (at >= 0 && this.s.used.length - at < apart) continue; // better silence than the same words again
      const r = (at < 0 ? KEEP_USED * 2 : KEEP_USED - at) + conds.length * 130 + hash2(k & 0xffff, this.s.n, this.seed & 0xffff) * 260;
      if (r > rank) { rank = r; best = body; id = k; }
    }
    if (!best) return '';
    this.mark(id);
    return fill(best, slots);
  }
  /** True when every line of the pool was said lately: then silence is better. */
  private worn(pool: readonly string[] | undefined, within = 200): boolean {
    if (!pool?.length) return true;
    const late = new Set(this.s.used.slice(-within));
    return pool.every((q) => late.has(h(q)));
  }
  /** A sentence that was already told in an earlier chapter is left out, as long as its paragraph stands without it. */
  private unsaid(paras: string[]): string[] {
    const said = (this.s.said ??= []), old = new Set(said), out: string[] = [];
    for (const p of paras) {
      const bits = p.split(/(?<=[.!?])(\s+)/), keep: string[] = [];
      for (let i = 0; i < bits.length; i += 2) {
        const q = bits[i]!, long = q.split(' ').length > 3, k = h(q);
        if (long && old.has(k)) continue;
        if (long) { said.push(k); old.add(k); }
        keep.push(q, bits[i + 1] ?? '');
      }
      const t = keep.join('').trim();
      if (t) out.push(t);
    }
    if (said.length > 700) said.splice(0, said.length - 600);
    return out;
  }
  private mark(id: number): void {
    this.s.n++;
    this.s.used.push(id); this.usedSet.add(id);
    if (this.s.used.length > KEEP_USED + 80) { this.s.used.splice(0, this.s.used.length - KEEP_USED); this.usedSet.clear(); for (const q of this.s.used) this.usedSet.add(q); }
  }
  private ago(tick: number, now: number): string { return yearsAgo(Math.max(1, Math.round((now - tick) / YEAR))); }

  // ---- what a body is about
  private gains(k: Kin): { gain: string; win: string } {
    const up = k.changes.filter((c) => c.to > c.from && GAIN[c.gene] && !(k.genome[T.root]! > 0 && MOVERS.has(c.gene))), pick = [...up].sort((a, b) => (DULL.includes(a.gene) ? 1 : 0) - (DULL.includes(b.gene) ? 1 : 0) || (b.to - b.from) - (a.to - a.from))[0] ?? k.changes.find((c) => GAIN[c.gene] && (c.gene === 'heat' || c.gene === 'range' || c.gene === 'press'));
    return { gain: pick ? this.say(GAIN[pick.gene], {}) : '', win: this.say(WIN[k.why], {}) };
  }
  private flags(k: Kin | undefined, at?: Spot): Set<string> {
    const f = new Set<string>();
    if (k) {
      const p = k.plan;
      if (lv(k, 'hunt') >= 2) f.add('hunter');
      if (['weed', 'moss', 'fern', 'tree'].includes(p)) f.add('plant');
      if (lv(k, 'size') <= 2) f.add('small');
      if (lv(k, 'size') >= 9) f.add('big');
      if (lv(k, 'eyes') >= 2 && lv(k, 'nerves')) f.add('eyes');
      if (k.parent > 0) f.add('parent');
    }
    if (at) { if (at.elev > 0) f.add('land'); if (at.env === 'deep' || at.env === 'slope') f.add('deep'); if (at.env === 'reef') f.add('reef'); if (at.env === 'vent') f.add('vent'); if (at.env === 'shoal') f.add('shoal'); if (at.temp < 2) f.add('cold'); if (at.dim < 0.1) f.add('dark'); }
    return f;
  }
  private lost(k: Kin): string {
    const pool = LOST[k.end ?? 'hunted'], by = k.by !== undefined ? this.who?.get(k.by) : undefined;
    const s: Slots = { ...who(k, 'h'), ...(by && by.id !== k.id ? { shunter: the(by.many) } : {}) };
    return (pool && this.say(pool, s)) || this.say(LOST.any, s);
  }
  private who?: Map<number, Kin>;

  // ---- world news, one at a time
  news(e: Happening): { title?: string; text: string } | null {
    const k = e.who, x = e.other, at = e.at, tick = e.tick;
    if (e.kind === 'first' && e.key) {
      const list = FIRST_STORY[e.key];
      if (!list || !k) return null;
      const s: Slots = { ...who(k), ...(x ? { ...who(x, 'f'), f: the(x.many) } : {}), ...(at ? { at: atPlace(this.seed, at) } : {}) };
      const text = this.say(list, s) || this.say(list.map((q) => q.split('\n')[0]!), s);
      this.meet(k, at, tick, true);
      return { title: FIRST_TITLE[e.key]!, text };
    }
    this.who = new Map([k, x].filter((q): q is Kin => !!q).map((q) => [q.id, q]));
    const pool = NEWS[e.kind];
    if (!pool || this.worn(pool, e.weight > 0.7 ? 40 : 200)) return null;
    const g = k && e.kind !== 'extinct' ? this.gains(k) : { gain: '', win: '' }, f = this.flags(k, at);
    if (x && k && k.parent === x.id) f.add('kid');
    const parentOf = k && x && k.parent === x.id ? x : undefined;
    const s: Slots = {
      ...who(k), ...(x && x.id !== k?.id ? who(x, 'x') : {}), ...(parentOf ? who(parentOf, 'f') : {}), ...g, ...(at ? { at: atPlace(this.seed, at), atFall: atPlace(this.seed, at) } : {}), ...(k ? { share: pct(k.share) } : {}),
      lost: e.value ? share(e.value) : undefined, ice: e.kind.startsWith('ice') && e.value ? share(e.value) : undefined, oxy: e.kind === 'oxygen' ? `${Math.max(1, Math.round(e.value * 21))}%` : undefined, greenShare: e.value ? share(e.value) : undefined,
      ...(k && e.kind === 'extinct' ? { sh: the(k.many), lived: years(Math.max(1, (tick - k.born) / YEAR)), lost1: this.lost(k) } : {}),
    };
    if (e.kind === 'rise' && k) this.meet(k, at, tick);
    const text = this.say(pool.map((q) => q.replace(/ #heir\|.*$/, '')), s, f);
    return text ? { text } : null;
  }
  /** Someone worth remembering for billions of years. */
  meet(k: Kin, at: Spot | undefined, tick: number, famous = false, mine = false): void {
    const L = this.s.lines, was = L.find((q) => q.id === k.id);
    if (was) { if (mine) was.mine = true; return; }
    if (!mine && !famous && L.length >= 5) return;
    L.push({ id: k.id, many: k.many, from: at ? fromPlace(this.seed, at) : '', tick, told: tick, ...(mine ? { mine } : {}) });
    while (L.length > 14) { const q = L.findIndex((w, i) => !w.mine && i > 1); if (q < 0) break; L.splice(q, 1); }
  }
  forget(id: number): void { const q = this.s.lines.find((w) => w.id === id); if (q) delete q.mine; }
  get track(): number[] { return this.s.lines.map((q) => q.id).concat(this.s.ask ? [this.s.ask.id] : []).filter((q, i, a) => a.indexOf(q) === i); }

  // ---- a chapter
  era(r: SkipReport): { title: string; paras: string[]; hero?: Kin; faces: Kin[] } {
    const all = new Map<number, Kin>(), put = (k?: Kin): void => { if (k) all.set(k.id, { ...all.get(k.id), ...k }); };
    for (const e of r.events) { put(e.who); put(e.other); }
    for (const l of r.lives) { put(l.from); put(l.root); put(l.kin); }
    r.before.top.forEach((k) => { if (!all.has(k.id)) put(k); }); r.after.top.forEach(put);
    this.who = all;
    const now = r.to, sp = years(Math.max(1, r.years)), A = r.after.page, top = r.after.top[0], old = r.before.top[0];
    const spanOf = `${sp}`, paras: string[] = [];
    const firsts = r.events.filter((e) => e.kind === 'first' && e.who), falls = r.events.filter((e) => e.kind === 'meteor' || e.kind === 'dying' || e.kind === 'eruption' || e.kind === 'iceUp').sort((a, b) => b.weight - a.weight);
    const rules = r.events.filter((e) => e.kind === 'rule' && e.who && e.other), folks = [...r.folk].sort((a, b) => b.deed.w - a.deed.w);
    if (!top) return { title: 'ים ריק', paras: ['אין כאן איש שאפשר לספר עליו.'], faces: [] };

    // short visits are told as what they are
    if (r.years < 20000 && !firsts.length && !falls.some((f) => f.weight > 0.8) && !folks.length) {
      const k = top, home = r.events.find((e) => e.who?.id === k.id)?.at;
      paras.push(this.say(QUIET_TIME, { ...who(k), span: cap(spanOf), share: pct(k.share), at: home ? atPlace(this.seed, home) : undefined }));
      const n = r.events.filter((e) => e.kind !== 'first').sort((a, b) => b.weight - a.weight)[0];
      if (n) { const t = this.news(n); if (t) paras.push(t.text); }
      const young = this.youngOf(r, all, k);
      if (young) paras.push(this.hookOf(r, k, young));
      return { title: this.say(TITLE.quiet, who(k)), paras: paras.filter(Boolean), hero: k, faces: [k, ...(young ? [young] : [])] };
    }
    // ---- what was this age about?
    const fall = falls.find((f) => f.weight >= 0.75 && (f.kind !== 'dying' || f.value > 0.2));
    const RANK: Record<string, number> = { speech: 30, tools: 22, beast: 24, landbug: 23, eye: 23, brain: 18, fish: 19, wings: 21, body: 21, tree: 18, fern: 17, landfilm: 16, nerves: 15, blood: 14, jaws: 13, polyp: 13, hunter: 15, light: 14, splitter: 14, core: 13, together: 12, worm: 12, shell: 11, jelly: 11 };
    const first = (r.found?.kind === 'first' && firsts.find((e) => e.key === r.found!.key)) || [...firsts].sort((a, b) => (RANK[b.key!] ?? 8) - (RANK[a.key!] ?? 8))[0];
    type Plot = 'people' | 'first' | 'fall' | 'usurp' | 'dynasty';
    const last = this.s.shapes.slice(-3), fresh = (p: string, v: number): number => v * (last.includes(p) ? 0.55 : 1);
    const newborn = folks.some((f) => f.deed.kind === 'people' && !f.people.older && f.deed.w >= 1);
    const scores: [Plot, number][] = [
      ['people', newborn ? 32 : folks.some((f) => f.people.gone < 0) ? fresh('people', 21) * (last.includes('people') ? 0.6 : 1) : folks.length ? fresh('people', 11) * (last.includes('people') ? 0.5 : 1) : 0], ['first', first ? (r.found?.key === first.key ? 99 : fresh('first', RANK[first.key!] ?? 8)) : 0], ['fall', fall ? fresh('fall', 12 + fall.weight * 10 * (fall.kind === 'dying' ? 1.1 : fall.kind === 'eruption' ? 0.6 : 1)) : 0],
      ['usurp', old && top.id !== old.id ? fresh('usurp', 13) : 0], ['dynasty', old && top.id === old.id ? 9 : 3],
    ];
    const plot = scores.sort((a, b) => b[1] - a[1])[0]![0];
    this.s.shapes.push(plot); if (this.s.shapes.length > 30) this.s.shapes.shift();
    const heroEvent = plot === 'first' ? first : undefined;
    const hero = all.get((heroEvent?.who ?? (plot === 'fall' ? this.riser(r, all, fall!.tick) : undefined) ?? top).id)!;
    const parent = hero.parent > 0 ? all.get(hero.parent) : undefined;
    const rival = this.rivalOf(hero, r, all, rules);
    const at = heroEvent?.at ?? r.events.find((e) => e.who?.id === hero.id && e.at)?.at;
    const g = this.gains(hero), share1 = pct(hero.share);
    const f = this.flags(hero, at);
    f.add(hero.born >= r.from ? 'born' : 'old');
    if (rival) { f.add('rival'); if (rival.id === hero.parent) f.add('kid'); else if (rival.root === hero.root) f.add('cousin'); if (hero.by === rival.id) f.add('hunted'); if (lv(rival, 'size') > lv(hero, 'size') + 1) f.add('bigger'); }
    if (r.years > 3e8) f.add('long'); else if (r.years < 3e6) f.add('short');
    const s: Slots = {
      ...who(hero), ...(parent ? { ...who(parent, 'f'), f: the(parent.many) } : {}), ...(rival ? { ...who(rival, 'x'), mx: rival.many, peakx: pct(rival.peak) } : {}), ms: hero.many, span: sp, share: share1, ...g, kinds: String(A.kinds),
      ...(at ? { at: atPlace(this.seed, at), place: placeTitle(this.seed, at) } : {}), ...(heroEvent ? { first: FIRST_TITLE[heroEvent.key!]! } : {}),
    };
    const sentence = (t: string): string => t && (/[.?!"]$/.test(t) ? t : `${t}.`);
    const faces: Kin[] = [hero, ...(rival ? [rival] : [])];
    let title = '';
    const asked = this.answer(r, all, hero);

    if (plot === 'people') {
      const f0 = folks.find((q) => newborn && q.deed.kind === 'people' && !q.people.older) ?? [...folks].sort((a, b) => (a.people.gone < 0 ? 0 : 1) - (b.people.gone < 0 ? 0 : 1) || Object.keys(b.people.skills).length - Object.keys(a.people.skills).length)[0]!, kin = f0.kin, grp = folks.filter((q) => q.people === f0.people && q.deed.w > 0.55).sort((a, b) => a.deed.tick - b.deed.tick);
      const p = f0.people;
      title = this.say(TITLE.people, { people: p.name });
      if (kin) { faces.splice(0, faces.length, kin); if (!grp.some((q) => q.deed.kind === 'people')) paras.push(this.peopleIntro(p, kin, now)); }
      const picks: PeopleNews[] = [];
      for (const q of [...grp].sort((a, b) => b.deed.w - a.deed.w)) { if (picks.length >= 4) break; if (!picks.some((w) => w.deed.kind === q.deed.kind && (q.deed.kind !== 'skill' || w.deed.skill === q.deed.skill))) picks.push(q); }
      for (const q of picks.sort((a, b) => a.deed.tick - b.deed.tick)) { const t = this.deed(q); if (t) paras.push(t.text); }
      const biggest = [...p.villages].filter((v) => v.lost < 0).sort((a, b) => b.size - a.size)[0];
      if (biggest) paras.push(this.say(HOOK.people, { village: biggest.name }));
    } else if (plot === 'fall') {
      const key = fall!.kind, whenFall = this.within(r, fall!.tick), lostShare = fall!.value > 0.02 && key === 'dying' ? share(fall!.value) : undefined;
      title = this.say(key === 'iceUp' ? TITLE.ice : TITLE.fall, s);
      if (old && old.id !== hero.id) paras.push([this.say(this.pool(OPEN, 'rival'), { ...s, ...who(old, 'x'), atx: '' }, new Set([...f, 'rival'])), ].filter((q) => q && !q.includes('undefined')).join(' '));
      paras.push(this.say(TURN_FALL[key], { ...s, whenFall, atFall: fall!.at ? atPlace(this.seed, fall!.at) : undefined, lost: lostShare }));
      const reason = this.reason(hero, at);
      paras.push(`${this.say(SURVIVE, { ...s, reason, Reason: /^היה להם/.test(reason) ? reason : `הם ${reason}` }, new Set(key === 'iceUp' ? ['ice'] : key === 'dying' ? [] : ['dust']))} ${this.say(AFTER_FALL, s)}`);
      if (g.gain) paras.push(`${sentence(cap(this.say(['בעולם הריק הם השתנו: {gain}', 'ומהם יצא מי שכבר לא דמה להם: {gain}', 'בלי מתחרים אפשר לנסות דברים, וזה מה שהצליח: {gain}'], s)))} ${sentence(cap(g.win))}`);
    } else if (plot === 'dynasty') {
      title = this.say(TITLE.dynasty, s);
      paras.push(this.say(DYNASTY, s));
      const ch = this.challenger(hero, r, all);
      if (ch) { faces[1] = ch; paras.push(this.say(CHALLENGE, { ...s, ...who(ch, 'x'), peakx: pct(ch.peak) })); }
      if (g.gain) paras.push(this.say(HOLD, s));
    } else {
      title = plot === 'first' ? this.say(TITLE.first, s) : this.say(TITLE.usurp, s);
      const story = plot === 'first' ? FIRST_STORY[heroEvent!.key!] : undefined;
      const open = this.say(OPEN, { ...s, before: this.beforeText(hero, r), atx: undefined }, f);
      const mid = rival && (plot === 'usurp' || this.s.n % 2) ? this.say(FIGHT, { ...s, cousins: undefined }, f) : this.say(STRUGGLE, { ...s, shunter: this.hunterOf(hero, r, all) }, this.withHunter(f, hero, r, all));
      paras.push([asked, open].filter(Boolean).join('\n\n'), mid);
      if (story) paras.push(this.say(story, { ...s, f: s.f }) || this.say(story.map((q) => q.split('\n')[0]!), s));
      else if (g.gain && g.win) paras.push(cap(this.say(TURN, { ...s, atTurn: s.at })));
      const rule = rules.find((q) => q.who!.id === hero.id);
      if (plot === 'usurp') paras.push(this.say(TURN_RULE, { ...s, whenRule: this.within(r, rule?.tick ?? hero.born), shareRule: share1 }));
      else if (story && g.win && !this.odd(heroEvent!.key!, hero.why)) paras.push(`${sentence(cap(g.win))}${hero.share > 0.08 ? ` היום הם ${share1}.` : hero.died >= 0 ? ' הם עצמם לא החזיקו מעמד, אבל מה שהם מצאו נשאר.' : ''}`);
    }
    if (asked && plot !== 'first' && plot !== 'usurp') paras.unshift(asked);
    // ---- what it cost
    const shown = new Set(faces.map((q) => q.id));
    const dead = [...all.values()].filter((k) => k.died >= r.from && k.died <= r.to && !shown.has(k.id) && k.peak > 0.02).sort((a, b) => b.peak - a.peak);
    if (r.gone > 0 && dead[0] && plot !== 'people') {
      const l1 = this.lost(dead[0]), l2 = dead[1] && !l1.includes(the(dead[1].many)) ? this.lost(dead[1]) : undefined;
      paras.push(this.say(COST, { ...s, goneN: count(r.gone, N.gen2), lost1: l1, lost2: l2 }));
    }
    // ---- the world behind it
    const wld = this.world(r, all, s, shown);
    if (wld) paras.push(wld);
    // ---- old friends
    const fam = this.family(r, now, shown);
    if (fam) paras.push(fam.text);
    if (fam?.kin) faces.push(fam.kin);
    // ---- and the open door
    if (plot !== 'people') {
      const young = this.youngOf(r, all, hero);
      const hk = this.hookOf(r, hero, young);
      if (hk) paras.push(hk);
      if (young) faces.push(young);
      if (young) this.s.ask = { id: young.id, many: young.many, tick: now, share: young.share };
    }
    if (firsts[0]) for (const e of firsts.slice(0, 4)) this.meet(e.who!, e.at, e.tick, (RANK[e.key!] ?? 0) > 12);
    return { title: title || the(hero.many), paras: this.unsaid(paras.map((q) => q.trim()).filter(Boolean)), hero: faces[0]!, faces: faces.filter((q, i, a) => a.findIndex((w) => w.id === q.id) === i).slice(0, 4) };
  }
  /** Did it win for a reason that has nothing to do with what made it famous? Then the reason is left out. */
  private odd(key: string, why: Kin['why']): boolean { return why === 'gas' || why === 'soup' || (key === 'light' && why !== 'light') || (key === 'hunter' && why !== 'prey'); }
  private pool(list: string[], cond: string): string[] { return list.filter((q) => q.includes(`#${cond}`)); }
  private within(r: SkipReport, tick: number): string {
    const q = (tick - r.from) / Math.max(1, r.to - r.from), y = years(Math.max(1, (tick - r.from) / YEAR));
    return q < 0.06 ? 'ממש בהתחלה' : q > 0.94 ? 'ממש לקראת הסוף' : `אחרי ${y}`;
  }
  private beforeText(k: Kin, r: SkipReport): string | undefined {
    const was = r.before.top.find((q) => q.id === k.id);
    return was && was.share > 0.02 ? pct(was.share) : undefined;
  }
  private riser(r: SkipReport, all: Map<number, Kin>, tick: number): Kin | undefined { return r.after.top.find((k) => all.has(k.id) && (k.born >= tick || (r.before.top.find((q) => q.id === k.id)?.share ?? 0) < k.share)); }
  private rivalOf(hero: Kin, r: SkipReport, all: Map<number, Kin>, rules: Happening[]): Kin | undefined {
    const q = rules.filter((e) => e.who!.id === hero.id).at(-1)?.other ?? [...r.before.top, ...r.after.top].find((k) => k.id !== hero.id && (k.plan === hero.plan || k.id === hero.parent) && k.peak > 0.05) ?? (r.before.top[0]?.id !== hero.id ? r.before.top[0] : undefined);
    return q && all.get(q.id);
  }
  private challenger(hero: Kin, r: SkipReport, all: Map<number, Kin>): Kin | undefined { return [...all.values()].filter((k) => k.id !== hero.id && k.peak > 0.08 && (k.died < 0 || k.died >= r.from) && k.born > hero.born).sort((a, b) => b.peak - a.peak)[0]; }
  private hunterOf(hero: Kin, r: SkipReport, all: Map<number, Kin>): string | undefined { void r; const q = hero.by !== undefined ? all.get(hero.by) : undefined; return q && q.id !== hero.id && hero.why === 'hunted' ? the(q.many) : undefined; }
  private withHunter(f: Set<string>, hero: Kin, r: SkipReport, all: Map<number, Kin>): Set<string> { const g = new Set(f); g.delete('hunted'); if (this.hunterOf(hero, r, all)) g.add('hunted'); if (r.after.page.kinds > 60) g.add('crowded'); return g; }
  private reason(k: Kin, at?: Spot): string {
    for (const [key, list] of REASON) if (key === 'any' || (key === 'small' ? lv(k, 'size') <= 1 : key === 'deep' ? at?.env === 'deep' : lv(k, key as Trait) >= (key === 'scav' ? 2 : 1))) { const t = this.say(list, {}); if (t) return t; }
    return '';
  }
  private youngOf(r: SkipReport, all: Map<number, Kin>, hero: Kin): Kin | undefined {
    return [...r.events].reverse().map((e) => e.who && all.get(e.who.id)).find((k): k is Kin => !!k && k.id !== hero.id && k.died < 0 && k.share < 0.2 && r.to - k.born < Math.max((r.to - r.from) * 0.5, 1) && k.changes.some((c) => c.to > c.from && GAIN[c.gene] && !DULL.includes(c.gene)));
  }
  private hookOf(r: SkipReport, hero: Kin, young?: Kin): string {
    const at = young && r.events.find((e) => e.who?.id === young.id && e.at)?.at, n = young ?? hero, A = r.after.page;
    const s: Slots = { ...who(hero), sn: the(n.many), on: n.one, ...(at ? { atn: atPlace(this.seed, at) } : {}) };
    const kinds: string[] = [];
    if (young) {
      if (lv(young, 'voice') && !lv(young, 'speech')) kinds.push('voice'); else if (lv(young, 'brain') >= 2 && !lv(young, 'speech')) kinds.push('brain');
      if (lv(young, 'hunt') >= 2 && lv(hero, 'hunt') < 2 && lv(young, 'size') >= lv(hero, 'size')) kinds.push('hunter');
      kinds.push('young');
    } else {
      if (A.land < 0.01 && lv(hero, 'skin')) kinds.push('land');
      if (lv(hero, 'light') >= 3 && A.oxygen < 0.4) kinds.push('air');
      if (A.ice > 0.3) kinds.push('ice');
      if (hero.share > 0.3) kinds.push('alone');
    }
    const late = this.s.shapes, k = kinds.sort((a, b) => late.lastIndexOf(`h${a}`) - late.lastIndexOf(`h${b}`))[0];
    if (!k) return '';
    late.push(`h${k}`);
    const gainN = k === 'young' && young ? cap(this.gains(young).gain) : undefined;
    return this.say(HOOK[k], { ...s, gainN });
  }
  private answer(r: SkipReport, all: Map<number, Kin>, hero: Kin): string {
    const a = this.s.ask;
    if (!a) return '';
    delete this.s.ask;
    const now = all.get(a.id) ?? r.track.find((q) => q.id === a.id)?.was, line = r.track.find((q) => q.id === a.id), s: Slots = { sn: the(a.many) };
    if (!now && !line) return '';
    if (hero.id === a.id) return this.say(ANSWER.won, { ...s, nowShare: pct(hero.share) });
    const alive = now && now.died < 0;
    if (alive) return now.share > 0.12 ? this.say(ANSWER.won.slice(1), { ...s, nowShare: pct(now.share) }) : now.share > 0.002 ? this.say(ANSWER.holds, s) : '';
    if (line?.now && line.now.id !== a.id) return this.say(ANSWER.heirs, { ...s, sh: the(line.now.many) });
    return line && !line.many ? this.say(ANSWER.gone, s) : '';
  }
  private world(r: SkipReport, all: Map<number, Kin>, s: Slots, shown: Set<number>): string {
    void all; void shown;
    const B = r.before.page, A = r.after.page, air0 = r.before.air, air1 = r.after.air, c: [string, number][] = [];
    if (air0.iron > 0.5 && air1.iron < 0.15) c.push(['blue', 9]);
    if (A.oxygen > B.oxygen * 1.5 + 0.04) c.push(['oxygenUp', 6 + A.oxygen]);
    if (A.land > B.land + 0.15) c.push(['green', 7]);
    if (A.ice > B.ice + 0.15) c.push(['iceUp', 6]); else if (A.ice < B.ice - 0.15) c.push(['iceDown', 6]);
    if (A.kinds > B.kinds * 1.35 + 3) c.push([B.kinds < 6 ? 'filled' : 'richer', 5]); else if (A.kinds < B.kinds * 0.72) c.push(['poorer', 6]);
    const late = this.s.shapes, k = c.sort((a, b) => b[1] - a[1] + (late.lastIndexOf(`w${a[0]}`) - late.lastIndexOf(`w${b[0]}`)) * 0.3)[0]?.[0];
    if (!k) return '';
    late.push(`w${k}`);
    return this.say(WORLD[k], { ...s, oxy: `${Math.max(1, Math.round(A.oxygen * 21))}%`, ice: share(A.ice), k0: String(B.kinds), k1: String(A.kinds) });
  }
  private family(r: SkipReport, now: number, shown: Set<number>): { text: string; kin?: Kin } | null {
    const L = this.s.lines, order = [...L].sort((a, b) => (b.mine ? 1 : 0) - (a.mine ? 1 : 0) || a.told - b.told);
    for (const q of order) {
      const t = r.track.find((w) => w.id === q.id);
      if (!t || now - q.tick < 2e7 * YEAR) continue;
      const s: Slots = { sq: the(q.many), from: q.from || undefined, ago: this.ago(q.tick, now), ...(t.now ? { sn: the(t.now.many), on: t.now.one } : {}), steps: t.steps > 0 ? count(t.steps, N.gen2) : undefined, many: t.many > 1 ? count(t.many, N.gen2) : undefined };
      if (!t.now) { L.splice(L.indexOf(q), 1); const text = this.say(FAMILY_END, s); if (text) return { text }; continue; }
      q.told = now;
      if (t.now.id === q.id) { if (q.mine || now - q.tick > 1e8 * YEAR) return { text: this.say(FAMILY_SAME, s), kin: t.now }; continue; }
      if (shown.has(t.now.id) && !q.mine && order.length > 1 && t.steps < 3) continue;
      const text = this.say(t.many > 5 ? [...FAMILY, ...FAMILY_MANY] : FAMILY, s);
      if (text) return { text, kin: t.now };
    }
    return null;
  }

  // ---- people
  private peopleIntro(p: PeopleNews['people'], k: Kin, now: number): string {
    const vs = p.villages.filter((v) => v.lost < 0).length, skills = Object.keys(p.skills).length, had = p.villages.length;
    if (p.gone >= 0) return this.say(['היה כאן עם. קראו לו {p}, והוא החזיק מעמד {age}. לא נשאר מי שיספר, אז נספר אנחנו.', 'בזמן שלא הסתכלנו, {ms} למדו לדבר, קראו לעצמם {p}, ונעלמו. {age}, מהמילה הראשונה ועד האחרונה.', '{p} חיו {age}. זה ארוך מאוד בשביל זיכרון, וקצר מאוד בשביל כוכב.', 'היו להם {vs} ושם: {p}. את השם אנחנו יודעים רק כי היינו כאן.'], { p: p.name, ms: k.many, age: years(Math.max(1, (p.gone - p.since) / YEAR)), vs: count(Math.max(1, had), N.village) });
    return this.say([
      '{p} הם {ms}. הם מדברים זה עם זה כבר {age}, והם גרים ב{vs}.', 'יש בעולם הזה מי שיודע לספר על עצמו: {p}. {Vs} יש להם, ולכל אחד השמות שלו.', '#skills|מה ש{p} יודעים היום, האבות שלהם לא יכלו לדמיין. זה עבר מפה לאוזן, {age}.', '{age} עברו מאז ש{p} נתנו לעצמם שם. {Vs} מחזיקים בו עכשיו.',
    ], { p: p.name, ms: k.many, age: years(Math.max(1, (now - p.since) / YEAR)), vs: count(vs, N.village), Vs: count(vs, N.village) }, new Set(skills > 1 ? ['skills'] : []));
  }
  private scenes = new Map<string, Scene | null>();
  /** A conversation in words. Once told, it stays as it was told. */
  dialogue(p: People, t: Talk): Scene | null {
    const k = `${p.species}/${t.tick}/${t.seed}`, old = this.scenes.get(k); if (old !== undefined) return old;
    const q = scene(p, t, (pool, s, f, apart) => this.say(pool, s, f, apart), t.hunter ? p.foes?.[t.hunter] : undefined);
    this.scenes.set(k, q); if (this.scenes.size > 300) this.scenes.delete(this.scenes.keys().next().value!);
    return q;
  }
  /** Today's paper of a people, if enough has happened since the last one. */
  paper(p: People, now: number): Edition | null {
    const all: Record<string, Papers> = (this.s.papers ??= {}), mem: Papers = (all[p.species] ??= newPapers()), v = p.villages.filter((q) => q.lost < 0).sort((a, b) => b.size - a.size).find((q) => p.persons.some((w) => w.home === q.id)) ?? p.villages[0];
    if (v && now - mem.last >= 1440 && p.persons.length) { const ids = Object.keys(all); if (ids.length > 6) delete all[ids.find((i) => Number(i) !== p.species)!]; edition(p, v, now, mem, { say: (pool, s, f, apart) => this.say(pool, s, f ?? new Set(), apart), deed: (d) => this.deed({ species: p.species, people: p, deed: { ...d, w: 1 } })?.text ?? '', scene: (t) => this.dialogue(p, t) }); }
    return mem.list[mem.list.length - 1] ?? null;
  }
  papers(species: number): Edition[] { return this.s.papers?.[species]?.list ?? []; }
  deed(n: PeopleNews): { title?: string; text: string } | null {
    const { people: p, deed: d } = n, find = (id: number) => (id ? p.persons.find((q) => q.id === id) ?? p.legends.find((q) => q.id === id) : undefined);
    const a = find(d.a), b = find(d.b), c = find(d.c), v = p.villages.find((q) => q.id === d.village), v2 = p.villages.find((q) => q.id === d.b), hunter = d.hunter ? this.who?.get(d.hunter) : undefined;
    const pick = (o: string[] | undefined): string | undefined => (o ? o[(d.a + d.b + this.s.n) % o.length] : undefined), sex = (q?: { sex: string }): number => (q?.sex === 'f' ? 1 : 0);
    const gender = (t: string): string => t.replace(/\[(?:([23]):)?([^|\]]*)\|([^\]]*)\]/g, (_m, who2: string | undefined, m: string, f: string) => (sex(who2 === '2' ? b : who2 === '3' ? c : a) ? f : m));
    const flags = new Set<string>();
    if (a) { flags.add(a.temper); if (b) { const q = a.feel[b.id] ?? 0; if (q > 0.45) flags.add('close'); if (q < -0.1) flags.add('cold'); if (a.mate === b.id) flags.add('mate'); } }
    if (b) flags.add('b');
    // the last time these two quarrelled, as far back as the village remembers
    const old = b ? [...p.deeds].reverse().find((q) => q.kind === 'quarrel' && q.tick < d.tick && q.over && ((q.a === d.a && q.b === d.b) || (q.a === d.b && q.b === d.a))) : undefined;
    if (old && (d.kind !== 'quarrel' || old.over !== d.over)) flags.add('before');
    if (d.over && d.kind !== 'theft' && d.kind !== 'caught') flags.add(d.over);
    flags.add(p.wet ? 'wet' : 'dry'); if (p.older) flags.add('again'); if (p.skills.fire) flags.add('lit'); if (d.over) flags.add(['food', 'fish', 'debt'].includes(d.over) ? 'thing' : 'favor'); else if (d.kind === 'court') flags.add('thing');
    const hearth = p.wet ? (p.skills.fire ? 'האור' : 'האבן הגדולה') : p.skills.fire ? 'האש' : 'האבן הגדולה', said = (t: string | undefined): string | undefined => t?.replace(/ל\{hearth\}/g, `ל${hearth.slice(1)}`).replace(/\{hearth\}/g, hearth);
    if (c && a && c.temper === a.temper) flags.add('temper');
    const [give, take] = d.kind === 'trade' ? (d.over ?? '').split('>') : [];
    if (d.kind === 'cleared' && !c) flags.add('nobody'); if (d.kind === 'secret' && d.c) flags.add('mate3');
    if (d.kind === 'talk') { const q = p.talks?.find((w) => w.seed === d.talk && w.tick === d.tick), sc = q && this.dialogue(p, q); return sc ? { text: sc.lines.slice(0, 2).map((l) => `${l.who.name}: "${l.text}"`).join('\n') } : null; }
    const s: Slots = { A: a?.name, B: b?.name, C: c?.name, v: v?.name, v2: v2?.name, p: p.name, hearth, hut: p.wet ? 'מערה' : 'בקתה', over: said(d.over ? OVER[d.over] : undefined), ...(flags.has('before') ? { last: said(OVER[old!.over!]), ago: spanText(Math.max(1440, d.tick - old!.tick)) } : {}), thing: said(pick(THING[d.over ?? (d.kind === 'court' ? 'fish' : '')])), stolen: d.over ? STOLEN[d.over] : undefined, gap: d.gap ? spanText(d.gap) : undefined, hunter: (d.hunter ? p.foes?.[d.hunter] : undefined) ?? hunter?.one, ...(give ? { give: GOODS[give]?.[0], give0: GOODS[give]?.[1], take: GOODS[take!]?.[0], take0: GOODS[take!]?.[1] } : {}), age: a ? word(Math.max(1, Math.round((a.died >= 0 ? a.died - a.born : d.tick - a.born) / YEAR)), a.sex) : undefined, ...(n.kin ? who(n.kin) : {}) };
    if (d.kind === 'died' || d.kind === 'taken') s.mourn = (b ? gender(this.say(MOURN, s)) : '') || this.say(MOURN_ALONE, s);
    const pool = d.kind === 'skill' ? SKILL[d.skill!] : d.kind === 'grief' ? undefined : d.kind === 'secret' ? outPool(d.secret) : DEED[d.kind];
    if (d.skill) s.what = (p.wet ? SKILL_WET : SKILL_NAME)[d.skill];
    for (const q of ['songs', 'marks'] as const) if (p.skills[q]) flags.add(q);
    if (d.kind === 'taken' && !s.hunter) s.hunter = 'משהו גדול';
    // small things of one kind are not told one after another
    const k = `f${d.kind}`, late = this.s.shapes;
    if (d.w < 0.7 && (this.worn(pool, 120) || late.slice(d.kind === 'quarrel' ? -4 : -2).includes(k))) return null;
    late.push(k); if (late.length > 30) late.shift();
    const all = d.kind === 'skill' && p.knew?.includes(d.skill!) ? [...AGAIN, ...pool!] : pool;
    const text = gender(this.say(all, s, flags, d.w < 0.9 ? 340 : 200));
    return text ? { text: cap(text) } : null;
  }

  // ---- what happens in front of us
  moment(n: Note, place: string): string {
    const a = n.a, b = n.b, kind = n.what === 'death' ? (n.cause === 'eat' ? '' : n.cause === 'starve' ? 'starve' : 'old') : n.what === 'hunt' ? 'hunt' : n.what;
    if (!kind) return '';
    const fl = new Set<string>(), v = a.k.v, late = this.s.shapes;
    if (v('eyes') > 1) fl.add('eyes'); if (v('herd')) fl.add('herd'); if (v('shell')) fl.add('shell'); if (a.k.micro) fl.add('small'); if (v('size') >= 9) fl.add('large'); if (v('care')) fl.add('care'); if (v('voice')) fl.add('voice'); if (v('display')) fl.add('display'); if (a.k.body.fixed) fl.add('plant');
    if (a.kids > 0) fl.add('kids');
    if (b) { if (b.k.v('herd')) fl.add('xherd'); if (b.k.v('size') > v('size') + 2) fl.add('xbig'); if (kind === 'hunt') { fl.delete('eyes'); if (b.k.v('eyes') > 1) fl.add('eyes'); } }
    late.push(`m${kind}`); if (late.length > 30) late.shift();
    const s: Slots = { o: a.k.name, s: the(a.k.many), ms: a.k.many, ...(b ? { ox: b.k.name } : {}), place, kids: count(a.kids, N.kid) };
    return this.worn(MOMENT[kind], 30) ? '' : this.say(MOMENT[kind], s, fl);
  }
  kept(n: Note, ago: string): string {
    const a = n.a, b = n.b, kind = n.what === 'death' ? (n.cause === 'eat' ? 'eat' : n.cause === 'starve' ? 'starve' : 'old') : n.what;
    const nick = a.name ?? nickname(a.id);
    const deed = this.say(KEPT[kind], { nick, age: ago, kids: count(a.kids, N.kid), ...(b ? { ox: b.k.name } : {}) });
    return deed ? `${nick}, שאנחנו מלווים, ${deed}.` : '';
  }
  /** One look at the place itself. */
  scene(at: Spot, here: Here[], flags: Set<string>): string {
    if (!here.length) { const pool = EMPTY[at.env] ?? (at.elev > 0 ? EMPTY.land : EMPTY.sea); return this.worn(pool, 40) ? '' : this.say(pool, {}); }
    const a = here[Math.floor(hash2(this.s.n, 3, this.seed & 0xffff) * here.length)]!, b = here.find((q) => q !== a);
    if (here.length >= 5) flags.add('many');
    const book = flags.has('near') ? SCENE_NEAR : SCENE, pool = book[at.env === 'slope' ? 'deep' : at.env] ?? book.deep!;
    if (this.worn(pool, 60)) return b && !this.worn(QUIET_TIE.slice(2), 90) ? this.say(QUIET_TIE.slice(2), { s1: the(a.many), s2: the(b.many) }) : '';
    const pick = (ok: (q: Here) => boolean, name: string): Slots => Object.fromEntries(here.filter(ok).slice(0, 4).sort((x, y) => hash2(h(x.many) & 0xffff, this.s.n, 7) - hash2(h(y.many) & 0xffff, this.s.n, 7)).slice(0, 2).map((q, i) => [name.length > 1 ? (i ? `${name}2` : name) : `${name}${i + 1}`, the(q.many)]));
    return this.say(pool, { s1: the(a.many), ...(b ? { s2: the(b.many) } : {}), ...pick((q) => q.moves, 'm'), ...pick((q) => q.rooted, 'g'), ...pick((q) => q.moves && q.herd, 'h'), ...pick((q) => q.main === 'gas', 'gas'), ...pick((q) => q.main === 'light' && !q.rooted, 'sun'), kinds: String(here.length) }, flags);
  }
}
export const cap = (t: string): string => t;
export const planWord = (k: Kin): string => PLAN_WORD[k.plan][0];
