import { fours } from './fours';
import { grow, growAll, heavy, type Species } from './species';
/** Bison priscus. Facts: docs/facts/ice-age.md */
const s = Math.sin, W = Math.PI * 2;
export const BISON: Species = {
  id: 'bison', name: 'ביזון הערבות', long: 2.9, high: 2.0, mass: 0.9, tones: 2, place: 'steppe', size: [0.34, 1],
  rig: fours([0, 1.3, 0], [0.8, 1.2, 0], { toes: 0.7 }),
  gait: { stand: [[-0.05, 0.25], [1.30, 0.25], [-0.05, -0.25], [1.30, -0.25]], walk: [0, 0.25, 0.5, 0.75], run: [0, 0.55, 0.12, 0.67], duty: [0.64, 0.34], stride: [1.6, 4.2], pace: 1.15, fast: 9.2, lift: 0.17, fold: [0.9, 1.1, 0.9, 1.1], loose: 0.2 },
  mouth: 2.35,
  acts: {
    idle: (t) => ({ breath: 0.012 * s(t * 1.6), nod: 0.04 * s(t * 1.6 - 0.6), turn: 0.14 * s(t * 0.47), jaw: 0.03 * Math.max(0, s(t * 4.6)), tailWave: 0.2 }),
    eat: (t) => { const c = (t / 1.9) % 1, w = c * W; return { pitch: -0.05, chest: -0.14, neck: -0.68, nod: 0.24 + 0.06 * s(w), turn: 0.20 * s(t * 0.8), jaw: 0.04 + 0.05 * Math.max(0, s(w * 3)), breath: 0.01 * s(t * 1.6), tailWave: 0.18 }; },
    drink: (t) => ({ pitch: -0.07, chest: -0.17, neck: -0.74, nod: 0.44 + 0.02 * s(t * 5), jaw: 0.04 + 0.03 * s(t * 7), tailWave: 0.1 }),
    look: (t) => ({ neck: 0.20, nod: 0.42, turn: 0.34 * s(t * 0.95), breath: 0.015 * s(t * 2), tailWave: 0.06 }),
    sleep: (t) => ({ y: -0.68, chest: -0.03, neck: -0.05, nod: 0.18, breath: 0.02 * s(t), jaw: 0.03 * Math.max(0, s(t * 3)), tuck: 1, fold: 0.6, tailWave: 0.04 }),
    threat: (t) => ({ pitch: -0.03, chest: -0.05, neck: -0.24, nod: -0.05 + 0.07 * s(t * 2.8), turn: 0.16 * s(t * 2), tailUp: -1.5, tailWave: 0.1 }),
    strike: (t) => { const u = Math.min(1, t / 0.75), b = Math.max(0, u - 0.35) / 0.65; return { x: 0.3 * s(u * Math.PI), neck: -0.40 + 0.8 * b, nod: -0.1 + 0.7 * b, turn: 0.3 * b, tilt: 0.2 * b, tailUp: -1.5 }; },
    hurt: (t) => ({ y: -0.05, neck: 0.20, nod: 0.4 + 0.06 * s(t * 9), turn: 0.35, tilt: 0.2, jaw: 0.16, tailUp: -1 }),
    call: (t) => ({ neck: 0.10, nod: 0.56, jaw: 0.24 + 0.03 * s(t * 13), breath: 0.02 * s(t * 4) }),
    dead: () => ({ y: -0.92, roll: 1.42, limp: 1, neck: -0.08, nod: 0.25, jaw: 0.1, tail: -0.2 }),
  },
  going: (p, e) => { const a = heavy(p, e), r = Math.max(0, e - 1); return { ...a, y: (a.y ?? 0) * 0.6 + 0.03 * r * s(p * W), nod: (a.nod ?? 0) + 0.18 * r, pitch: (a.pitch ?? 0) * 0.5 + 0.07 * r * s(p * W + 0.6), neck: (a.neck ?? 0) - 0.1 * r, tailUp: -1.2 * r }; },
  young: (m, j, k) => { grow(m, 25, j('x'), 1 - 0.8 * k); growAll(m, 4, [5, 25], j('skull'), 1 + 0.10 * k); },
  she: (m, j) => grow(m, 25, j('x'), 0.84),
};
