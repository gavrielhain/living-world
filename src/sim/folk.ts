import { Rng } from './rng';
import { SLOTS, type Species } from './biota';
import { T, type Trait } from './traits';
import type { World } from './world';

/**
 * The first talking peoples. A people exists only where evolution made a body
 * with speech. Its villages stand where that species really lives, and grow and
 * empty with its numbers. In the village we can visit, everyone is a person:
 * with a name, a temper, parents, friends, grudges and secrets. Who marries,
 * quarrels or leads follows from what they feel about each other.
 */
export type Temper = 'hot' | 'kind' | 'greedy' | 'shy' | 'proud' | 'merry' | 'sly' | 'loyal';
export const TEMPERS: Temper[] = ['hot', 'kind', 'greedy', 'shy', 'proud', 'merry', 'sly', 'loyal'];
export type Skill = 'fire' | 'pots' | 'fields' | 'boats' | 'songs' | 'marks';
const SKILLS: [Skill, number, Skill[]][] = [['fire', 1, []], ['songs', 0.8, []], ['pots', 0.5, ['fire']], ['boats', 0.35, []], ['fields', 0.3, ['pots']], ['marks', 0.16, ['fields', 'songs']]];
export interface Person { id: number; name: string; sex: 'm' | 'f'; born: number; ma: number; pa: number; mate: number; temper: Temper; home: number; died: number; fame: number; feel: Record<number, number>; kids: number }
export interface Village { id: number; cell: number; name: string; founded: number; size: number; from: number; lost: number }
export type DeedKind = 'gift' | 'quarrel' | 'court' | 'wed' | 'jealous' | 'born' | 'died' | 'taken' | 'theft' | 'caught' | 'peace' | 'lead' | 'feud' | 'village' | 'empty' | 'skill' | 'people' | 'lost' | 'grief' | 'joke';
export interface Deed { tick: number; kind: DeedKind; a: number; b: number; c: number; village: number; over?: string; gap?: number; hunter?: number; skill?: Skill; w: number }
interface Secret { a: number; b: number; over: string; tick: number; due: number }
export interface People { species: number; since: number; name: string; open: string[]; close: string[]; villages: Village[]; persons: Person[]; legends: Person[]; deeds: Deed[]; lead: number; skills: Partial<Record<Skill, number>>; next: number; secrets: Secret[]; gone: number; style: number; wet?: boolean; /** who lived here before them, if anyone */ older?: string; /** what those before them had already found */ knew?: Skill[] }
export interface FolkState { list: People[]; rng: [number, number, number, number]; watch: number }

const OPEN = ['קו', 'שא', 'טי', 'מו', 'נה', 'רו', 'לי', 'זו', 'גא', 'דו', 'פי', 'חו', 'סה', 'יו', 'בא', 'אה', 'תמ', 'ער', 'קר', 'שמ'];
const CLOSE: [string[], string[]] = [['ם', 'ן', 'ק', 'ש', 'רו', 'ל', 'בון', 'ר', 'מר', 'ז'], ['ה', 'לי', 'ית', 'נה', 'מה', 'רי', 'שה', 'לה', 'ני', 'יה']];
const OVER = ['food', 'seat', 'word', 'debt', 'fish', 'shade'];
const YEAR = 525600;

export class Folks {
  private readonly rng: Rng;
  deeds: { people: People; deed: Deed }[] = [];
  constructor(private readonly w: World, readonly s: FolkState) {
    this.rng = new Rng(s.rng);
  }
  static empty(): FolkState { return { list: [], rng: Rng.from('folk').s, watch: -1 }; }
  private lv(sp: Species, k: Trait): number { return sp.genome[T[k]]!; }
  private get tick(): number { return this.w.state.tick; }

  /** Long ages: villages follow the numbers, skills are found and lost. */
  age(years: number): void {
    const bio = this.w.bio;
    for (const sp of bio.s.species) if (this.lv(sp, 'speech') && sp.total > 0.3 && !this.s.list.some((p) => p.species === sp.id && p.gone < 0)) {
      // the first words come as soon as a body can say them; after a fall it takes long until someone names himself again
      const before = this.s.list.some((p) => p.species === sp.id);
      if (!before || this.rng.next() < 1 - Math.exp(-years / 1_500_000)) this.wake(sp);
    }
    for (const p of this.s.list) {
      if (p.gone >= 0) continue;
      const sp = bio.find(p.species);
      // a body can speak for a hundred million years, but no people keeps its name that long
      const old = (this.tick - p.since) / YEAR, tired = years > 1000 && old > 40_000 && this.rng.next() < 1 - Math.exp(-years / (1_200_000 * (1 + Object.keys(p.skills).length * 0.4)));
      if (!sp || sp.died >= 0 || tired) { p.gone = this.tick; for (const v of p.villages) if (v.lost < 0) v.lost = this.tick; this.deed(p, { kind: 'lost', village: p.villages[0]?.id ?? 0, w: p === this.s.list[0] ? 1 : 0.75 }); p.persons = []; continue; }
      this.settle(p, sp);
      for (const [k, odds, needs] of SKILLS) if (!p.skills[k] && needs.every((q) => p.skills[q]) && (k !== 'boats' || p.wet || this.byWater(p))) {
        const pop = p.villages.reduce((a, v) => a + (v.lost < 0 ? v.size : 0), 0), push = (odds * (1 + this.lv(sp, 'tools')) * this.lv(sp, 'brain') * Math.log10(1 + pop)) / 9;
        if (this.rng.next() < 1 - Math.exp(-push * (years / 400_000))) { p.skills[k] = this.tick + 1; const v = this.main(p); const who = this.rng.pick(p.persons.length ? p.persons : this.crowd(p, v)); who.fame += 3; this.legend(p, who); this.deed(p, { kind: 'skill', a: who.id, skill: k, village: v.id, w: 0.95 }); }
      }
      if (years >= 60) this.generations(p); else this.live(p, years * 365);
    }
  }
  days(n: number): void {
    for (const p of this.s.list) if (p.gone < 0 && p.persons.length) this.live(p, n);
  }
  private wake(sp: Species): void {
    const r = this.rng, open: string[] = [], close: string[] = [];
    while (open.length < 7) { const q = r.pick(OPEN); if (!open.includes(q)) open.push(q); }
    while (close.length < 5) { const q = r.pick(CLOSE[0]); if (!close.includes(q)) close.push(q); }
    const p: People = { species: sp.id, since: this.tick, name: '', open, close, villages: [], persons: [], legends: [], deeds: [], lead: 0, skills: {}, next: 1, secrets: [], gone: -1, style: r.int(0, 4) };
    for (let i = 0; i < 20 && (!p.name || this.s.list.some((q) => q.name === p.name)); i++) p.name = `בני ${r.pick(open)}${r.pick(close)}`;
    const older = [...this.s.list].reverse().find((q) => q.species === sp.id);
    if (older) { p.older = older.name; p.knew = Object.keys(older.skills) as Skill[]; p.style = r.chance(0.6) ? older.style : p.style; }
    const first = !this.s.list.length;
    this.s.list.push(p);
    // the first people, the living and the last to fall are kept; the rest is sand
    const fallen = this.s.list.filter((q, i) => i && q.gone >= 0);
    if (fallen.length > 24) { const drop = new Set(fallen.sort((a, b) => Object.keys(b.skills).length - Object.keys(a.skills).length || b.gone - a.gone).slice(20)); this.s.list = this.s.list.filter((q) => !drop.has(q)); }
    const cell = this.w.bio.home(sp);
    p.wet = this.w.elev[cell]! <= 0;
    const v = this.found(p, cell, 0);
    p.persons = this.crowd(p, v);
    this.elect(p, true);
    this.deed(p, { kind: 'people', a: p.lead, village: v.id, w: first ? 1 : 0.8 });
  }
  private found(p: People, cell: number, from: number): Village {
    const r = this.rng;
    let name = '';
    for (let i = 0; i < 30 && (!name || p.villages.some((v) => v.name === name)); i++) name = `${r.pick(this.w.elev[cell]! <= 0 ? ['סלע ', 'בית ', 'נווה ', 'גן ', 'מערת ', 'קשת ', 'עומק '] : ['גבעת ', 'בית ', 'עין ', 'נווה ', 'מחנה ', 'חוף ', 'מערת '].filter((q) => (q !== 'חוף ' || this.shore(cell))))}${r.pick(p.open)}${r.pick(p.close)}`;
    const v: Village = { id: p.next++, cell, name, founded: this.tick, size: 0, from, lost: -1 };
    p.villages.push(v);
    return v;
  }
  private shore(c: number): boolean { const { near } = this.w.g; for (let k = 0; k < 6; k++) { const q = near[c * 6 + k]!; if (q >= 0 && this.w.elev[q]! <= 0) return true; } return false; }
  private byWater(p: People): boolean { return p.villages.some((v) => v.lost < 0 && this.shore(v.cell)); }
  private weight(sp: Species, c: number): number { return this.w.bio.amount(c, sp.slot); }
  /** Villages open where the species thrives and close where it is gone. */
  private settle(p: People, sp: Species): void {
    const boost = 1 + Object.keys(p.skills).length * 0.5;
    for (const v of p.villages) {
      if (v.lost >= 0) continue;
      v.size = Math.round(this.weight(sp, v.cell) * 160 * boost);
      if (v.size < 12) { const open = p.villages.filter((q) => q.lost < 0); if (open.length > 1) { v.lost = this.tick; this.deed(p, { kind: 'empty', village: v.id, w: 0.6 }); } else v.size = 12; }
    }
    const open = p.villages.filter((v) => v.lost < 0), room = Math.min(40, 2 + Object.keys(p.skills).length * 6);
    if (!open.length) { const c = this.w.bio.home(sp); this.found(p, c, 0).size = 20; return; }
    if (open.length < room && this.rng.chance(0.6)) {
      const taken = new Set(open.map((v) => v.cell)), from = this.rng.pick(open);
      let best = -1, m = 0.12;
      const { count, ids, mass } = this.w.bio.s;
      for (let c = 0; c < this.w.g.n; c++) { if (taken.has(c)) continue; for (let k = 0, at = c * SLOTS; k < count[c]!; k++) if (ids[at + k] === sp.slot && mass[at + k]! * (0.7 + 0.6 * this.rng.next()) > m) { m = mass[at + k]!; best = c; } }
      if (best >= 0) { const v = this.found(p, best, from.id); v.size = Math.round(m * 160 * boost); this.deed(p, { kind: 'village', village: v.id, b: from.id, w: open.length < 4 ? 0.85 : 0.4 }); }
    }
    if (p.villages.length > 120) p.villages = p.villages.filter((v, i) => v.lost < 0 || i < 4 || i > p.villages.length - 60);
  }
  main(p: People): Village {
    const open = p.villages.filter((v) => v.lost < 0), eye = open.find((v) => v.cell === this.s.watch);
    return eye ?? open.sort((a, b) => b.size - a.size)[0] ?? p.villages[p.villages.length - 1]!;
  }
  private crowd(p: People, v: Village, n = 18): Person[] {
    const r = this.rng, out: Person[] = [];
    for (let i = 0; i < n; i++) out.push(this.person(p, v, this.tick - r.range(4, 46) * YEAR, r.chance(0.5) ? 'f' : 'm'));
    const grown = out.filter((q) => this.years(q) > 17);
    for (const a of grown) if (a.sex === 'f' && r.chance(0.55)) { const b = grown.find((q) => q.sex === 'm' && !q.mate && Math.abs(q.born - a.born) < 12 * YEAR); if (b) { a.mate = b.id; b.mate = a.id; a.feel[b.id] = r.range(0.4, 1); b.feel[a.id] = r.range(0.4, 1); } }
    for (const k of out) if (this.years(k) < 15) { const m = grown.find((q) => q.sex === 'f' && q.mate && this.years(q) - this.years(k) > 15 && q.kids < 3); if (m) { k.ma = m.id; k.pa = m.mate; m.kids++; const f = out.find((q) => q.id === m.mate); if (f) f.kids++; } }
    for (const a of out) for (const b of out) if (a !== b && a.feel[b.id] === undefined && r.chance(0.3)) a.feel[b.id] = a.ma === b.id || a.pa === b.id ? 0.8 : r.range(-0.3, 0.5);
    return out;
  }
  private person(p: People, v: Village, born: number, sex: 'm' | 'f'): Person {
    const r = this.rng, used = new Set([...p.persons, ...p.legends].map((q) => q.name));
    let name = '';
    for (let i = 0; i < 40; i++) { name = `${r.pick(p.open)}${r.chance(0.35) ? r.pick(['ר', 'ל', 'מ', 'נ']) : ''}${sex === 'm' ? r.pick(p.close) : r.pick(CLOSE[1])}`; if (!used.has(name)) break; }
    return { id: p.next++, name, sex, born, ma: 0, pa: 0, mate: 0, temper: r.pick(TEMPERS), home: v.id, died: -1, fame: 0, feel: {}, kids: 0 };
  }
  years(q: Person): number { return ((q.died >= 0 ? q.died : this.tick) - q.born) / YEAR; }
  private generations(p: People): void {
    for (const q of p.persons) if (q.fame >= 2) this.legend(p, q);
    p.persons = [];
    p.secrets = [];
    p.persons = this.crowd(p, this.main(p));
    p.lead = 0;
    this.elect(p, true);
  }
  private legend(p: People, q: Person): void {
    if (p.legends.some((l) => l.id === q.id)) return;
    p.legends.push({ ...q, feel: {} });
    if (p.legends.length > 24) p.legends = p.legends.sort((a, b) => b.fame - a.fame).slice(0, 24);
  }
  find(p: People, id: number): Person | undefined { return p.persons.find((q) => q.id === id) ?? p.legends.find((q) => q.id === id); }
  private deed(p: People, d: Partial<Deed> & { kind: DeedKind; village: number; w: number }): void {
    const e: Deed = { tick: this.tick, a: 0, b: 0, c: 0, ...d };
    p.deeds.push(e);
    if (p.deeds.length > 90) p.deeds.splice(0, p.deeds.length - 90);
    this.deeds.push({ people: p, deed: e });
    if (this.deeds.length > 400) this.deeds.splice(0, 200);
  }
  private feel(a: Person, b: Person, by: number): number { return (a.feel[b.id] = Math.max(-1, Math.min(1, (a.feel[b.id] ?? 0) + by))); }

  /** Ordinary days. Each step is one day for the village we can visit. */
  private debt = 0;
  private live(p: People, days: number): void {
    this.debt += days;
    const step = Math.max(1, this.debt / 4000);
    while (this.debt >= step) { this.debt -= step; this.day(p, step); }
  }
  private day(p: People, n: number): void {
    const r = this.rng, v = this.main(p), here = p.persons;
    if (!here.length) { p.persons = this.crowd(p, v); return; }
    const sp = this.w.bio.find(p.species);
    for (const q of [...here]) {
      const y = this.years(q), risk = (y > 44 ? 0.00035 * Math.pow(1.16, y - 44) : 0.00002) * n;
      if (r.next() < risk) this.die(p, q, v, 'died');
    }
    if (sp && r.next() < 0.0006 * n) { // only a hunter that really lives here
      const slot = this.w.bio.ledger(this.w.bio.bodies[sp.slot]!, v.cell, sp.slot, this.weight(sp, v.cell)).hunter;
      const foe = slot >= 0 ? this.w.bio.s.species.find((q) => q.slot === slot) : undefined;
      if (foe && here.length > 8) this.die(p, r.pick(here), v, 'taken', foe.id);
    }
    for (const a of here) if (a.sex === 'f' && a.mate && this.years(a) > 16 && this.years(a) < 44 && here.length < 30 && r.next() < (0.0011 * n) / (1 + a.kids * 0.6)) {
      const pa = here.find((q) => q.id === a.mate); if (!pa) continue;
      const k = this.person(p, v, this.tick, r.chance(0.5) ? 'f' : 'm'); k.ma = a.id; k.pa = pa.id; if (r.chance(0.5)) k.temper = r.pick([a, pa]).temper; a.kids++; pa.kids++; k.feel[a.id] = 0.9; k.feel[pa.id] = 0.8; a.feel[k.id] = 1; pa.feel[k.id] = 0.9; here.push(k);
      this.deed(p, { kind: 'born', a: a.id, b: pa.id, c: k.id, village: v.id, w: 0.5 });
    }
    for (const s of [...p.secrets]) if (this.tick >= s.due) { p.secrets.splice(p.secrets.indexOf(s), 1); const a = here.find((q) => q.id === s.a), b = here.find((q) => q.id === s.b); if (a && b) { const close = (b.feel[a.id] ?? 0) > 0.3; this.feel(b, a, -0.7); this.deed(p, { kind: 'caught', a: a.id, b: b.id, village: v.id, over: s.over, gap: this.tick - s.tick, w: close ? 0.9 : 0.75 }); } }
    if (r.next() < 1 - Math.exp(-0.55 * n)) this.meet(p, v);
    if (r.next() < 0.03 * n) this.elect(p);
    if (here.length < 10) { const k = this.person(p, v, this.tick - r.range(17, 30) * YEAR, r.chance(0.5) ? 'f' : 'm'); here.push(k); }
  }
  /** Two people cross paths. What happens depends on who they are and on what was between them. */
  private meet(p: People, v: Village): void {
    const r = this.rng, grown = p.persons.filter((q) => this.years(q) > 12);
    if (grown.length < 2) return;
    const a = r.pick(grown), known = grown.filter((q) => q !== a && a.feel[q.id] !== undefined), b = known.length && r.chance(0.75) ? r.pick(known) : r.pick(grown.filter((q) => q !== a));
    const f = a.feel[b.id] ?? 0, kin = a.ma === b.id || a.pa === b.id || b.ma === a.id || b.pa === a.id || (a.ma > 0 && a.ma === b.ma);
    const say = (kind: DeedKind, w: number, more: Partial<Deed> = {}): void => this.deed(p, { kind, a: a.id, b: b.id, village: v.id, w, ...more });
    const rough = (a.temper === 'hot' ? 0.3 : a.temper === 'proud' ? 0.2 : 0.08) - f * 0.25;
    const ready = (q: Person): boolean => !q.mate && this.years(q) > 16 && this.years(q) < 50;
    if (ready(a) && ready(b) && a.sex !== b.sex && !kin && f > 0.1) {
      const g = b.feel[a.id] ?? 0;
      if (f > 0.6 && g > 0.5) {
        a.mate = b.id; b.mate = a.id; this.feel(a, b, 0.3); this.feel(b, a, 0.3);
        say('wed', 0.8);
        const sad = grown.find((q) => q !== a && q !== b && ((q.feel[a.id] ?? 0) > 0.55 && q.sex !== a.sex ? true : (q.feel[b.id] ?? 0) > 0.55 && q.sex !== b.sex) && ready(q));
        if (sad) { const won = sad.sex !== a.sex ? b : a, lost = won === a ? b : a; this.feel(sad, won, -0.8); this.deed(p, { kind: 'jealous', a: sad.id, b: won.id, c: lost.id, village: v.id, w: 0.7 }); }
        return;
      }
      this.feel(a, b, 0.2); this.feel(b, a, r.range(-0.1, 0.3) + (a.temper === 'kind' || a.temper === 'merry' ? 0.1 : 0)); say('court', 0.35); return;
    }
    if (r.next() < rough) {
      const was = b.feel[a.id] ?? 0;
      this.feel(a, b, -0.25); const now = this.feel(b, a, -0.3);
      if (now < -0.75 && was >= -0.75) { b.fame += 1; a.fame += 1; say('feud', 0.8, { over: r.pick(OVER) }); } else say('quarrel', f > 0.4 ? 0.6 : 0.4, { over: r.pick(OVER) });
      return;
    }
    if ((a.temper === 'greedy' || a.temper === 'sly') && r.chance(0.2)) { const over = r.pick(['food', 'fish', 'tool', 'beads']); p.secrets.push({ a: a.id, b: b.id, over, tick: this.tick, due: this.tick + Math.round(r.range(3, 900)) * 1440 }); say('theft', 0.55, { over }); return; }
    if (f < -0.3) { if (a.temper === 'kind' || a.temper === 'loyal' || r.chance(0.12)) { this.feel(a, b, 0.6); this.feel(b, a, 0.5); say('peace', 0.7); } return; }
    this.feel(a, b, 0.1); this.feel(b, a, a.temper === 'kind' ? 0.25 : 0.15);
    if (a.temper === 'merry' && r.chance(0.5)) say('joke', 0.3); else say('gift', 0.3, { over: r.pick(OVER) });
  }
  private die(p: People, q: Person, v: Village, kind: 'died' | 'taken', hunter?: number): void {
    q.died = this.tick;
    p.persons.splice(p.persons.indexOf(q), 1);
    const mate = p.persons.find((o) => o.id === q.mate);
    if (mate) mate.mate = 0;
    if (q.id === p.lead) q.fame += 2;
    if (q.fame >= 2) this.legend(p, q);
    p.legends.push(...(p.legends.some((l) => l.id === q.id) ? [] : [{ ...q, feel: {} }]));
    if (p.legends.length > 40) p.legends.sort((a, b) => b.fame - a.fame || b.died - a.died).length = 30;
    this.deed(p, { kind, a: q.id, b: mate?.id ?? 0, village: v.id, w: q.id === p.lead ? 0.9 : kind === 'taken' ? 0.75 : 0.6, ...(hunter ? { hunter } : {}) });
    if (q.id === p.lead) { p.lead = 0; this.elect(p); }
  }
  /** Nobody votes. Whoever the others like most is the one they listen to. */
  private elect(p: People, quiet = false): void {
    const sum = (q: Person): number => p.persons.reduce((a, o) => a + (o.feel[q.id] ?? 0), 0) + (q.temper === 'proud' ? 0.6 : 0), list = p.persons.filter((q) => this.years(q) > 24).sort((a, b) => sum(b) - sum(a)), top = list[0], was = p.persons.find((q) => q.id === p.lead);
    if (!top || top === was || (was && sum(top) < sum(was) + 1)) return;
    p.lead = top.id; top.fame += 2;
    if (!quiet) this.deed(p, { kind: 'lead', a: top.id, b: was?.id ?? 0, village: this.main(p).id, w: 0.8 });
  }
  drain(): { people: People; deed: Deed }[] { return this.deeds.splice(0); }
}
