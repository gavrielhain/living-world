import { fours } from './fours';
import { growAll, heavy, type Species } from './species';
/** Panthera spelaea. Facts: docs/facts/ice-age.md */
const s = Math.sin, W = Math.PI * 2;
export const LION: Species = {
  id: 'lion', name: 'אריה המערות', long: 2.1, high: 1.25, mass: 0.25, tones: 4, place: 'steppe', size: [0.34, 1],
  rig: fours([0, 0.92, 0], [0.55, 0.85, 0], { toes: 0.8, sprawl: 0.2, flat: [1.35, 0.35], lieHind: [0.22, 0, 0.10], lieFore: [0.38, 0, 0.02] }),
  gait: { stand: [[-0.05, 0.155], [0.99, 0.15], [-0.05, -0.155], [0.99, -0.15]], walk: [0, 0.25, 0.5, 0.75], run: [0, 0.55, 0.10, 0.65], duty: [0.64, 0.30], stride: [1.35, 4.8], pace: 1.1, fast: 11, lift: 0.11, fold: [0.9, 1.0, 0.9, 1.0], loose: 0.15 },
  mouth: 1.78,
  acts: {
    idle: (t) => ({ breath: 0.008 * s(t * 1.8), nod: 0.03 * s(t * 1.8 - 0.5), turn: 0.28 * s(t * 0.4), neckYaw: 0.10 * s(t * 0.4 - 0.4), tailWave: 0.28, tailUp: 0.1 * s(t * 0.9) }),
    eat: (t) => { const c = (t / 1.6) % 1, pull = s(c * Math.PI); return { y: -0.14, pitch: -0.10, chest: -0.26, neck: -1.20 + 0.12 * pull, nod: 0.24 + 0.20 * pull, tilt: 0.25 * s(t * 1.3), turn: 0.15 * s(t * 0.9), jaw: 0.10 + 0.12 * Math.max(0, s(c * W * 2)), tailWave: 0.12 }; },
    drink: (t) => ({ y: -0.18, pitch: -0.12, chest: -0.28, neck: -1.22, nod: 0.60, jaw: 0.07 + 0.05 * s(t * 11), tailWave: 0.1 }),
    look: (t) => ({ neck: 0.12, nod: 0.02, turn: 0.45 * s(t * 0.9), neckYaw: 0.18 * s(t * 0.9 - 0.3), tailWave: 0.2 }),
    sleep: (t) => ({ y: -0.52, chest: 0.02, neck: -0.30, nod: 0.02, neckYaw: 0.25, breath: 0.014 * s(t * 1.1), tuck: 1, fold: 0.5, tail: 0.9, tailUp: 0.55, tailWave: 0.05 }),
    threat: (t) => ({ y: -0.07, pitch: -0.02, neck: -0.22, nod: 0.06, jaw: 0.42 + 0.05 * s(t * 9), turn: 0.10 * s(t * 2), tailWave: 0.5, tailUp: 0.3 }),
    strike: (t) => { const u = Math.min(1, t / 0.6), a = s(u * Math.PI); return { x: 0.25 * a, y: 0.10 * a, pitch: 0.18 * a, neck: 0.1 - 0.35 * u, nod: -0.1, jaw: 0.6 * (1 - u * 0.7), tailUp: 0.3 }; },
    hurt: (t) => ({ y: -0.08, neck: 0.1, nod: 0.3 + 0.05 * s(t * 11), turn: 0.45, tilt: 0.25, jaw: 0.5, tailWave: 0.4 }),
    call: (t) => ({ neck: -0.06, nod: 0.36 + 0.04 * s(t * 5), jaw: 0.55 + 0.05 * s(t * 15), breath: 0.02 * s(t * 5), tailUp: 0.2 }),
    dead: () => ({ y: -0.72, roll: 1.46, limp: 1, neck: -0.3, nod: 0.1, jaw: 0.12, tail: -0.3 }),
  },
  going: (p, e) => { const a = heavy(p, e), r = Math.max(0, e - 1), k = Math.min(1, e), w = p * W; return { ...a, y: (a.y ?? 0) * 0.5 + 0.05 * r * s(w), pitch: (a.pitch ?? 0) * 0.5 + 0.10 * r * s(w + 0.8), chest: (a.chest ?? 0) - 0.12 * r * s(w + 0.4), neck: -0.16 * k + 0.02 * s(2 * w) * k, nod: 0.14 * k - 0.1 * r * s(w + 0.8), tailUp: 0.25 * k + 0.5 * r, tailWave: 0.2 * k }; },
  young: (m, j, k) => growAll(m, 4, [5], j('skull'), 1 + 0.30 * k),
};
