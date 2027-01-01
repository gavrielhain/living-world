import { COSTS, COUNT, T, planOf, type Genome, type Plan, type Trait } from './traits';

/**
 * From genes to what a body can do. Everything the planet needs to know about a
 * species is worked out once here, and then used in every place it lives in.
 */
export const HEAT = 9;
export const heatOf = (level: number): number => 1 + level * HEAT;
const TBL = 130;
/** Temperature (-20..110 by whole degrees) to a place in the tables. */
export const tempAt = (t: number): number => (t < -20 ? 0 : t > 109 ? TBL - 1 : (t + 20) | 0);

export interface Body {
  plan: Plan;
  size: number;
  bulk: number; // what it takes to swallow it: staying together helps
  land: boolean; // made for life out of the water
  both: boolean; // one foot in each world: lungs and a thin skin
  thin: boolean; // a first skin: still at home where the tide comes and goes
  wet: number; // what a thick skin and wet fur cost in the sea
  bare: number; // what low tide does to it, 0..1
  lungs: number;
  mind: number; // what a brain costs where it is cold
  plant: boolean; // lives mainly by light
  fixed: boolean;
  temp: Float32Array;
  press: number;
  float: number;
  // uptake per unit of living weight
  gas: number; soup: number; dead: number; light: number; tall: number; split: number; band: number;
  eat: number; // how well hunted food is used
  cost: number;
  uv: number; cold: number; dry: number; wash: number; lean: number; gasp: number;
  airNeed: number; airUse: number; airHate: number;
  sick: number; drift: number; shock: number;
  // hunting and being hunted
  hunt: number; graze: number; filter: number; reach: number; speed: number; sense: number; eyed: number; sit: number; bite: number;
  hide: number; armour: number; toxin: number; flee: number; drifts: boolean;
}

export function bodyOf(g: Genome): Body {
  const v = (k: Trait): number => g[T[k]]!;
  const size = v('size'), jobs = v('jobs');
  const plan = planOf(g);
  const fixed = v('root') > 0 || plan === 'sponge';
  // out of the water a body needs something to hold on with, or something to breathe and crawl with; a jelly is only a puddle there
  const land = v('skin') >= 1 && (v('root') > 0 || ((!v('float') || size < 4 || (v('lungs') > 0 && v('axis') > 1 && v('muscle') > 0)) && (v('lungs') > 0 || v('legs') > 0 || (size < 5 && (jobs < 2 || (v('axis') > 1 && v('muscle') > 0))))));
  const both = land && v('lungs') > 0 && v('skin') === 1 && !v('root') && v('muscle') > 0, small = size < 5;
  // a small body burns fast; a large one burns slowly but feeds through a small surface
  const slow = Math.pow(0.91, size);
  const surface = Math.pow(0.805 + 0.035 * jobs + (v('leaf') + v('pipes')) * 0.005, size);
  let extra = 0;
  for (let i = 0; i < COUNT; i++) extra += COSTS[i]! * g[i]!;
  // different jobs need enough hands to fill them
  if (size < 5) extra += jobs * 0.02 * (5 - size);
  if (size > 4 && v('gut') && !v('root')) extra += v('light') * 0.1; // a belly and a leaf ask for two different bodies
  // doing everything is dearer than doing one thing well
  const ways = [v('gas') / 5, v('soup') / 5, v('light') / 5, v('hunt') / 5, v('graze') / 4, v('filter') / 4, v('scav') / 4];
  const sum = ways.reduce((a, b) => a + b, 0), most = Math.max(...ways);
  const focus = sum > 0 ? Math.pow(most / sum, 0.76) : 1;
  const cost = 0.19 * slow * (1 + extra + 0.03 * extra * extra);
  const width = 8 + 4 * v('range') + 5 * v('blood') + 3 * v('fur');
  const best = heatOf(v('heat'));
  const temp = new Float32Array(TBL);
  for (let i = 0; i < TBL; i++) { const d = i - 20 - best, w = d < 0 ? width + 5 * v('blood') + 4 * v('fur') : width; temp[i] = Math.exp(-(d / w) * (d / w)); }
  const quick = 0.85 + 0.09 * v('haste');
  const pow = (x: number): number => Math.pow(x, 0.85);
  const up = quick * surface * (1 - 0.05 * v('wall') - 0.06 * v('shell') - 0.03 * v('plates'));
  // drinking through the skin suits the small; a leaf suits whoever stands still; a busy animal shades itself
  const skinny = Math.pow(0.76 + 0.016 * jobs, size);
  const sit = (v('root') ? 1 : size < 5 ? 1 : v('float') ? 0.75 : 0.55) / (1 + 0.45 * v('muscle') + 0.9 * v('gut') + 0.25 * v('shell') + 0.25 * v('plates') + 0.15 * v('hunt'));
  const inner = (1 + 0.08 * v('store') + 0.1 * v('core') + 0.07 * jobs) * focus;
  const gut = 1 + 0.2 * v('gut');
  const supports = v('spine') * 0.35 + v('segments') * 0.15;
  // a beating tail drives the small, muscles the large, and in between both pull their weight
  const whip = v('tail') * (small ? 0.55 : size === 5 ? 0.42 : size === 6 ? 0.28 : 0.1), pull = v('muscle') * (0.28 + 0.12 * v('axis')); // a front and a back make every stroke count
  const swim = whip + pull + v('fins') * 0.5 + (small ? v('arms') * 0.1 : 0);
  const walk = (small ? v('tail') * 0.3 : 0) + v('muscle') * 0.35 + v('legs') * 0.45;
  let speed = (land ? walk : Math.max(swim, walk * 0.8)) + supports + v('wings') * 0.9 + v('blood') * 0.5 - v('shell') * 0.45 - v('plates') * 0.12 - v('store') * 0.06;
  if (fixed) speed = 0;
  const eye = v('eyes') * 0.5, other = v('smell') * 0.35 + v('ears') * 0.3;
  const mind = v('nerves') * 0.25 + v('brain') * 0.42 + v('memory') * 0.3 + v('tools') * 0.5 + v('speech') * 0.45;
  const sense = (eye + other) * (small ? 1 : 0.72 + 0.16 * v('axis')) + mind; // senses work best on a head
  const plant = v('light') >= 2 && v('light') / 5 >= Math.max(v('hunt') / 5, v('graze') / 4);
  const drifts = !fixed && v('float') > 0 && speed < 1.2;
  const active = small ? 0 : Math.min(1.4, speed * 0.35 + v('blood') * 0.3);
  return {
    plan, size, bulk: size + v('stick') * 0.3, land, both, thin: v('skin') === 1, wet: size > 4 && !land ? 1 - 0.06 * Math.max(0, v('skin') - 1) - 0.05 * v('fur') : 1, bare: Math.max(0, 1 - 0.55 * v('skin') - 0.25 * v('lungs') - 0.2 * v('shell') - 0.25 * v('burrow') - 0.15 * v('spore')), lungs: v('lungs'), mind: (v('brain') + v('speech')) * 0.0075 * (1 - 0.5 * v('blood')), plant, fixed, temp, press: v('press'), float: v('float'),
    gas: quick * skinny * inner * pow(v('gas') / 5) * 1.1,
    soup: quick * skinny * inner * pow(v('soup') / 5),
    dead: (v('gut') ? up * (0.55 + 0.25 * Math.min(2, Math.max(0, speed))) : quick * skinny) * inner * pow(v('scav') / 4) * (1 + v('smell') * 0.08) * (size > 4 && v('float') ? (v('float') > 1 ? 0.45 : 0.75) : 1), // what dies sinks
    light: (fixed || size > 4 ? up : quick * Math.pow(0.84 + 0.016 * jobs, size)) * sit * inner * Math.pow(v('light') / 5, 0.7) * (1 + 0.13 * v('leaf')) * 1.3,
    tall: Math.pow(1 + (fixed ? v('stem') * 0.6 + v('leaf') * 0.15 + size * 0.16 : 0), 2),
    split: v('light') >= 3 ? 1 : 0, band: v('pigment'),
    eat: (0.75 + 0.07 * v('haste')) * inner * gut * slow,
    cost,
    uv: 0.5 * (1 - 0.17 * v('repair')) * (1 - 0.08 * v('wall')) * (1 - 0.14 * v('skin')) * (1 - 0.05 * size),
    cold: 0.2 * (1 - 0.2 * v('spore')) * (1 - 0.16 * v('store')) * (1 - 0.3 * v('blood')) * (1 - 0.18 * v('fur')),
    dry: 0.55 * (1 - 0.24 * v('skin')) * (1 - 0.08 * v('spore')) * (1 - 0.14 * v('pipes')) * (1 - (v('root') > 1 ? 0.12 : 0)) + (land && size > 4 && !v('eggs') && !v('spore') ? 0.1 : 0),
    wash: fixed ? 0.1 / (1 + v('root')) : 0.08 * (1 - 0.05 * size) / (1 + 0.5 * speed + 0.35 * v('stick')),
    lean: 0.1 * (1 + 0.16 * v('haste')) * (1 - 0.2 * v('store')) * (1 - 0.04 * size) * (1 - 0.15 * v('blood')) * (1 - 0.1 * v('memory')),
    gasp: size < 5 ? 0 : plant ? 0 : Math.max(0, 0.34 - 0.14 * v('lungs')),
    airNeed: plant ? 0 : Math.max(0, (size - 4) * 0.006 + active * 0.02 + v('brain') * 0.004 - v('gut') * 0.002),
    airUse: v('oxy') / 3, airHate: Math.max(0, 1 - v('oxy') * 0.6),
    sick: 1 - 0.22 * v('sex') - 0.06 * v('range'), drift: fixed ? 0.5 + v('spore') * 0.5 + v('flower') * 0.3 : 0.6 + speed * 0.35 + v('spore') * 0.3 + v('wings'),
    shock: 0.35 + size * 0.06 - v('spore') * 0.08 - v('burrow') * 0.1 - v('store') * 0.05 - v('tools') * 0.08,
    hunt: pow(v('hunt') / 5), graze: pow(v('graze') / 4), filter: pow(v('filter') / 4) * (1 + v('arms') * 0.1),
    reach: v('jaws') * 0.45 + v('herd') * (v('brain') ? 0.28 : 0.1) + v('tools') * 0.9 + v('arms') * 0.25 + v('poison') * 0.15 + (v('stick') ? 0.2 : 0),
    speed, sense, eyed: sense > 0 ? eye / (sense + 0.4) : 0, sit: v('arms') * 0.45 + v('poison') * 0.2 + v('hide') * 0.25 + v('glow') * 0.15,
    bite: v('hunt') * 0.3 + v('jaws') * 0.75 + v('poison') * 0.3 + v('tools') * 0.9 + v('hands') * 0.2,
    hide: v('hide') * 0.55 + v('burrow') * 0.6,
    armour: v('wall') * (small ? 0.5 : 0.1) + v('shell') * 0.85 + v('plates') * 0.55 + v('spikes') * 0.65 + (v('stem') >= 3 ? 0.9 : 0),
    toxin: v('poison') * 0.55,
    flee: speed + sense * 0.55 + v('herd') * 0.4 + v('voice') * 0.2 + v('care') * 0.3,
    drifts,
  };
}

const sig = (x: number): number => 1 / (1 + Math.exp(-x));
/** How well one body eats another, 0..1. Size, speed, senses, weapons and defences all count. */
export function catches(a: Body, b: Body): number {
  if (a.hunt + a.graze + a.filter <= 0) return 0;
  const gap = a.size - b.bulk;
  const medium = a.land === b.land ? 1 : a.both || b.both ? 0.75 : 0.22;
  let e = 0, sieve = 0;
  // whoever pumps the sea through itself is fed from every depth
  if (a.filter && !b.fixed && b.size < 5 && gap >= 2 && !a.land && !b.land) sieve = 1.5 * a.filter * (b.float ? 1 : 0.45) * (1 - Math.min(0.5, b.speed * 0.18)) * sig(1.4 - b.toxin) * (gap > 7 ? 0.4 : 1) * (a.size < 4 ? 0.7 : 1) * (Math.abs(a.float - b.float) > 1 ? 0.75 : 1);
  if (a.graze && b.plant && gap > -6) e += 1.15 * a.graze * (a.fixed ? 0.12 : a.land && a.size > 4 ? 0.28 + Math.min(0.8, a.speed * 0.26) : 0.45 + Math.min(0.55, a.speed * 0.4)) * sig(1.3 + a.bite * 0.5 - b.armour * 0.75 - b.toxin) * (b.fixed ? 1 : b.drifts ? 0.55 : 0.3) * (1 - Math.min(0.6, b.hide * 0.1));
  if (a.hunt && !(b.plant && b.size > 4)) {
    const big = sig((gap + a.reach - 0.75) * 2.6) * (gap > 3.6 + a.reach * 0.3 ? Math.exp(-(gap - 3.6 - a.reach * 0.3) * 0.8) : 1);
    if (big > 0.02) {
      const chase = Math.max(a.speed + a.sense - b.flee - b.hide, b.fixed ? 1.2 - b.hide * 0.5 : a.sit + a.sense * 0.4 - b.hide * 0.7 - b.flee * 0.55);
      // a large body must go and find its food; whoever drifts waits for it
      const seek = a.speed * 0.5 + a.sense * 0.22 + a.sit * 0.2, find = a.size < 4 ? 1 : 0.34 + (1.35 * seek) / (seek + 1.3);
      e += 1.7 * find * a.hunt * big * sig(chase * 1.05 + 0.3) * sig(a.bite - b.armour - b.toxin * 0.8 + 1.1);
    }
  }
  // a strong swimmer dives and rises as it likes; the rest eat what passes at their own depth
  const layer = Math.abs(a.float - b.float), free = a.size > 4 && a.speed > 1.1;
  // in the sea food drifts past the small; on dry land nothing does
  return sieve + e * medium * (a.land && !a.thin && (a.size < 5 || a.fixed) ? (a.fixed ? 0.3 : 0.55) : 1) * (!layer || a.land ? 1 : layer > 1 ? (free ? 0.86 : 0.45) : free ? 0.95 : 0.8);
}
