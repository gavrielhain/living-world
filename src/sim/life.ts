import { FIRST, G, GENES, INFO, heatOf, mutate, type Change, type Genome } from './genes';
import { CAUSES, type Cause } from './crew';
import { Rng } from './rng';
import type { World } from './world';

/**
 * Life as numbers. Every strain (a family of cells with the same genes) has a
 * population in every sea cell of the planet. One unit is a billion cells, so
 * anything below 1e-9 is less than one cell and is gone.
 *
 * Nothing here knows what should happen. Cells earn energy from three foods,
 * pay for their genes, drift, die, and sometimes copy themselves wrong.
 */
export const UNIT = 1e9;
const ONE = 1 / UNIT;
const MAX_STRAINS = 40;
/** Two kinds of step: a quarter day while watching, or a long age-step that lets selection settle. */
export const DAY_STEP = 0.25;
export const AGE_YEARS = 100_000;
const AGE_DAYS = 1.5;
/** How much of each food slips away uneaten: vent gas escapes fastest. */
const CROWD = [0.6, 0.38, 0.38];
export interface SeaFacts { cell: number; vent: number; press: number; warmth: number; light: number; food: [number, number, number]; total: number; here: { id: number; n: number }[]; kinds: number }
const TBL = 140; // temperature table, half a degree per slot from -10

export interface Strain {
  id: number;
  parent: number;
  genome: Genome;
  changes: Change[]; // what makes it different from its parent
  born: number; // tick
  cell: number; // map cell where it first appeared
  total: number; // billions alive
  peak: number; // highest share of all life, 0..1
  spread: number; // share of the sea it lives in
  died: number; // tick, or -1
  name: string; // given once somebody has to speak of it
  note: number; // bits: what the storyteller was already told
}
export type LifeEventKind = 'origin' | 'rise' | 'rule' | 'extinct' | 'spread' | 'depth' | 'shallow' | 'polar' | 'cold' | 'crash' | 'bloom' | 'eruption' | 'iceUp' | 'iceDown' | 'firstGene' | 'niche';
export interface LifeEvent {
  kind: LifeEventKind;
  tick: number;
  cell: number;
  strain: number; // id or -1
  other: number; // id or -1
  value: number;
  gene?: string;
  weight: number; // how much it matters, 0..1
}
export interface LifeState {
  next: number;
  strains: Strain[]; // living
  gone: Strain[]; // extinct but remembered
  pops: Float32Array[]; // same order as strains
  dead: Float32Array; // drifting remains per sea cell
  total: number;
  high: number;
  told: Record<string, number>;
  beats?: number; // long steps so far
  shock: number; // what is left of a great eruption, 0..1
}

interface Body { uptake: number; eat: [number, number, number]; eff: number; cost: number; wash: number; uv: number; lean: number; drift: number; temp: Float32Array; press: [number, number, number, number]; chase: number; freeze: number }
function bodyOf(g: Genome): Body {
  const v = (k: (typeof GENES)[number]): number => g[G[k]]!;
  let cost = 0.085;
  GENES.forEach((k, i) => (cost += (INFO[k].cost * g[i]!) / 1000));
  // being good at everything is dearer than being good at one thing
  cost += 0.0022 * (v('gas') * v('soup') + v('soup') * v('scav') + v('gas') * v('scav'));
  const width = 9 + 4.5 * v('range') + v('wall');
  const best = heatOf(v('heat'));
  const temp = new Float32Array(TBL + 1);
  for (let i = 0; i <= TBL; i++) { const d = (i / 2 - 10 - best) / width; temp[i] = Math.exp(-d * d); }
  const press = [0, 1, 2, 3].map((p) => Math.exp(-(((p - v('depth')) / 1.7) ** 2))) as Body['press'];
  return {
    uptake: (1 + 0.07 * v('shape')) * (1.22 - 0.06 * v('size')) * (1 - 0.03 * v('wall') - 0.03 * v('slime')) * (0.75 + 0.14 * v('haste')),
    eat: [Math.pow(v('gas') / 5, 1.15), Math.pow(v('soup') / 5, 1.15), Math.pow(v('scav') / 5, 1.15)],
    eff: 1 - 0.055 * v('haste'), cost, temp, press,
    wash: 0.13 * (1 - 0.2 * v('hairs')) * (1 - 0.06 * v('size')) * (1 - 0.1 * v('slime')),
    uv: 0.16 * (1 - 0.19 * v('repair')) * (1 - 0.06 * v('wall')) * (1 - 0.1 * v('slime')),
    lean: 0.1 * (1 - 0.2 * v('store')) * (1 - 0.05 * v('size')),
    freeze: 0.22 * (1 - 0.26 * v('spore')) * (1 - 0.05 * v('wall')),
    drift: 0.004 * (1 + 0.5 * v('tails') + 0.9 * v('spore')) * (1 - 0.17 * v('hairs')),
    chase: 0.07 * v('tails') * (1 + 0.25 * v('reach')),
  };
}

export class Life {
  /** Sea cells only; `at` maps a planet cell to its place in the arrays, or -1. */
  readonly sea: Int32Array;
  readonly at: Int32Array;
  private readonly near: Int32Array;
  readonly vent: Float32Array;
  private readonly press: Uint8Array;
  private readonly wash: Float32Array;
  private readonly swing: Float32Array;
  private readonly shallow: Float32Array;
  private bodies = new Map<number, Body>();
  private readonly rng: Rng;
  private readonly demand: Float32Array;
  private readonly flow: Float32Array;
  /** Map cell now run as visible individuals; its growth is left to them. */
  held = -1;
  /** What the current carried into and out of the watched place in the last step, by strain. */
  readonly tide = new Map<number, { come: number; go: number }>();
  events: LifeEvent[] = [];

  constructor(private readonly w: World, readonly s: LifeState) {
    const n = w.g.n;
    this.at = new Int32Array(n).fill(-1);
    const sea: number[] = [];
    for (let i = 0; i < n; i++) if (w.elev[i]! < 0) { this.at[i] = sea.length; sea.push(i); }
    this.sea = Int32Array.from(sea);
    const m = sea.length;
    this.near = new Int32Array(m * 6).fill(-1);
    this.vent = new Float32Array(m);
    this.press = new Uint8Array(m);
    this.wash = new Float32Array(m);
    this.swing = new Float32Array(m);
    this.shallow = new Float32Array(m);
    this.demand = new Float32Array(3);
    this.flow = new Float32Array(m);
    sea.forEach((c, j) => {
      for (let k = 0; k < 6; k++) { const q = w.g.near[c * 6 + k]!; if (q >= 0) this.near[j * 6 + k] = this.at[q]!; }
      const d = -w.elev[c]!;
      this.press[j] = d < 260 ? 0 : d < 1100 ? 1 : d < 3200 ? 2 : 3;
      this.shallow[j] = Math.exp(-d / 420);
      this.wash[j] = 0.25 + 0.5 * Math.exp(-d / 160);
      this.swing[j] = 0.25 + Math.min(1, Math.abs(w.lat[c]!) / 1.2);
    });
    for (const v of w.terrain.vents) {
      const j = this.at[w.cellAt(v.lat, v.lon)]!;
      if (j < 0) continue;
      this.vent[j] = Math.max(this.vent[j]!, 0.55 + 0.45 * v.power);
      for (let k = 0; k < 6; k++) { const q = this.near[j * 6 + k]!; if (q >= 0) this.vent[q] = Math.max(this.vent[q]!, 0.13 * v.power); }
    }
    this.rng = new Rng(w.state.rng);
  }

  static begin(w: World): Life {
    const s: LifeState = { next: 1, strains: [], gone: [], pops: [], dead: new Float32Array(0), total: 0, high: 0, told: {}, shock: 0 };
    const l = new Life(w, s);
    s.dead = new Float32Array(l.sea.length);
    // the vent that suits the first cell best
    const body = bodyOf(FIRST);
    let best = 0, score = -1;
    for (let j = 0; j < l.sea.length; j++) { const q = l.vent[j]! * l.fit(body, j); if (q > score) { score = q; best = j; } }
    const strain = l.add(FIRST, 0, [], l.sea[best]!);
    s.pops[0]![best] = 0.4;
    strain.peak = 1;
    l.say({ kind: 'origin', cell: l.sea[best]!, strain: strain.id, weight: 1 });
    l.count();
    return l;
  }

  say(e: Partial<LifeEvent> & { kind: LifeEventKind; weight: number }): void {
    this.events.push({ tick: this.w.state.tick, cell: -1, strain: -1, other: -1, value: 0, ...e });
  }
  add(genome: Genome, parent: number, changes: Change[], cell: number): Strain {
    const s = this.s;
    const strain: Strain = { id: s.next++, parent, genome, changes, born: this.w.state.tick, cell, total: 0, peak: 0, spread: 0, died: -1, name: '', note: 0 };
    s.strains.push(strain);
    s.pops.push(new Float32Array(this.sea.length));
    return strain;
  }
  find(id: number): Strain | undefined {
    return this.s.strains.find((q) => q.id === id) ?? this.s.gone.find((q) => q.id === id);
  }
  body(st: Strain): Body {
    let b = this.bodies.get(st.id);
    if (!b) this.bodies.set(st.id, (b = bodyOf(st.genome)));
    return b;
  }
  /** Water temperature where the cells live: much hotter beside a vent. */
  warmth(j: number): number {
    return this.w.state.temp[this.sea[j]!]! * (1 - this.vent[j]! * 0.5) + this.vent[j]! * 44;
  }
  private fit(b: Body, j: number): number {
    const t = Math.max(0, Math.min(TBL, Math.round((this.warmth(j) + 10) * 2)));
    return b.temp[t]! * b.press[this.press[j]!]!;
  }
  /** Daily supply of gas, soup and remains in a sea cell. */
  food(j: number): [number, number, number] {
    const w = this.w, c = this.sea[j]!;
    const t = w.state.temp[c]!;
    const soup = (0.35 + 0.65 * w.state.air.haze) * Math.max(0, Math.min(1, (t + 4) / 30)) * (0.5 + 2.1 * this.shallow[j]!) * (1 - 0.85 * w.state.ice[c]!);
    const gas = this.vent[j]! * 16 * (1 + this.s.shock) + 0.12;
    return [gas, soup, this.s.dead[j]!];
  }
  /** Growth and death per head per day for every strain in one sea cell. The visible cells use the very same numbers. */
  rates(j: number, out: { grow: Float32Array; die: Float32Array }): void {
    const { strains, pops } = this.s;
    const D = this.demand;
    const food = this.food(j);
    D[0] = D[1] = D[2] = 0;
    const fits: number[] = [];
    for (let k = 0; k < strains.length; k++) {
      const N = pops[k]![j]!;
      if (N <= 0) { fits.push(0); continue; }
      const b = this.body(strains[k]!);
      const f = this.fit(b, j) * b.uptake * (1 + b.chase);
      fits.push(f);
      for (let r = 0; r < 3; r++) D[r]! += N * f * b.eat[r]!;
    }
    const c = this.sea[j]!;
    const ice = this.w.state.ice[c]!;
    const uv = (1.15 - this.w.state.air.haze * 0.75) * (0.25 + this.shallow[j]!) * (1 - ice);
    const s0 = food[0] / (CROWD[0]! + D[0]!), s1 = food[1] / (CROWD[1]! + D[1]!), s2 = food[2] / (CROWD[2]! + D[2]!);
    for (let k = 0; k < strains.length; k++) {
      const N = pops[k]![j]!;
      if (N <= 0) { out.grow[k] = out.die[k] = 0; continue; }
      const b = this.body(strains[k]!);
      const I = fits[k]! * (b.eat[0] * s0 + b.eat[1] * s1 + b.eat[2] * s2);
      out.grow[k] = (b.eff * I * 1.5) / (1 + I * 0.8);
      out.die[k] = b.cost + b.wash * this.wash[j]! + b.uv * uv + b.lean * this.swing[j]! + b.freeze * ice;
    }
  }

  /** The same arithmetic for a strain that may have nobody left here. */
  ratesFor(st: Strain, j: number): { grow: number; die: number } {
    const b = this.body(st), f = this.fit(b, j) * b.uptake * (1 + b.chase);
    const food = this.food(j);
    this.demand.fill(0);
    this.s.strains.forEach((q, k) => { const N = this.s.pops[k]![j]!; if (N > 0) { const o = this.body(q), h = this.fit(o, j) * o.uptake * (1 + o.chase); for (let r = 0; r < 3; r++) this.demand[r]! += N * h * o.eat[r]!; } });
    let I = 0;
    for (let r = 0; r < 3; r++) I += f * b.eat[r]! * (food[r]! / (CROWD[r]! + this.demand[r]!));
    return { grow: (b.eff * I * 1.5) / (1 + I * 0.8), die: this.risks(st, j).reduce((a, q) => a + q, 0) };
  }
  /** Daily danger in a place, by cause: hunger, current, sunlight, lean seasons, ice. */
  risks(st: Strain, j: number): number[] {
    const b = this.body(st), ice = this.w.state.ice[this.sea[j]!]!;
    const uv = (1.15 - this.w.state.air.haze * 0.75) * (0.25 + this.shallow[j]!) * (1 - ice);
    return [b.cost, b.wash * this.wash[j]!, b.uv * uv, b.lean * this.swing[j]!, b.freeze * ice];
  }
  blame(st: Strain, j: number, roll: number): Cause {
    const r = this.risks(st, j);
    let q = roll * r.reduce((a, v) => a + v, 0);
    for (let i = 0; i < 5; i++) if ((q -= r[i]!) <= 0) return CAUSES[i]!;
    return 'hunger';
  }
  /** What a place offers, for the card and the storyteller. */
  placeFacts(cell: number): SeaFacts | null {
    const j = this.at[cell]!;
    if (j < 0) return null;
    const here = this.s.strains.map((st, k) => ({ st, n: this.s.pops[k]![j]! })).filter((q) => q.n > 1e-9).sort((a, b) => b.n - a.n);
    const food = this.food(j);
    return { cell, vent: this.vent[j]!, press: this.press[j]!, warmth: this.warmth(j), light: this.shallow[j]!, food, total: here.reduce((a, q) => a + q.n, 0), here: here.slice(0, 6).map((q) => ({ id: q.st.id, n: q.n })), kinds: here.length };
  }
  private readonly buf = { grow: new Float32Array(MAX_STRAINS + 24), die: new Float32Array(MAX_STRAINS + 24) };
  /** Move everything forward: `days` of real growth, mixing multiplied for long steps. */
  private step(days: number, mix: number, few = ONE): void {
    const { strains, pops, dead } = this.s;
    const { grow, die } = this.buf;
    const m = this.sea.length;
    const hold = this.held >= 0 ? this.at[this.held]! : -1;
    for (let j = 0; j < m; j++) {
      let any = false;
      for (let k = 0; k < strains.length; k++) if (pops[k]![j]! > 0) { any = true; break; }
      if (!any) { if (dead[j]! > 0) dead[j]! *= Math.exp(-0.2 * days); continue; }
      this.rates(j, this.buf);
      let lost = 0;
      for (let k = 0; k < strains.length; k++) {
        const N = pops[k]![j]!;
        if (N <= 0) continue;
        lost += N * die[k]!;
        if (j === hold) continue;
        const q = N * Math.exp(Math.max(-1.3, Math.min(1.3, (grow[k]! - die[k]!) * days)));
        pops[k]![j] = q < few ? 0 : q;
      }
      dead[j]! += (lost * 0.55 - dead[j]!) * (1 - Math.exp(-0.4 * days));
    }
    // currents carry a few of them next door
    const flow = this.flow;
    this.tide.clear();
    for (let k = 0; k < strains.length; k++) {
      const p = pops[k]!;
      const f = Math.min(0.09, this.body(strains[k]!).drift * days * mix);
      flow.fill(0);
      let moved = false, come = 0, go = 0;
      for (let j = 0; j < m; j++) {
        const N = p[j]!;
        if (N < 1e-6) continue;
        const each = (N * f) / 6;
        for (let q = 0; q < 6; q++) { const o = this.near[j * 6 + q]!; if (o >= 0) { flow[o]! += each; flow[j]! -= each; moved = true; if (o === hold) come += each; if (j === hold) go += each; } }
      }
      if (moved) for (let j = 0; j < m; j++) { if (j === hold) continue; const v = p[j]! + flow[j]!; p[j] = v < few ? 0 : v; }
      if (come || go) this.tide.set(strains[k]!.id, { come, go });
    }
  }

  /** A quarter of a day. */
  day(): void {
    this.step(DAY_STEP, 1);
    this.tend(DAY_STEP / 365);
  }
  /** A long step of `years`. Populations settle; rare mistakes get their chance. */
  age(years: number): void {
    const s = this.s, rng = this.rng, air = this.w.state.air;
    if (s.shock > 0) s.shock = Math.max(0, s.shock - years / 400_000);
    if (rng.chance(1 - Math.exp(-years / 24e6)) && this.w.terrain.volcanoes.length) {
      const v = rng.pick(this.w.terrain.volcanoes);
      s.shock = rng.range(0.6, 1);
      air.warmth -= 16 * s.shock;
      air.haze = Math.min(1.05, air.haze + 0.15);
      this.say({ kind: 'eruption', cell: this.w.cellAt(v.lat, v.lon), value: s.shock, weight: 0.9 });
    }
    const pull = 1 - Math.exp(-years / 6e6);
    const jolt = Math.sqrt(pull) * rng.gauss();
    air.warmth += (-air.warmth) * pull + jolt * 5.5;
    air.haze += (0.82 - air.haze) * pull + Math.sqrt(pull) * rng.gauss() * 0.07;
    air.haze = Math.max(0.45, Math.min(1.05, air.haze));
    // a handful of cells cannot hold a whole region for a hundred thousand years
    this.step(AGE_DAYS, 22, 1e-4);
    // notable mistakes: about one per 90,000 years, more when copying is sloppy
    let expect = years / 90_000;
    while (expect > 0) { if (rng.next() < Math.min(1, expect)) this.mistake(); expect -= 1; }
    this.tend(years);
  }
  private mistake(): void {
    const { strains, pops, total } = this.s;
    if (!strains.length || (strains.length >= MAX_STRAINS && !this.squeeze())) return;
    let pick = this.rng.next() * total;
    let k = 0;
    while (k < strains.length - 1 && (pick -= strains[k]!.total) > 0) k++;
    const st = strains[k]!;
    if (this.rng.next() > 1 - 0.17 * st.genome[G.copy]!) return;
    const made = mutate(st.genome, () => this.rng.next());
    if (!made) return;
    const p = pops[k]!;
    let at = this.rng.next() * st.total, j = 0;
    while (j < p.length - 1 && (at -= p[j]!) > 0) j++;
    if (p[j]! <= 0) return;
    const child = this.add(made.genome, st.id, made.changes, this.sea[j]!);
    const n = p[j]! * 0.02;
    p[j]! -= n;
    pops[pops.length - 1]![j] = n;
    child.total = n;
  }
  /** A crowded world loses its smallest family first. */
  private squeeze(): boolean {
    const { strains, total } = this.s;
    let low = -1;
    strains.forEach((q, k) => { if (!this.guard?.(q.id) && q.total < total * 0.006 && (low < 0 || q.total < strains[low]!.total)) low = k; });
    if (low < 0) return false;
    this.bury(low);
    return true;
  }
  private bury(k: number): void {
    const s = this.s, st = s.strains[k]!;
    st.died = this.w.state.tick;
    st.total = 0;
    s.strains.splice(k, 1);
    s.pops.splice(k, 1);
    this.bodies.delete(st.id);
    if (st.peak > 0.03) this.say({ kind: 'extinct', strain: st.id, cell: st.cell, value: st.peak, weight: 0.35 + st.peak * 0.6 });
    s.gone.push(st);
  }
  /** A visible cell was born different. Returns the new strain, holding just `n` units taken from its parent. */
  foundFrom(parent: Strain, n: number, cell: number): Strain | null {
    if (this.s.strains.length >= MAX_STRAINS + 8) return null;
    const made = mutate(parent.genome, () => this.rng.next());
    if (!made) return null;
    const child = this.add(made.genome, parent.id, made.changes, cell);
    this.s.pops[this.s.pops.length - 1]![this.at[cell]!] = n;
    child.total = n;
    return child;
  }

  count(): void {
    const { strains, pops } = this.s;
    let all = 0;
    strains.forEach((st, k) => {
      let t = 0, where = 0;
      const p = pops[k]!;
      for (let j = 0; j < p.length; j++) if (p[j]! > 0) { t += p[j]!; if (p[j]! > 1e-4) where++; }
      st.total = t;
      st.spread = where / p.length;
      all += t;
    });
    this.s.total = all;
    for (const st of strains) st.peak = Math.max(st.peak, all > 0 ? st.total / all : 0);
  }
  /** Count, bury the lost, and notice what is worth telling. */
  private tend(years: number): void {
    const s = this.s;
    this.count();
    for (let k = s.strains.length - 1; k >= 0; k--) {
      const st = s.strains[k]!;
      if (st.total > 0 || this.guard?.(st.id)) continue;
      this.bury(k);
    }
    this.notice();
    if (s.gone.length > 400) this.forget();
    void years;
  }
  /** Lets the region keep a strain alive while one of its cells is on stage. */
  guard?: (id: number) => boolean;
  private once(key: string): boolean {
    if (this.s.told[key]) return false;
    this.s.told[key] = this.w.state.tick + 1;
    return true;
  }
  private notice(): void {
    const s = this.s;
    const all = s.total;
    if (all <= 0) return;
    let top: Strain | undefined;
    for (const st of s.strains) if (!top || st.total > top.total) top = st;
    for (const st of s.strains) {
      const share = st.total / all;
      if (share > 0.07 + ((st.id * 37) % 23) / 100 && !(st.note & 1) && st.parent) { st.note |= 1; this.say({ kind: 'rise', strain: st.id, other: st.parent, cell: this.home(st), value: share, weight: 0.55 }); }
      if (st.total > 0.02)
        for (const c of st.changes) if (c.to > c.from && c.to > FIRST[G[c.gene]]! && this.once(`g/${c.gene}/${c.to}`)) this.say({ kind: 'firstGene', strain: st.id, cell: st.cell, gene: c.gene, value: c.to, weight: c.from === 0 ? 0.75 : 0.45 });
    }
    if (top && top.total / all > 0.4 && s.told['top'] !== top.id) {
      const was = s.told['top'] ?? 0;
      s.told['top'] = top.id;
      if (was) this.say({ kind: 'rule', strain: top.id, other: was, cell: this.home(top), value: top.total / all, weight: 0.8 });
    }
    // where is there life at all?
    const seen = this.where();
    for (const [lim, key] of [[0.01, 'sp1'], [0.1, 'sp10'], [0.33, 'sp33'], [0.66, 'sp66'], [0.95, 'sp95']] as const) if (seen.share > lim && this.once(key)) this.say({ kind: 'spread', strain: top!.id, cell: this.cradle(), value: lim, weight: 0.85 });
    if (seen.shallow >= 0 && this.once('shallow')) this.say({ kind: 'shallow', strain: this.topAt(seen.shallow), cell: this.sea[seen.shallow]!, weight: 0.85 });
    if (seen.deep >= 0 && this.once('deep')) this.say({ kind: 'depth', strain: this.topAt(seen.deep), cell: this.sea[seen.deep]!, weight: 0.8 });
    if (seen.polar >= 0 && this.once('polar')) this.say({ kind: 'polar', strain: this.topAt(seen.polar), cell: this.sea[seen.polar]!, weight: 0.8 });
    if (seen.cold >= 0 && this.once('cold')) this.say({ kind: 'cold', strain: this.topAt(seen.cold), cell: this.sea[seen.cold]!, weight: 0.7 });
    if (seen.kinds >= 3 && this.once('niche')) this.say({ kind: 'niche', strain: top!.id, cell: seen.edge, value: seen.kinds, weight: 0.8 });
    // booms and crashes against a slowly following memory
    if (all < s.high * 0.55) { this.say({ kind: 'crash', strain: top!.id, cell: this.home(top!), value: 1 - all / s.high, weight: 0.9 }); s.high = all; }
    else if (all > s.high * 2.2) { if (s.high > 1) this.say({ kind: 'bloom', strain: top!.id, cell: this.home(top!), value: all / s.high, weight: 0.6 }); s.high = all; }
    let ice = 0;
    for (let j = 0; j < this.sea.length; j++) ice += this.w.state.ice[this.sea[j]!]! > 0.45 ? 1 : 0;
    ice /= this.sea.length;
    const was = s.told['ice'] ?? -1;
    if (was < 0) s.told['ice'] = ice;
    else if (ice > was + 0.12) { s.told['ice'] = ice; this.say({ kind: 'iceUp', value: ice, weight: 0.75 }); }
    else if (ice < was - 0.12) { s.told['ice'] = ice; this.say({ kind: 'iceDown', value: ice, weight: 0.6 }); }
  }
  /** Where the very first cell appeared. */
  cradle(): number {
    let first: Strain | undefined;
    for (const q of [...this.s.gone, ...this.s.strains]) if (!first || q.id < first.id) first = q;
    return first?.cell ?? 0;
  }
  private where(): { share: number; edge: number; shallow: number; deep: number; polar: number; cold: number; kinds: number } {
    const { strains, pops } = this.s;
    const m = this.sea.length;
    let n = 0, edge = -1, shallow = -1, deep = -1, polar = -1, cold = -1;
    for (let j = 0; j < m; j++) {
      let t = 0;
      for (let k = 0; k < strains.length; k++) t += pops[k]![j]!;
      if (t < 1e-3) continue;
      n++;
      edge = this.sea[j]!;
      if (this.vent[j]! > 0.05) continue;
      if (this.press[j] === 0 && t > 0.01) shallow = j;
      if (this.press[j] === 3 && t > 0.01) deep = j;
      if (Math.abs(this.w.lat[this.sea[j]!]!) > 1.1 && t > 0.01) polar = j;
      if (this.w.state.ice[this.sea[j]!]! > 0.5 && t > 0.01) cold = j;
    }
    const diets = new Set(strains.filter((q) => q.total > this.s.total * 0.08).map((q) => dietOf(q.genome)));
    return { share: n / m, edge, shallow, deep, polar, cold, kinds: diets.size };
  }
  topAt(j: number): number {
    let best = -1, id = -1;
    this.s.pops.forEach((p, k) => { if (p[j]! > best) { best = p[j]!; id = this.s.strains[k]!.id; } });
    return id;
  }
  /** The map cell where a strain is most at home. */
  home(st: Strain): number {
    const p = this.s.pops[this.s.strains.indexOf(st)];
    if (!p) return st.cell;
    let b = 0;
    for (let j = 1; j < p.length; j++) if (p[j]! > p[b]!) b = j;
    return this.sea[b]!;
  }
  /** Keep every ancestor of the living and everyone who ever mattered; drop the rest. */
  private forget(): void {
    const keep = new Set<number>();
    const all = new Map([...this.s.gone, ...this.s.strains].map((q) => [q.id, q]));
    for (const st of this.s.strains) for (let q: Strain | undefined = st; q && !keep.has(q.id); q = all.get(q.parent)) keep.add(q.id);
    const important = [...this.s.gone].sort((a, b) => b.peak - a.peak).slice(0, 120);
    for (const st of important) for (let q: Strain | undefined = st; q && !keep.has(q.id); q = all.get(q.parent)) keep.add(q.id);
    this.s.gone = this.s.gone.filter((q) => keep.has(q.id));
  }
  /** Ancestors, from the strain itself back to the first cell. */
  line(id: number): Strain[] {
    const out: Strain[] = [];
    for (let q = this.find(id); q; q = this.find(q.parent)) out.push(q);
    return out;
  }
  /** Density of life for the painter, 0..1 per planet cell, and the strain that leads there. */
  glow(): Float32Array {
    const out = new Float32Array(this.w.g.n);
    for (let j = 0; j < this.sea.length; j++) {
      let t = 0;
      for (const p of this.s.pops) t += p[j]!;
      out[this.sea[j]!] = t <= 0 ? 0 : Math.max(0, Math.min(1, (Math.log10(t) + 5) / 7.2));
    }
    return out;
  }
}
export type Diet = 'gas' | 'soup' | 'scav';
export function dietOf(g: Genome): Diet {
  const a = g[G.gas]!, b = g[G.soup]!, c = g[G.scav]!;
  return a >= b && a >= c ? 'gas' : b >= c ? 'soup' : 'scav';
}
