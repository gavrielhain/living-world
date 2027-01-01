import type { Bitmap } from '../bitmap';
import type { RampName } from '../palette';
import { T, planOf, type Genome, type Plan, type Trait } from '../../sim/traits';
import { hash2, noise2 } from '../../sim/rng';
import { Sculpt, along, clamp, curve, smooth, wavy, type Skin, type V } from './sculpt';
import * as plants from './plants';
import * as land from './land';

/** What a body is doing. Every one of these has a reason in the simulation. */
export type Act = 'idle' | 'move' | 'eat' | 'sleep' | 'fight' | 'fear' | 'die' | 'birth' | 'court';
export const ACT_FRAMES: Record<Act, number> = { idle: 8, move: 8, eat: 6, sleep: 4, fight: 6, fear: 6, die: 8, birth: 8, court: 8 };
export const ACT_SECONDS: Record<Act, number> = { idle: 2, move: 0.9, eat: 0.9, sleep: 3.2, fight: 0.6, fear: 0.45, die: 2.2, birth: 2.4, court: 1.4 };
export const TAU = Math.PI * 2;

/** Body, underside, accent. Shadows and lights shift hue inside each ramp. */
export const HUES: [RampName, RampName, RampName][] = [
  ['coral', 'ochre', 'violet'], ['ember', 'ochre', 'coral'], ['haze', 'ochre', 'ember'], ['ochre', 'haze', 'ember'],
  ['leaf', 'ochre', 'coral'], ['lagoon', 'leaf', 'ochre'], ['mint', 'ice', 'coral'], ['abyss', 'ice', 'ember'],
  ['ice', 'haze', 'violet'], ['violet', 'ice', 'coral'], ['basalt', 'haze', 'ember'], ['stone', 'haze', 'mint'],
];
/** Everything a drawing needs to know about one kind of creature. */
export interface Look {
  plan: Plan; id: number; g: Genome;
  body: RampName; belly: RampName; accent: RampName; tone: number;
  v: (k: Trait) => number;
  r: (k: number) => number; // steady random numbers that belong to this species
}
export function lookOf(g: Genome, id: number, root = id): Look {
  const [body, belly, accent] = HUES[g[T.hue]! % 12]!;
  return { plan: planOf(g), id, g, body, belly, accent, tone: 3.1 + g[T.tone]! * 0.32, v: (k) => g[T[k]]!, r: (k) => hash2(k < 20 ? root : id, k, 911) };
}
/** Skin of the whole animal: countershading, its own pattern, and a little life in every patch. */
export function hide(k: Look, o: Partial<Skin> = {}): Skin {
  const p = k.v('pattern'), a = k.accent, seed = k.id, n = 3 + Math.round(k.r(30) * 5);
  return {
    ramp: k.body, base: k.tone, belly: k.belly, from: 0.34, gloss: 0.8,
    paint: (u, v) => {
      const grain = wavy(u, v, seed, 14) * 0.5;
      if (p === 1) { const q = (u * n + wavy(u, v, seed, 5) * 0.55 + v * 0.12) % 1; if (q > 0.58 && v < 0.55) return { ramp: a, add: -0.35 }; }
      if (p === 2) { const x = u * n * 2.1, y = v * 2.2 + 3, q = Math.hypot((x % 1) - 0.5 + (hash2(x | 0, y | 0, seed) - 0.5) * 0.5, (y % 1) - 0.5); if (q < 0.28 && v < 0.5) return { ramp: a, add: 0.2 }; }
      if (p === 3 && v < -0.05 + wavy(u, 0, seed, 7) * 1.3) return { ramp: a, add: -0.3 };
      if (p === 4 && Math.abs(v + 0.05 + wavy(u, 0, seed, 3) * 0.3) < 0.17) return { ramp: a, add: 0.7 };
      if (p === 5) { const x = u * n * 1.9 + (Math.floor(v * 2.4 + 9) & 1) * 0.5, y = v * 2.4 + 9, d = Math.hypot((x % 1) - 0.5, (y % 1) - 0.5); if (d > 0.43 && v < 0.6) return { add: -1.1 }; }
      return { add: grain };
    }, ...o,
  };
}
export const fin = (k: Look, rays = 7, ramp: RampName = k.accent): Skin => ({
  ramp, base: k.tone + 0.5, line: 1.4, paint: (u, v) => ({ add: ((u * rays) % 1 < 0.34 ? 0.75 : -0.15) + v * 0.9 - (v > 0.86 ? 1.1 : 0) }),
});
/** Where eyes look and how open they are, by mood. */
export const gaze = (act: Act, t: number): { look: V; lid: number } => ({
  look: act === 'fear' ? [-0.7, 0] : act === 'eat' ? [0.6, 0.5] : act === 'idle' ? [Math.sin(t * TAU) * 0.5, 0.1] : [0.6, 0],
  lid: act === 'sleep' || act === 'die' ? 1 : act === 'fight' ? 0.28 : act === 'idle' && t > 0.86 ? 0.9 : act === 'court' ? 0.3 : 0,
});
export const eyeSize = (k: Look, L: number): number => (k.v('eyes') ? L * (0.022 + 0.012 * k.v('eyes')) * (0.85 + k.r(3) * 0.45) : 0);
const IRIS: RampName[] = ['ember', 'ochre', 'mint', 'coral', 'leaf', 'violet'];
export const iris = (k: Look): RampName => IRIS[Math.floor(k.r(4) * IRIS.length)]!;

/** How large a canvas a body of this length needs. */
export const boxOf = (L: number): number => Math.ceil(L * 1.9) + 8;

export function drawCreature(k: Look, act: Act, t: number, dir: 1 | -1, tilt: number, L: number): Bitmap {
  const box = boxOf(L), s = new Sculpt(box, box);
  s.pose(tilt, dir);
  const c: Ctx = { s, k, act, t, w: t * TAU, L };
  const draw = PLANS[k.plan];
  draw(c);
  return s.out;
}
export interface Ctx { s: Sculpt; k: Look; act: Act; t: number; w: number; L: number }
type Draw = (c: Ctx) => void;

const wag = (act: Act): number => (act === 'move' ? 1 : act === 'fear' || act === 'fight' ? 1.35 : act === 'sleep' ? 0.12 : act === 'die' ? 0.05 : 0.38);

function fish({ s, k, act, t, w, L }: Ctx): void {
  const v = k.v, amp = wag(act) * L * 0.05 * (v('plates') > 2 ? 0.6 : 1), deep = L * (0.2 + k.r(1) * 0.11 - v('fins') * 0.008 + v('plates') * 0.012 + v('shell') * 0.01);
  const eel = k.r(2) > 0.84 ? 0.62 : 1, gone = act === 'die' ? t : 0;
  const body: V[] = [];
  for (let i = 0; i <= 16; i++) { const q = i / 16; body.push([L * (0.46 - 0.86 * q), Math.sin(w - q * 4.4) * amp * (0.15 + q * q * 1.5) - Math.sin(q * 3) * L * 0.015]); }
  const nose = 0.3 + k.r(5) * 0.3, prof = [nose, 0.74 + k.r(6) * 0.16, 1, 0.86, 0.56, 0.3, 0.17].map((q) => q * deep * eel);
  const tail = body[16]!, before = body[14]!, tx = tail[0] - before[0], ty = tail[1] - before[1], tl = Math.hypot(tx, ty) || 1, ux = tx / tl, uy = ty / tl;
  const spread = L * (0.13 + k.r(7) * 0.09) * (0.8 + v('fins') * 0.13), long = L * (0.16 + k.r(8) * 0.1);
  const fork = k.r(9), lag = Math.sin(w - 5.2) * amp * 0.9;
  // far fins first
  const pect = (near: boolean): void => {
    const b = body[5]!, flap = Math.sin(w * (act === 'idle' ? 1 : 0.5) + (near ? 0 : 1)) * 0.35, a = 0.9 + flap, n = L * (0.13 + v('fins') * 0.03 + k.r(10) * 0.05), y = b[1] + deep * eel * 0.42;
    s.membrane([[b[0] + n * 0.16, y], [b[0] - n * 0.1, y + 1], [b[0] - n * 0.34, y]], [[b[0] - Math.cos(a) * n * 0.7, y + Math.sin(a) * n], [b[0] - Math.cos(a) * n * 1.05, y + Math.sin(a) * n * 0.86], [b[0] - Math.cos(a) * n * 1.15, y + Math.sin(a) * n * 0.45]], fin(k, 5));
    s.bake({ dim: near ? 0 : 1.2, shadow: near ? 1 : 0 });
  };
  if (v('fins') > 0) pect(false);
  // tail
  const tips: V[] = [], base: V[] = [];
  for (let i = 0; i <= 8; i++) {
    const q = i / 4 - 1, e = Math.abs(q), reach = long * (fork > 0.62 ? 0.42 + 0.72 * e * e : fork > 0.3 ? 1 - 0.28 * e * e : 0.75 + 0.35 * Math.cos(q * 5)) * (0.9 + 0.1 * Math.sin(i * 2.2));
    base.push([tail[0] - uy * q * deep * 0.2 - ux * 1.5, tail[1] + ux * q * deep * 0.2 - uy * 1.5]);
    tips.push([tail[0] + ux * reach - uy * q * spread, tail[1] + uy * reach + ux * -q * -spread + lag * 0.4]);
  }
  s.membrane(base, tips, fin(k, 9));
  // back fin, tall or long or a row of spines
  const sail = L * (0.07 + k.r(11) * 0.09 + v('display') * 0.03), from = 4, to = 11 + Math.round(k.r(12) * 2);
  const db: V[] = [], dt: V[] = [];
  for (let i = from; i <= to; i++) {
    const q = (i - from) / (to - from), p = body[i]!, r = along(prof, i / 16);
    const hgt = sail * (k.r(13) > 0.5 ? Math.sin(Math.min(1, q * 1.7 + 0.25) * 2.2) : 1 - q * 0.55) * (act === 'fear' || act === 'court' || act === 'fight' ? 1.25 : 1) * (v('spikes') && i % 2 ? 0.62 : 1);
    db.push([p[0], p[1] - r + 1.2]); dt.push([p[0] - hgt * 0.62 + Math.sin(w - i * 0.5) * 0.5, p[1] - r - hgt]);
  }
  if (v('fins') > 0 || v('spikes')) s.membrane(db, dt, fin(k, v('spikes') ? 5 : 8, v('display') > 1 ? k.belly : k.accent));
  const a1 = body[10]!, a2 = body[13]!, ar = along(prof, 11 / 16);
  if (v('fins') > 1) s.membrane([[a1[0], a1[1] + ar * 0.8], [a2[0], a2[1] + ar * 0.5]], [[a1[0] - L * 0.05, a1[1] + ar + L * 0.08], [a2[0] - L * 0.06, a2[1] + ar + L * 0.02]], fin(k, 4));
  s.bake({ shadow: 0 });
  // the body as one piece
  const skin = hide(k);
  s.tube(body, (q) => Math.max(0.8, along(prof, q)), skin);
  if (v('jaws') > 1) s.blob([L * 0.42, deep * eel * 0.3], L * (0.06 + v('jaws') * 0.012), deep * 0.3, skin, 0.25);
  s.bake();
  // armour plates over the head and along the back
  if (v('plates') || v('shell')) {
    const n = v('plates') + v('shell') * 2, hard: Skin = { ramp: k.r(14) > 0.5 ? 'stone' : 'ochre', base: k.tone + 0.3, gloss: 0.5, line: 1, paint: (u, vv) => ({ add: (u * 4) % 1 < 0.16 ? -1.3 : vv < -0.5 ? 0.5 : 0 }) };
    for (let i = 0; i < Math.min(9, 2 + n); i++) { const p = body[2 + i]!, r = along(prof, (2 + i) / 16); s.blob([p[0], p[1] - r * 0.34], L * 0.05, r * 0.72, hard, 0.1, 30 - i); }
    s.bake({ shadow: 0.6 });
  }
  if (v('spikes')) for (let i = 4; i < 13; i += 3 - Math.min(1, v('spikes') - 1)) { const p = body[i]!, r = along(prof, i / 16); s.line([p[0], p[1] - r], [p[0] - L * 0.05, p[1] - r - L * 0.06 * v('spikes') - sail * 0.5], 'ice', 5.6); }
  if (v('fins') > 0) pect(true);
  // head: gill, mouth, eye, whiskers
  const g1 = body[3]!, hr = along(prof, 3 / 16);
  for (let i = -3; i <= 3; i++) s.pixel([g1[0] - (1 - (i * i) / 12) * 2, g1[1] + (i / 3.4) * hr * 0.66], k.body, 1.5);
  const open = act === 'eat' ? Math.abs(Math.sin(w)) : act === 'fight' ? 0.8 : 0.1, my = body[0]![1] + deep * eel * (0.14 + k.r(15) * 0.16), ml = L * (0.05 + v('jaws') * 0.02), mx = body[0]![0] + deep * eel * nose * 0.72;
  for (let j = 0; j <= Math.round(open * L * 0.05); j++) s.line([mx - ml * (1 - j * 0.12), my + j * 0.4], [mx, my + j], 'abyss', j ? 0.8 : 0.4);
  if (v('jaws') > 2 && L > 30) for (let q = 0; q < 4; q++) s.pixel([mx - q * ml * 0.28, my + 1 + open], 'ice', 6.6);
  const e = Math.max(k.v('eyes') ? 1.2 : 0, eyeSize(k, L) * 1.15), ga = gaze(act, t);
  if (e) s.eye([body[2]![0] + L * 0.015, body[2]![1] - deep * eel * 0.24], Math.min(e, deep * eel * 0.5), iris(k), ga.look, ga.lid, k.body);
  if (v('arms') || v('smell') > 2) for (let i = 0; i < 1 + v('arms'); i++) { const a = 0.6 + i * 0.35 + Math.sin(w + i) * 0.2; s.line([mx - ml, my + 1], [mx - ml + Math.cos(a) * L * 0.1, my + 1 + Math.sin(a) * L * 0.13], k.accent, 4); }
  if (v('glow')) { const p = body[1]!; s.line([p[0], p[1] - hr * 0.8], [p[0] + L * 0.1, p[1] - hr - L * 0.1], k.body, 2.4); s.blob([p[0] + L * 0.11, p[1] - hr - L * 0.1], Math.max(1.3, L * 0.025), Math.max(1.3, L * 0.025), { ramp: 'mint', glow: 2.4, line: -1 }); s.bake({ shadow: 0 }); for (let i = 5; i < 13; i += 2) s.pixel([body[i]![0], body[i]![1] + along(prof, i / 16) * 0.5], 'mint', 6.6, 0.3); }
  void gone; void smooth;
}

function squid({ s, k, act, t, w, L }: Ctx): void {
  const v = k.v, jet = act === 'move' || act === 'fear' ? 0.5 + 0.5 * Math.sin(w) : 0.3 + 0.15 * Math.sin(w), skin = hide(k, { from: 0.5 });
  const fat = L * (0.13 + k.r(1) * 0.05) * (1 + jet * 0.16), coil = v('shell') > 0, arms = 5 + v('arms');
  const head: V = [-L * 0.06, 0], swim = act === 'move' || act === 'fear' ? 1 : 0.3;
  const arm = (i: number, near: boolean): void => {
    const q = (i / (arms - 1)) * 2 - 1, len = L * (0.34 + k.r(2) * 0.16) * (i % 4 === 1 && v('arms') > 2 ? 1.35 : 1), open = act === 'eat' || act === 'fight' ? 1.5 : 0.75 - swim * 0.45 + (1 - jet) * 0.25, p: V[] = [];
    for (let j = 0; j <= 6; j++) { const u = j / 6; p.push([head[0] - L * 0.07 - u * len * (1 - Math.abs(q) * open * 0.28), head[1] + q * L * 0.07 + q * open * len * 0.5 * u * u * (1.6 - u) + Math.sin(w - u * 4 + i * 1.3) * L * 0.035 * u]); }
    s.tube(curve(p, 12), (u) => Math.max(0.7, L * 0.028 * (1 - u * 0.75)), { ...skin, ramp: near ? k.body : k.body, base: k.tone + (near ? 0.2 : -0.5), paint: (u, vv) => (vv > 0.2 ? { ramp: k.belly, add: (u * 14) % 1 > 0.5 ? 0.9 : 0 } : { add: u * 0.8 }) });
  };
  for (let i = 1; i < arms; i += 2) arm(i, false);
  s.bake({ dim: 0.7, shadow: 0 });
  if (!coil) {
    const fx = L * 0.34, fl = Math.sin(w * 1) * L * 0.02, n = L * (0.11 + v('fins') * 0.03 + k.r(3) * 0.06);
    for (const q of [-1, 1]) s.membrane([[fx - L * 0.14, q * fat * 0.7], [fx, q * fat * 0.4], [fx + L * 0.1, q * 1]], [[fx - L * 0.2, q * (fat + n * 0.5) + fl], [fx - L * 0.02, q * (fat * 0.6 + n) + fl], [fx + L * 0.09, q * n * 0.45]], fin(k, 6));
    s.bake({ shadow: 0 });
    const m: V[] = [[-L * 0.1, 0], [L * 0.08, Math.sin(w) * 0.5], [L * 0.26, 0], [L * 0.45, 0]];
    s.tube(curve(m), [0.78, 1, 0.98, 0.66, 0.16].map((q) => q * fat), skin);
  }
  s.blob(head, L * 0.1, fat * 0.84, skin);
  s.bake();
  if (coil) {
    const R0 = L * (0.2 + v('shell') * 0.02), cx = L * 0.14, cy = -R0 * 0.42;
    spiral(s, k, cx, cy, R0, 2.55, 1.1 + k.r(4) * 0.5);
  }
  for (let i = 0; i < arms; i += 2) arm(i, true);
  s.bake({ shadow: 0.7 });
  const e = Math.max(1.6, eyeSize(k, L) * 1.35), ga = gaze(act, t);
  s.eye([head[0] + L * 0.005, head[1] - fat * 0.15], Math.min(e, fat * 0.55), iris(k), [-ga.look[0], ga.look[1]], ga.lid, k.body);
  if (v('glow')) for (let i = 0; i < 4; i++) s.pixel([L * (0.02 + i * 0.1), fat * 0.55], 'mint', 6.8, 0.4);
}
/** A coiled shell: every turn a ribbed tube, drawn from the inside out. */
export function spiral(s: Sculpt, k: Look, cx: number, cy: number, R0: number, mouth: number, turns: number): void {
  const hard: RampName = (['ochre', 'haze', 'stone', 'coral', 'ice'] as RampName[])[Math.floor(k.r(16) * 5)]!, rib = 9 + Math.round(k.r(17) * 9), band = k.v('pattern');
  const p: V[] = [], n = 46;
  for (let i = 0; i <= n; i++) { const q = i / n, a = mouth + (1 - q) * TAU * (turns + 0.55), r = R0 * (0.1 + 0.56 * Math.pow(q, 1.25)); p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  s.tube(p, (q) => R0 * (0.06 + 0.36 * Math.pow(q, 1.3)), { ramp: hard, base: 3.7, gloss: 1, line: 1, paint: (u, v) => ({ add: ((u * u * rib * 2.2) % 1 < 0.2 ? -0.9 : 0.15) + (band && Math.abs(v) < 0.22 ? -0.7 : 0), ...(band && Math.abs(v) < 0.22 ? { ramp: k.accent } : {}) }) }, 0);
  if (k.v('spikes')) for (let i = 24; i <= n; i += 7) { const q = p[i]!, a = Math.atan2(q[1] - cy, q[0] - cx), r = R0 * (0.06 + 0.36 * Math.pow(i / n, 1.3)); s.tube([[q[0] + Math.cos(a) * r * 0.8, q[1] + Math.sin(a) * r * 0.8], [q[0] + Math.cos(a) * (r + R0 * 0.14 * k.v('spikes')), q[1] + Math.sin(a) * (r + R0 * 0.14 * k.v('spikes'))]], [R0 * 0.07, 0.5], { ramp: hard, base: 4.6, line: 1 }); }
  s.bake({ soft: 1 });
}

function snail({ s, k, act, t, w, L }: Ctx): void {
  const v = k.v, skin = hide(k, { from: 0.55 }), ground = L * 0.22, pull = act === 'fear' || act === 'sleep' ? 0.55 : act === 'die' ? 0.55 : 1, step = act === 'move' ? Math.sin(w) * 0.04 : 0;
  const foot: V[] = [];
  for (let i = 0; i <= 10; i++) { const q = i / 10; foot.push([L * (-0.42 + step + q * (0.78 * (0.6 + 0.4 * pull) - step * 2)), ground - (act === 'move' ? Math.max(0, Math.sin(w - q * 9)) * L * 0.02 : 0)]); }
  s.tube(foot, [0.02, 0.06, 0.075, 0.075, 0.06].map((q) => q * L), skin);
  const nx = foot[10]![0], hx = nx + L * 0.03, hy = ground - L * 0.1 * pull + Math.sin(w) * L * 0.008;
  if (pull > 0.6) { s.tube([[nx - L * 0.06, ground - L * 0.02], [nx, ground - L * 0.06], [hx, hy]], [0.075, 0.07, 0.066].map((q) => q * L), skin); }
  s.bake();
  const tower = k.r(5), R0 = L * (0.25 + v('shell') * 0.018);
  if (tower > 0.66) { // a tall turret
    const hard: RampName = (['ochre', 'haze', 'stone', 'coral'] as RampName[])[Math.floor(k.r(16) * 4)]!;
    const n = 5; for (let i = n; i >= 0; i--) { const q = i / n; s.blob([-L * 0.05 - q * L * 0.3, ground - L * 0.17 - q * L * 0.3], L * (0.17 - q * 0.13), L * (0.13 - q * 0.1), { ramp: hard, base: 3.8, gloss: 0.9, paint: (u, vv) => ({ add: (vv * 4 + 8) % 1 < 0.24 ? -0.9 : 0.1, ...(v('pattern') && (u * 5) % 1 > 0.6 ? { ramp: k.accent } : {}) }) }, -0.78, (n - i) * 2); }
    s.bake();
  } else spiral(s, k, -L * 0.07, ground - R0 * 0.72, R0, 0.72, 1.4 + k.r(6) * 0.6);
  if (pull > 0.6) {
    const ga = gaze(act, t), e = Math.max(1.1, eyeSize(k, L) * 0.9);
    for (const q of [1, 0]) { const a = 0.95 + q * 0.5 + Math.sin(w + q) * 0.12, n = L * (0.1 + v('smell') * 0.02); const p: V = [hx + Math.cos(a) * n, hy - Math.sin(a) * n]; s.tube([[hx, hy - L * 0.02], p], [L * 0.022, Math.max(0.7, L * 0.014)], { ...skin, base: k.tone + (q ? -0.4 : 0.3) }); s.bake({ shadow: 0 }); if (v('eyes')) s.eye(p, e, iris(k), ga.look, ga.lid, k.body); else s.pixel(p, k.accent, 6); }
    if (act === 'eat') s.line([hx + L * 0.03, ground - L * 0.02], [hx + L * 0.06, ground - L * 0.01 - Math.abs(Math.sin(w)) * 2], 'abyss', 0.5);
  }
}

function worm({ s, k, act, t, w, L }: Ctx): void {
  const v = k.v, fat = L * (0.05 + k.r(1) * 0.035), amp = L * (act === 'sleep' ? 0.05 : 0.1) * (act === 'idle' ? 0.6 : 1), rings = 6 + v('segments') * 4, n = 20, p: V[] = [];
  const curl = act === 'sleep' || act === 'die' ? 1.6 : 0;
  for (let i = 0; i <= n; i++) { const q = i / n, a = q * curl * 2.6; p.push(curl ? [Math.cos(a) * L * 0.2 * (1 - q * 0.3), Math.sin(a) * L * 0.2 * (1 - q * 0.3)] : [L * (0.46 - 0.92 * q), Math.sin(w - q * 8.5) * amp * (0.35 + q * 0.8)]); }
  const skin = hide(k, { from: 0.4 }), plain = skin.paint!;
  // bristles or little paddles on every ring
  if (v('segments') || v('spikes') || v('fins')) for (const side of [1, -1]) {
    for (let i = 2; i < n - 1; i++) { const a = p[i]!, b = p[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, len = fat * (1.1 + v('spikes') * 0.5 + v('fins') * 0.5) * (1 - (i / n) * 0.4), sw = Math.sin(w * 2 - i * 0.9) * 0.5; s.tube([[a[0] + nx * side * fat * 0.7, a[1] + ny * side * fat * 0.7], [a[0] + (nx * side - sw * 0.5) * (fat + len) * 0.9, a[1] + ny * side * (fat + len)]], [v('fins') ? fat * 0.34 : 0.7, 0.55], { ramp: v('spikes') ? 'ice' : k.accent, base: k.tone + 0.9, line: 1.6 }); }
    s.bake({ dim: side > 0 ? 0.9 : 0, shadow: 0 });
  }
  s.tube(p, (q) => fat * (q < 0.12 ? 0.86 + q * 1.6 : 1.06 - q * 0.62), { ...skin, paint: (u, vv, x, y) => { const a = plain(u, vv, x, y) ?? {}; return { ...a, add: (a.add ?? 0) + ((u * rings) % 1 < 0.24 ? -0.9 : 0.1) }; } });
  s.blob(p[0]!, fat * 1.15, fat * 1.02, { ...skin, base: k.tone + 0.3 }, 0, 1);
  s.bake();
  const h = p[0]!, ga = gaze(act, t);
  if (v('smell') || v('arms')) for (let i = 0; i < 2 + v('arms'); i++) { const a = (i % 2 ? 1 : -1) * (0.45 + Math.floor(i / 2) * 0.4) + Math.sin(w + i) * 0.15; s.line([h[0] + fat * 0.6, h[1] + Math.sign(a) * fat * 0.5], [h[0] + fat + Math.cos(a) * L * 0.11, h[1] + Math.sin(a) * L * 0.12], k.accent, 4.6); }
  if (v('jaws')) { const o = act === 'eat' || act === 'fight' ? Math.abs(Math.sin(w)) : 0.25; for (const q of [-1, 1]) s.tube([[h[0] + fat * 0.8, h[1] + q * fat * 0.45], [h[0] + fat * 1.5, h[1] + q * fat * (0.5 + o * 0.7)], [h[0] + fat * 1.9, h[1] + q * fat * 0.16 * (1 + o * 2)]], [fat * 0.24, fat * 0.2, 0.55], { ramp: 'ochre', base: 4.4 }); s.bake({ shadow: 0 }); } else if (act === 'eat') s.line([h[0] + fat, h[1]], [h[0] + fat * 0.5, h[1]], 'abyss', 0.4);
  if (v('eyes')) s.eye([h[0] + fat * 0.3, h[1] - fat * 0.3], clamp(eyeSize(k, L), 1, fat * 0.75), iris(k), ga.look, ga.lid, k.body);
  if (v('glow')) for (let i = 3; i < n; i += 3) s.pixel(p[i]!, 'mint', 6.8, 0.4);
}

function jelly({ s, k, act, t, w, L }: Ctx): void {
  const v = k.v, beat = act === 'move' || act === 'fear' ? Math.sin(w) : Math.sin(w) * 0.45, R0 = L * (0.3 + k.r(1) * 0.07), wide = R0 * (1 - beat * 0.15), tall = R0 * (0.72 + k.r(2) * 0.35) * (1 + beat * 0.13), top = -L * 0.16 - beat * L * 0.02;
  const n = 5 + v('arms') * 2 + Math.round(k.r(3) * 4), len = L * (0.32 + k.r(4) * 0.3 + v('arms') * 0.04);
  for (let i = 0; i < n; i++) {
    const q = (i / (n - 1)) * 2 - 1, p: V[] = [];
    for (let j = 0; j <= 6; j++) { const u = j / 6; p.push([q * wide * (0.86 - u * 0.3) + Math.sin(w - u * 4 + i * 0.8) * L * 0.045 * u, top + tall * 0.34 * (1 - q * q * 0.5) + u * len * (0.75 + 0.25 * hash2(i, k.id, 3)) * (1 - beat * 0.1)]); }
    s.tube(curve(p, 10), (u) => Math.max(0.55, L * 0.012 * (1 - u * 0.5)), { ramp: v('poison') ? 'coral' : k.accent, base: k.tone + (i % 2 ? 0.6 : 1.4), line: -1, paint: (u) => ({ add: v('poison') && (u * 9) % 1 > 0.6 ? 1.4 : -u * 0.6 }) });
  }
  s.bake({ shadow: 0 });
  // frilled arms under the bell
  if (v('hunt') || v('filter')) for (const q of [-0.35, 0.05, 0.4]) { const p: V[] = []; for (let j = 0; j <= 5; j++) { const u = j / 5; p.push([q * wide * 0.7 + Math.sin(w * 1 - u * 5 + q * 4) * L * 0.035, top + tall * 0.2 + u * len * 0.68]); } s.tube(curve(p, 10), (u) => L * 0.042 * (1 - u * 0.7) * (1 + 0.35 * Math.sin(u * 26 + w)), { ramp: k.belly, base: k.tone + 0.7, line: 1.8 }); }
  s.bake({ shadow: 0 });
  const dome: V[] = [], rim: V[] = [], scal = 5 + Math.round(k.r(5) * 5);
  for (let i = 0; i <= 18; i++) { const q = (i / 18) * 2 - 1; dome.push([q * wide * 1.0, top + tall * 0.42 - Math.sqrt(1 - q * q * 0.98) * tall]); rim.push([q * wide * 0.97, top + tall * (0.42 + 0.13 * (1 - q * q)) + Math.abs(Math.sin(q * scal * 1.57 + 1.57)) * L * 0.028 - beat * 1.2]); }
  const pat = v('pattern'), seed = k.id;
  s.membrane(dome, rim, {
    ramp: k.body, base: k.tone + 0.3, line: 1.6, paint: (u, vv) => {
      const c = (u - 0.5) * 2, round = Math.sqrt(Math.max(0, 1 - c * c * 0.9));
      let add = (0.35 - c) * 1.1 + (0.55 - vv) * 1.5 + round * 0.4 + (vv > 0.9 ? 0.9 : 0) - (vv > 0.72 && vv < 0.86 ? 0.8 : 0);
      const m = Math.abs(((c / (0.25 + round * 0.75)) * 2.4 + 9) % 1 - 0.5);
      if (pat && m < 0.1 + pat * 0.012 && vv > 0.16) return { ramp: k.accent, add: add + 0.5 };
      if (pat > 2 && noise2(c * 5 + 9, vv * 5, seed) > 0.68) return { ramp: k.belly, add: add + 0.6 };
      if (vv > 0.3 && vv < 0.62 && Math.abs(c) < 0.5 && Math.abs(Math.sin(c * 9)) > 0.45) { add += 1.1; return { ramp: k.accent, add }; }
      return { add };
    },
  }, 0, 0.1);
  s.bake({ shadow: 0.3 });
  for (let i = 0; i < 4; i++) s.pixel([-wide * (0.5 - i * 0.07), top + tall * (-0.22 - i * 0.07)], 'ice', 6.9);
  if (v('glow')) for (let i = 1; i < 18; i += 2) s.pixel(rim[i]!, 'mint', 6.9, 0.5);
  if (v('eyes')) { const ga = gaze(act, t); for (const q of [-0.3, 0.3]) s.eye([q * wide, top + tall * 0.18], clamp(eyeSize(k, L) * 0.8, 1, 3), iris(k), ga.look, ga.lid, k.body); }
}

function bug({ s, k, act, t, w, L }: Ctx): void {
  const v = k.v, legs = Math.max(3, 2 + v('legs')), segs = 4 + v('segments') * 2, ground = L * 0.24, hi = L * (0.1 + k.r(1) * 0.05 + v('plates') * 0.008), run = act === 'move' || act === 'fear' ? 1 : 0.06;
  const low = -L * (0.02 + v('legs') * 0.022) + Math.sin(w * 2) * run * L * 0.008, len = L * (0.3 + k.r(2) * 0.12), long = k.r(3), fly = v('wings') >= 2;
  const hard: Skin = hide(k, { base: k.tone + 0.15, gloss: 1, from: 0.5 }), plain = hard.paint!;
  const air = fly && act !== 'sleep' && act !== 'eat' && act !== 'die', oy = air ? -L * 0.06 + Math.sin(w) * 1.5 : 0;
  const leg = (i: number, near: boolean): void => {
    const q = i / (legs - 1 || 1), x = len * (0.5 - q * 0.95), ph = w * 1 + i * 2.1 + (near ? 0 : Math.PI), lift = Math.max(0, Math.sin(ph)) * run * L * 0.05, fwd = Math.cos(ph) * run * L * 0.06, out = (0.5 - q) * L * 0.16;
    const hip: V = [x, low + hi * 0.5 + oy], toe: V = air ? [x - L * 0.1, low + hi + L * 0.13 + oy] : [x + out + fwd, ground - lift], knee: V = [x + out * 0.6 + fwd * 0.4, low - L * (0.02 + v('legs') * 0.012) + oy];
    s.tube([hip, knee, toe], [L * 0.02, L * 0.018, 0.6], { ramp: k.body, base: k.tone + (near ? 0.3 : -0.9), line: near ? 1 : 0.6 });
  };
  if (v('legs')) { for (let i = 0; i < legs; i++) leg(i, false); s.bake({ shadow: 0 }); }
  const wing = (near: boolean): void => {
    const beat = air ? Math.sin(w * 1 + (near ? 0 : 0.5)) : -0.5, a = air ? -1.35 + beat * 0.75 : -0.12, n = L * (0.34 + v('wings') * 0.05), x = len * 0.14, y = low - hi * 0.6 + oy;
    for (const z of [0, 1]) { const b = a + z * 0.42, m = n * (1 - z * 0.25), dir: V = [-Math.cos(b) * 0.96, Math.sin(b)]; s.membrane([[x - z * 3, y], [x - z * 3 - L * 0.05, y + 1]], [[x + dir[0] * m, y + dir[1] * m - L * 0.03], [x + dir[0] * m * 0.9 - L * 0.07, y + dir[1] * m * 0.86 + L * 0.05]], { ramp: 'ice', base: 4.4, line: 2.4, paint: (u, vv) => ({ add: (vv * 5) % 1 < 0.18 || u < 0.2 ? -1.4 : vv > 0.8 && v('pattern') ? 0.4 : 0.3, ...(vv > 0.72 && v('pattern') ? { ramp: k.accent } : {}) }) }); }
    s.bake({ dim: near ? 0 : 1, shadow: 0 });
  };
  if (fly) wing(false);
  // segments overlap from tail to head like roof tiles
  for (let i = 0; i < segs; i++) {
    const q = i / (segs - 1), x = -len * 0.62 + q * len * 1.05, r = hi * (0.55 + Math.sin(0.5 + q * 2.1) * 0.5) * (1 + long * 0.1), y = low + Math.sin(w * 2 - q * 3) * run * 0.6 + oy - (act === 'sleep' ? Math.sin(q * 3) * hi * 0.3 : 0);
    s.tube([[x - len * 0.1, y], [x + len * 0.11, y]], (u) => r * (0.86 + 0.2 * Math.sin(u * 2.4)), { ...hard, paint: (u, vv, px, py) => { const a = plain(q, vv, px, py) ?? {}; return { ...a, add: (a.add ?? 0) + (u < 0.14 ? -1.2 : u > 0.8 ? 0.45 : 0) }; } }, i * 3);
  }
  // tail fan or sting
  if (v('poison') > 1) { const p = curve([[-len * 0.6, low + oy], [-len * 0.95, low - L * 0.06 + oy], [-len * 0.95, low - L * 0.24 + oy], [-len * 0.62, low - L * 0.3 + oy + (act === 'fight' ? Math.sin(w) * 4 : 0)]], 12); s.tube(p, (u) => L * 0.035 * (1 - u * 0.55), { ...hard, paint: (u) => ({ add: (u * 6) % 1 < 0.2 ? -1.2 : 0, ...(u > 0.86 ? { ramp: 'coral' as RampName } : {}) }) }, -4); } else if (!fly && !v('lungs')) { for (const q of [-0.4, 0, 0.4]) s.membrane([[-len * 0.66, low - 1], [-len * 0.66, low + 1]], [[-len * 0.66 - L * 0.11, low + (q - 0.16) * L * 0.18], [-len * 0.66 - L * 0.11, low + (q + 0.16) * L * 0.18]], fin(k, 3)); }
  const hx = len * 0.56, hy = low - hi * 0.06 + oy, hr = hi * (0.72 + k.r(5) * 0.22);
  s.blob([hx, hy], hr * 1.06, hr * 0.94, { ...hard, base: k.tone + 0.3 }, 0, segs * 3 + 2);
  s.bake();
  if (v('spikes')) for (let i = 1; i < segs; i += 1) { const x = -len * 0.62 + (i / (segs - 1)) * len * 1.05; s.tube([[x, low - hi * 0.8 + oy], [x - L * 0.03, low - hi * 0.9 - L * 0.035 * v('spikes') - 1 + oy]], [L * 0.022, 0.55], { ramp: 'ochre', base: 4.8 }); }
  if (v('shell')) { s.blob([-len * 0.06, low - hi * 0.35 + oy], len * 0.6, hi * (1 + v('shell') * 0.12), { ramp: 'ochre', base: k.tone + 0.3, gloss: 1, paint: (u, vv) => ({ add: Math.abs(((u * 4 + (vv > 0 ? 0.5 : 0)) % 1) - 0.5) > 0.42 ? -1.1 : 0.1 }) }); }
  s.bake({ shadow: 0.7 });
  if (v('legs')) { for (let i = 0; i < legs; i++) leg(i, true); s.bake({ shadow: 0.5 }); }
  if (fly) wing(true);
  // claws, feelers, jaws, eyes
  if (v('jaws') > 1 || v('arms') || v('hands')) { const snap = act === 'fight' || act === 'eat' ? Math.abs(Math.sin(w)) : 0.2, n = L * (0.05 + v('jaws') * 0.012), cx = hx + hr + L * 0.06, cy = hy + hr * 0.7; s.tube([[hx + hr * 0.3, hy + hr * 0.6], [hx + hr + L * 0.02, hy + hr * 1.1], [cx, cy]], [L * 0.025, L * 0.022, L * 0.022], hard); s.blob([cx + n * 0.3, cy], n, n * 0.72, hard); s.tube([[cx + n * 0.8, cy - n * 0.3], [cx + n * 1.9, cy - n * (0.3 + snap * 0.7)]], [n * 0.36, 0.6], hard); s.tube([[cx + n * 0.8, cy + n * 0.3], [cx + n * 1.9, cy + n * (0.1 + snap * 0.5)]], [n * 0.36, 0.6], hard); s.bake({ shadow: 0.5 }); }
  for (const q of [0, 1]) { const a = 0.75 - q * 0.35 + Math.sin(w + q * 2) * 0.14, n = L * (0.14 + v('smell') * 0.03); const p = curve([[hx + hr * 0.5, hy - hr * 0.6], [hx + hr * 0.5 + Math.cos(a) * n * 0.7, hy - hr * 0.6 - Math.sin(a) * n], [hx + hr * 0.5 + Math.cos(a) * n * 1.4, hy - hr * 0.6 - Math.sin(a) * n * 0.9]], 8); for (let i = 1; i < p.length; i++) s.line(p[i - 1]!, p[i]!, k.accent, 4.4 - q); }
  const ga = gaze(act, t);
  if (v('eyes')) s.eye([hx + hr * 0.34, hy - hr * 0.3], clamp(eyeSize(k, L) * 1.1, 1, hr * 0.62), iris(k), ga.look, ga.lid, k.body);
  void t;
}

const PLANS: Record<Plan, Draw> = {
  cell: plants.ball, film: plants.film, ball: plants.ball, sponge: plants.sponge, polyp: plants.polyp, weed: plants.weed, moss: plants.moss, fern: plants.fern, tree: plants.tree,
  jelly, worm, snail, squid, bug, fish, beast: land.beast, flyer: land.flyer, folk: land.folk,
};
