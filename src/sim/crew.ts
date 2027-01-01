import { Rng } from './rng';
import type { Life, Strain } from './life';
import type { World } from './world';

/**
 * Individuals. When someone looks closely at a place, its numbers become cells
 * with a life of their own, and what happens to them changes the numbers.
 *
 *   population of a strain here = rest + (its cells on stage) x weight
 *
 * Opening, closing and re-weighing only move amounts between those terms, so
 * nothing is invented or lost. A newborn mutant counts as one single cell.
 */
export const CREW_TICKS = 10;
const ONE = 1e-9;
const MAX_LONE = 14;
export type Cause = 'hunger' | 'swept' | 'sun' | 'lean' | 'cold' | 'time';
export const CAUSES: Cause[] = ['hunger', 'swept', 'sun', 'lean', 'cold'];

export interface Cell {
  id: number;
  strain: number;
  cell: number; // map cell it lives in
  energy: number; // 0.5 just divided .. 1 ready to divide
  low: number; // the hungriest it has ever been
  born: number; // tick
  mother: number; // id, or 0 when it was already here
  gen: number; // divisions since we started looking at its line
  kids: number;
  solo: boolean; // counts as one cell, not as a share of the crowd
  kept: boolean; // followed by the player
  luck: number;
}
export interface CrewState { next: number; cell: number; weight: number; rest: number[]; restOf: number[]; list: Cell[]; kept: Cell[] }
export type CrewNews =
  | { what: 'born'; id: number; mother: number; changed: boolean }
  | { what: 'died'; id: number; cause: Cause; cell: Cell; at: number }
  | { what: 'left'; id: number }
  | { what: 'came'; id: number };

export const newCrew = (): CrewState => ({ next: 1, cell: -1, weight: 0, rest: [], restOf: [], list: [], kept: [] });
/** How many cells stand for a crowd of this many billions. */
export const stageSize = (billions: number): number => (billions <= 0 ? 0 : Math.max(Math.min(3, Math.max(1, Math.round(billions * 1e9))), Math.min(62, Math.round(12 + 10.5 * Math.log10(billions * 400 + 1)))));

export class Crew {
  news: CrewNews[] = [];
  private readonly rng: Rng;
  private readonly rest = new Map<number, number>();
  constructor(private readonly w: World, private readonly life: Life, readonly s: CrewState) {
    this.rng = new Rng(w.state.rng);
    s.restOf.forEach((id, i) => this.rest.set(id, s.rest[i]!));
    life.held = s.cell;
    life.guard = (id) => this.s.list.some((c) => c.strain === id) || this.s.kept.some((c) => c.strain === id);
  }
  private get j(): number {
    return this.life.at[this.s.cell]!;
  }
  private writeRest(): void {
    this.s.restOf = [...this.rest.keys()];
    this.s.rest = [...this.rest.values()];
  }

  open(cell: number): void {
    if (this.s.cell === cell) return;
    this.close();
    if (this.life.at[cell]! < 0) return;
    this.s.cell = cell;
    this.life.held = cell;
    this.rest.clear();
    this.life.s.strains.forEach((st, k) => { const n = this.life.s.pops[k]![this.j]!; if (n > 0) this.rest.set(st.id, n); });
    // cells we follow step back on stage first
    for (const c of this.s.kept.filter((q) => q.cell === cell)) { c.solo = true; this.s.list.push(c); }
    this.s.kept = this.s.kept.filter((q) => q.cell !== cell);
    this.weigh(true);
    this.write();
  }
  /** Everyone returns to numbers; only followed cells stay themselves. */
  close(): void {
    if (this.s.cell < 0) return;
    this.write();
    for (const c of this.s.list) if (c.kept) this.s.kept.push({ ...c });
    this.s.list = [];
    this.s.cell = -1;
    this.life.held = -1;
    this.rest.clear();
    this.writeRest();
    this.news = [];
  }
  private size(c: Cell): number {
    return c.solo ? ONE : this.s.weight;
  }
  private total(): number {
    let t = 0;
    for (const v of this.rest.values()) t += v;
    for (const c of this.s.list) t += this.size(c);
    return t;
  }
  /** Choose how much of the crowd each visible cell stands for, then fill or thin the stage to match. */
  private weigh(first = false): void {
    const s = this.s;
    const all = this.total();
    const want = stageSize(all);
    for (const c of s.list) if (!c.solo) this.give(c.strain, s.weight);
    const weight = want ? all / want : 0;
    const crowd = new Map<number, Cell[]>();
    for (const c of s.list) if (!c.solo) crowd.set(c.strain, [...(crowd.get(c.strain) ?? []), c]);
    s.weight = weight;
    for (const [id, have] of [...this.rest]) {
      let n = weight > 0 ? Math.floor(have / weight + this.rng.next() * 0.999) : 0;
      if (n * weight > have) n--;
      const here = crowd.get(id) ?? [];
      here.sort((a, b) => Number(b.kept) - Number(a.kept));
      for (const c of here.slice(n)) {
        if (c.kept) { c.solo = true; this.give(id, -ONE); } else { s.list.splice(s.list.indexOf(c), 1); this.news.push({ what: 'left', id: c.id }); }
      }
      for (let i = here.length; i < n; i++) this.arrive(id, first);
      this.give(id, -n * weight);
    }
    for (const c of s.list) if (c.kept && c.solo && (this.rest.get(c.strain) ?? 0) >= weight && weight > 0) { c.solo = false; this.give(c.strain, ONE - weight); }
  }
  private give(id: number, n: number): void {
    const v = (this.rest.get(id) ?? 0) + n;
    if (v > ONE * 0.5) this.rest.set(id, v); else this.rest.delete(id);
  }
  /** A cell that was part of the crowd all along drifts into view. Its past is unknown, its age is likely. */
  private arrive(strain: number, quiet: boolean): void {
    const r = this.rng;
    const energy = 0.5 / (1 - r.next() * 0.5);
    const c: Cell = { id: this.s.next++, strain, cell: this.s.cell, energy, low: energy, born: Math.round(this.w.state.tick - r.range(0.05, 1.6) * 1440), mother: 0, gen: 0, kids: 0, solo: false, kept: false, luck: r.range(0.75, 1.25) };
    this.s.list.push(c);
    if (!quiet) this.news.push({ what: 'came', id: c.id });
  }
  /** Put the visible truth back into the planet's numbers. */
  private write(): void {
    const j = this.j;
    const sum = new Map(this.rest);
    for (const c of this.s.list) sum.set(c.strain, (sum.get(c.strain) ?? 0) + this.size(c));
    this.life.s.strains.forEach((st, k) => { this.life.s.pops[k]![j] = sum.get(st.id) ?? 0; });
    this.writeRest();
  }

  /** The current brings some cells into view and carries others away, as many as the numbers say. */
  tide(): void {
    const s = this.s, r = this.rng;
    if (s.cell < 0 || !this.life.tide.size) return;
    for (const [id, { come, go }] of this.life.tide) {
      let have = (this.rest.get(id) ?? 0) + come;
      const here = s.list.filter((c) => c.strain === id && !c.solo && !c.kept);
      // the anonymous crowd and the cells on stage are equally likely to be swept off
      const all = have + here.length * s.weight;
      let take = all > 0 ? Math.floor((go * ((here.length * s.weight) / all)) / (s.weight || 1) + r.next()) : 0;
      while (here.length && (take > 0 || have < go)) {
        const c = here.splice(r.int(0, here.length - 1), 1)[0]!;
        s.list.splice(s.list.indexOf(c), 1);
        this.news.push({ what: 'left', id: c.id });
        have += s.weight;
        take--;
      }
      have = Math.max(0, have - go);
      while (s.weight > 0 && have >= s.weight * 1.5 && s.list.length < 90) { this.arrive(id, false); have -= s.weight; }
      if (have > ONE * 0.5) this.rest.set(id, have); else this.rest.delete(id);
    }
    this.life.tide.clear();
    this.write();
  }

  private readonly grow = new Float32Array(80);
  private readonly die = new Float32Array(80);
  /** Ten minutes of life. */
  step(): void {
    const s = this.s;
    const days = CREW_TICKS / 1440;
    if (s.cell >= 0) {
      const j = this.j;
      const place = new Map<number, number>();
      this.life.s.strains.forEach((st, k) => place.set(st.id, k));
      this.life.rates(j, { grow: this.grow, die: this.die });
      for (const [id, n] of [...this.rest]) {
        const k = place.get(id);
        if (k === undefined) { this.rest.delete(id); continue; }
        const q = n * Math.exp((this.grow[k]! - this.die[k]!) * days);
        if (q < ONE) this.rest.delete(id); else this.rest.set(id, q);
      }
      this.share(place, days);
      for (const c of [...s.list]) {
        const k = place.get(c.strain);
        if (k === undefined) continue;
        this.live(c, this.grow[k]!, this.die[k]!, days, j, this.life.s.strains[k]!);
      }
      // a young family is shown one by one; once it is more than a handful, the extra ones drift off into the numbers
      const lone = s.list.filter((c) => c.solo && !c.kept);
      for (const c of lone.slice(0, Math.max(0, lone.length - MAX_LONE))) { s.list.splice(s.list.indexOf(c), 1); this.give(c.strain, ONE); this.news.push({ what: 'left', id: c.id }); }
      const all = this.total(), n = s.list.filter((c) => !c.solo).length, want = stageSize(all);
      if (n > want * 1.35 + 2 || n < want * 0.7 - 1 || s.list.length > 90) this.weigh();
      this.write();
    }
    for (const c of [...s.kept]) {
      const st = this.life.find(c.strain);
      const at = this.life.at[c.cell]!;
      const k = st ? this.life.s.strains.indexOf(st) : -1;
      if (!st || k < 0) { this.end(c, 'hunger', s.kept); continue; }
      this.life.rates(at, { grow: this.grow, die: this.die });
      // away from our eyes it may be the last of its kind in that place
      if (!this.grow[k]) { const r = this.life.ratesFor(st, at); this.grow[k] = r.grow; this.die[k] = r.die; }
      this.live(c, this.grow[k]!, this.die[k]!, days, at, st, s.kept);
    }
  }
  private gulp = 0;
  private harm = 1;
  private wander(c: Cell, days: number): void {
    c.luck += (1 - c.luck) * Math.min(1, days / 0.14) + this.rng.gauss() * 0.62;
  }
  private frail(c: Cell): number {
    return 1 + 0.8 * (0.386 - Math.max(-0.3, (c.energy - 0.5) * 2));
  }
  /**
   * One water feeds them all: a gulp one cell wins is a gulp another missed, and
   * the danger is shared the same way. So luck moves food and death between the
   * cells, and the crowd as a whole lives exactly as its numbers say.
   */
  private share(place: Map<number, number>, days: number): void {
    let eat = 0, ate = 0, body = 0, hurt = 0;
    for (const c of this.s.list) {
      this.wander(c, days);
      const k = place.get(c.strain);
      if (k === undefined) continue;
      const mass = c.energy * this.size(c);
      eat += mass * this.grow[k]!;
      ate += mass * this.grow[k]! * c.luck;
      body += mass * this.die[k]!;
      hurt += mass * this.die[k]! * this.frail(c);
    }
    const some = this.s.list.length > 2;
    this.gulp = some && eat > 0 ? ate / eat - 1 : 0;
    this.harm = some && body > 0 && hurt > 0 ? hurt / body : 1;
  }
  /** Food comes in gulps and gaps, so luck wanders around one and hunger is real. */
  private live(c: Cell, grow: number, die: number, days: number, j: number, st: Strain, from = this.s.list): void {
    const r = this.rng;
    const staged = from === this.s.list;
    if (!staged) this.wander(c, days);
    c.energy = Math.max(0.34, c.energy * Math.exp(grow * days * (c.luck - (staged ? this.gulp : 0))));
    c.low = Math.min(c.low, c.energy);
    // the same danger as in the numbers, leaning on whoever is hungry
    const risk = (die * days * this.frail(c)) / (staged ? this.harm : 1);
    if (r.next() < risk) { this.end(c, this.life.blame(st, j, r.next()), from); return; }
    if (c.energy < 1) return;
    c.energy = 0.5 * (1 + r.gauss() * 0.03);
    c.kids++;
    c.low = c.energy;
    if (from !== this.s.list) return;
    const energy = 1 - c.energy;
    const kid: Cell = { id: this.s.next++, strain: c.strain, cell: c.cell, energy, low: energy, born: this.w.state.tick, mother: c.id, gen: c.gen + 1, kids: 0, solo: c.solo, kept: false, luck: r.range(0.75, 1.25) };
    let changed = false;
    if (r.next() < 0.007 * (1 - 0.17 * (st.genome[14] ?? 0))) {
      const made = this.life.foundFrom(st, ONE, c.cell);
      if (made) { kid.strain = made.id; if (!kid.solo) { this.give(c.strain, this.s.weight); kid.solo = true; } changed = true; }
    }
    this.s.list.push(kid);
    this.news.push({ what: 'born', id: kid.id, mother: c.id, changed });
  }
  private end(c: Cell, cause: Cause, from: Cell[]): void {
    from.splice(from.indexOf(c), 1);
    this.news.push({ what: 'died', id: c.id, cause, cell: { ...c }, at: this.w.state.tick });
  }
  /** Long time passes: no single cell lives through it. */
  outlive(): void {
    this.close();
    for (const c of [...this.s.kept]) this.end(c, 'time', this.s.kept);
  }
  keep(id: number, on: boolean): void {
    const c = this.s.list.find((q) => q.id === id) ?? this.s.kept.find((q) => q.id === id);
    if (c) c.kept = on;
    if (!on) this.s.kept = this.s.kept.filter((q) => q.id !== id);
  }
}
