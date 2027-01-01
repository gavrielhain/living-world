import { bodyOf, catches, tempAt, type Body } from './body';
import { COUNT, FIRST, T, diff, mutate, planOf, rank, valid, type Change, type Genome, type Plan, type Trait } from './traits';
import { mainHue } from '../art/life/hue';
import { hash2, Rng } from './rng';
import type { World } from './world';

/**
 * Life on the whole planet, as numbers. Every species has a living weight in
 * every map cell it inhabits. In each place the residents share gas, soup,
 * light, remains and each other; whoever earns more than it spends grows.
 * Mistakes in copying are tried out in the place where they happen: the same
 * arithmetic decides whether the changed body does better than its parent.
 *
 * Nothing here knows what should happen.
 */
/** The colours of life that can be told apart from space. 7 is a place with a village. */
const HUE_CODE: string[][] = [['leaf'], ['mint', 'ice', 'stone'], ['ochre'], ['coral'], ['haze', 'ember'], ['lagoon', 'abyss'], ['violet', 'basalt']];
export const SLOTS = 24; // species that fit in one map cell
export const KINDS = 320; // species alive at once
export const AGE_YEARS = 500_000;
const TINY = 0.004;
const PREY = 0.55; // the part of a prey that hunters can take in one step
const HOLD = 0.55; // how scarce food must be before it is hard to find

const PRESS = [1.35, 1.9].map((w) => [0, 1, 2, 3].map((d) => Math.exp(-(d / w) * (d / w))));

export interface Edit { tick: number; gene: Trait; from: number; to: number }
/** What a place gives a body and what it takes from it. */
export interface Ledger { gas: number; soup: number; dead: number; light: number; prey: number; cost: number; uv: number; cold: number; dry: number; wash: number; lean: number; air: number; hunted: number; crowd: number; hunter: number; rival: number; food: number; net: number }
export type Why = 'gas' | 'soup' | 'dead' | 'light' | 'prey' | 'cost' | 'uv' | 'cold' | 'dry' | 'wash' | 'lean' | 'air' | 'hunted' | 'crowd' | 'heat' | 'shock';

export interface Species {
  id: number;
  slot: number;
  parent: number;
  genome: Genome;
  type: Genome; // as it was when it became a species of its own
  changes: Change[]; // what set it apart from its parent
  why: Why; // the advantage that carried it
  edits: Edit[]; // later changes of the whole species
  born: number;
  cell: number;
  total: number;
  peak: number; // highest share of all life
  most: number; // greatest living weight
  spread: number;
  died: number;
  end?: Why;
  by?: number; // who hunted or replaced it
  name: string;
  note: number;
}
export type LifeKind =
  | 'origin' | 'first' | 'rise' | 'rule' | 'extinct' | 'split' | 'eruption' | 'meteor' | 'iceUp' | 'iceDown' | 'rust' | 'oxygen' | 'dying' | 'recovery' | 'landfall' | 'green' | 'turn' | 'village' | 'folk';
export interface LifeEvent { kind: LifeKind; tick: number; cell: number; species: number; other: number; value: number; key?: string; why?: Why; weight: number }
/** One line of the planet's diary, every ten million years. */
export interface Page { tick: number; kinds: number; weight: number; rank: number; oxygen: number; temp: number; ice: number; lost: number; land: number; top: number }

export interface BiotaState {
  next: number;
  species: Species[];
  gone: Species[];
  count: Int16Array; // residents per map cell
  ids: Int16Array; // slots of the residents
  mass: Float32Array;
  dead: Float32Array;
  total: number;
  beats: number;
  shock: number;
  told: Record<string, number>;
  firsts: { key: string; tick: number; species: number; cell: number }[];
  pages: Page[];
  lost: number; // extinctions since the last page
  recent: number[]; // extinctions in the last steps
  pace: number; // how fast evolution is allowed to try things
}

/** Big steps. Whoever gets there first is remembered. */
const v = (g: Genome, k: Trait): number => g[T[k]]!;
export const FIRSTS: [string, (g: Genome, p: Plan) => boolean][] = [
  ['light', (g) => v(g, 'light') >= 1],
  ['hunter', (g) => v(g, 'hunt') >= 1],
  ['splitter', (g) => v(g, 'light') >= 3],
  ['breather', (g) => v(g, 'oxy') >= 2],
  ['core', (g) => v(g, 'core') >= 2],
  ['together', (g) => v(g, 'stick') >= 2],
  ['jobs', (g) => v(g, 'jobs') >= 1],
  ['body', (g) => v(g, 'jobs') >= 2],
  ['weed', (_g, p) => p === 'weed'],
  ['sponge', (_g, p) => p === 'sponge'],
  ['polyp', (_g, p) => p === 'polyp'],
  ['jelly', (_g, p) => p === 'jelly'],
  ['worm', (g) => v(g, 'axis') >= 2 && v(g, 'muscle') >= 1],
  ['nerves', (g) => v(g, 'nerves') >= 1],
  ['eye', (g) => v(g, 'eyes') >= 2 && v(g, 'nerves') >= 1],
  ['shell', (g) => v(g, 'shell') >= 1],
  ['jaws', (g) => v(g, 'jaws') >= 2],
  ['plates', (g) => v(g, 'plates') >= 1],
  ['arms', (_g, p) => p === 'squid'],
  ['spine', (g) => v(g, 'spine') >= 1],
  ['fish', (_g, p) => p === 'fish'],
  ['legs', (g) => v(g, 'legs') >= 2],
  ['landfilm', (g, p) => p === 'moss' || (v(g, 'skin') >= 1 && v(g, 'jobs') < 2 && v(g, 'stick') >= 1)],
  ['fern', (_g, p) => p === 'fern'],
  ['tree', (_g, p) => p === 'tree'],
  ['flower', (g) => v(g, 'flower') >= 1],
  ['lungs', (g) => v(g, 'lungs') >= 1],
  ['landbug', (g, p) => p === 'bug' && v(g, 'lungs') >= 1 && v(g, 'skin') >= 1],
  ['beast', (_g, p) => p === 'beast' || p === 'folk'],
  ['wings', (g) => v(g, 'wings') >= 2],
  ['blood', (g) => v(g, 'blood') >= 1],
  ['brain', (g) => v(g, 'brain') >= 3],
  ['care', (g) => v(g, 'care') >= 2],
  ['herd', (g) => v(g, 'herd') >= 2 && v(g, 'muscle') >= 1],
  ['voice', (g) => v(g, 'voice') >= 1],
  ['hands', (g) => v(g, 'hands') >= 1],
  ['tools', (g) => v(g, 'tools') >= 1],
  ['speech', (g) => v(g, 'speech') >= 1],
];

export class Biota {
  readonly n: number;
  private readonly near: Int32Array;
  readonly vent: Float32Array;
  readonly depth: Uint8Array;
  readonly sea: Uint8Array;
  private readonly sun: Float32Array;
  private readonly swing: Float32Array;
  private readonly wave: Float32Array;
  private readonly shade: Float32Array; // share of surface light that reaches the floor
  readonly tide: Float32Array; // shallow places that lie bare twice a day
  readonly rich: Float32Array; // minerals: shores and shallow seas are generous
  readonly slots: (Species | undefined)[] = new Array(KINDS).fill(undefined);
  readonly bodies: (Body | undefined)[] = new Array(KINDS).fill(undefined);
  /** A longer genome is copied with more mistakes: the chance that one of them falls on this kind. */
  private readonly slips = new Float32Array(KINDS);
  private readonly E = new Float32Array(KINDS * KINDS);
  private readonly eats = new Uint8Array(KINDS);
  /** A few places where each species was seen in the last step. */
  private readonly seen = new Int32Array(KINDS * 6);
  private readonly seenN = new Int32Array(KINDS);
  private readonly fit = new Float32Array(SLOTS + 1);
  private readonly hunted = new Float32Array(SLOTS + 1);
  private readonly pool = new Float32Array(5);
  private readonly want = new Float32Array(5);
  private readonly shore: number[] = []; // where the tide comes and goes: no two days alike, and the door to the land
  private readonly rng: Rng;
  private made = 0; // oxygen made in the last step
  private readonly bright = new Float32Array(3);
  private held = false;
  private readonly warm: Float64Array;
  private readonly who = new Int32Array((SLOTS + 1) * (SLOTS + 1)); // whom each resident eats here, and how well
  private readonly how = new Float32Array((SLOTS + 1) * (SLOTS + 1));
  private readonly upTo = new Int32Array(SLOTS + 1);
  private readonly hue = new Float64Array(SLOTS + 1);
  private brew = 3.3; // the young planet cooks less and less soup
  events: LifeEvent[] = [];

  constructor(private readonly w: World, readonly s: BiotaState) {
    const n = (this.n = w.g.n);
    this.near = w.g.near;
    this.warm = new Float64Array(n * 3);
    this.vent = new Float32Array(n);
    this.depth = new Uint8Array(n);
    this.sea = new Uint8Array(n);
    this.sun = new Float32Array(n);
    this.swing = new Float32Array(n);
    this.wave = new Float32Array(n);
    this.shade = new Float32Array(n);
    this.rich = new Float32Array(n);
    this.tide = new Float32Array(n);
    for (let c = 0; c < n; c++) {
      const d = -w.elev[c]!;
      this.sea[c] = d > 0 ? 1 : 0;
      this.depth[c] = d < 260 ? 0 : d < 1100 ? 1 : d < 3200 ? 2 : 3;
      let a = 0;
      for (let k = 0; k < 12; k++) a += (w.constructor as typeof World).sunlight(w.lat[c]!, k * 30.4) / 12;
      this.sun[c] = a;
      this.swing[c] = 0.2 + Math.min(1, Math.abs(w.lat[c]!) / 1.2);
      let shore = 0;
      for (let k = 0; k < 6; k++) { const q = this.near[c * 6 + k]!; if (q >= 0 && w.elev[q]! > 0 !== w.elev[c]! > 0) shore++; }
      this.tide[c] = d > 0 && shore && d < 260 ? 0.55 + 0.15 * Math.min(3, shore) : 0;
      this.shade[c] = d > 0 ? Math.exp(-d / 130) : 1;
      this.wave[c] = d > 0 ? 0.3 + 0.7 * Math.exp(-d / 120) : 0;
      this.rich[c] = d > 0 ? 0.28 + 0.5 * Math.exp(-d / 300) + Math.min(0.4, shore * 0.1) : 0.5 + Math.min(0.3, shore * 0.1);
    }
    for (const q of w.terrain.vents) {
      const c = w.cellAt(q.lat, q.lon);
      if (!this.sea[c]) continue;
      this.vent[c] = Math.max(this.vent[c]!, 0.55 + 0.45 * q.power);
      for (let k = 0; k < 6; k++) { const o = this.near[c * 6 + k]!; if (o >= 0 && this.sea[o]) this.vent[o] = Math.max(this.vent[o]!, 0.16 * q.power); }
    }
    for (let c = 0; c < n; c++) if (this.tide[c]) this.shore.push(c);
    this.rng = new Rng(w.state.rng);
    for (const sp of s.species) this.seat(sp);
  }
  static empty(n: number): BiotaState {
    return { next: 1, species: [], gone: [], count: new Int16Array(n), ids: new Int16Array(n * SLOTS), mass: new Float32Array(n * SLOTS), dead: new Float32Array(n), total: 0, beats: 0, shock: 0, told: {}, firsts: [], pages: [], lost: 0, recent: [], pace: 1 };
  }
  static begin(w: World): Biota {
    const b = new Biota(w, Biota.empty(w.g.n));
    const body = bodyOf(FIRST);
    let best = 0, score = -1;
    for (let c = 0; c < b.n; c++) { if (!b.sea[c]) continue; const q = b.vent[c]! * b.suit(body, c); if (q > score) { score = q; best = c; } }
    const sp = b.add(FIRST, 0, [], best, 'gas')!;
    b.put(best, sp.slot, 0.3);
    sp.peak = 1;
    b.say({ kind: 'origin', cell: best, species: sp.id, weight: 1 });
    b.tally();
    return b;
  }

  say(e: Partial<LifeEvent> & { kind: LifeKind; weight: number }): void {
    this.events.push({ tick: this.w.state.tick, cell: -1, species: -1, other: -1, value: 0, ...e });
  }
  private seat(sp: Species): void {
    const a = bodyOf(sp.genome), i = sp.slot;
    this.slots[i] = sp;
    this.bodies[i] = a;
    let long = 0;
    for (const q of sp.genome) long += q;
    this.slips[i] = Math.min(1, 0.12 + long / 70);
    let any = 0;
    for (const o of this.s.species) {
      const b = this.bodies[o.slot];
      if (!b) continue;
      const e = catches(a, b);
      this.E[i * KINDS + o.slot] = e;
      this.E[o.slot * KINDS + i] = catches(b, a);
      if (e > 0) any = 1;
    }
    this.E[i * KINDS + i] = 0;
    this.eats[i] = a.hunt + a.graze + a.filter > 0 ? 1 : any;
  }
  add(genome: Genome, parent: number, changes: Change[], cell: number, why: Why): Species | null {
    let slot = this.slots.indexOf(undefined);
    if (slot < 0) {
      // a full world: the rarest kind that had its chance gives way
      let least: Species | undefined;
      for (const q of this.s.species) if (q.id !== parent && q.total < 4 && this.w.state.tick - q.born > 4e6 * 525600 && (!least || q.total < least.total)) least = q;
      if (!least) return null;
      this.clear(least);
      slot = least.slot;
      this.bury(least, 'crowd', -1);
    }
    const sp: Species = { id: this.s.next++, slot, parent, genome, type: genome, changes, why, edits: [], born: this.w.state.tick, cell, total: 0, peak: 0, most: 0, spread: 0, died: -1, name: '', note: 0 };
    this.s.species.push(sp);
    this.seat(sp);
    return sp;
  }
  find(id: number): Species | undefined {
    return this.s.species.find((q) => q.id === id) ?? this.s.gone.find((q) => q.id === id);
  }

  // ---- places
  /** Temperature where a body of this kind lives: the floor of a deep sea is cold, a vent is hot. */
  warmth(c: number, float = 0): number {
    return this.held ? this.warm[c * 3 + (float > 1 ? 2 : float)]! : this.warmthNow(c, float);
  }
  /** Within one long step the climate stands still, so every place is measured once. */
  private hold(): void {
    for (let c = 0; c < this.n; c++) for (let f = 0; f < 3; f++) this.warm[c * 3 + f] = this.warmthNow(c, f);
    this.held = true;
  }
  private warmthNow(c: number, float: number): number {
    const t = this.w.state.temp[c]!;
    if (!this.sea[c]) return t;
    const d = -this.w.elev[c]!;
    const floor = 2 + (Math.max(t, -1) - 2) * Math.exp(-d / 900);
    const low = floor * (1 - this.vent[c]! * 0.6) + this.vent[c]! * 46;
    return float === 0 ? low : float === 1 ? (low + Math.max(t, -1)) / 2 : Math.max(t, -1);
  }
  suit(b: Body, c: number): number {
    const sea = this.sea[c]!;
    let f = b.temp[tempAt(this.warmth(c, b.float))]!;
    if (sea) {
      if (b.float < 2) f *= PRESS[b.float ? 1 : 0]![Math.abs(this.depth[c]! - b.press)]!;
      f *= b.wet;
      if (b.land) { const t = this.tide[c]!; f *= b.plan === 'tree' ? 0.04 : b.plan === 'fern' ? 0.16 : b.both ? 0.88 + 0.1 * t : b.size > 4 ? 0.35 : b.thin ? 0.7 + 0.28 * t : 0.7; } // pipes and waxed leaves drown
    } else if (!b.land) f *= 0.05;
    else if (b.both) f *= 0.8; // at home in both, best in neither
    return f;
  }
  /** Gas, soup, remains, light at the top, light at the floor (or on land). */
  private feed(c: number): void {
    const st = this.w.state, p = this.pool, ice = st.ice[c]!, sea = this.sea[c]!;
    const haze = st.air.haze, ox = st.air.oxygen;
    const sky = 1.25 * this.sun[c]! * (1 - 0.35 * haze) * (1 - 0.75 * this.s.shock);
    const warm = Math.max(0, Math.min(1, (st.temp[c]! + 5) / 28));
    p[0] = sea ? this.vent[c]! * 9 * (1 + this.s.shock) + 0.1 : 0;
    p[1] = sea ? haze * this.brew * warm * (0.35 + this.rich[c]!) * (1 - 0.8 * ice) * Math.max(0.06, 1 - ox * 9) : 0;
    p[2] = this.s.dead[c]!;
    if (sea) {
      p[3] = sky * this.rich[c]! * 2.6 * (1 - 0.85 * ice);
      p[4] = sky * this.shade[c]! * (0.5 + this.rich[c]!) * 3.4 * (1 - 0.85 * ice);
    } else {
      const wet = Math.min(1, st.wet[c]! * 1.5);
      p[3] = 0;
      p[4] = sky * (0.12 + wet) * (0.5 + this.rich[c]!) * 5 * (1 - ice) * warm;
    }
    const low = sea ? this.shade[c]! : 1; // light at the floor, half way up, and at the top
    this.bright[0] = low; this.bright[1] = Math.sqrt(low); this.bright[2] = 1;
  }
  /** How well a pigment drinks the light of this depth. */
  private tint(b: Body, c: number): number {
    if (!this.sea[c]) return b.band === 1 ? 1.15 : 0.85;
    const d = -this.w.elev[c]!;
    if (b.float > 1) return b.band === 1 ? 1.1 : b.band === 3 ? 1.06 : 0.95;
    return b.band === 2 ? 0.85 + 0.45 * Math.min(1, d / 120) : b.band === 3 ? 1.02 : b.band === 1 ? 1.15 - 0.4 * Math.min(1, d / 120) : 0.92;
  }
  private danger(b: Body, c: number, mass: number, L?: Ledger): number {
    const st = this.w.state, ox = st.air.oxygen, sea = this.sea[c]!, ice = st.ice[c]!;
    const shield = ox / (ox + 0.012);
    const open = sea ? (b.float > 1 ? 0.35 : 0.3 * this.shade[c]!) : 1;
    const uv = b.uv * open * (1 - shield) * (1 - 0.35 * st.air.haze) * (1 - ice) * this.sun[c]!;
    const cold = b.cold * ice * (b.float > 1 || !sea ? 1.5 : 0.5);
    const bare = sea ? 0.19 * this.tide[c]! * b.bare * (b.float > 1 ? 0.5 : 1) * (1 - ice) : 0; // low tide
    const dry = sea ? bare : b.dry * (1.12 - Math.min(1, st.wet[c]! * 1.5)) + b.gasp + (b.land ? 0 : 0.5);
    const wash = sea ? b.wash * this.wave[c]! * (b.float > 1 ? 0.4 : 1) : 0;
    const lean = b.lean * this.swing[c]!;
    // air is poison to those who never learned to use it; hot vents and deep mud stay airless for long
    const here = sea ? ox * (1 - 0.9 * this.vent[c]!) * (this.depth[c]! > 1 && b.float === 0 ? Math.min(1, ox * 9) : 1) : ox;
    const air = (b.airHate * 0.45 * here) / (here + 0.03);
    const crowd = (0.16 * b.sick * mass) / (mass + 1.1);
    // nerves are slow in the cold: a mind is dearest on the floor of the deep
    const mind = b.mind ? b.mind * Math.max(0, 1 - this.warmth(c, b.float) / 17) : 0;
    if (L) { L.uv = uv; L.cold = cold; L.dry = dry; L.wash = wash; L.lean = lean; L.air = air; L.crowd = crowd; L.cost = b.cost + mind; }
    return b.cost + mind + uv + cold + dry + wash + lean + air + crowd;
  }
  /** What breathing adds to eating, and what a large busy body loses without air. */
  private breath(b: Body, c: number): number {
    const wade = this.sea[c] && !this.depth[c] ? 1 + b.lungs * 0.3 : 1; // warm shallows hold little air: whoever can gulp it at the surface does better
    const ox = this.w.state.air.oxygen * wade * (this.sea[c] && this.depth[c]! > 1 && b.float === 0 ? 0.6 : 1);
    return (0.55 + 0.75 * b.airUse * (ox / (ox + 0.05))) * (b.airNeed ? Math.min(1, (ox + 0.001) / (b.airNeed * 1.6)) : 1);
  }

  /** One long step for every living thing on the planet. */
  private grow(days: number): void {
    const { count, ids, mass, dead } = this.s;
    const { E, eats, fit, hunted, pool, want, bodies, seen, seenN, who, how, upTo, hue } = this;
    const rng = this.rng;
    seenN.fill(0);
    let made = 0;
    for (let c = 0; c < this.n; c++) {
      const m = count[c]!, at = c * SLOTS;
      if (!m) { if (dead[c]! > 0) dead[c]! *= 0.5; continue; }
      this.feed(c);
      want.fill(0);
      for (let k = 0; k < m; k++) hunted[k] = 0;
      let pairs = 0;
      for (let k = 0; k < m; k++) {
        const i = ids[at + k]!, b = bodies[i]!, B = mass[at + k]!;
        const f = (fit[k] = this.suit(b, c));
        const q = B * f;
        want[0]! += q * b.gas; want[1]! += q * b.soup; want[2]! += q * b.dead;
        if (b.light) want[b.float ? 3 : 4]! += q * b.light * b.tall * (hue[k] = this.tint(b, c));
        if (eats[i]) { const row = i * KINDS, h = q * (1 - b.eyed * (1 - this.bright[b.float]!) * 0.6); for (let j = 0; j < m; j++) { const e = E[row + ids[at + j]!]!; if (e) { hunted[j]! += h * e; who[pairs] = j; how[pairs++] = e; } } }
        upTo[k] = pairs;
      }
      const s0 = pool[0]! / (HOLD + want[0]!), s1 = pool[1]! / (HOLD + want[1]!), s2 = pool[2]! / (HOLD + want[2]!);
      let lost = 0;
      // first what everyone earns, from the numbers as they were
      for (let k = 0; k < m; k++) {
        const i = ids[at + k]!, b = bodies[i]!, B = mass[at + k]!, f = fit[k]!;
        let I = b.gas * s0 + b.soup * s1 + b.dead * s2;
        const li = b.float ? 3 : 4;
        const L = b.light ? (b.light * hue[k]! * pool[li]!) / (HOLD * 1.3 + want[li]! / b.tall) : 0;
        I += L;
        let P = 0;
        if (eats[i]) { for (let z = k ? upTo[k - 1]! : 0; z < upTo[k]!; z++) { const j = who[z]!; P += (how[z]! * PREY * mass[at + j]!) / (0.35 + hunted[j]!); } P *= b.eat * (1 - b.eyed * (1 - this.bright[b.float]!) * 0.6); }
        I = f * (I + P) * this.breath(b, c);
        const gain = (1.25 * I) / (1 + I * 0.9);
        if (b.split) made += B * f * L;
        const loss = this.danger(b, c, B) + (PREY * hunted[k]!) / (0.35 + hunted[k]!) * 0.8;
        lost += B * loss;
        fit[k] = gain - loss; // reused: from here on, the net rate
        const z = seenN[i]++;
        if (z < 6) seen[i * 6 + z] = c; else { const r = (rng.next() * (z + 1)) | 0; if (r < 6) seen[i * 6 + r] = c; }
      }
      dead[c]! += (lost * 0.6 - dead[c]!) * 0.5;
      for (let k = m - 1; k >= 0; k--) {
        const q = mass[at + k]! * Math.exp(Math.max(-1.2, Math.min(0.9, fit[k]! * days)));
        if (q < TINY) this.drop(c, k); else mass[at + k] = q;
      }
    }
    this.made = made;
  }
  private drop(c: number, k: number): void {
    const { count, ids, mass } = this.s, at = c * SLOTS, last = --count[c]!;
    ids[at + k] = ids[at + last]!;
    mass[at + k] = mass[at + last]!;
    mass[at + last] = 0;
  }
  /** Add living weight of a species to a place. A full place gives up its weakest resident. */
  put(c: number, slot: number, amount: number): boolean {
    const { count, ids, mass } = this.s, at = c * SLOTS, m = count[c]!;
    let low = 0;
    for (let k = 0; k < m; k++) { if (ids[at + k] === slot) { mass[at + k]! += amount; return true; } if (mass[at + k]! < mass[at + low]!) low = k; }
    if (m < SLOTS) { ids[at + m] = slot; mass[at + m] = amount; count[c]!++; return true; }
    if (mass[at + low]! > amount) return false;
    ids[at + low] = slot; mass[at + low] = amount;
    return true;
  }
  amount(c: number, slot: number): number {
    const { count, ids, mass } = this.s, at = c * SLOTS;
    for (let k = 0; k < count[c]!; k++) if (ids[at + k] === slot) return mass[at + k]!;
    return 0;
  }
  /** Children settle next door, and now and then a storm carries a few far away. */
  private spread(): void {
    const { count, ids, mass } = this.s, rng = this.rng, near = this.near;
    for (let c = 0; c < this.n; c++) {
      const at = c * SLOTS;
      for (let k = 0; k < count[c]!; k++) {
        const M = mass[at + k]!;
        if (M < 0.03) continue;
        const r = rng.next();
        const i = ids[at + k]!, b = this.bodies[i]!;
        if (r > 0.35 + b.drift * 0.3) continue;
        let q = near[c * 6 + ((rng.next() * 6) | 0)]!;
        if (q < 0) continue;
        if (this.suit(b, q) < 0.08) continue;
        const part = Math.min(0.12, M * 0.03 * (0.5 + b.drift));
        if (this.put(q, i, Math.max(part, TINY * 1.5))) mass[at + k] = M - part * 0.5;
      }
    }
  }

  /** Out of countless drifters a few ride a current to the far side of the sea, and now and then one lands well. */
  private voyages(): void {
    const { count, ids, mass } = this.s, rng = this.rng;
    for (let z = 0; z < 10; z++) {
      let c = -1;
      for (let q = 0; q < 10 && c < 0; q++) { const o = (rng.next() * this.n) | 0; if (count[o]) c = o; }
      if (c < 0) { const sp = this.s.species[(rng.next() * this.s.species.length) | 0]; if (!sp) return; c = this.seenN[sp.slot] ? this.seen[sp.slot * 6]! : sp.cell; if (!count[c]) continue; }
      const k = (rng.next() * count[c]!) | 0, at = c * SLOTS + k, i = ids[at]!, b = this.bodies[i]!;
      if (mass[at]! < 0.05 || rng.next() > b.drift * (b.size < 5 ? 1 : 0.5)) continue;
      let q = c;
      for (let y = 0; y < 44; y++) {
        const o = this.near[q * 6 + ((rng.next() * 6) | 0)]!;
        if (o >= 0) q = o;
        if (y % 4 !== 3 || this.suit(b, q) < 0.15 || this.amount(q, i) > 0) continue;
        if (this.ledger(b, q, -1).net > 0.04) { this.put(q, i, 0.05); break; }
      }
    }
  }

  // ---- what would a body earn here?
  ledger(b: Body, c: number, self: number, mass = 0): Ledger {
    const { count, ids, mass: M } = this.s, at = c * SLOTS, m = count[c]!;
    const L: Ledger = { gas: 0, soup: 0, dead: 0, light: 0, prey: 0, cost: 0, uv: 0, cold: 0, dry: 0, wash: 0, lean: 0, air: 0, hunted: 0, crowd: 0, hunter: -1, rival: -1, food: -1, net: 0 };
    this.feed(c);
    const want = [0, 0, 0, 0, 0], p = this.pool;
    const li = b.float ? 3 : 4, mine = this.suit(b, c), dark = 1 - b.eyed * (1 - this.bright[b.float]!) * 0.6;
    const kin = self >= 0 ? this.bodies[self] : undefined;
    let threat = 0, worst = 0, P = 0, bite = 0;
    const rivals: [number, number[]][] = [];
    const killers: number[] = [];
    for (let k = 0; k < m; k++) {
      const i = ids[at + k]!, o = this.bodies[i]!, f = this.suit(o, c), q = M[at + k]! * f;
      const w = [q * o.gas, q * o.soup, q * o.dead, 0, 0];
      if (o.light) w[o.float ? 3 : 4] = q * o.light * o.tall * this.tint(o, c);
      for (let z = 0; z < 5; z++) want[z]! += w[z]!;
      rivals.push([i, w]);
      if (i !== self && this.eats[i]) { const e = (self >= 0 && b === kin ? this.E[i * KINDS + self]! : catches(o, b)) * q * (1 - o.eyed * (1 - this.bright[o.float]!) * 0.6); threat += e; if (e > worst) { worst = e; L.hunter = i; } }
    }
    if (b.hunt + b.graze + b.filter > 0) for (let k = 0; k < m; k++) {
      const i = ids[at + k]!;
      if (i === self) continue; // nobody is tested by eating its own family
      const e = b === kin ? this.E[self * KINDS + i]! : catches(b, this.bodies[i]!);
      if (!e) continue;
      let H = 0;
      for (let z = 0; z < m; z++) { const a = ids[at + z]!; const x = this.E[a * KINDS + i]!; if (x) H += x * M[at + z]! * 0.8; }
      killers.push(H);
      const got = (e * PREY * M[at + k]!) / (0.35 + H);
      P += got;
      if (got > bite) { bite = got; L.food = i; }
    }
    const air = this.breath(b, c), k = mine * air;
    L.gas = (k * b.gas * p[0]!) / (HOLD + want[0]!);
    L.soup = (k * b.soup * p[1]!) / (HOLD + want[1]!);
    L.dead = (k * b.dead * p[2]!) / (HOLD + want[2]!);
    L.light = b.light ? (k * b.light * this.tint(b, c) * p[li]!) / (HOLD * 1.3 + want[li]! / b.tall) : 0;
    L.prey = k * P * b.eat * dark;
    const I = L.gas + L.soup + L.dead + L.light + L.prey;
    const loss = this.danger(b, c, mass, L);
    L.hunted = ((PREY * threat) / (0.35 + threat)) * 0.8;
    L.net = (1.25 * I) / (1 + I * 0.9) - loss - L.hunted;
    // who else lives on what this body lives on?
    const main = [L.gas, L.soup, L.dead, b.float ? L.light : 0, b.float ? 0 : L.light];
    let z = 0;
    for (let q = 1; q < 5; q++) if (main[q]! > main[z]!) z = q;
    let strong = 0;
    for (const [i, w] of rivals) if (i !== self && w[z]! > strong) { strong = w[z]!; L.rival = i; }
    return L;
  }
  private static gain(a: Ledger, b: Ledger): Why {
    const plus: Why[] = ['gas', 'soup', 'dead', 'light', 'prey'], minus: Why[] = ['cost', 'uv', 'cold', 'dry', 'wash', 'lean', 'air', 'hunted'];
    let best: Why = 'cost', most = -9;
    for (const k of plus) { const q = (a[k as keyof Ledger] - b[k as keyof Ledger]) * 0.8; if (q > most) { most = q; best = k; } }
    for (const k of minus) { const q = b[k as keyof Ledger] - a[k as keyof Ledger]; if (q > most) { most = q; best = k; } }
    return best;
  }

  /** Mistakes in copying. Each is tested where it happened, by the same arithmetic as everyone else. */
  private evolve(years: number): void {
    const s = this.s, rng = this.rng, { count, ids, mass } = s;
    let tries = (years / AGE_YEARS) * 110 * s.pace;
    tries = Math.floor(tries) + (rng.next() < tries % 1 ? 1 : 0);
    for (let z = 0; z < tries; z++) {
      let c = -1;
      // restless places try more: one change in six is tested where the tide comes and goes
      if (this.shore.length && rng.next() < 0.17) { const o = this.shore[(rng.next() * this.shore.length) | 0]!; if (count[o]) c = o; }
      for (let q = 0; q < 12 && c < 0; q++) { const o = (rng.next() * this.n) | 0; if (count[o]) c = o; }
      if (c < 0) { const any = s.species[(rng.next() * s.species.length) | 0]; if (!any) return; c = this.seenN[any.slot] ? this.seen[any.slot * 6]! : any.cell; if (!count[c]) continue; }
      const at = c * SLOTS, k = (rng.next() * count[c]!) | 0, slot = ids[at + k]!, sp = this.slots[slot]!;
      if (rng.next() > this.slips[slot]! || rng.next() < v(sp.genome, 'copy') * 0.18) continue;
      const made = mutate(sp.genome, () => rng.next());
      if (!made) continue;
      const body = bodyOf(made.genome), old = this.bodies[slot]!;
      const A = this.ledger(body, c, slot, mass[at + k]!), B = this.ledger(old, c, slot, mass[at + k]!);
      const edge = A.net - B.net;
      // would it live next door, where its parent cannot?
      let door = -1, doorNet = 0;
      // the small are also carried along by currents and winds, and come ashore far from home
      for (let q = 0; q < (body.fixed && body.size > 4 ? 6 : 9); q++) {
        let o = this.near[c * 6 + Math.min(5, q)]!;
        if (q === 8 && body.size < 5) o = (rng.next() * this.n) | 0; // a storm, a current, a raft: anywhere on the planet
        else if (q > 5) { o = c; for (let y = 0; y < 9; y++) { const x = this.near[o * 6 + ((rng.next() * 6) | 0)]!; if (x >= 0) o = x; } }
        if (o < 0 || o === c || this.amount(o, slot) > 0 || this.suit(body, o) < 0.1 || this.suit(body, o) < this.suit(old, o) * 1.25) continue;
        const net = this.ledger(body, o, -1).net;
        if (net > 0.03 && net > doorNet) { doorNet = net; door = o; }
      }
      if (door >= 0) {
        // the bladder that held it up in the water is the lung it breathes with on the shore
        if (!this.sea[door] && made.genome[T.float] && body.size > 3) { made.genome[T.float] = 0; if (!valid(made.genome)) continue; made.changes = diff(sp.genome, made.genome); }
        this.found(sp, made, door, 0.05, Biota.gain(this.ledger(body, door, -1), this.ledger(old, door, -1)));
        continue;
      }
      const looks = made.changes.every((q) => q.gene === 'hue' || q.gene === 'tone' || q.gene === 'pattern');
      if (looks) {
        if (rng.next() < 0.3) this.take(sp, made);
        continue;
      }
      if (edge < 0.002) { if (edge > -0.002 && rng.next() < 0.12) this.take(sp, made); continue; }
      // better here; is it better everywhere this species lives?
      let sum = edge, low = edge, cnt = 1;
      const seen = Math.min(6, this.seenN[slot]!);
      for (let q = 0; q < seen; q++) { const o = this.seen[slot * 6 + q]!; if (o === c) continue; const M = this.amount(o, slot); if (!M) continue; const d = this.ledger(body, o, slot, M).net - this.ledger(old, o, slot, M).net; sum += d; cnt++; if (d < low) low = d; }
      const diet = (x: Ledger): number => { const a = [x.gas, x.soup, x.dead, x.light, x.prey]; return a.indexOf(Math.max(...a)); };
      const other = diet(A) !== diet(B) || body.float !== old.float || body.land !== old.land || planOf(made.genome) !== planOf(sp.genome);
      if (!other && sum / cnt > 0.002 && low > -0.01 && rng.next() < 0.72) this.take(sp, made);
      // among the very small, where hundreds already share the sea, most changes stay inside the family
      else if (edge > 0.012 && (body.size > 4 || s.species.length < 130 || rng.next() > (s.species.length - 130) / 90)) this.found(sp, made, c, Math.min(0.3, mass[at + k]! * 0.25), Biota.gain(A, B));
    }
  }
  /** The whole species changes. */
  private take(sp: Species, made: { genome: Genome; changes: Change[] }): void {
    sp.genome = made.genome;
    for (const q of made.changes) if (q.gene !== 'hue' && q.gene !== 'tone' && q.gene !== 'pattern') sp.edits.push({ tick: this.w.state.tick, gene: q.gene, from: q.from, to: q.to });
    if (sp.edits.length > 24) sp.edits.splice(0, sp.edits.length - 24);
    this.seat(sp);
    // changed so much that the old kind is no more: its children carry a new name
    const far = diff(sp.type, sp.genome).reduce((a, q) => a + (q.gene === 'hue' ? 0 : Math.abs(q.to - q.from)), 0);
    if (far >= 9 && this.slots.includes(undefined)) this.turn(sp);
  }
  private turn(sp: Species): void {
    const kid = this.add(sp.genome, sp.id, diff(sp.type, sp.genome), this.home(sp), sp.why);
    if (!kid) return;
    const { count, ids } = this.s;
    for (let c = 0; c < this.n; c++) for (let k = 0, at = c * SLOTS; k < count[c]!; k++) if (ids[at + k] === sp.slot) ids[at + k] = kid.slot;
    for (let q = 0; q < 6; q++) this.seen[kid.slot * 6 + q] = this.seen[sp.slot * 6 + q]!;
    this.seenN[kid.slot] = this.seenN[sp.slot]!;
    kid.total = sp.total; kid.peak = sp.total / (this.s.total || 1); kid.most = sp.total; kid.note = sp.note & 1;
    sp.total = 0;
    this.say({ kind: 'turn', species: kid.id, other: sp.id, cell: kid.cell, weight: 0.3 });
    this.bury(sp, 'cost', kid.id, true);
  }
  private found(sp: Species, made: { genome: Genome; changes: Change[] }, c: number, amount: number, why: Why): void {
    // everything that changed since the parent became a species counts
    const kid = this.add(made.genome, sp.id, diff(sp.genome, made.genome), c, why);
    if (!kid) return;
    this.put(c, kid.slot, Math.max(0.05, amount));
    this.seen[kid.slot * 6] = c;
    this.seenN[kid.slot] = 1;
    kid.total = amount;
  }
  /** Whoever is left of a species, everywhere. */
  private clear(sp: Species): void { const { count, ids } = this.s; for (let c = 0; c < this.n; c++) for (let k = count[c]! - 1, at = c * SLOTS; k >= 0; k--) if (ids[at + k] === sp.slot) this.drop(c, k); }
  private bury(sp: Species, end: Why, by: number, quiet = false): void {
    const s = this.s;
    sp.died = this.w.state.tick;
    sp.end = end;
    if (by >= 0) sp.by = by;
    sp.total = 0;
    s.species.splice(s.species.indexOf(sp), 1);
    this.slots[sp.slot] = undefined;
    this.bodies[sp.slot] = undefined;
    this.eats[sp.slot] = 0;
    for (let q = 0; q < KINDS; q++) this.E[sp.slot * KINDS + q] = this.E[q * KINDS + sp.slot] = 0;
    // a mistake that never caught on was never really a species
    if (sp.most < 1.5 && !this.parented(sp)) return;
    s.gone.push(sp);
    if (quiet) return;
    s.lost++;
    s.recent[s.recent.length - 1] = (s.recent[s.recent.length - 1] ?? 0) + 1;
    if (sp.peak > 0.02 || sp.most > 60) this.say({ kind: 'extinct', species: sp.id, other: by, cell: sp.cell, why: end, value: sp.peak, weight: Math.min(0.9, 0.3 + sp.peak * 1.5) });
  }
  private parented(sp: Species): boolean {
    return this.s.species.some((q) => q.parent === sp.id) || this.s.gone.some((q) => q.parent === sp.id);
  }

  /** A long step of `years`. */
  age(years: number): void {
    const s = this.s, st = this.w.state, air = st.air, rng = this.rng;
    s.beats++;
    s.recent.push(0);
    if (s.recent.length > 12) s.recent.shift();
    this.sky(years);
    this.hold();
    const calm = Math.min(1, 0.45 + years / AGE_YEARS * 0.55);
    this.grow(1.7 * calm);
    if (calm > 0.95 || rng.next() < calm) { this.spread(); this.voyages(); }
    this.evolve(years);
    this.tally();
    for (let k = s.species.length - 1; k >= 0; k--) {
      const sp = s.species[k]!;
      if (sp.total > 0.06) continue;
      const c = this.seenN[sp.slot] ? this.seen[sp.slot * 6]! : sp.cell;
      const L = this.ledger(this.bodies[sp.slot]!, c, sp.slot, 0.01);
      const bad: [Why, number][] = [['uv', L.uv], ['cold', L.cold], ['dry', L.dry], ['air', L.air], ['hunted', L.hunted]];
      bad.sort((a, b) => b[1] - a[1]);
      const heat = this.suit(this.bodies[sp.slot]!, c) < 0.4 ? 0.3 : 0;
      const end: Why = s.shock > 0.25 ? 'shock' : bad[0]![1] > 0.14 ? bad[0]![0] : heat ? 'heat' : 'crowd';
      const by = end === 'hunted' ? L.hunter : end === 'crowd' ? L.rival : -1;
      for (let q = 0; q < this.n; q++) for (let z = s.count[q]! - 1; z >= 0; z--) if (s.ids[q * SLOTS + z] === sp.slot) this.drop(q, z);
      this.bury(sp, end, by >= 0 ? this.slots[by]?.id ?? -1 : -1);
    }
    this.notice();
    if (s.beats % 20 === 0) this.page();
    if (s.gone.length > 900) this.forget();
    this.held = false;
    void air;
  }
  /** Air, fire and stone: what the living do to the sky, and what the planet does to the living. */
  private sky(years: number): void {
    const s = this.s, air = this.w.state.air, rng = this.rng, my = years / 1e6;
    this.brew = 0.45 + 2.9 / (1 + Math.pow(this.w.state.tick / 525600 / 4.5e8, 2));
    s.shock = Math.max(0, s.shock - my / 2.2);
    if (rng.chance(1 - Math.exp(-my / 55)) && this.w.terrain.volcanoes.length) {
      const q = rng.pick(this.w.terrain.volcanoes);
      s.shock = Math.max(s.shock, rng.range(0.15, 0.62) ** 1.2);
      air.warmth += rng.range(-9, 9) * s.shock;
      air.haze = Math.min(1.05, air.haze + 0.12 * s.shock);
      this.say({ kind: 'eruption', cell: this.w.cellAt(q.lat, q.lon), value: s.shock, weight: 0.35 + s.shock * 0.6 });
      this.blow(this.w.cellAt(q.lat, q.lon), 2, s.shock);
    }
    if (rng.chance(1 - Math.exp(-my / 420))) {
      const c = (rng.next() * this.n) | 0;
      s.shock = Math.max(s.shock, rng.range(0.55, 1));
      air.warmth -= 9 * s.shock;
      this.say({ kind: 'meteor', cell: c, value: s.shock, weight: 1 });
      this.blow(c, 5, 1);
    }
    // oxygen: iron in the sea drinks it first; only when the iron has rusted does the sky fill
    const give = this.made * 1.6e-6 * my;
    const rusted = Math.min(air.iron, give * 1.1);
    air.iron = Math.max(0, air.iron - rusted);
    const left = Math.max(0, give - rusted);
    air.oxygen = Math.max(0, air.oxygen + left - air.oxygen * my * (0.0065 + air.oxygen * 0.02));
    const pull = 1 - Math.exp(-my / 9);
    const clean = 0.85 * (1 - air.oxygen / (air.oxygen + 0.03)) + 0.05;
    air.haze += (clean - air.haze) * (1 - Math.exp(-my / 25));
    // the sky swings slowly between warm ages and ice ages
    const goal = 6 * Math.sin(s.beats * 0.0031 + air.iron) + 4 * Math.sin(s.beats * 0.0117);
    air.warmth += (goal - air.warmth) * pull * 0.5 + Math.sqrt(pull) * rng.gauss() * 2.1;
  }
  /** Everything near the blow suffers; the small and the buried suffer less. */
  private blow(c: number, rings: number, force: number): void {
    const hit = new Set([c]);
    for (let r = 0; r < rings; r++) for (const q of [...hit]) for (let k = 0; k < 6; k++) { const o = this.near[q * 6 + k]!; if (o >= 0) hit.add(o); }
    const { count, ids, mass } = this.s;
    for (let q = 0; q < this.n; q++) for (let k = 0, at = q * SLOTS; k < count[q]!; k++) {
      const b = this.bodies[ids[at + k]!]!;
      mass[at + k]! *= Math.max(0.01, 1 - force * b.shock * (hit.has(q) ? 1.3 : 0.45));
    }
  }

  tally(): void {
    const { count, ids, mass, species } = this.s;
    const sum = new Float64Array(KINDS), where = new Int32Array(KINDS);
    let all = 0;
    for (let c = 0; c < this.n; c++) for (let k = 0, at = c * SLOTS; k < count[c]!; k++) { const i = ids[at + k]!, m = mass[at + k]!; sum[i]! += m; where[i]!++; all += m; }
    this.s.total = all;
    for (const sp of species) {
      sp.total = sum[sp.slot]!;
      sp.spread = where[sp.slot]! / this.n;
      if (sp.total > sp.most) sp.most = sp.total;
      const share = all > 0 ? sp.total / all : 0;
      if (share > sp.peak) sp.peak = share;
    }
  }
  /** Species the player has met: gone or not, they are never forgotten. */
  remember: readonly number[] = [];
  private once(key: string): boolean {
    if (this.s.told[key]) return false;
    this.s.told[key] = this.w.state.tick + 1;
    return true;
  }
  private notice(): void {
    const s = this.s, all = s.total;
    if (!(all > 0)) return;
    let top: Species | undefined;
    for (const sp of s.species) {
      if (!top || sp.total > top.total) top = sp;
      if (sp.total < 1.2 || sp.note & 2) continue;
      sp.note |= 2;
      this.firsts(sp);
    }
    for (const sp of s.species) {
      if (!(sp.note & 1) && sp.total / all > 0.06 && sp.parent) { sp.note |= 1; this.say({ kind: 'rise', species: sp.id, other: sp.parent, cell: this.home(sp), value: sp.total / all, why: sp.why, weight: 0.5 }); }
      if (sp.edits.length && sp.note & 2 && sp.edits[sp.edits.length - 1]!.tick === this.w.state.tick) this.firsts(sp);
    }
    if (top && top.id !== s.told['top'] && top.total / all > 0.12) {
      const was = s.told['top'] ?? 0, old = this.find(was);
      if (!old || old.died >= 0 || top.total > old.total * 1.25) {
        s.told['top'] = top.id;
        if (was) this.say({ kind: 'rule', species: top.id, other: was, cell: this.home(top), value: top.total / all, why: top.why, weight: 0.65 });
      }
    }
    const air = this.w.state.air;
    if (air.iron <= 0.001 && this.once('rust')) this.say({ kind: 'rust', species: s.firsts.find((q) => q.key === 'splitter')?.species ?? -1, weight: 0.8 });
    for (const [lim, key] of [[0.01, 'o1'], [0.05, 'o5'], [0.15, 'o15'], [0.25, 'o25']] as const) if (air.oxygen > lim && this.once(key)) this.say({ kind: 'oxygen', species: s.firsts.find((q) => q.key === 'splitter')?.species ?? -1, value: lim, key, weight: key === 'o1' ? 0.95 : 0.6 });
    const lost = s.recent.reduce((a, q) => a + q, 0);
    if (lost > 12 && lost > (s.species.length + lost) * 0.34 && s.beats - (s.told['dyingAt'] ?? -99) > 24) { s.told['dyingAt'] = s.beats; this.say({ kind: 'dying', species: top!.id, value: lost / (s.species.length + lost), why: s.shock > 0.1 ? 'shock' : 'air', weight: 1 }); }
    if (s.beats % 6) return;
    let ice = 0, green = 0, land = 0;
    for (let c = 0; c < this.n; c++) {
      if (this.w.state.ice[c]! > 0.45) ice++;
      if (this.sea[c]) continue;
      land++;
      if (s.count[c] && s.mass[c * SLOTS]! > 0.05) green++;
    }
    ice /= this.n;
    const was = s.told['ice'] ?? -1;
    if (was < 0) s.told['ice'] = ice;
    else if (ice > was + 0.13) { s.told['ice'] = ice; this.say({ kind: 'iceUp', value: ice, weight: 0.8 }); }
    else if (ice < was - 0.13) { s.told['ice'] = ice; this.say({ kind: 'iceDown', value: ice, weight: 0.6 }); }
    for (const [lim, key] of [[0.03, 'g3'], [0.35, 'g35'], [0.75, 'g75']] as const) if (green > land * lim && this.once(key)) this.say({ kind: key === 'g3' ? 'landfall' : 'green', species: this.topLand(), value: lim, weight: 0.85 });
  }
  private topLand(): number {
    let best = -1, m = 0;
    for (const sp of this.s.species) if (this.bodies[sp.slot]!.land && sp.total > m) { m = sp.total; best = sp.id; }
    return best;
  }
  private firsts(sp: Species): void {
    const plan = planOf(sp.genome);
    for (const [key, is] of FIRSTS) {
      if (this.s.told['f/' + key] || !is(sp.genome, plan)) continue;
      this.s.told['f/' + key] = this.w.state.tick + 1;
      const cell = this.home(sp);
      this.s.firsts.push({ key, tick: this.w.state.tick, species: sp.id, cell });
      this.say({ kind: 'first', key, species: sp.id, other: sp.parent, cell, why: sp.why, weight: 1 });
    }
  }
  private page(): void {
    const s = this.s;
    let best = 0, land = 0, temp = 0, ice = 0, top = 0;
    for (const sp of s.species) { if (sp.total > 0.5) best = Math.max(best, rank(sp.genome)); if (this.bodies[sp.slot]!.land) land += sp.total; top = Math.max(top, sp.total); }
    for (let c = 0; c < this.n; c++) { temp += this.w.state.temp[c]!; ice += this.w.state.ice[c]!; }
    s.pages.push({ tick: this.w.state.tick, kinds: this.kinds(), weight: s.total, rank: best, oxygen: this.w.state.air.oxygen, temp: temp / this.n, ice: ice / this.n, lost: s.lost, land: land / (s.total || 1), top: top / (s.total || 1) });
    s.lost = 0;
    if (s.pages.length > 800) s.pages = s.pages.filter((_, i) => i % 2 === 0 || i > 600);
  }
  /** Species that really hold a place in the world. */
  kinds(): number {
    return this.s.species.filter((q) => q.total > 0.5).length;
  }
  home(sp: Species): number {
    const { count, ids, mass } = this.s;
    let best = sp.cell, m = -1;
    for (let c = 0; c < this.n; c++) for (let k = 0, at = c * SLOTS; k < count[c]!; k++) if (ids[at + k] === sp.slot && mass[at + k]! > m) { m = mass[at + k]!; best = c; }
    return best;
  }
  /** Keep every ancestor of the living, every first, and everyone who ever mattered. */
  private forget(): void {
    const keep = new Set<number>(), all = new Map([...this.s.gone, ...this.s.species].map((q) => [q.id, q]));
    const save = (id: number): void => { for (let q = all.get(id); q && !keep.has(q.id); q = all.get(q.parent)) keep.add(q.id); };
    for (const sp of this.s.species) save(sp.id);
    for (const f of this.s.firsts) save(f.species);
    for (const id of this.remember) save(id);
    for (const sp of [...this.s.gone].sort((a, b) => b.peak - a.peak).slice(0, 260)) save(sp.id);
    this.s.gone = this.s.gone.filter((q) => keep.has(q.id));
  }
  /** How alive each place is, for the painter, 0..1. */
  glow(): Float32Array {
    const out = new Float32Array(this.n);
    for (let c = 0; c < this.n; c++) { let t = 0; for (let k = 0, at = c * SLOTS; k < this.s.count[c]!; k++) t += this.s.mass[at + k]!; out[c] = t <= 0 ? 0 : Math.max(0, Math.min(1, (Math.log10(t) + 1.6) / 3.2)); }
    return out;
  }
  private readonly roots = new Map<number, number>();
  /** The oldest ancestor with the same kind of body: relatives share its looks. */
  root(sp: Species): number {
    const was = this.roots.get(sp.id);
    if (was !== undefined) return was;
    const up = sp.parent ? this.find(sp.parent) : undefined, r = up && planOf(up.genome) === planOf(sp.genome) ? this.root(up) : sp.id;
    this.roots.set(sp.id, r);
    return r;
  }
  /** What colour life gives every place from far away: that of whoever lives there by light. A number in HUE_CODE. */
  colour(): Uint8Array {
    const out = new Uint8Array(this.n).fill(1), own = new Uint8Array(KINDS);
    for (const sp of this.s.species) own[sp.slot] = Math.max(0, HUE_CODE.findIndex((q) => q.includes(mainHue(sp.genome, sp.id, this.root(sp)))));
    // many kinds share a place: each part of the land and the sea shows one of them, the common ones more often
    for (let c = 0; c < this.n; c++) {
      const at = c * SLOTS, n = this.s.count[c]!, lit = (k: number): boolean => this.bodies[this.s.ids[at + k]!]!.light > 0 && v(this.slots[this.s.ids[at + k]!]!.genome, 'light') >= 2;
      let all = 0;
      for (let k = 0; k < n; k++) if (lit(k)) all += this.s.mass[at + k]!;
      let left = all * hash2(c, 5, 77);
      for (let k = 0; k < n && all > 0; k++) if (lit(k)) { out[c] = own[this.s.ids[at + k]!]!; left -= this.s.mass[at + k]!; if (left <= 0) break; }
    }
    return out;
  }
  line(id: number): Species[] {
    const out: Species[] = [], all = new Map([...this.s.gone, ...this.s.species].map((q) => [q.id, q]));
    for (let q = all.get(id); q; q = all.get(q.parent)) out.push(q);
    return out;
  }
}
void COUNT;
