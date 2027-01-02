import type { V } from '../gfx/m34';
import type { Leg, Rig } from './rig';
/** The skeleton that the furry four-footed beasts share (tools/sculpt/fur.h, quad). */
export const BONE = { trunk: 0, chest: 1, n1: 2, n2: 3, head: 4, jaw: 5, t1: 6, horns: 25, count: 26 };
export function fours(hips: V, chestAt: V, o: { hind?: V; fore?: V; lieHind?: V; lieFore?: V; toes?: number; sprawl?: number; flat?: [number, number] } = {}): Rig {
  const leg = (left: boolean, fore: boolean, b: number): Leg => (fore ? { bones: [b, b + 1, b + 2, b + 3], joints: ['shoulder', 'elbow', 'wrist', 'hand'], left, fore, flat: o.flat?.[1] ?? -1.4, sprawl: o.sprawl ?? 0.35, pole: o.fore ?? [-1, -0.1, 0.25], toes: o.toes ?? 0.5, lie: o.lieFore ?? [0, 0, 0.03] } : { bones: [b, b + 1, b + 2, b + 3], joints: ['hip', 'knee', 'ankle', 'toe'], left, fore, flat: o.flat?.[0] ?? 1.1, sprawl: o.sprawl ?? 0.35, pole: o.hind ?? [1, 0.1, 0.16], toes: o.toes ?? 0.5, lie: o.lieHind ?? [0.70, 0, 0.08] });
  return { bones: 26, hips, chestAt, trunk: 0, chest: 1, neck: [[2, 'n1'], [3, 'n2']], head: [4, 'skull'], jaw: [5, 'jaw'], tail: [[6, 't0'], [7, 't1'], [8, 't2']], legs: [leg(true, false, 17), leg(true, true, 9), leg(false, false, 21), leg(false, true, 13)], extra: (m) => { m[25] = m[4]!; } };
}
