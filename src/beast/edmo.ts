import { grow, heavy, type Species } from './species';
/** Edmontosaurus annectens. Facts: docs/facts/edmontosaurus.md */
const s = Math.sin, W = Math.PI * 2;
export const EDMO: Species = {
  id: 'edmo', name: 'אדמונטוזאורוס', long: 11, high: 3.1, mass: 5.6, tones: 2, size: [0.25, 1],
  rig: { bones: 25, hips: [0, 2.4, 0], chestAt: [1.4, 2.2, 0], trunk: 0, chest: 1, neck: [[2, 'n1'], [3, 'n2']], head: [4, 'skull'], jaw: [5, 'jaw'], gape: 0.09, tail: [[6, 't0'], [7, 't1'], [8, 't2'], [9, 't3'], [10, 't4']],
    legs: [{ bones: [17, 18, 19, 20], joints: ['hip', 'knee', 'ankle', 'toe'], left: true, fore: false, pole: [1, 0.1, 0.16], toes: 0.7, lie: [0.7, 0, 0.2] }, { bones: [11, 12, 13, -1], joints: ['shoulder', 'elbow', 'wrist', 'hand'], left: true, fore: true, pole: [-1, -0.1, 0.35], lie: [0.35, 0, 0.1] }, { bones: [21, 22, 23, 24], joints: ['hip', 'knee', 'ankle', 'toe'], left: false, fore: false, pole: [1, 0.1, 0.16], toes: 0.7, lie: [0.7, 0, 0.2] }, { bones: [14, 15, 16, -1], joints: ['shoulder', 'elbow', 'wrist', 'hand'], left: false, fore: true, pole: [-1, -0.1, 0.35], lie: [0.35, 0, 0.1] }] },
  gait: { stand: [[0.10, 0.44], [2.50, 0.47], [0.10, -0.44], [2.50, -0.47]], walk: [0, 0.25, 0.5, 0.75], run: [0, 0.40, 0.5, 0.90], duty: [0.66, 0.44], stride: [2.7, 5.4], pace: 1.3, fast: 9.0, lift: 0.28, fold: [1.0, 0.9, 1.0, 0.9], loose: 0.32 },
  mouth: 4.55,
  acts: {
    idle: (t) => ({ breath: 0.018 * s(t * 1.5), neck: 0.03 * s(t * 1.5 - 0.3), nod: 0.03 * s(t * 1.5 - 0.8), turn: 0.18 * s(t * 0.33), neckYaw: 0.14 * s(t * 0.33 - 0.5), tailWave: 0.06, jaw: 0.03 * Math.max(0, s(t * 5)) }),
    eat: (t) => { const c = (t / 2.3) % 1, w = c * W, pull = Math.max(0, s((c - 0.1) * W)) * (c > 0.1 && c < 0.6 ? 1 : 0); return { pitch: -0.05, chest: -0.12, neck: -1.02 + 0.14 * pull, nod: 0.28 + 0.14 * pull, neckYaw: 0.14 * s(t * 0.5), tilt: 0.12 * pull, jaw: 0.05 + 0.07 * Math.max(0, s(w * 4)), tailWave: 0.06, breath: 0.015 * s(t * 1.5) }; },
    drink: (t) => ({ y: -0.05, pitch: -0.07, chest: -0.15, neck: -1.10, nod: 0.26 + 0.03 * s(t * 5), jaw: 0.07 + 0.04 * s(t * 7), tailWave: 0.05 }),
    look: (t) => ({ pitch: 0.05, chest: 0.05, neck: 0.34, nod: -0.04, turn: 0.34 * s(t * 1.0), neckYaw: 0.28 * s(t * 1.0 - 0.3), breath: 0.02 * s(t * 2.2), tailWave: 0.03 }),
    sleep: (t) => ({ y: -1.12, pitch: -0.02, chest: -0.05, neck: -0.72, nod: 0.36, neckYaw: 0.3, breath: 0.03 * s(t * 1.0), tail: 0.5, tailUp: -0.22, tuck: 1, fold: 0.4 }),
    threat: (t) => ({ neck: 0.16, nod: -0.12, jaw: 0.24, turn: 0.2 * s(t * 2), tailWave: 0.32, tailUp: 0.25 }),
    strike: (t) => { const u = Math.min(1, t / 0.9); return { sway: 0.28 * s(u * Math.PI), tail: 1.1 * s(u * W * 0.9), tailUp: 0.35, neck: 0.1, jaw: 0.2, turn: -0.3 }; },
    hurt: (t) => ({ y: -0.10, pitch: 0.04, neck: 0.30, nod: 0.20, turn: 0.45, tilt: 0.25, jaw: 0.34 + 0.04 * s(t * 12), tailWave: 0.3, tailUp: 0.25 }),
    call: (t) => ({ pitch: 0.03, neck: 0.24, nod: 0.24, jaw: 0.30 + 0.04 * s(t * 15), breath: 0.03 * s(t * 3) }),
    dead: () => ({ y: -1.85, roll: 1.45, limp: 1, neck: -0.25, nod: 0.05, jaw: 0.16, tail: -0.15 }),
  },
  going: (p, e) => { const a = heavy(p, e), r = Math.max(0, e - 1); return { ...a, neck: (a.neck ?? 0) * 1.4 + 0.05 * s(p * W * 2) * Math.min(1, e) - 0.18 * r, nod: (a.nod ?? 0) * 0.8 + 0.20 * r, tailUp: 0.3 * r }; },
  young: (m, j, k) => { grow(m, 4, j('skull'), 1 + 0.30 * k); grow(m, 5, j('skull'), 1 + 0.30 * k); },
};
