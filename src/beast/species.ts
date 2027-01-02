import { about, inverse, scale, times, type M, type V } from '../gfx/m34';
import type { PAINTS } from '../gfx/palette';
import type { Step } from './gait';
import type { Rig, Stance } from './rig';
export type Act = 'idle' | 'eat' | 'drink' | 'look' | 'sleep' | 'threat' | 'strike' | 'hurt' | 'call' | 'dead';
export interface Species {
  id: string; name: string; /** metres, tonnes */ long: number; high: number; mass: number; /** which block of colours */ tones: number; /** whose colours: the valley's when nothing is said */ place?: keyof typeof PAINTS; /** size when hatched or small, and grown */ size: [number, number];
  rig: Rig; gait: Step; /** from the hips to what it eats or bites, metres ahead */ mouth: number;
  /** What the body does in an act, after t seconds of it. Anything not named is at rest. */ acts: Record<Act, (t: number) => Partial<Stance>>;
  /** What walking adds: phase in rounds, effort 0..2. */ going?: (phase: number, effort: number) => Partial<Stance>;
  /** Changes of build in the young. k: 1 just hatched, 0 grown. */ young?: (m: M[], j: (n: string) => V, k: number) => void;
  /** What is different in the female. */ she?: (m: M[], j: (n: string) => V) => void;
}
/** Steps in a metre. A place of smaller animals is measured in shorter steps, so that they fill the picture as well and everything that counts in steps fits them. */
export const UNIT: Record<keyof typeof PAINTS, number> = { valley: 1, steppe: 1.54 };
/** A species whose lengths are written in metres, in the steps of its place. */
export function inSteps(s: Species): Species {
  const k = UNIT[s.place ?? 'valley']; if (k === 1) return s; const far = (v: V): V => [v[0] * k, v[1] * k, v[2] * k], st = (o: Partial<Stance>): Partial<Stance> => { const q = { ...o }; for (const n of ['x', 'y', 'z', 'breath'] as const) if (q[n] !== undefined) q[n] = q[n]! * k; return q; }, g = s.gait;
  return { ...s, long: s.long * k, high: s.high * k, mouth: s.mouth * k, rig: { ...s.rig, hips: far(s.rig.hips), chestAt: far(s.rig.chestAt), legs: s.rig.legs.map((l) => ({ ...l, lie: far(l.lie ?? [0.5, 0, 0.1]) })) }, acts: Object.fromEntries(Object.entries(s.acts).map(([a, f]) => [a, (t: number) => st(f(t))])) as Species['acts'], going: (p, e) => st((s.going ?? heavy)(p, e)),
    gait: { ...g, stand: g.stand.map(([a, b]) => [a * k, b * k] as [number, number]), stride: [g.stride[0] * k, g.stride[1] * k], pace: g.pace * k, fast: g.fast * k, lift: g.lift * k, loose: g.loose * k } };
}
const W = Math.PI * 2;
/** Makes a part larger or smaller about a joint. */
export const grow = (m: M[], bone: number, p: V, x: number, y = x, z = x): void => { m[bone] = times(m[bone]!, about(p, scale(x, y, z))); };
/** Makes a part larger about a joint, together with everything that hangs on it. */
export const growAll = (m: M[], root: number, rest: number[], p: V, x: number): void => { const R = m[root]!, A = times(times(R, about(p, scale(x, x, x))), inverse(R)); for (const b of [root, ...rest]) m[b] = times(A, m[b]!); };
/** The sway of a heavy body on four legs. */
export const heavy = (p: number, e: number): Partial<Stance> => { const w = p * W, k = Math.min(1, e), r = Math.max(0, e - 1); return { y: (-0.06 + 0.030 * Math.cos(2 * w + 0.6)) * k + r * 0.07 * Math.sin(2 * w), z: 0.05 * Math.sin(w + 0.5) * k * (1 - r * 0.6), pitch: 0.014 * Math.sin(2 * w) * k + r * 0.04 * Math.sin(2 * w + 1), roll: 0.025 * Math.sin(w + 0.4) * k, sway: 0.03 * Math.cos(w) * k, chest: 0.016 * Math.sin(2 * w + 1.9) * k, nod: 0.05 * Math.sin(2 * w - 0.5) * k - r * 0.10, neck: (-0.03 + 0.03 * Math.sin(2 * w + 0.5)) * k + r * 0.05, turn: -0.035 * Math.cos(w) * k, tailWave: 0.10 * k, tailUp: r * 0.3 }; };
