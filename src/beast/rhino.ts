import { fours } from './fours';
import { grow, growAll, heavy, type Species } from './species';
/** Coelodonta antiquitatis. Facts: docs/facts/ice-age.md */
const s = Math.sin, W = Math.PI * 2;
export const RHINO: Species = {
  id: 'rhino', name: 'קרנף צמרי', long: 3.5, high: 1.8, mass: 2, tones: 1, place: 'steppe', size: [0.32, 1],
  rig: fours([0, 1.2, 0], [0.85, 1.1, 0], { toes: 0.4, flat: [0.9, -1.2], lieHind: [0.45, 0, 0.08] }),
  gait: { stand: [[0, 0.32], [1.37, 0.32], [0, -0.32], [1.37, -0.32]], walk: [0, 0.25, 0.5, 0.75], run: [0, 0.55, 0.12, 0.67], duty: [0.67, 0.40], stride: [1.5, 3.4], pace: 1.0, fast: 7, lift: 0.14, fold: [0.6, 0.6, 0.6, 0.6], loose: 0.2 },
  mouth: 2.45,
  acts: {
    idle: (t) => ({ breath: 0.012 * s(t * 1.5), nod: 0.04 * s(t * 1.5 - 0.6), neck: -0.02, turn: 0.10 * s(t * 0.43), tailWave: 0.14 }),
    eat: (t) => { const c = (t / 2.2) % 1, w = c * W; return { pitch: -0.03, chest: -0.08, neck: -0.34, nod: -0.02 + 0.05 * s(w), turn: 0.24 * s(t * 0.9), jaw: 0.05 + 0.06 * Math.max(0, s(w * 3)), breath: 0.01 * s(t * 1.5), tailWave: 0.12 }; },
    drink: (t) => ({ pitch: -0.05, chest: -0.10, neck: -0.42, nod: 0.06 + 0.03 * s(t * 5), jaw: 0.06 + 0.04 * s(t * 7), tailWave: 0.08 }),
    look: (t) => ({ neck: 0.24, nod: 0.26, turn: 0.30 * s(t * 0.9), breath: 0.015 * s(t * 2), tailWave: 0.05 }),
    sleep: (t) => ({ y: -0.62, pitch: -0.01, chest: -0.04, neck: -0.16, nod: 0.14, breath: 0.02 * s(t), tailWave: 0.03, tuck: 1, fold: 0.5 }),
    threat: (t) => ({ pitch: -0.03, neck: -0.04, nod: -0.16 + 0.12 * s(t * 3), turn: 0.14 * s(t * 2.1), jaw: 0.08, tailUp: -1.1, tailWave: 0.1 }),
    strike: (t) => { const u = Math.min(1, t / 0.8), b = Math.max(0, u - 0.35) / 0.65; return { x: 0.3 * s(u * Math.PI), neck: -0.34 + 0.85 * b, nod: -0.25 + 0.8 * b, turn: 0.2 * b, jaw: 0.1, tailUp: -1 }; },
    hurt: (t) => ({ y: -0.05, neck: 0.22, nod: 0.3 + 0.06 * s(t * 9), turn: 0.35, tilt: 0.2, jaw: 0.22, tailUp: -0.9 }),
    call: (t) => ({ neck: 0.22, nod: 0.34, jaw: 0.26 + 0.03 * s(t * 17), breath: 0.02 * s(t * 4), tailUp: -0.6 }),
    dead: () => ({ y: -0.72, roll: 1.42, limp: 1, neck: -0.05, nod: 0.1, jaw: 0.12, tail: -0.2 }),
  },
  going: (p, e) => { const a = heavy(p, e), r = Math.max(0, e - 1); return { ...a, y: (a.y ?? 0) * 0.7, neck: (a.neck ?? 0) - 0.05 * r, nod: (a.nod ?? 0) + 0.15 * r, pitch: (a.pitch ?? 0) + 0.05 * r * s(p * W), tailUp: -0.7 * r }; },
  young: (m, j, k) => { grow(m, 25, j('x'), 1 - 0.95 * k); growAll(m, 4, [5, 25], j('skull'), 1 + 0.18 * k); },
  she: (m, j) => grow(m, 25, j('x'), 0.82),
};
