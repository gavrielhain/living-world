import type { RampName } from '../palette';
import { hash2 } from '../../sim/rng';
import { T, planOf, type Genome, type Trait } from '../../sim/traits';

/** Body, underside, accent. Shadows and lights shift hue inside each ramp. */
export const HUES: [RampName, RampName, RampName][] = [
  ['coral', 'ochre', 'violet'], ['ember', 'ochre', 'coral'], ['haze', 'ochre', 'ember'], ['ochre', 'haze', 'ember'],
  ['leaf', 'ochre', 'coral'], ['lagoon', 'leaf', 'ochre'], ['mint', 'ice', 'coral'], ['abyss', 'ice', 'ember'],
  ['ice', 'haze', 'violet'], ['violet', 'ice', 'coral'], ['basalt', 'haze', 'ember'], ['stone', 'haze', 'mint'],
];
const PIGMENT: RampName[] = ['ochre', 'leaf', 'coral', 'haze'];
/** Steady random numbers of a species: relatives (same root) share most of them. */
export const steady = (id: number, root: number) => (k: number): number => (k < 20 ? hash2(root, k, 911) * 0.8 + hash2(id, k, 912) * 0.2 : hash2(id, k, 911));
/** Colour of whoever lives by light: its pigment first, its own hue second. */
export function leafHue(g: Genome, r: (k: number) => number): RampName {
  const p = g[T.pigment]!;
  return r(21) < 0.62 ? PIGMENT[p]! : p === 1 ? (['mint', 'lagoon', 'leaf'] as RampName[])[Math.floor(r(22) * 3)]! : HUES[g[T.hue]! % 12]![0];
}
/** The colour an eye would call this creature. The name of a species uses the same rule as its drawing. */
export function mainHue(g: Genome, id: number, root = id): RampName {
  const v = (k: Trait): number => g[T[k]]!, plan = planOf(g), own = HUES[v('hue') % 12]![0];
  if (plan === 'cell') return v('light') >= 2 ? (['leaf', 'mint', 'ochre', 'coral'] as const)[v('pigment')]! : own;
  if (plan === 'weed' || plan === 'moss' || plan === 'fern' || plan === 'tree' || (plan === 'film' && v('light')) || (plan === 'ball' && v('light') >= 2)) return leafHue(g, steady(id, root));
  return own;
}
