import { about, rotX, rotZ, times } from '../gfx/m34';
import { grow, type Species } from './species';
/** Tyrannosaurus rex. Facts: docs/facts/tyrannosaurus.md */
const s = Math.sin, c = Math.cos, W = Math.PI * 2;
export const REX: Species = {
  id: 'rex', name: 'טירנוזאורוס רקס', long: 12.3, high: 3.9, mass: 8.5, tones: 1, size: [0.25, 1],
  rig: { bones: 23, hips: [0, 3.05, 0], chestAt: [1.3, 2.9, 0], trunk: 0, chest: 1, neck: [[2, 'n1'], [3, 'n2']], head: [4, 'skull'], jaw: [5, 'jaw'], gape: 0.66, tail: [[6, 't0'], [7, 't1'], [8, 't2'], [9, 't3'], [10, 't4']],
    legs: [true, false].map((left, i) => ({ bones: [15 + i * 4, 16 + i * 4, 17 + i * 4, 18 + i * 4], joints: ['hip', 'knee', 'ankle', 'toe'], left, fore: false, pole: [1, 0.1, 0.16], toes: 0.9, lie: [0.55, 0, 0.25] })),
    extra: (m, q, j) => { for (const [b, k] of [[11, 1], [13, -1]] as const) { const S = j('shoulder'), E = j('elbow'), a: [number, number, number] = [S[0], S[1], S[2] * k], e: [number, number, number] = [E[0], E[1], E[2] * k]; m[b] = times(m[1]!, about(a, times(rotZ(q.arm), rotX(-q.armOut * k)))); m[b + 1] = times(m[b]!, about(e, rotZ(q.grip))); } } },
  gait: { stand: [[0.30, 0.44], [0.30, -0.44]], walk: [0, 0.5], duty: [0.62, 0.44], stride: [3.5, 5.6], pace: 1.45, fast: 7.2, lift: 0.42, fold: [1.25, 1.25], loose: 0.42 },
  mouth: 5.0,
  acts: {
    idle: (t) => ({ breath: 0.022 * s(t * 1.35), neck: 0.02 * s(t * 1.35 - 0.3), nod: 0.03 * s(t * 1.35 - 0.8), turn: 0.16 * s(t * 0.31) + 0.05 * s(t * 0.8), neckYaw: 0.10 * s(t * 0.31 - 0.4), tailWave: 0.07, jaw: 0.02 + 0.015 * s(t * 1.35) }),
    eat: (t) => { const k = (t / 2.2) % 1, tear = Math.max(0, s((k - 0.35) * W)) * (k > 0.35 && k < 0.85 ? 1 : 0); return { y: -0.42, pitch: -0.34 + 0.05 * tear, chest: -0.20, neck: -0.72 + 0.42 * tear, nod: -0.20 + 0.38 * tear, neckYaw: 0.14 * tear, tilt: 0.3 * tear * s(t * 9), jaw: k < 0.3 ? 0.10 + 0.5 * s(k / 0.3 * Math.PI) : 0.08, tailUp: 0.32, tailWave: 0.08 }; },
    drink: (t) => ({ y: -0.50, pitch: -0.38, chest: -0.24, neck: -0.80, nod: -0.16 + 0.05 * s(t * 4), jaw: 0.12 + 0.06 * s(t * 4), tailUp: 0.32, tailWave: 0.05, breath: 0.02 * s(t) }),
    look: (t) => ({ pitch: 0.05, neck: 0.22, nod: -0.02, turn: 0.34 * s(t * 0.8), neckYaw: 0.24 * s(t * 0.8 - 0.3), breath: 0.02 * s(t * 1.6), tailWave: 0.04 }),
    sleep: (t) => ({ y: -2.02, pitch: -0.03, chest: -0.05, neck: -0.62, nod: 0.30, breath: 0.03 * s(t * 0.9), tail: 0.5, tailUp: -0.28, tuck: 1, fold: 0.3, arm: 0.2 }),
    threat: (t) => ({ pitch: -0.10, chest: -0.05, neck: 0.02 + 0.04 * s(t * 2.4), nod: -0.04, jaw: 0.42 + 0.05 * s(t * 13), turn: 0.06 * s(t * 2), tailUp: 0.25, tailWave: 0.14, arm: 0.3 }),
    strike: (t) => { const u = Math.min(1, t / 1.0), open = s(Math.min(1, u * 1.8) * Math.PI / 2), bite = u > 0.48 ? 1 : 0; return { x: 0.55 * open * (1 - 0.5 * bite), y: -0.25 * open, pitch: -0.16 * open, chest: -0.14 * open, neck: bite ? -0.34 : 0.10, nod: bite ? -0.30 : 0.12, tilt: 0.32 * open, jaw: bite ? 0.16 : 0.78 * open, tailUp: 0.35, arm: 0.5 }; },
    hurt: (t) => ({ x: -0.2, y: -0.12, pitch: 0.06, neck: 0.22, nod: 0.18, turn: -0.40, tilt: -0.28, jaw: 0.55 + 0.08 * s(t * 14), tailUp: 0.1, tailWave: 0.25, arm: -0.3 }),
    call: (t) => ({ y: -0.06, pitch: 0.10, chest: 0.05, neck: 0.10, nod: 0.06 + 0.03 * s(t * 20), jaw: 0.62 + 0.05 * s(t * 24), breath: 0.04 * s(t * 4), tailUp: 0.10, arm: 0.2 }),
    dead: () => ({ y: -2.50, roll: 1.45, limp: 1, neck: 0.05, nod: 0.10, jaw: 0.26, tail: -0.15, arm: -0.3, pitch: 0 }),
  },
  going: (p, e) => { const w = p * W, k = Math.min(1, e), r = Math.max(0, e - 1); return { y: (-0.10 + 0.055 * c(2 * w + 1.0)) * k - r * 0.14, z: 0.10 * s(w + 0.5) * k, roll: 0.035 * s(w + 0.4) * k, sway: 0.055 * c(w) * k, pitch: -0.05 * r + 0.012 * s(2 * w) * k, chest: 0.014 * s(2 * w + 1.4) * k, neck: 0.045 * s(2 * w + 0.4) * k - 0.12 * r, nod: -0.045 * s(2 * w + 0.1) * k + 0.12 * r, turn: -0.06 * c(w) * k, tailWave: 0.085 * k, tailUp: 0.16 * r, jaw: 0.10 * r, arm: 0.1 * s(2 * w) * k }; },
  young: (m, j, k) => { grow(m, 4, j('skull'), 1 + 0.18 * k); grow(m, 5, j('skull'), 1 + 0.18 * k); },
};
