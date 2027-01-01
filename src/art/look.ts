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
  const diet = gas >= soup && gas >= scav ? 0 : soup >= scav ? 1 : 2;
  const core: RampName = (['ember', 'ochre', 'mint'] as const)[diet]!;
  let accent: RampName = (['coral', 'haze', 'violet'] as const)[diet]!;
  if (accent === body) accent = 'coral';
  const q = (k: number): number => hash2(id, k, 77) - 0.5;
  return {
    seed: id, size: 0.78 + v('size') * 0.1, elong: clamp(1 + v('shape') * 0.17 + q(1) * 0.05, 1, 1.75), pear: clamp(0.26 + q(2) * 0.36, -0.2, 0.6), wobble: clamp(0.72 - v('wall') * 0.1, 0.1, 1),
    body, core, accent, flagella: v('tails'), flagLen: 1.2 + v('reach') * 0.42, pili: [0, 5, 9, 13, 20][v('hairs')]!, vesicles: 1 + v('haste'), granules: 2 + v('store') * 2, thick: clamp(v('wall') / 5, 0, 1), slime: v('slime') / 4, spore: v('spore') / 3,
  };
}
