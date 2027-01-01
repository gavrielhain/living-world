/**
 * The genome. Every trait has levels, a price, and a real effect in biota.ts that depends on the place.
 * A trait may need others first. Values are whole numbers, so every change in every line can be traced.
 */
export interface TraitInfo {
  max: number;
  /** Upkeep per level, as a share of the basic cost of being alive. */
  cost: number;
  /** How often copying mistakes touch it, against 1 for an ordinary trait. */
  odds: number;
  needs?: [string, number][];
}
const t = (max: number, cost: number, odds = 1, ...needs: [string, number][]): TraitInfo => (needs.length ? { max, cost, odds, needs } : { max, cost, odds });

export const TRAITS = {
  // the cell
  size: t(11, 0, 3),
  wall: t(3, 0.05),
  heat: t(8, 0, 1.6),
  range: t(4, 0.05),
  repair: t(3, 0.05),
  haste: t(4, 0.065),
  store: t(3, 0.08),
  spore: t(3, 0.05),
  copy: t(3, 0.03, 0.5),
  sex: t(2, 0.06, 0.5, ['core', 2]),
  press: t(3, 0, 1),
  float: t(2, 0.02, 1),
  // food
  gas: t(5, 0.06),
  soup: t(5, 0.06),
  scav: t(4, 0.05),
  light: t(5, 0.045, 1.2),
  pigment: t(3, 0, 0.8, ['light', 1]),
  hunt: t(5, 0.07, 1),
  graze: t(4, 0.06, 1.1),
  filter: t(4, 0.05, 1, ['stick', 1]),
  oxy: t(3, 0.05, 1),
  // from cells to a body
  core: t(3, 0.03, 0.16),
  stick: t(3, 0.03, 0.5),
  jobs: t(4, 0.03, 1, ['stick', 2], ['core', 2]),
  gut: t(3, 0.05, 1, ['jobs', 2]),
  axis: t(2, 0.02, 1, ['jobs', 2]),
  // held to one place
  root: t(3, 0.03, 0.8, ['stick', 1]),
  stem: t(4, 0.06, 0.8, ['root', 1], ['jobs', 1]),
  leaf: t(3, 0.04, 0.8, ['root', 1], ['jobs', 1], ['light', 1]),
  pipes: t(2, 0.04, 0.5, ['root', 1], ['jobs', 2], ['light', 1]),
  flower: t(2, 0.05, 0.4, ['pipes', 1], ['sex', 1]),
  // movement and support
  tail: t(3, 0.06),
  muscle: t(4, 0.06, 1.3, ['jobs', 2]),
  fins: t(3, 0.04, 0.9, ['axis', 2], ['muscle', 1]),
  spine: t(3, 0.05, 0.8, ['axis', 2], ['muscle', 2]),
  plates: t(4, 0.06, 0.6, ['jobs', 2], ['axis', 2]),
  shell: t(4, 0.07, 0.8, ['jobs', 1]),
  segments: t(3, 0.03, 0.6, ['axis', 2]),
  legs: t(4, 0.045, 1.1, ['muscle', 1], ['axis', 2]),
  lungs: t(3, 0.05, 0.9, ['jobs', 3], ['gut', 1]),
  skin: t(3, 0.05, 0.9, ['stick', 1]),
  wings: t(3, 0.1, 0.5, ['legs', 2], ['lungs', 1], ['muscle', 2]),
  blood: t(2, 0.22, 0.4, ['lungs', 2], ['spine', 1]),
  fur: t(2, 0.04, 0.6, ['skin', 2], ['lungs', 1]),
  eggs: t(2, 0.05, 0.7, ['jobs', 3], ['muscle', 1]),
  jaws: t(4, 0.06, 0.8, ['gut', 1]),
  arms: t(4, 0.06, 0.7, ['jobs', 2], ['gut', 1]),
  hands: t(3, 0.06, 0.5, ['brain', 2], ['muscle', 2]),
  // staying alive
  spikes: t(3, 0.05, 0.8, ['stick', 1]),
  poison: t(3, 0.07, 0.8),
  hide: t(3, 0.04, 0.9),
  burrow: t(2, 0.05, 0.7, ['muscle', 1]),
  glow: t(2, 0.05, 0.5),
  // senses and mind
  smell: t(3, 0.04, 0.9),
  eyes: t(5, 0.035, 0.9),
  ears: t(3, 0.04, 0.6, ['nerves', 1]),
  nerves: t(3, 0.045, 1.2, ['jobs', 2], ['muscle', 1]),
  brain: t(6, 0.085, 0.8, ['nerves', 2]),
  memory: t(3, 0.06, 0.6, ['brain', 1]),
  care: t(3, 0.06, 0.6, ['brain', 1]),
  herd: t(4, 0.03, 0.8, ['nerves', 1]),
  display: t(3, 0.03, 0.7, ['sex', 1], ['nerves', 1]),
  voice: t(3, 0.04, 0.5, ['ears', 1], ['brain', 1]),
  tools: t(3, 0.06, 0.5, ['hands', 1], ['brain', 4], ['memory', 1]),
  speech: t(3, 0.06, 0.2, ['voice', 2], ['brain', 5], ['herd', 2], ['memory', 2]),
  // looks; they cost nothing and drift, but hiding and courting depend on them
  hue: t(11, 0, 1.2),
  tone: t(3, 0, 0.8),
  pattern: t(5, 0, 0.9, ['stick', 1]),
} satisfies Record<string, TraitInfo>;

export type Trait = keyof typeof TRAITS;
export const NAMES = Object.keys(TRAITS) as Trait[];
export const COUNT = NAMES.length;
export const T = Object.fromEntries(NAMES.map((n, i) => [n, i])) as Record<Trait, number>;
export const MAXES = NAMES.map((n) => TRAITS[n].max);
export const COSTS = NAMES.map((n) => TRAITS[n].cost);
const ODDS = NAMES.map((n) => TRAITS[n].odds);
const ODDS_SUM = ODDS.reduce((a, b) => a + b, 0);
const NEEDS: [number, number][][] = NAMES.map((n) => ((TRAITS[n] as TraitInfo).needs ?? []).map(([k, v]) => [T[k as Trait], v]));
export type Genome = number[];
export interface Change { gene: Trait; from: number; to: number }

const make = (o: Partial<Record<Trait, number>>): Genome => NAMES.map((n) => o[n] ?? 0);
/** The first cell: born in hot rock, lives on vent gas, sips the soup, barely swims. */
export const FIRST: Genome = make({ size: 1, wall: 1, heat: 4, range: 1, gas: 3, soup: 2, tail: 1, haste: 1, press: 1, hue: 1, tone: 1 });
export const genomeOf = make;

/** The largest body these genes can hold together and feed. */
export function sizeLimit(g: Genome): number {
  if (g[T.jobs]! < 2) return (g[T.core]! >= 2 ? 3 : 2) + (g[T.stick]! > 1 ? 1 : 0);
  const inner = g[T.gut]! || g[T.pipes]! || g[T.leaf]! ? 1 : 0;
  const hold = g[T.spine]! >= 2 || g[T.stem]! >= 4 ? 4 : g[T.spine]! || g[T.stem]! >= 3 ? 3 : g[T.plates]! || g[T.shell]! || g[T.stem]! >= 2 || g[T.float]! ? 1 : 0;
  return Math.min(11, 6 + inner + hold);
}
export function valid(g: Genome): boolean {
  for (let i = 0; i < COUNT; i++) {
    const v = g[i]!;
    if (!v) continue;
    for (const [k, n] of NEEDS[i]!) if (g[k]! < n) return false;
  }
  // rooted things do not walk, and nobody lives rooted and floating at once
  if (g[T.root]! && (g[T.muscle]! > 1 || g[T.legs]! || g[T.fins]! || g[T.float]!)) return false;
  // digging and walking need a floor under the body
  if (g[T.float]! && (g[T.legs]! || g[T.burrow]!)) return false;
  // a mind needs a head to sit in, and a large one needs a large body that can do something with its thoughts
  const brain = g[T.brain]!;
  if (brain > 2 && (g[T.axis]! < 2 || !g[T.gut]! || g[T.size]! < 6)) return false;
  if (brain > 4 && (g[T.size]! < 7 || !(g[T.spine]! || g[T.arms]! > 1 || g[T.legs]! > 1))) return false;
  return g[T.size]! <= sizeLimit(g);
}
/** Traits that quietly go when what they stood on goes. */
function prune(g: Genome): void {
  for (let again = true; again; ) {
    again = false;
    for (let i = 0; i < COUNT; i++) if (g[i]! && NEEDS[i]!.some(([k, n]) => g[k]! < n)) { g[i] = 0; again = true; }
  }
}
/** One mistake in copying, sometimes two or three. Null when it leads nowhere. */
export function mutate(g: Genome, roll: () => number): { genome: Genome; changes: Change[] } | null {
  const genome = [...g];
  const r = roll();
  const n = r < 0.06 ? 3 : r < 0.3 ? 2 : 1;
  for (let k = 0; k < n; k++) {
    let q = roll() * ODDS_SUM, i = 0;
    while (i < COUNT - 1 && (q -= ODDS[i]!) > 0) i++;
    const to = i === T.hue ? (genome[i]! + (roll() < 0.5 ? 1 : 11)) % 12 : genome[i]! + (roll() < 0.56 ? 1 : -1);
    if (to < 0 || to > MAXES[i]!) continue;
    if (to > genome[i]! && NEEDS[i]!.some(([a, b]) => genome[a]! < b)) continue;
    genome[i] = to;
    // whoever takes root settles on the floor; whoever drifts off lets go
    if (i === T.root && to) genome[T.float] = 0;
    if (i === T.float && to) genome[T.root] = genome[T.legs] = genome[T.burrow] = 0;
    if ((i === T.legs || i === T.burrow) && to) genome[T.float] = 0;
  }
  if (!valid(genome)) prune(genome);
  if (!valid(genome)) return null;
  const changes = diff(g, genome);
  return changes.length ? { genome, changes } : null;
}
export function diff(a: Genome, b: Genome): Change[] {
  const out: Change[] = [];
  for (let i = 0; i < COUNT; i++) if (a[i] !== b[i]) out.push({ gene: NAMES[i]!, from: a[i]!, to: b[i]! });
  return out;
}
/** Body length in metres for each size level. */
export const LENGTH = [1e-6, 3e-6, 1e-5, 6e-5, 4e-4, 3e-3, 0.015, 0.06, 0.25, 1.2, 5, 22];

/** What kind of body the genes build. Drawing, behaviour and words all start here. */
export type Plan = 'cell' | 'film' | 'ball' | 'sponge' | 'polyp' | 'jelly' | 'weed' | 'worm' | 'snail' | 'squid' | 'bug' | 'fish' | 'moss' | 'fern' | 'tree' | 'beast' | 'flyer' | 'folk';
export function planOf(g: Genome): Plan {
  const v = (k: Trait): number => g[T[k]]!;
  if (v('stick') < 1) return 'cell';
  if (v('jobs') < 2) return v('root') || (v('light') && !v('float') && !v('tail')) ? 'film' : 'ball';
  const plant = v('light') >= 2 && v('light') >= v('hunt') && (!v('muscle') || v('root') > 0);
  if (plant) {
    if (v('skin') >= 1 && v('root')) return v('stem') >= 3 && v('pipes') ? 'tree' : v('stem') || v('leaf') > 1 || v('pipes') ? 'fern' : 'moss';
    return v('root') ? 'weed' : 'ball';
  }
  if (v('root')) return v('arms') || v('hunt') ? 'polyp' : 'sponge';
  if (!v('gut') || (v('muscle') < 1 && v('axis') < 2)) return v('float') ? 'jelly' : 'sponge';
  if (v('axis') < 2 && v('lungs') && v('skin') && !v('float')) return v('shell') ? 'snail' : 'worm';
  if (v('axis') < 2) return v('float') ? 'jelly' : 'polyp';
  if (v('wings') >= 2) return v('spine') ? 'flyer' : 'bug';
  if (v('spine') && v('legs') && v('skin') && v('lungs')) return v('speech') ? 'folk' : 'beast'; // in the sea, legs are only odd fins
  if (v('spine')) return 'fish';
  if (v('plates') || v('legs')) return 'bug';
  if (v('arms') >= 2) return 'squid';
  if (v('shell')) return 'snail';
  return v('fins') >= 2 ? 'fish' : 'worm';
}
/** How far from the first cell a body has come. Used to find the most advanced creature alive. */
export function rank(g: Genome): number {
  const v = (k: Trait): number => g[T[k]]!;
  return v('core') * 2 + v('stick') + v('jobs') * 3 + v('gut') * 1.5 + v('axis') * 1.5 + v('root') * 0.5 + v('stem') + v('leaf') + v('pipes') * 2 + v('flower') * 3 + v('muscle') + v('fins') + v('spine') * 2 + v('plates') + v('shell') * 0.8 + v('segments') * 0.5 + v('legs') * 1.5 + v('lungs') * 2 + v('skin') + v('wings') * 3 + v('blood') * 3 + v('fur') + v('eggs') * 2 + v('jaws') + v('arms') + v('hands') * 3 + v('eyes') * 1.5 + v('smell') * 0.5 + v('ears') + v('nerves') * 2 + v('brain') * 4 + v('memory') * 2 + v('care') * 2 + v('herd') + v('display') + v('voice') * 2 + v('tools') * 6 + v('speech') * 9 + v('light') * 0.3 + v('hunt') * 0.4 + v('oxy') * 0.4 + v('sex');
}
