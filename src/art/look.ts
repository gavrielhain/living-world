import { clamp } from './bitmap';
import type { CellGenome } from './cell';
import type { RampName } from './palette';
import { G, type Genome } from '../sim/genes';
import { hash2 } from '../sim/rng';

/** Genes to body. Every visible trait is a real gene, so relatives look like relatives. */
const BY_HEAT: RampName[] = ['ice', 'ice', 'violet', 'abyss', 'lagoon', 'leaf', 'mint', 'haze', 'haze'];
export function lookOf(g: Genome, id = 1): CellGenome {
  const v = (k: keyof typeof G): number => g[G[k]]!;
  const gas = v('gas'), soup = v('soup'), scav = v('scav');
  const body = BY_HEAT[v('heat')]!;
  // the food shows inside: fire for vent gas, violet for eaters of the dead, gold for drinkers of the soup
  const tilt = scav - gas;
  let [core, accent]: [RampName, RampName] = soup >= 3 && soup >= gas - 1 ? ['leaf', 'ochre'] : tilt >= 2 ? ['ice', 'violet'] : tilt === 1 ? ['coral', 'violet'] : tilt <= -2 ? ['ember', 'coral'] : soup >= 2 ? ['ochre', 'ember'] : ['ember', 'coral'];
  if (accent === body) accent = 'coral';
  if (core === body) core = 'ochre';
  const q = (k: number): number => hash2(id, k, 77) - 0.5;
  return {
    seed: id, size: 0.72 + v('size') * 0.115, elong: clamp(1 + v('shape') * 0.17 + q(1) * 0.05, 1, 1.75), pear: clamp(0.26 + q(2) * 0.36, -0.2, 0.6), wobble: clamp(0.72 - v('wall') * 0.1, 0.1, 1),
    body, core, accent, flagella: v('tails'), flagLen: 1.2 + v('reach') * 0.42, pili: [0, 5, 9, 13, 20][v('hairs')]!, vesicles: 1 + v('haste'), granules: 2 + v('store') * 2, thick: clamp(v('wall') / 5, 0, 1), slime: v('slime') / 4, spore: v('spore') / 3,
  };
}
