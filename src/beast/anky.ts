import { TRIKE } from './trike';
import { grow, heavy, type Species } from './species';
/** Ankylosaurus magniventris. Facts: docs/facts/ankylosaurus.md */
const s = Math.sin, W = Math.PI * 2;
export const ANKY: Species = {
  id: 'anky', name: 'אנקילוזאורוס', long: 7.6, high: 1.75, mass: 6, tones: 3, size: [0.3, 1],
  rig: { ...TRIKE.rig, bones: 23, hips: [0, 1.2, 0], chestAt: [1.5, 1.15, 0], legs: TRIKE.rig.legs.map((l) => ({ ...l, pole: l.fore ? [-1, 0.1, 1.1] : [1, 0.1, 0.7], lie: l.fore ? [0.1, 0, 0.1] : [0.4, 0, 0.15] })), extra: undefined },
  gait: { stand: [[0.10, 0.74], [2.32, 0.78], [0.10, -0.74], [2.32, -0.78]], walk: [0, 0.25, 0.5, 0.75], run: [0, 0.35, 0.5, 0.85], duty: [0.70, 0.55], stride: [1.55, 2.5], pace: 0.8, fast: 2.8, lift: 0.15, fold: [0.7, 0.8, 0.7, 0.8], loose: 0.24 },
  mouth: 3.7,
  acts: {
    idle: (t) => ({ breath: 0.014 * s(t * 1.5), nod: 0.04 * s(t * 1.5 - 0.7), neck: 0.02 * s(t * 1.5), turn: 0.14 * s(t * 0.4), tailWave: 0.06 }),
    eat: (t) => { const c = (t / 2.4) % 1; return { pitch: -0.03, chest: -0.05, neck: -0.34 + 0.07 * s(c * W), nod: -0.10 + 0.07 * s(c * W + 0.6), turn: 0.22 * s(t * 0.6), jaw: 0.07 + 0.07 * s(c * W * 4), tailWave: 0.06, breath: 0.012 * s(t * 1.5) }; },
    drink: (t) => ({ pitch: -0.05, chest: -0.08, neck: -0.44, nod: -0.08 + 0.03 * s(t * 5), jaw: 0.07 + 0.05 * s(t * 7), tailWave: 0.04 }),
    look: (t) => ({ neck: 0.20, nod: 0.12, turn: 0.35 * s(t * 0.9), breath: 0.015 * s(t * 2), tailWave: 0.03 }),
    sleep: (t) => ({ y: -0.66, neck: -0.20, nod: 0.06, breath: 0.022 * s(t * 0.9), tail: 0.5, tailUp: -0.18, tuck: 1, fold: 0.4 }),
    threat: (t) => ({ y: -0.12, neck: -0.12, nod: 0.0, tail: 0.75 * s(t * 2.6), tailUp: 0.20, tailWave: 0.05 }),
    strike: (t) => { const u = Math.min(1, t / 0.7); return { y: -0.08, sway: 0.24 * s(u * Math.PI), tail: -1.5 * s(u * W * 0.75), tailUp: 0.24, neck: -0.10 }; },
    hurt: (t) => ({ y: -0.22, roll: 0.05, neck: 0.10, nod: 0.18, turn: 0.3, jaw: 0.26, tail: 0.5 * s(t * 5), tailUp: 0.2 }),
    call: (t) => ({ neck: 0.20, nod: 0.20, jaw: 0.24 + 0.04 * s(t * 18), breath: 0.02 * s(t * 3) }),
    dead: () => ({ y: -0.36, roll: 1.1, limp: 1, neck: -0.05, jaw: 0.12, tail: -0.1, tailUp: -0.1 }),
  },
  going: (p, e) => { const a = heavy(p, e); return { ...a, y: (a.y ?? 0) * 0.6, z: (a.z ?? 0) * 0.9, tailWave: 0.13 * Math.min(1, e), tailUp: 0.08 }; },
  young: (m, j, k) => { grow(m, 3, j('skull'), 1 + 0.28 * k); grow(m, 4, j('skull'), 1 + 0.28 * k); },
};
