import { grow, type Species } from './species';
/** Triceratops prorsus. Facts: docs/facts/triceratops.md */
import { inverse, move, rotZ, scale, times, type M, type V } from '../gfx/m34';
/** The axes of the brow horns, where they leave the skull. */ const j9 = (j: (n: string) => V): M => times(move(j('horn')), rotZ(-0.5));
const W = Math.PI * 2, leg = (left: boolean, fore: boolean, b: number): Species['rig']['legs'][number] => fore ? { bones: [b, b + 1, b + 2, -1], joints: ['shoulder', 'elbow', 'wrist', 'hand'], left, fore, pole: [-1, -0.1, 0.75], lie: [0.15, 0, 0.12] } : { bones: [b, b + 1, b + 2, b + 3], joints: ['hip', 'knee', 'ankle', 'toe'], left, fore, pole: [1, 0.1, 0.22], toes: 0.45, lie: [0.75, 0, 0.25] };
export const TRIKE: Species = {
  id: 'trike', name: 'טריצרטופס', long: 8.3, high: 3.3, mass: 8, tones: 0, size: [0.28, 1],
  rig: { bones: 24, hips: [0, 2.1, 0], chestAt: [1.4, 2.0, 0], trunk: 0, chest: 1, neck: [[2, 'neck']], head: [3, 'skull'], jaw: [4, 'jaw'], extra: (m) => { m[23] = m[3]!; }, tail: [[5, 't0'], [6, 't1'], [7, 't2'], [8, 't3']], legs: [leg(true, false, 15), leg(true, true, 9), leg(false, false, 19), leg(false, true, 12)] },
  gait: { stand: [[0.14, 0.56], [2.34, 0.72], [0.14, -0.56], [2.34, -0.72]], walk: [0, 0.25, 0.5, 0.75], run: [0, 0.45, 0.5, 0.95], duty: [0.68, 0.46], stride: [2.5, 4.6], pace: 1.25, fast: 6.5, lift: 0.22, fold: [0.7, 0.9, 0.7, 0.9], loose: 0.30 },
  mouth: 3.95,
  acts: {
    idle: (t) => ({ breath: 0.018 * Math.sin(t * W / 4.2), nod: 0.03 * Math.sin(t * W / 4.2 - 0.7), neck: 0.015 * Math.sin(t * W / 4.2 - 0.3) + 0.02, turn: 0.10 * Math.sin(t * 0.37) + 0.05 * Math.sin(t * 0.9), tailWave: 0.07, jaw: 0 }),
    eat: (t) => { const c = (t / 2.6) % 1, w = c * W, k = (a: number, b: number): number => Math.max(0, Math.min(1, (c - a) / (b - a))), pull = k(0.05, 0.15) * (1 - k(0.2, 0.34)); return { pitch: -0.035, chest: -0.10, neck: -0.36 + 0.05 * Math.sin(w) + 0.10 * pull, nod: -0.16 + 0.12 * pull, turn: 0.10 * Math.sin(w + 0.6), tilt: 0.10 * pull, jaw: c < 0.08 ? 0.16 : 0.05 + 0.05 * Math.sin(w * 4), breath: 0.015 * Math.sin(t * 1.5), tailWave: 0.06 }; },
    drink: (t) => ({ y: -0.04, pitch: -0.075, chest: -0.14, neck: -0.50, nod: -0.10 + 0.03 * Math.sin(t * 5), jaw: 0.06 + 0.04 * Math.sin(t * 7.8), breath: 0.015 * Math.sin(t * 1.5), tailWave: 0.05 }),
    look: (t) => ({ neck: 0.20, nod: 0.16, turn: 0.28 * Math.sin(t * 0.9), breath: 0.02 * Math.sin(t * 2), tailWave: 0.03 }),
    sleep: (t) => ({ y: -0.78, pitch: -0.02, chest: -0.06, neck: -0.22, nod: -0.02, breath: 0.03 * Math.sin(t * 1.1), tail: 0.5, tailUp: -0.25, tuck: 1, fold: 0.5 }),
    threat: (t) => ({ pitch: -0.05, chest: -0.10, neck: -0.16, nod: -0.34 + 0.06 * Math.sin(t * 3), turn: 0.16 * Math.sin(t * 2.2), tilt: 0.1 * Math.sin(t * 2.2), jaw: 0.10, tailUp: 0.25, tailWave: 0.16 }),
    strike: (t) => { const u = Math.min(1, t / 0.9), a = Math.sin(Math.min(1, u * 2) * Math.PI / 2), b = Math.max(0, u - 0.4) / 0.6; return { x: 0.35 * a * (1 - b), pitch: -0.06 * (1 - b), chest: -0.16 + 0.34 * b, neck: -0.30 + 0.62 * b, nod: -0.34 + 0.70 * b, turn: 0.2 * b, jaw: 0.12, tailUp: 0.3 }; },
    hurt: (t) => ({ y: -0.10, roll: 0.05, chest: 0.05, neck: 0.16 + 0.1 * Math.sin(t * 9), nod: 0.22, turn: 0.35, tilt: 0.2, jaw: 0.28, tailUp: 0.3, tailWave: 0.2 }),
    call: (t) => ({ chest: 0.06, neck: 0.24, nod: 0.22, jaw: 0.24 + 0.04 * Math.sin(t * 16), breath: 0.03 * Math.sin(t * 3), tailUp: 0.1 }),
    dead: () => ({ y: -1.22, roll: 1.42, limp: 1, neck: -0.10, nod: -0.06, turn: -0.10, tilt: 0.0, jaw: 0.14, tail: -0.2, tailUp: 0 }),
  },
  young: (m, j, k) => { for (const b of [3, 4]) grow(m, b, j('skull'), 1 + 0.26 * k); m[23] = times(m[3]!, times(j9(j), times(scale(1 - 0.62 * k, 1 - 0.62 * k, 1), inverse(j9(j))))); },
};
