import { about, add, at, bend, dir, frame, inverse, len, mix, mixV, move, mul, norm, cross, rotX, rotY, rotZ, smooth, sub, times, type M, type V } from '../gfx/m34';
import type { Foot, Stance } from './rig';
import type { Species } from './species';
/** A giant azhdarchid after Quetzalcoatlus. Facts: docs/facts/quetzalcoatlus.md. fold here means: 0 standing on its hands, 1 wings spread in the air. */
const s = Math.sin, c = Math.cos, W = Math.PI * 2, P: V = [0.3, 0, 1];
const AU = [7, 13], HU = [19, 22], S0 = 25;
function pose(J: Record<string, V>, q: Stance, feet: Foot[]): M[] {
  const m: M[] = Array.from({ length: 41 }, () => [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), j = (n: string): V => J[n]!, f = smooth(0, 1, q.fold), hips = j('hip0');
  // on the ground the body slopes; in the air it lies flat
  const T = times(move([q.x, q.y, q.z]), about(hips, times(rotY(q.sway), times(rotX(q.roll), rotZ(q.pitch - 0.50 * f))))); m[0] = T; const C = times(T, about([0.4, 1.7, 0], rotZ(q.chest))); m[1] = C;
  let K = C; (['n1', 'n2', 'n3'] as const).forEach((n, i) => { K = times(K, about(j(n), times(rotY(q.neckYaw / 3), rotZ(q.neck / 3 + [-0.42, -0.10, 0.10][i]! * f)))); m[2 + i] = K; }); m[5] = times(K, about(j('skull'), times(rotY(q.turn), times(rotZ(q.nod + 0.62 * f), rotX(q.tilt))))); m[6] = times(m[5]!, about(j('jaw'), rotZ(-q.jaw)));
  for (const [i, k] of [[0, 1], [1, -1]] as const) {
    const S = (v: V): V => [v[0], v[1], v[2] * k], a = AU[i]!, sh = at(C, S(j('shoulder'))), L1 = len(sub(j('elbow'), j('shoulder'))), L2 = len(sub(j('wrist'), j('elbow'))), L3 = len(sub(j('knuckle'), j('wrist')));
    // the arm as a leg
    const ft = feet[i * 2 + 1]!, kn: V = add(S(j('knuckle')), [ft.x, ft.y, ft.z]), lean = ft.curl * 0.5, mc: V = norm([-0.10 - lean + ft.x * -0.25, 1, 0]), wrG = add(kn, mul(mc, L3)), elG = bend(sh, wrG, L1, L2, dir(C, S([-1, 0.1, 0.55])));
    // the arm as a wing: flap is the angle of the arm, the outer part follows later
    const flap = q.arm, late = q.grip, out = (an: number, back: number): V => dir(T, norm([-back, 0, 0]) as V) && dir(times(T, rotZ(0.50)), [-back, s(an), k * c(an)]);
    const elF = add(sh, mul(norm(out(flap + 0.10, 0.25)), L1)), wrF = add(elF, mul(norm(out(flap * 0.9 - 0.04, -0.30)), L2)), knF = add(wrF, mul(norm(out(flap * 0.8 + late * 0.3, -0.05)), L3));
    const el = mixV(elG, elF, f), wr = mixV(wrG, wrF, f), kk = mixV(kn, knF, f), B = dir(C, S(P));
    const seg = (b: number, p0: string, p1: string, x: V, y: V, pole: V, pr: V = S(P)): void => { m[b] = times(frame(x, y, pole), inverse(frame(S(j(p0)), S(j(p1)), pr))); };
    seg(a, 'shoulder', 'elbow', sh, el, B); seg(a + 1, 'elbow', 'wrist', el, wr, B); seg(a + 2, 'wrist', 'knuckle', wr, kk, B);
    // the wing finger: folded along the arm, or the whole outer half of the wing
    const l1 = len(sub(j('f1'), j('knuckle'))), l2 = len(sub(j('f2'), j('f1'))), l3 = len(sub(j('f3'), j('f2'))), up = add(norm(sub(wr, kk)), mul(dir(C, S([-0.52, 0, 0.14])), 1)), fold1 = norm(up), fold2 = norm(add(mul(fold1, 1), dir(C, S([-0.55, 0.05, 0])))), fold3 = norm(add(fold2, dir(C, S([-0.25, 0, -0.06]))));
    const d1 = norm(mixV(fold1, norm(out(flap * 0.7 + late * 0.55, 0.22)), f)), d2 = norm(mixV(fold2, norm(out(flap * 0.55 + late * 0.85, 0.36)), f)), d3 = norm(mixV(fold3, norm(out(flap * 0.4 + late * 1.15, 0.58)), f));
    const grow = 1 + 0.18 * f, e1 = add(kk, mul(d1, l1 * grow)), e2 = add(e1, mul(d2, l2 * grow)), e3 = add(e2, mul(d3, l3 * grow));
    seg(a + 3, 'knuckle', 'f1', kk, e1, B); seg(a + 4, 'f1', 'f2', e1, e2, B); seg(a + 5, 'f2', 'f3', e2, e3, B);
    // the leg
    const l = HU[i]!, g = feet[i * 2]!, hp = at(T, S(j('hip'))), footG = times(move([g.x, g.y, g.z]), about(S(j('toe')), rotZ(-g.curl))), anG = at(footG, S(j('ankle'))), tail = times(T, rotZ(0.50)), anF = add(hp, dir(tail, [-1.02, 0.02 + 0.05 * late, 0.26 * k])), an = mixV(anG, anF, f), ne = bend(hp, an, len(sub(j('knee'), j('hip'))), len(sub(j('ankle'), j('knee'))), dir(T, S([1, 0.1, 0.3])));
    seg(l, 'hip', 'knee', hp, ne, B); seg(l + 1, 'knee', 'ankle', ne, an, B); const toeF = add(an, dir(tail, [-0.24, -0.02, 0.02 * k])), toe = mixV(at(footG, S(j('toe'))), toeF, f); m[l + 2] = f < 0.02 ? footG : times(frame(an, toe, B), inverse(frame(S(j('ankle')), S(j('toe')), S(P))));
    // the sheet between them: eight lines, each from the front edge to the back edge
    const lead: V[] = [at(C, S([0.70, 1.86, 0.16])), mixV(sh, el, 0.6), el, wr, kk, e1, e2, e3], flank = at(T, S([-0.16, 1.40, 0.13])), shin = mixV(ne, an, 0.75);
    lead.forEach((p, n) => { const u = n / 7, back0: V = n === 0 ? flank : mixV(shin, e3, Math.max(0, (n - 0.6) / 6.4)), belly = s(Math.PI * Math.max(0, (n - 0.6) / 6.4)) * 0.50, spread = add(back0, mul(norm(sub(p, back0)), n === 0 || n === 7 ? 0 : belly)), tucked = add(p, mul(norm(add(sub(n < 4 ? flank : e3, p), [1e-3, 0, 0])), n < 4 ? 0.30 * (1 - u) + 0.05 : 0.06)), t = mixV(n < 3 ? mixV(p, flank, 0.72) : tucked, spread, f), x = sub(t, p); const nx = lead[Math.min(7, n + 1)]!, pv = lead[Math.max(0, n - 1)]!; let y = norm(cross(x, sub(nx, pv))); if (y[1] < 0) y = mul(y, -1); const z = norm(cross(x, y)); m[S0 + i * 8 + n] = [...x, ...mul(y, 0.3 + 1.7 * f), ...mul(z, 0.02), ...p]; });
  }
  void mix; return m;
}
export const QUETZ: Species = {
  id: 'quetz', name: 'קצלקואטלוס', long: 10.5, high: 4.6, mass: 0.22, tones: 4, size: [0.3, 1],
  rig: { bones: 41, hips: [0, 1.42, 0], chestAt: [0.4, 1.7, 0], trunk: 0, chest: 1, neck: [], head: [5, 'skull'], jaw: [6, 'jaw'], tail: [], legs: [], whole: pose },
  gait: { stand: [[0.12, 0.20], [1.00, 0.34], [0.12, -0.20], [1.00, -0.34]], walk: [0, 0.20, 0.5, 0.70], duty: [0.62, 0.5], stride: [1.9, 2.8], pace: 1.2, fast: 3.2, lift: 0.22, fold: [1.0, 0.8, 1.0, 0.8], loose: 0.24 },
  mouth: 3.2,
  acts: {
    idle: (t) => ({ breath: 0.01 * s(t * 2), neck: 0.04 * s(t * 0.8), nod: 0.05 * s(t * 0.8 - 0.5), turn: 0.35 * s(t * 0.37), neckYaw: 0.2 * s(t * 0.37 - 0.4) }),
    eat: (t) => { const k = (t / 2.6) % 1, up = k > 0.5 ? s((k - 0.5) * W) : 0; return { pitch: -0.10, neck: -1.75 + 1.5 * up, nod: -0.45 + 0.75 * up, jaw: 0.06 + 0.18 * Math.max(0, s(k * W * 2)), neckYaw: 0.25 * s(t * 0.5) }; },
    drink: (t) => ({ pitch: -0.12, neck: -1.85, nod: -0.35, jaw: 0.08 + 0.05 * s(t * 5) }),
    look: (t) => ({ neck: 0.16, nod: 0.18, turn: 0.55 * s(t * 1.1), neckYaw: 0.3 * s(t * 1.1 - 0.3) }),
    sleep: (t) => ({ y: -0.35, neck: -0.35, nod: -0.50, neckYaw: 1.0, turn: 0.9, breath: 0.01 * s(t) }),
    threat: (t) => ({ pitch: 0.06, neck: -0.25 + 0.06 * s(t * 3), nod: 0.35, jaw: 0.28, turn: 0.1 * s(t * 2) }),
    strike: (t) => { const u = Math.min(1, t / 0.6); return { pitch: -0.1 * s(u * Math.PI), neck: -1.5 * s(u * Math.PI), nod: -0.1, jaw: 0.35 * (1 - u) }; },
    hurt: (t) => ({ y: -0.1, neck: 0.1, nod: 0.5, jaw: 0.3 + 0.05 * s(t * 15), turn: 0.5 }),
    call: (t) => ({ neck: 0.14, nod: 0.65, jaw: 0.30 + 0.10 * s(t * 14) }),
    dead: () => ({ y: -1.18, roll: 0.5, pitch: -0.4, neck: -1.5, nod: 0.3, neckYaw: 0.6, fold: 0.35, arm: -0.1 }),
  },
  going: (p, e) => { const w = p * W, k = Math.min(1, e); return { y: 0.03 * c(2 * w) * k - 0.02 * k, pitch: 0.03 * s(2 * w) * k, neck: 0.06 * s(2 * w + 0.6) * k, nod: -0.05 * s(2 * w + 0.4) * k, roll: 0.03 * s(w) * k }; },
};
/** What the body does in the air. flap: the beat in rounds; beat: 0 gliding, 1 rowing hard; bank: lean into a turn. */
export const soaring = (flap: number, beat: number, bank: number, t: number): Partial<Stance> => { const w = flap * W; return { fold: 1, arm: 0.13 + 0.02 * s(t * 0.9) + beat * (0.10 + 0.52 * s(w)), grip: -0.05 + beat * 0.42 * s(w - 1.1), y: -0.12 * beat * s(w - 0.3), pitch: 0.02 + 0.05 * beat, roll: bank, neck: 0.03 * s(t * 0.5), nod: 0, turn: 0.18 * s(t * 0.33) }; };
