import { AGE_YEARS, SLOTS, type LifeEvent, type Ledger, type Species, type Why } from './biota';
import { hash2 } from './rng';
import { T, planOf, rank, type Change, type Genome, type Plan, type Trait } from './traits';
import { World } from './world';
import type { Env } from '../art/vent-field';
import type { Food, Resident } from '../life/stage';
import { FIRST_NAME, decodeName, encodeName, nameSpecies } from '../text/saga/names';
import { ventName } from '../text/names';

/** Facts about the living world, ready for the screen and the storyteller. Nothing is invented here. */
export interface Kin { id: number; one: string; many: string; genome: Genome; root: number; plan: Plan; born: number; died: number; share: number; total: number; spread: number; peak: number; cell: number; parent: number; changes: Change[]; why: Why; rank: number; end?: Why; by?: number }
export interface Spot { cell: number; env: Env; vent: number; name: string; lat: number; lon: number; elev: number; temp: number; ice: number; wet: number; dim: number }
export interface Happening { kind: LifeEvent['kind']; key?: string; tick: number; value: number; weight: number; why?: Why; who?: Kin; other?: Kin; at?: Spot }

export const worldNumber = (seed: string): number => [...seed].reduce((s, c) => (s * 31 + c.codePointAt(0)!) >>> 0, 7);
const v = (g: Genome, k: Trait): number => g[T[k]]!;
/** Big enough to be seen without a microscope. */
export const visible = (g: Genome): boolean => { const p = planOf(g); return p !== 'cell' && !(p === 'ball' && v(g, 'size') < 3); };

export class Reporter {
  private roots = new Map<number, number>();
  private used?: Set<string>;
  readonly seed: number;
  constructor(private readonly w: World) {
    this.seed = worldNumber(w.state.seed);
  }
  /** The ancestor that first had this kind of body: relatives share its face and its noun. */
  root(sp: Species): number {
    const was = this.roots.get(sp.id);
    if (was !== undefined) return was;
    const plan = planOf(sp.genome), up = sp.parent > 0 ? this.w.bio.find(sp.parent) : undefined;
    const r = up && planOf(up.genome) === plan ? this.root(up) : sp.id;
    this.roots.set(sp.id, r);
    return r;
  }
  name(sp: Species): { one: string; many: string } {
    if (sp.name) return decodeName(sp.name);
    if (!this.used || this.used.size > 3000) this.used = new Set([...this.w.bio.s.species, ...this.w.bio.s.gone].filter((q) => q.name).map((q) => decodeName(q.name).many));
    const n = sp.parent ? nameSpecies(sp.genome, sp.id, this.root(sp), this.home(sp.cell), this.used) : FIRST_NAME;
    this.used.add(n.many);
    sp.name = encodeName(n);
    return n;
  }
  kin(id: number): Kin | undefined {
    const sp = id > 0 ? this.w.bio.find(id) : undefined;
    return sp && this.of(sp);
  }
  of(sp: Species): Kin {
    const all = this.w.bio.s.total || 1, n = this.name(sp);
    return { id: sp.id, ...n, genome: sp.genome, root: this.root(sp), plan: planOf(sp.genome), born: sp.born, died: sp.died, share: sp.died >= 0 ? 0 : sp.total / all, total: sp.total, spread: sp.spread, peak: sp.peak, cell: sp.cell, parent: sp.parent, changes: sp.changes, why: sp.why, rank: rank(sp.genome), ...(sp.end ? { end: sp.end } : {}), ...(sp.by !== undefined ? { by: sp.by } : {}) };
  }
  private nearVent(c: number): number {
    const { vents } = this.w.terrain;
    for (let i = 0; i < vents.length; i++) if (this.ventCell(i) === c) return i;
    return -1;
  }
  private ventCells: number[] = [];
  private ventCell(i: number): number {
    const q = this.w.terrain.vents[i]!;
    return (this.ventCells[i] ??= this.w.cellAt(q.lat, q.lon));
  }
  private coast(c: number): boolean {
    const { near } = this.w.g;
    for (let k = 0; k < 6; k++) { const q = near[c * 6 + k]!; if (q >= 0 && this.w.elev[q]! <= 0) return true; }
    return false;
  }
  env(c: number): Env {
    const w = this.w, e = w.elev[c]!, { temp, ice, wet } = w.state;
    if (e <= 0) {
      if (this.nearVent(c) >= 0) return 'vent';
      if (e < -260) return 'deep';
      const big = this.w.bio.bodies, { count, ids, mass } = w.bio.s;
      let m = 0;
      for (let k = 0, at = c * SLOTS; k < count[c]!; k++) { const b = big[ids[at + k]!]!; if (b.fixed && visible(this.genomeAt(ids[at + k]!)) && b.plan !== 'film') m += mass[at + k]!; }
      return m > 0.02 ? 'reef' : 'shoal';
    }
    if (ice[c]! > 0.3 || temp[c]! < 1) return 'tundra';
    if (this.coast(c) && e < 500) return 'shore';
    if (wet[c]! < 0.24) return 'desert';
    let trees = 0;
    const { count, ids, mass } = w.bio.s;
    for (let k = 0, at = c * SLOTS; k < count[c]!; k++) { const p = w.bio.bodies[ids[at + k]!]!.plan; if (p === 'tree') trees += mass[at + k]! * 2; else if (p === 'fern') trees += mass[at + k]!; }
    return trees > 0.25 ? 'forest' : 'plain';
  }
  private genomeAt(slot: number): Genome {
    return this.w.bio.s.species.find((q) => q.slot === slot)!.genome;
  }
  /** The word list a place belongs to, for names. */
  home(c: number): string {
    if (c < 0) return 'mid';
    const w = this.w, e = w.elev[c]!;
    if (e > 0) return this.env(c);
    if (w.state.temp[c]! < 0 || w.state.ice[c]! > 0.4) return 'cold';
    return this.nearVent(c) >= 0 ? 'vent' : e > -260 ? 'shallow' : e < -3200 ? 'deep' : 'mid';
  }
  spot(c: number): Spot {
    const w = this.w, vent = this.nearVent(c), e = w.elev[c]!, p = w.terrain.vents[vent];
    return { cell: c, env: this.env(c), vent, name: vent >= 0 ? ventName(this.seed, vent) : '', lat: p?.lat ?? w.lat[c]!, lon: p?.lon ?? w.lon[c]!, elev: e, temp: w.state.temp[c]!, ice: w.state.ice[c]!, wet: w.state.wet[c]!, dim: e > -3200 ? 0.45 : 0.04 };
  }
  /** Everyone who lives in one map cell, heaviest first. */
  residents(c: number): Resident[] {
    const w = this.w, { count, ids, mass, species } = w.bio.s, out: Resident[] = [], by = new Map(species.map((q) => [q.slot, q]));
    let all = 0;
    for (let k = 0, at = c * SLOTS; k < count[c]!; k++) all += mass[at + k]!;
    for (let k = 0, at = c * SLOTS; k < count[c]!; k++) {
      const sp = by.get(ids[at + k]!), m = mass[at + k]!;
      if (!sp || m < 1e-5) continue;
      const L: Ledger = w.bio.ledger(w.bio.bodies[sp.slot]!, c, sp.slot, m);
      const foods: [Food, number][] = [['gas', L.gas], ['soup', L.soup], ['dead', L.dead], ['light', L.light], ['prey', L.prey]];
      const id = (slot: number): number => (slot >= 0 ? by.get(slot)?.id ?? 0 : 0);
      out.push({ id: sp.id, name: this.name(sp).one, many: this.name(sp).many, genome: sp.genome, root: this.root(sp), mass: m, share: m / (all || 1), main: foods.sort((a, b) => b[1] - a[1])[0]![0], hunter: id(L.hunter), prey: id(L.food), born: sp.born });
    }
    return out.sort((a, b) => b.mass - a.mass);
  }
  /** What the numbers say about one species in the place where most of it lives. */
  fate(id: number): Ledger | undefined {
    const sp = this.w.bio.find(id);
    if (!sp || sp.died >= 0) return undefined;
    const c = this.w.bio.home(sp);
    return this.w.bio.ledger(this.w.bio.bodies[sp.slot]!, c, sp.slot, this.w.bio.amount(c, sp.slot));
  }
  happening(e: LifeEvent): Happening {
    const who = this.kin(e.species), other = this.kin(e.other);
    return { kind: e.kind, tick: e.tick, value: e.value, weight: e.weight, ...(e.key ? { key: e.key } : {}), ...(e.why ? { why: e.why } : {}), ...(who ? { who } : {}), ...(other ? { other } : {}), ...(e.cell >= 0 ? { at: this.spot(e.cell) } : {}) };
  }
  drain(): Happening[] {
    return this.w.bio.events.splice(0).map((e) => this.happening(e));
  }
  /** Who came out of someone we once met: the living descendant that went furthest, and how many there are. */
  heirs(id: number): { now?: Kin; many: number; steps: number } {
    const bio = this.w.bio, hit: Species[] = [];
    const memo = new Map<number, boolean>([[id, true]]);
    const from = (q: Species): boolean => { const m = memo.get(q.id); if (m !== undefined) return m; memo.set(q.id, false); const up = q.parent > 0 ? bio.find(q.parent) : undefined; const r = !!up && from(up); memo.set(q.id, r); return r; };
    for (const sp of bio.s.species) if (sp.total > 0.02 && from(sp)) hit.push(sp);
    if (!hit.length) return { many: 0, steps: 0 };
    const best = hit.sort((a, b) => rank(b.genome) + b.total / (bio.s.total || 1) * 6 - rank(a.genome) - a.total / (bio.s.total || 1) * 6)[0]!;
    return { now: this.of(best), many: hit.length, steps: bio.line(best.id).findIndex((q) => q.id === id) };
  }
  private lit(c: number): boolean { const t = this.w.state.tick % 1440, lon = this.w.lon[c]!, hour = ((t / 1440 + lon / (Math.PI * 2)) % 1 + 1) % 1; return hour < 0.22 || hour > 0.78; }
  /** Does anyone here fill an eye, or is it all smaller than a grain of sand? */
  small(c: number): boolean {
    const { count, ids, mass } = this.w.bio.s, sea = this.w.elev[c]! <= 0;
    let m = 0, all = 0;
    for (let k = 0, i = c * SLOTS; k < count[c]!; k++) { const g = this.genomeAt(ids[i + k]!), q = mass[i + k]!; all += q; if (visible(g) && !(sea && planOf(g) === 'film')) m += q; }
    return m < all * (sea ? 0.06 : 0.02);
  }
  /** The place where a visitor would see the most. */
  best(seed = 0): number {
    const w = this.w, { count, ids, mass, species } = w.bio.s;
    const val = new Map(species.map((q) => [q.slot, { plan: planOf(q.genome), r: rank(q.genome), seen: visible(q.genome) }]));
    let top = 0, at = -1;
    for (let c = 0; c < w.g.n; c++) {
      const plans = new Set<Plan>();
      let s = 0;
      for (let k = 0, i = c * SLOTS; k < count[c]!; k++) { const q = val.get(ids[i + k]!), m = mass[i + k]!; if (!q || m < 0.004) continue; s += (q.seen ? 3 + q.r * 0.14 : 0.5) * (plans.has(q.plan) ? 0.35 : 1); plans.add(q.plan); }
      s *= 1 + hash2(c, seed, 5) * 0.25;
      if (w.state.ice[c]! > 0.5) s *= 0.6;
      if (w.elev[c]! > -260 && !this.lit(c)) s *= 0.5; // go where it is day
      if (w.elev[c]! > -260) s *= 1.7; // and where there is light to see by
      if (s > top) { top = s; at = c; }
    }
    return at;
  }
  /** How unlike everyone else a living thing is. */
  oddest(): Species | undefined {
    const list = this.w.bio.s.species.filter((q) => q.total > 0.2);
    let best: Species | undefined, far = -1;
    for (const a of list) {
      const near: number[] = [];
      for (const b of list) { if (a === b) continue; let d = 0; for (let i = 0; i < a.genome.length; i++) d += Math.abs(a.genome[i]! - b.genome[i]!); near.push(d + (planOf(a.genome) === planOf(b.genome) ? 0 : 6)); }
      near.sort((x, y) => x - y);
      const d = (near[0] ?? 0) + (near[2] ?? 0) * 0.5 + (visible(a.genome) ? 4 : 0);
      if (d > far) { far = d; best = a; }
    }
    return best;
  }
}
void AGE_YEARS;
