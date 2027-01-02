import { fours } from './fours';
import { grow, growAll, heavy, type Species } from './species';
/** Megaloceros giganteus. Facts: docs/facts/ice-age.md. Only the stags carry antlers. */
const s = Math.sin, W = Math.PI * 2;
export const MEGA: Species = {
  id: 'mega', name: 'אייל ענק', long: 2.9, high: 3.1, mass: 0.58, tones: 3, place: 'steppe', size: [0.36, 1],
  rig: fours([0, 1.52, 0], [0.75, 1.4, 0], { toes: 0.8, flat: [1.3, -1.4], lieHind: [0.52, 0, 0.14], lieFore: [0.02, 0, 0.03] }),
  gait: { stand: [[-0.10, 0.21], [1.28, 0.20], [-0.10, -0.21], [1.28, -0.20]], walk: [0, 0.25, 0.5, 0.75], run: [0, 0.5, 0.5, 1.0], duty: [0.62, 0.34], stride: [1.9, 4.8], pace: 1.35, fast: 10.6, lift: 0.22, fold: [1.0, 1.2, 1.0, 1.2], loose: 0.2 },
  mouth: 2.55,
  acts: {
    idle: (t) => ({ breath: 0.010 * s(t * 1.7), nod: 0.04 * s(t * 1.7 - 0.5), neck: 0.02 * s(t * 0.8), turn: 0.26 * s(t * 0.45), neckYaw: 0.14 * s(t * 0.45 - 0.5), jaw: 0.03 * Math.max(0, s(t * 5)), tailWave: 0.15 }),
    eat: (t) => { const c = (t / 2.0) % 1, w = c * W; return { pitch: -0.07, chest: -0.20, neck: -1.78 + 0.05 * s(w), nod: 0.78 + 0.06 * s(w), turn: 0.12 * s(t * 0.8), jaw: 0.04 + 0.06 * Math.max(0, s(w * 3)), tailWave: 0.15, breath: 0.01 * s(t * 1.7) }; },
    drink: (t) => ({ y: -0.04, pitch: -0.09, chest: -0.24, neck: -1.90, nod: 0.90 + 0.03 * s(t * 5), jaw: 0.04 + 0.03 * s(t * 7), tailWave: 0.1 }),
    look: (t) => ({ neck: 0.26, nod: -0.02, turn: 0.5 * s(t * 0.9), neckYaw: 0.25 * s(t * 0.9 - 0.4), breath: 0.012 * s(t * 2.2) }),
    sleep: (t) => ({ y: -0.97, chest: 0.02, neck: -0.05, nod: 0.05, neckYaw: 0.2, breath: 0.015 * s(t), jaw: 0.03 * Math.max(0, s(t * 3.6)), tuck: 1, fold: 0.7 }),
    threat: (t) => ({ pitch: -0.02, neck: -0.42, nod: -0.36 + 0.06 * s(t * 2.6), turn: 0.14 * s(t * 1.9), tailUp: -0.8 }),
    strike: (t) => { const u = Math.min(1, t / 0.8), b = Math.max(0, u - 0.35) / 0.65; return { x: 0.3 * s(u * Math.PI), chest: -0.12 * (1 - b), neck: -0.9 + 0.9 * b, nod: -0.5 + 0.5 * b, turn: 0.25 * b }; },
    hurt: (t) => ({ y: -0.05, neck: 0.20, nod: 0.2 + 0.05 * s(t * 9), turn: 0.4, tilt: 0.2, jaw: 0.16 }),
    call: (t) => ({ neck: 0.02, nod: 0.52, jaw: 0.24 + 0.03 * s(t * 11), breath: 0.02 * s(t * 4) }),
    dead: () => ({ y: -1.18, roll: 1.44, limp: 1, neck: -0.3, nod: 0.1, tilt: -1.15, jaw: 0.1, tail: -0.1 }),
  },
  going: (p, e) => { const a = heavy(p, e), r = Math.max(0, e - 1); return { ...a, y: (a.y ?? 0) * 0.5 + 0.06 * r * s(2 * p * W), neck: 0.05 * s(2 * p * W + 0.4) * Math.min(1, e) - 0.06 * r, nod: -0.04 * s(2 * p * W + 0.3) * Math.min(1, e) + 0.05 * r, tailUp: -0.8 * r, roll: (a.roll ?? 0) * 0.5 }; },
  young: (m, j, k) => { grow(m, 25, j('x'), Math.max(0.01, 1 - 1.5 * k)); growAll(m, 4, [5, 25], j('skull'), 1 + 0.14 * k); },
  she: (m, j) => grow(m, 25, j('x'), 0.01),
};
