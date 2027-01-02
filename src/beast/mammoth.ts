import { about, rotY, rotZ, times } from '../gfx/m34';
import { grow, growAll, heavy, type Species } from './species';
/** Mammuthus primigenius. Facts: docs/facts/ice-age.md. Here arm is how far the trunk reaches forward and up, grip how much it curls. */
const s = Math.sin, W = Math.PI * 2;
export const MAMMOTH: Species = {
  id: 'mammoth', name: 'ממותה צמרית', long: 5.6, high: 3.6, mass: 6, tones: 0, place: 'steppe', size: [0.30, 1],
  rig: { bones: 27, hips: [0, 1.95, 0], chestAt: [1.0, 2.0, 0], trunk: 0, chest: 1, neck: [[2, 'neck']], head: [3, 'skull'], jaw: [4, 'jaw'], tail: [[5, 't0'], [6, 't1']],
    legs: [{ bones: [13, 14, 15, 16], joints: ['hip', 'knee', 'ankle', 'toe'], left: true, fore: false, pole: [1, 0.1, 0.1], toes: 0.3, lie: [0.5, 0, 0.2] }, { bones: [7, 8, 9, -1], joints: ['shoulder', 'elbow', 'wrist', 'hand'], left: true, fore: true, pole: [-1, -0.1, 0.1], lie: [0.35, 0, 0.12] }, { bones: [17, 18, 19, 20], joints: ['hip', 'knee', 'ankle', 'toe'], left: false, fore: false, pole: [1, 0.1, 0.1], toes: 0.3, lie: [0.5, 0, 0.2] }, { bones: [10, 11, 12, -1], joints: ['shoulder', 'elbow', 'wrist', 'hand'], left: false, fore: true, pole: [-1, -0.1, 0.1], lie: [0.35, 0, 0.12] }],
    extra: (m, q, j) => { m[26] = m[3]!; let K = m[3]!; const back = -(q.neck + q.nod + q.pitch + q.chest) * 0.9; for (let i = 0; i < 5; i++) { const swing = 0.05 * s(q.wave * 0.9 - i * 0.7); K = times(K, about(j('nose' + i), times(rotY(swing * 0.8 + q.armOut / 5), rotZ((i === 0 ? back : 0) + q.arm * [0.5, 0.35, 0.2, 0.05, 0][i]! + q.grip * [0, -0.15, -0.35, -0.65, -0.85][i]! + swing)))); m[21 + i] = K; } } },
  gait: { stand: [[0.06, 0.43], [1.60, 0.46], [0.06, -0.43], [1.60, -0.46]], walk: [0, 0.25, 0.5, 0.75], run: [0, 0.27, 0.5, 0.77], duty: [0.70, 0.52], stride: [1.9, 3.3], pace: 1.2, fast: 5.6, lift: 0.16, fold: [0.6, 0.7, 0.6, 0.7], loose: 0.24 },
  mouth: 3.1,
  acts: {
    idle: (t) => ({ breath: 0.015 * s(t * 1.3), nod: 0.03 * s(t * 1.3 - 0.6), neck: 0.02 * s(t * 0.7), turn: 0.10 * s(t * 0.41), tailWave: 0.12, arm: 0.05 * s(t * 0.6), grip: 0.25 + 0.2 * s(t * 0.5), sway: 0.02 * s(t * 0.7) }),
    eat: (t) => { const c = (t / 5.2) % 1, up = c > 0.45 && c < 0.9 ? s(((c - 0.45) / 0.45) * Math.PI) ** 0.7 : 0; return { neck: -0.10 - 0.06 * (1 - up), nod: -0.10 * (1 - up) + 0.05 * up, arm: 0.10 - 0.9 * up, armOut: 0.5 * s(t * 0.4) * (1 - up), grip: 0.35 + 0.25 * s(t * 2.1) * (1 - up) + 1.15 * up, jaw: c > 0.7 || c < 0.3 ? 0.06 + 0.06 * s(t * 5) : 0, tailWave: 0.1, breath: 0.012 * s(t * 1.3) }; },
    drink: (t) => { const c = (t / 5) % 1, up = c > 0.5 ? s((c - 0.5) * W) : 0; return { neck: -0.16, nod: -0.16 + 0.3 * up, arm: 0.05 - 0.8 * up, grip: 0.1 + 1.7 * up, jaw: 0.22 * up, tailWave: 0.1 }; },
    look: (t) => ({ neck: 0.16, nod: 0.10, turn: 0.26 * s(t * 0.8), arm: 0.9 + 0.1 * s(t * 1.7), grip: -0.5 + 0.2 * s(t * 1.7), tailWave: 0.06, breath: 0.015 * s(t * 1.6) }),
    sleep: (t) => ({ neck: -0.22, nod: -0.16, breath: 0.03 * s(t * 0.9), grip: 0.5, arm: -0.05, tailWave: 0.03, sway: 0.03 * s(t * 0.4) }),
    threat: (t) => ({ neck: 0.20, nod: 0.14 + 0.05 * s(t * 2.4), turn: 0.20 * s(t * 1.7), arm: 0.5 + 0.2 * s(t * 2), grip: -0.3, jaw: 0.14, tailUp: -0.5, tailWave: 0.1, pitch: 0.02 }),
    strike: (t) => { const u = Math.min(1, t / 0.9), a = s(Math.min(1, u * 2) * Math.PI / 2), b = Math.max(0, u - 0.4) / 0.6; return { x: 0.35 * a * (1 - b), neck: -0.34 + 0.7 * b, nod: -0.30 + 0.6 * b, turn: -0.25 + 0.6 * b, arm: -0.9, grip: 1.2, jaw: 0.1, tailUp: -0.4 }; },
    hurt: (t) => ({ y: -0.06, neck: 0.20, nod: 0.18 + 0.05 * s(t * 9), turn: 0.3, tilt: 0.15, arm: 0.8, grip: 0.6, jaw: 0.25, tailUp: -0.4 }),
    call: (t) => ({ neck: 0.24, nod: 0.20, arm: 1.9 + 0.05 * s(t * 14), grip: -0.9, jaw: 0.26, breath: 0.03 * s(t * 4), tailUp: -0.4 }),
    dead: () => ({ y: -1.18, roll: 1.44, limp: 1, neck: -0.10, nod: -0.05, arm: 0.5, grip: 0.3, jaw: 0.1, tail: -0.2 }),
  },
  going: (p, e) => { const a = heavy(p, e), r = Math.max(0, e - 1); return { ...a, nod: (a.nod ?? 0) * 0.8, neck: (a.neck ?? 0) + 0.10 * r, arm: 0.10 * s(p * W * 2) * Math.min(1, e) + 0.6 * r, grip: 0.6 * r, tailUp: -0.3 * r }; },
  young: (m, j, k) => { grow(m, 26, j('tusk'), 1 - 0.94 * k); growAll(m, 3, [4, 21, 22, 23, 24, 25, 26], j('skull'), 1 + 0.18 * k); },
  she: (m, j) => grow(m, 26, j('tusk'), 0.72),
};
