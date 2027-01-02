import { HUES, steady } from './hue';
import type { Bitmap } from '../bitmap';
import type { RampName } from '../palette';
import { T, planOf, type Genome, type Plan, type Trait } from '../../sim/traits';
import { hash2, noise2 } from '../../sim/rng';
import { Sculpt, along, clamp, curve, wavy, type Skin, type V } from './sculpt';
import * as plants from './plants';
import * as land from './land';

/** What a body is doing. Every one of these has a reason in the simulation. */
export type Act = 'idle' | 'move' | 'eat' | 'sleep' | 'fight' | 'fear' | 'die' | 'birth' | 'court';
export const ACT_FRAMES: Record<Act, number> = { idle: 8, move: 8, eat: 6, sleep: 4, fight: 6, fear: 6, die: 8, birth: 8, court: 8 };
export const ACT_SECONDS: Record<Act, number> = { idle: 2, move: 0.9, eat: 0.9, sleep: 3.2, fight: 0.6, fear: 0.45, die: 2.2, birth: 2.4, court: 1.4 };
export const TAU = Math.PI * 2;

export { HUES } from './hue';
/** Everything a drawing needs to know about one kind of creature. */
export interface Look {
  plan: Plan; id: number; root: number; g: Genome;
  body: RampName; belly: RampName; accent: RampName; tone: number; skin: number;
  v: (k: Trait) => number;
  r: (k: number) => number; // steady random numbers that belong to this species
}
/** `self` marks one individual: the same body, a little darker or lighter, with its own spots. */
export function lookOf(g: Genome, id: number, root = id, self = 0): Look {
  const [body, belly, accent] = HUES[g[T.hue]! % 12]!;
  return { plan: planOf(g), id, root, g, body, belly, accent: self % 3 === 1 ? HUES[(g[T.hue]! + 5) % 12]![2] : accent, skin: self ? id + self * 977 : id, tone: 3.1 + g[T.tone]! * 0.32 + (self ? ((self * 7) % 5 - 2) * 0.34 : 0), v: (k) => g[T[k]]!, r: steady(id, root) };
}
/** Skin of the whole animal: countershading, its own pattern, and a little life in every patch. */
export function hide(k: Look, o: Partial<Skin> = {}): Skin {
  const p = k.v('pattern'), a = k.accent, seed = k.skin, n = 3 + Math.round(k.r(30) * 5);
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
  const ashore = k.v('lungs') > 0 && k.v('skin') > 0 && !k.v('root'); // the first to breathe air look like it, wherever they are
  const draw = ashore && k.plan === 'fish' ? land.wader : ashore && (k.plan === 'squid' || k.plan === 'jelly') ? land.strider : PLANS[k.plan];
  draw(c);
  return s.out;
}
export interface Ctx { s: Sculpt; k: Look; act: Act; t: number; w: number; L: number }
type Draw = (c: Ctx) => void;

const wag = (act: Act): number => (act === 'move' ? 1 : act === 'fear' || act === 'fight' ? 1.35 : act === 'sleep' ? 0.12 : act === 'die' ? 0.05 : 0.38);

/** Five ways to be a fish: arrow, disc, eel, balloon, and the long-finned glider of open water. */
function fish({ s, k, act, t, w, L }: Ctx): void {
  const v = k.v, kind = Math.min(4, Math.floor(((k.r(1) - 0.1) / 0.8) * 5)), plated = v('plates') > 1;
  const deep = L * ([0.15, 0.31, 0.075, 0.27, 0.13][kind]! + k.r(2) * 0.05 + (plated ? 0.03 : 0)), front = L * [0.46, 0.32, 0.5, 0.34, 0.48][kind]!, whole = L * [0.82, 0.54, 1, 0.58, 0.84][kind]!;
  const amp = wag(act) * L * [0.045, 0.03, 0.1, 0.022, 0.05][kind]!, bow = [4.2, 3, 8.4, 2.4, 3.8][kind]!;
  const body: V[] = [], n = 18;
  for (let i = 0; i <= n; i++) { const q = i / n; body.push([front - whole * q, Math.sin(w - q * bow) * amp * (kind === 2 ? 0.35 + q * 0.9 : 0.12 + q * q * 1.6)]); }
  const nose = [0.34, 0.24, 0.6, 0.62, 0.3][kind]! + k.r(5) * 0.16, prof = [[nose, 0.82, 1, 0.9, 0.62, 0.34, 0.17], [nose, 0.78, 1, 0.98, 0.72, 0.36, 0.16], [nose * 1.3, 1, 1, 0.96, 0.86, 0.66, 0.22], [nose, 0.94, 1, 0.97, 0.76, 0.38, 0.16], [nose, 0.74, 1, 0.92, 0.62, 0.3, 0.11]][kind]!.map((q) => q * deep);
  const at = (q: number): V => body[Math.round(clamp(q, 0, 1) * n)]!, R0 = (q: number): number => along(prof, q);
  const tail = body[n]!, before = body[n - 2]!, tl = Math.hypot(tail[0] - before[0], tail[1] - before[1]) || 1, ux = (tail[0] - before[0]) / tl, uy = (tail[1] - before[1]) / tl, f = 0.8 + v('fins') * 0.13, flare = act === 'fear' || act === 'court' || act === 'fight' ? 1.25 : 1;
  const spread = L * (kind === 2 ? 0.05 : 0.14 + k.r(7) * 0.08) * f, long = L * (kind === 2 ? 0.06 : 0.14 + k.r(8) * 0.09), fork = kind === 4 ? 0.9 : k.r(9), lag = Math.sin(w - bow - 1) * amp * 0.9;
  const pect = (near: boolean): void => {
    const b = at(0.27), flap = Math.sin(w * (act === 'idle' ? 1 : 0.5) + (near ? 0 : 1)) * 0.35, a = (kind === 4 ? 0.5 : 0.9) + flap, m = L * (0.12 + v('fins') * 0.03 + k.r(10) * 0.05 + (kind === 4 ? 0.1 : 0)), y = b[1] + R0(0.27) * 0.42;
    s.membrane([[b[0] + m * 0.16, y], [b[0] - m * 0.1, y + 1], [b[0] - m * 0.34, y]], [[b[0] - Math.cos(a) * m * 0.7, y + Math.sin(a) * m], [b[0] - Math.cos(a) * m * 1.05, y + Math.sin(a) * m * 0.86], [b[0] - Math.cos(a) * m * 1.15, y + Math.sin(a) * m * 0.45]], fin(k, 5));
    s.bake({ dim: near ? 0 : 1.2, shadow: near ? 1 : 0 });
  };
  // fins that learned to hold: a thin arm under the head, and a hand with real fingers
  const grip = (near: boolean): void => {
    const b = at(0.2), len = L * (0.13 + v('arms') * 0.028), busy = act === 'eat' || act === 'fight', sway = Math.sin(w * (busy ? 1 : 0.5) + (near ? 0 : 1.2)), from: V = [b[0] - (near ? 0 : L * 0.05), b[1] + R0(0.2) * 0.62], a = (busy ? 0.35 : 0.95) + sway * 0.2;
    const elbow: V = [from[0] - len * 0.25, from[1] + len * 0.62], palm: V = [elbow[0] + Math.cos(a) * len * 0.85, elbow[1] + Math.sin(a) * len * (busy ? -0.1 : 0.45)], d = Math.max(1.1, L * 0.022);
    s.tube(curve([from, elbow, palm], 8), [d * 1.25, d, d * 0.8], { ramp: k.body, base: k.tone + 0.4 });
    if (v('hands')) for (const q of [-0.7, 0, 0.7]) s.line(palm, [palm[0] + Math.cos(q + (busy ? 0 : 0.5)) * L * 0.055, palm[1] + Math.sin(q + (busy ? 0 : 0.5)) * L * 0.055], k.accent, 5);
    else s.blob(palm, d * 1.2, d * 1.1, { ramp: k.accent, base: 4.4 });
    s.bake({ dim: near ? 0 : 1.2, shadow: near ? 1 : 0 });
  };
  const held = v('hands') > 0 || v('arms') > 1;
  if (v('fins') > 0) pect(false);
  if (held) grip(false);
  const tips: V[] = [], base: V[] = [];
  for (let i = 0; i <= 8; i++) {
    const q = i / 4 - 1, e = Math.abs(q), m = long * (fork > 0.55 ? 0.34 + 0.8 * e * e : fork > 0.28 ? 1 - 0.28 * e * e : 0.75 + 0.35 * Math.cos(q * 5)) * (0.94 + 0.06 * Math.sin(i * 2.2));
    base.push([tail[0] - uy * q * deep * 0.18 - ux * 1.5, tail[1] + ux * q * deep * 0.18 - uy * 1.5]);
    tips.push([tail[0] + ux * m - uy * q * spread, tail[1] + uy * m + ux * q * spread + lag * 0.4]);
  }
  s.membrane(base, tips, fin(k, 9));
  // back and belly fins follow the line of the body
  const edge = (from: number, to: number, high: number, side: 1 | -1, lean: number, rays: number, shape: number): void => {
    const b: V[] = [], e: V[] = [], m = 9;
    for (let i = 0; i <= m; i++) { const q = i / m, u = from + (to - from) * q, p = at(u), r = R0(u), hh = high * flare * (shape > 0.5 ? Math.sin(Math.min(1, q * 1.6 + 0.22) * 2.2) : 1 - q * 0.6) * (v('spikes') && i % 2 ? 0.66 : 1); b.push([p[0], p[1] + side * (r - 1.2)]); e.push([p[0] - hh * lean + Math.sin(w - i * 0.5) * 0.5, p[1] + side * (r + hh)]); }
    s.membrane(b, e, fin(k, rays, v('display') > 1 && side < 0 ? k.belly : k.accent));
  };
  const sail = L * (0.06 + k.r(11) * 0.07 + v('display') * 0.03);
  if (v('fins') > 0 || v('spikes')) {
    if (kind === 1) { edge(0.36, 0.86, sail * 1.9, -1, 1.3, 9, 0); edge(0.42, 0.86, sail * 1.7, 1, 1.3, 8, 0); } else if (kind === 2) { edge(0.18, 0.98, sail * 0.55, -1, 0.3, 22, 1); edge(0.42, 0.98, sail * 0.45, 1, 0.3, 16, 1); } else if (kind === 4) { edge(0.3, 0.5, sail * 1.7, -1, 1, 4, 0); edge(0.74, 0.84, sail * 0.5, -1, 1, 3, 0); edge(0.66, 0.8, sail * 0.6, 1, 1, 3, 0); } else { edge(0.24, 0.7, sail * (kind === 3 ? 0.7 : 1.1), -1, 0.62, 8, k.r(13)); if (v('fins') > 1) edge(0.58, 0.78, sail * 0.8, 1, 0.9, 4, 0); }
  }
  s.bake({ shadow: 0 });
  const skin = hide(k);
  s.tube(body, (q) => Math.max(0.8, R0(q)), skin);
  if (v('jaws') > 1) s.blob([at(0.06)[0], at(0.06)[1] + R0(0.06) * 0.6], L * (0.07 + v('jaws') * 0.012), R0(0.1) * 0.5, skin, -0.2);
  s.bake();
  if (plated || v('shell')) {
    const m = 2 + v('plates') + v('shell') * 2, hard: Skin = { ramp: k.r(14) > 0.5 ? 'stone' : 'ochre', base: k.tone + 0.3, gloss: 0.6, line: 1, paint: (u, vv) => ({ add: u < 0.1 ? 0.8 : vv < -0.5 ? 0.4 : hash2(Math.round(u * 9), Math.round(vv * 6), 3) > 0.8 ? -0.5 : 0 }) };
    for (let i = m; i >= 0; i--) { const q = 0.06 + i * 0.075, p = at(q), r = R0(q); s.blob([p[0], p[1] - r * 0.14], L * 0.052, r * 0.92, hard, 0.06, 30 - i * 2); }
    s.bake({ shadow: 0.9 });
  }
  if (v('spikes')) for (let i = 4; i < 14; i += 3 - Math.min(1, v('spikes') - 1)) { const p = body[i]!, r = R0(i / n); s.line([p[0], p[1] - r], [p[0] - L * 0.05, p[1] - r - L * 0.05 * v('spikes')], 'ice', 5.6); if (kind === 3) s.line([p[0], p[1] + r * 0.7], [p[0] - L * 0.03, p[1] + r + L * 0.03 * v('spikes')], 'ice', 4.6); }
  if (held) grip(true); if (v('fins') > 0) pect(true);
  const g1 = at(0.2), hr = R0(0.2);
  for (let i = -3; i <= 3; i++) s.pixel([g1[0] - (1 - (i * i) / 12) * 2, g1[1] + (i / 3.4) * hr * 0.66], k.body, 1.5);
  const open = act === 'eat' ? Math.abs(Math.sin(w)) : act === 'fight' ? 0.8 : 0.1, my = body[0]![1] + prof[0]! * (0.25 + k.r(15) * 0.3), ml = L * (0.045 + v('jaws') * 0.02), mx = body[0]![0] + prof[0]! * 0.94;
  for (let j = 0; j <= Math.round(open * L * 0.05); j++) s.line([mx - ml * (1 - j * 0.12), my + j * 0.4], [mx, my + j], 'abyss', j ? 0.8 : 0.4);
  if (v('jaws') > 2 && L > 30) for (let q = 0; q < 4; q++) s.pixel([mx - q * ml * 0.28, my + 1 + open], 'ice', 6.6);
  const e = v('eyes') ? Math.max(1.2, eyeSize(k, L) * 1.1) : 0, ga = gaze(act, t), ey = at(0.1), er = R0(0.1);
  if (e) s.eye([ey[0], ey[1] - er * 0.26], clamp(e, 1, Math.max(1.2, er * 0.56)), iris(k), ga.look, ga.lid, k.body);
  if (v('arms') || v('smell') > 2) for (let i = 0; i < 1 + v('arms'); i++) { const a = 0.6 + i * 0.35 + Math.sin(w + i) * 0.2; s.line([mx - ml, my + 1], [mx - ml + Math.cos(a) * L * 0.1, my + 1 + Math.sin(a) * L * 0.13], k.accent, 4); }
  if (v('glow')) { const p = at(0.05), r = R0(0.05); s.line([p[0], p[1] - r * 0.8], [p[0] + L * 0.1, p[1] - r - L * 0.1], k.body, 2.4); s.blob([p[0] + L * 0.11, p[1] - r - L * 0.1], Math.max(1.3, L * 0.025), Math.max(1.3, L * 0.025), { ramp: 'mint', glow: 2.4, line: -1 }); s.bake({ shadow: 0 }); for (let i = 5; i < 15; i += 2) s.pixel([body[i]![0], body[i]![1] + R0(i / n) * 0.5], 'mint', 6.6, 0.3); }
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
  // a plain thread, a ruffled leaf, a fat grub, a whip, or a hammer-headed ribbon
  const kind = Math.floor(hash2(k.id, 62, 911) * 5), F = [1, 0.95, 2, 0.55, 0.9][kind]!, reach = [1, 0.95, 0.68, 1.1, 1][kind]!;
  const v = k.v, fat = L * (0.05 + k.r(1) * 0.035) * F, amp = L * (act === 'sleep' ? 0.05 : 0.1) * (act === 'idle' ? 0.6 : 1) * (kind === 2 ? 0.35 : kind === 3 ? 1.25 : 1), rings = 6 + v('segments') * 4, n = 20, p: V[] = [];
  const curl = act === 'sleep' || act === 'die' ? 1.6 : 0;
  for (let i = 0; i <= n; i++) { const q = i / n, a = q * curl * 2.6; p.push(curl ? [Math.cos(a) * L * 0.2 * (1 - q * 0.3), Math.sin(a) * L * 0.2 * (1 - q * 0.3)] : [L * (0.46 - 0.92 * q) * reach, Math.sin(w - q * (kind === 3 ? 12 : 8.5)) * amp * (0.35 + q * 0.8)]); }
  const skin = hide(k, { from: 0.4 }), plain = skin.paint!;
  if (kind === 1 || kind === 4) { // a wide ruffled hem that carries it through the water
    for (const side of [-1, 1]) { const b: V[] = [], e: V[] = []; for (let i = 0; i <= n; i++) { const a = p[i]!, q = i / n, h = fat * (kind === 1 ? 2.3 : 1.25) * Math.sin(0.25 + q * 2.7) * (1 + 0.22 * Math.sin(w * 2 - i * 1.5 + side)); b.push(a); e.push([a[0], a[1] + side * h]); } s.membrane(b, e, { ramp: side < 0 ? k.body : k.belly, base: k.tone + (side < 0 ? 0.5 : -0.3), line: 1.5, paint: (u, vv) => (vv > 0.8 ? { ramp: k.accent, add: 1 } : { add: (u * 15) % 1 < 0.3 ? -0.7 : 0.3 }) }); }
    s.bake({ shadow: 0 });
  }
  // bristles or little paddles on every ring
  if (kind !== 1 && kind !== 4 && (v('segments') || v('spikes') || v('fins'))) for (const side of [1, -1]) {
    for (let i = 2; i < n - 1; i++) { const a = p[i]!, b = p[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, len = fat * (1.1 + v('spikes') * 0.5 + v('fins') * 0.5) * (1 - (i / n) * 0.4), sw = Math.sin(w * 2 - i * 0.9) * 0.5; s.tube([[a[0] + nx * side * fat * 0.7, a[1] + ny * side * fat * 0.7], [a[0] + (nx * side - sw * 0.5) * (fat + len) * 0.9, a[1] + ny * side * (fat + len)]], [v('fins') ? fat * 0.34 : 0.7, 0.55], { ramp: v('spikes') ? 'ice' : k.accent, base: k.tone + 0.9, line: 1.6 }); }
    s.bake({ dim: side > 0 ? 0.9 : 0, shadow: 0 });
  }
  s.tube(p, (q) => fat * (q < 0.12 ? 0.86 + q * 1.6 : 1.06 - q * 0.62), { ...skin, paint: (u, vv, x, y) => { const a = plain(u, vv, x, y) ?? {}; return { ...a, add: (a.add ?? 0) + ((u * rings) % 1 < 0.24 ? -0.9 : 0.1) }; } });
  s.blob(p[0]!, fat * 1.15, fat * 1.02, { ...skin, base: k.tone + 0.3 }, 0, 1);
  s.bake();
  const h = p[0]!, ga = gaze(act, t);
  if (kind === 4) { s.tube(curve([[h[0] - fat, h[1] - L * 0.13], [h[0] + fat * 0.9, h[1]], [h[0] - fat, h[1] + L * 0.13]], 8), [fat * 0.5, fat * 0.95, fat * 0.5], { ...skin, base: k.tone + 0.5 }, 3); s.bake({ shadow: 0.4 }); }
  if (kind === 2) for (let i = 2; i < n - 2; i += 3) { const a = p[i]!; s.blob([a[0], a[1] - fat * 0.75], fat * 0.24, fat * 0.22, { ramp: k.accent, base: k.tone + 1.3, gloss: 1 }); } s.bake({ shadow: 0.3 });
  if (v('smell') || v('arms')) for (let i = 0; i < 2 + v('arms'); i++) { const a = (i % 2 ? 1 : -1) * (0.45 + Math.floor(i / 2) * 0.4) + Math.sin(w + i) * 0.15; s.line([h[0] + fat * 0.6, h[1] + Math.sign(a) * fat * 0.5], [h[0] + fat + Math.cos(a) * L * 0.11, h[1] + Math.sin(a) * L * 0.12], k.accent, 4.6); }
  if (v('jaws')) { const o = act === 'eat' || act === 'fight' ? Math.abs(Math.sin(w)) : 0.25; for (const q of [-1, 1]) s.tube([[h[0] + fat * 0.8, h[1] + q * fat * 0.45], [h[0] + fat * 1.5, h[1] + q * fat * (0.5 + o * 0.7)], [h[0] + fat * 1.9, h[1] + q * fat * 0.16 * (1 + o * 2)]], [fat * 0.24, fat * 0.2, 0.55], { ramp: 'ochre', base: 4.4 }); s.bake({ shadow: 0 }); } else if (act === 'eat') s.line([h[0] + fat, h[1]], [h[0] + fat * 0.5, h[1]], 'abyss', 0.4);
  if (v('eyes')) s.eye([h[0] + fat * 0.3, h[1] - fat * 0.3], clamp(eyeSize(k, L), 1, fat * 0.75), iris(k), ga.look, ga.lid, k.body);
  if (v('glow')) for (let i = 3; i < n; i += 3) s.pixel(p[i]!, 'mint', 6.8, 0.4);
}

/** Six ways to be a bell: dome, saucer, lantern, box, crown, and the glass berry with its rows of combs. */
const BELLS: { w: number; h: number; n: number; len: number; round: number; frill: number }[] = [
  { w: 1, h: 1, n: 1, len: 1, round: 2, frill: 1 }, { w: 1.34, h: 0.52, n: 2.1, len: 0.5, round: 2.6, frill: 1.5 }, { w: 0.68, h: 1.5, n: 0.5, len: 1.25, round: 2.2, frill: 0.7 },
  { w: 0.82, h: 1.02, n: 0, len: 1.35, round: 5, frill: 0 }, { w: 0.96, h: 1.2, n: 1.2, len: 0.62, round: 1.35, frill: 0.8 }, { w: 0.72, h: 1, n: 0, len: 1.5, round: 2, frill: 0 },
];
function jelly({ s, k, act, t, w, L }: Ctx): void {
  const kind = Math.floor(hash2(k.id, 61, 911) * BELLS.length), B = BELLS[kind]!;
  const v = k.v, beat = (act === 'move' || act === 'fear' ? Math.sin(w) : Math.sin(w) * 0.45) * (kind === 5 ? 0.3 : 1), R0 = L * (0.3 + k.r(1) * 0.07), wide = R0 * B.w * (1 - beat * 0.15), tall = R0 * B.h * (0.72 + k.r(2) * 0.35) * (1 + beat * 0.13), top = -L * 0.16 - beat * L * 0.02;
  const n = B.n ? Math.round((5 + v('arms') * 2 + k.r(3) * 4) * B.n) : kind === 3 ? 4 : 2, len = L * (0.32 + k.r(4) * 0.3 + v('arms') * 0.04) * B.len;
  for (let i = 0; i < n; i++) {
    const q = (i / (n - 1)) * 2 - 1, p: V[] = [];
    for (let j = 0; j <= 6; j++) { const u = j / 6; p.push([q * wide * (0.86 - u * 0.3) + Math.sin(w - u * 4 + i * 0.8) * L * 0.045 * u, top + tall * 0.34 * (1 - q * q * 0.5) + u * len * (0.75 + 0.25 * hash2(i, k.id, 3)) * (1 - beat * 0.1)]); }
    s.tube(curve(p, 10), (u) => Math.max(0.55, L * (B.n ? 0.012 : 0.022) * (1 - u * 0.5)), { ramp: v('poison') ? 'coral' : k.accent, base: k.tone + (i % 2 ? 0.6 : 1.4), line: -1, paint: (u) => ({ add: v('poison') && (u * 9) % 1 > 0.6 ? 1.4 : -u * 0.6 }) });
  }
  s.bake({ shadow: 0 });
  // frilled arms under the bell
  if (B.frill && (v('hunt') || v('filter'))) for (const q of [-0.35, 0.05, 0.4]) { const p: V[] = []; for (let j = 0; j <= 5; j++) { const u = j / 5; p.push([q * wide * 0.7 + Math.sin(w * 1 - u * 5 + q * 4) * L * 0.035, top + tall * 0.2 + u * len * 0.68]); } s.tube(curve(p, 10), (u) => L * 0.042 * B.frill * (1 - u * 0.7) * (1 + 0.35 * Math.sin(u * 26 + w)), { ramp: k.belly, base: k.tone + 0.7, line: 1.8 }); }
  s.bake({ shadow: 0 });
  const dome: V[] = [], rim: V[] = [], scal = 5 + Math.round(k.r(5) * 5);
  for (let i = 0; i <= 18; i++) { const q = (i / 18) * 2 - 1; dome.push([q * wide * 1.0, top + tall * 0.42 - Math.pow(1 - Math.pow(Math.abs(q), B.round) * 0.99, 1 / Math.min(B.round, 2)) * tall * (kind === 4 && Math.abs(q) < 0.25 ? 1.14 - Math.abs(q) * 0.5 : 1)]); rim.push([q * wide * 0.97, top + tall * (0.42 + (kind === 5 ? 1.15 : kind === 1 ? 0.3 : 0.13) * (kind === 5 ? Math.sqrt(1 - q * q * 0.98) : 1 - q * q)) + Math.abs(Math.sin(q * scal * 1.57 + 1.57)) * L * 0.028 - beat * 1.2]); }
  const pat = v('pattern'), seed = k.id;
  s.membrane(dome, rim, {
    ramp: k.body, base: k.tone + 0.3, line: 1.6, paint: (u, vv) => {
      const c = (u - 0.5) * 2, round = Math.sqrt(Math.max(0, 1 - c * c * 0.9));
      let add = (0.35 - c) * 1.1 + (0.55 - vv) * 1.5 + round * 0.4 + (vv > 0.9 ? 0.9 : 0) - (vv > 0.72 && vv < 0.86 ? 0.8 : 0);
      const m = Math.abs(((c / (0.25 + round * 0.75)) * 2.4 + 9) % 1 - 0.5);
      if (kind === 5) return m < 0.13 ? { ramp: (['coral', 'ochre', 'mint', 'lagoon', 'violet'] as RampName[])[Math.floor((((vv * 2.2 - t * 2) % 1) + 1) % 1 * 5)]!, add: add + ((vv * 14 - t * 8) % 2 < 0 ? 1.4 : 0.9) } : { add: add - 0.2 };
      if (kind === 4 && vv > 0.5 && vv < 0.58) return { add: add - 1.5 };
      if (kind === 1 && vv < 0.9 && Math.hypot(c * 1.6, (vv - 0.35) * 2) < 0.5 && Math.hypot(c * 1.6, (vv - 0.35) * 2) > 0.28) return { ramp: k.accent, add: add + 1 };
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

/** Jointed bodies. The genes decide which: shield crawler, shrimp, crab, beetle, hunter with a sting, many-legs, or wings. */
function bug(c: Ctx): void {
  const { s, k, act, w, L } = c, v = k.v, air = v('lungs') > 0 || v('skin') > 1, fly = v('wings') >= 2, claws = v('arms') > 0 || v('jaws') > 1 || v('hands') > 0;
  const hard: Skin = hide(k, { base: k.tone + 0.15, gloss: 1, from: 0.55 }), coat = hard.paint!, run = act === 'move' || act === 'fear' ? 1 : 0.05, ground = L * 0.3, down = act === 'sleep' || act === 'die';
  const kind = fly ? 'wing' : claws && v('legs') >= 2 && !air && k.r(1) > 0.35 ? 'crab' : v('poison') > 1 && v('legs') ? 'sting' : v('segments') >= 3 ? 'many' : air ? 'beetle' : v('legs') >= 2 && k.r(1) > 0.5 ? 'shrimp' : 'shield';
  const ga = gaze(act, c.t), es = clamp(eyeSize(k, L) * 1.15, 1.1, L * 0.075);
  /** A leg with a knee that rises above its hip, as jointed things have. */
  const leg = (hip: V, out: number, ph: number, near: boolean, high = 0.07, thick = 0.024): void => {
    const lift = Math.max(0, Math.sin(ph)) * run * L * 0.05, fwd = Math.cos(ph) * run * L * 0.045, foot: V = [hip[0] + out * L + fwd, ground - lift], knee: V = [hip[0] + out * L * 0.62 + fwd * 0.5, Math.min(hip[1] - L * high * (down ? 0.2 : 1), ground - L * 0.05)];
    s.tube([hip, knee], [L * thick * 1.15, L * thick], { ramp: k.body, base: k.tone + (near ? 0.3 : -0.8), line: 1 }); s.tube([knee, foot], [L * thick * 0.95, Math.max(0.6, L * thick * 0.4)], { ramp: near ? k.accent : k.body, base: k.tone + (near ? 0.2 : -0.9), line: 1 });
  };
  const feelers = (p: V, m: number, up: number): void => { for (const q of [0, 1]) { const a = up - q * 0.35 + Math.sin(w + q * 2) * 0.14, e = curve([p, [p[0] + Math.cos(a) * m * 0.6, p[1] - Math.sin(a) * m], [p[0] + Math.cos(a) * m * 1.5, p[1] - Math.sin(a) * m * 0.85]], 9); for (let i = 1; i < e.length; i++) s.line(e[i - 1]!, e[i]!, k.accent, 4.6 - q * 1.4); } };
  const claw = (p: V, a: number, m: number, near: boolean): void => { const snap = act === 'fight' || act === 'eat' ? 0.25 + Math.abs(Math.sin(w)) * 0.5 : 0.28, sk = { ...hard, base: k.tone + (near ? 0.4 : -0.5) }; s.blob([p[0] + Math.cos(a) * m * 0.5, p[1] - Math.sin(a) * m * 0.5], m * 0.72, m * 0.52, sk, -a, 2); for (const q of [1, -1]) { const b = a + q * snap; s.tube([[p[0] + Math.cos(a) * m * 0.8, p[1] - Math.sin(a) * m * 0.8], [p[0] + Math.cos(b) * m * 1.5, p[1] - Math.sin(b) * m * 1.5], [p[0] + Math.cos(a + q * snap * 0.35) * m * 1.95, p[1] - Math.sin(a + q * snap * 0.35) * m * 1.95]], [m * 0.3, m * 0.24, 0.6], { ...sk, ramp: k.accent }); } };
  const spikes = (p: V, a: number): void => { if (v('spikes')) s.tube([p, [p[0] + Math.cos(a) * L * 0.035 * (1 + v('spikes')), p[1] - Math.sin(a) * L * 0.035 * (1 + v('spikes'))]], [L * 0.022, 0.55], { ramp: 'ochre', base: 4.8 }); };

  if (kind === 'crab') {
    const bw = L * (0.24 + k.r(2) * 0.05), bh = L * (0.13 + k.r(3) * 0.04 + v('plates') * 0.008), y = ground - bh * 1.15 - (down ? -L * 0.05 : L * 0.03) + Math.sin(w * 2) * run * L * 0.008;
    for (let i = 0; i < 3; i++) for (const d of [-1, 1]) leg([d * bw * (0.5 + i * 0.1), y + bh * 0.45], d * (0.2 + i * 0.05), w + i * 2.1 + (d > 0 ? 0 : 3.1), i < 2, 0.09 - i * 0.02, 0.026);
    s.bake({ shadow: 0 });
    for (const d of [-1, 1]) { const up = act === 'fight' || act === 'fear' || act === 'court' ? 1 : 0.35 + 0.1 * Math.sin(w + d), e: V = [d * bw * 1.35, y - L * 0.02 - up * L * 0.07], big = (d > 0) === (k.r(4) > 0.5) ? 1.3 : 0.9; s.tube([[d * bw * 0.7, y + bh * 0.1], e], [L * 0.032, L * 0.028], hard); claw(e, d > 0 ? 1.1 : Math.PI - 1.1, L * 0.085 * big * (1 + v('jaws') * 0.05), true); }
    s.bake({ shadow: 0.4 });
    s.blob([0, y], bw, bh, { ...hard, paint: (u, vv, px, py) => { const a = coat(u, vv, px, py) ?? {}, q = Math.abs(u - 0.5); return { ...a, add: (a.add ?? 0) + (vv > 0.35 && vv < 0.48 ? -1 : Math.abs(q - 0.2 - vv * 0.08) < 0.018 ? -0.8 : 0) }; } }); s.bake({ shadow: 0.8 });
    for (let i = -2; i <= 2; i++) spikes([i * bw * 0.36, y - bh * 0.86], Math.PI / 2 - i * 0.25); s.bake({ shadow: 0 });
    for (const d of [-1, 1]) { const p: V = [d * bw * 0.26 + bw * 0.12, y - bh - L * 0.035]; s.line([p[0], y - bh * 0.7], p, k.body, 3.4); if (v('eyes')) s.eye(p, Math.max(1.2, es * 0.75), iris(k), ga.look, ga.lid, k.body); }
    s.line([-bw * 0.12 + bw * 0.12, y + bh * 0.25], [bw * 0.28, y + bh * 0.25], 'abyss', 0.6 + (act === 'eat' ? Math.sin(w * 2) : 0));
    return;
  }
  if (kind === 'shield') { // a low roof of plates with a wide head shield
    const len = L * 0.8, y = ground - L * 0.1, n = 7 + v('segments') * 2, high = L * (0.13 + k.r(2) * 0.08 + v('plates') * 0.01);
    for (let i = 0; i < 9; i++) { const x = -len * 0.42 + i * len * 0.095; s.tube([[x, y], [x + L * 0.03, y + L * 0.05], [x + L * 0.01 + Math.cos(w - i * 0.8) * L * 0.035 * run, ground - Math.max(0, Math.sin(w - i * 0.8)) * run * L * 0.03]], [L * 0.022, L * 0.018, 0.6], { ramp: i % 2 ? k.accent : k.body, base: k.tone + (i % 2 ? 0.3 : -0.8) }); } s.bake({ shadow: 0 });
    for (let i = 0; i < n; i++) { const q = i / (n - 1), x = -len * 0.5 + q * len * 0.62, r = high * (0.42 + 0.58 * Math.sin(0.35 + q * 1.5)); s.blob([x, y - r * 0.3], len * 0.075, r * 0.78, { ...hard, paint: (u, vv, px, py) => { const a = coat(q, vv, px, py) ?? {}; return { ...a, add: (a.add ?? 0) + (u < 0.42 ? -1.9 : u > 0.8 ? 0.8 : 0) }; } }, 0.25, i * 3); spikes([x - L * 0.02, y - r * 0.9], 2.1); }
    s.tube([[-len * 0.5, y - high * 0.1], [-len * 0.68, y + L * 0.01]], [high * 0.22, 0.6], hard, -3);
    const hx = len * 0.22; s.blob([hx, y - high * 0.26], L * 0.15, high * 0.9, { ...hard, base: k.tone + 0.3, paint: (u, vv, px, py) => { const a = coat(u, vv, px, py) ?? {}; return { ...a, add: (a.add ?? 0) + (Math.abs(vv - 0.42) < 0.08 ? -1.3 : vv > 0.5 ? 0.6 : 0) }; } }, 0.12, n * 3 + 2); s.bake({ soft: 0 });
    s.tube(curve([[hx + L * 0.1, y + L * 0.02], [hx - L * 0.06, y + L * 0.05], [hx - L * 0.24, y + L * 0.055]], 8), [L * 0.018, L * 0.02, 0.6], { ramp: 'ochre', base: k.tone + 0.8 }); s.bake({ shadow: 0 });
    feelers([hx + L * 0.14, y - L * 0.02], L * (0.12 + v('smell') * 0.03), 0.5); if (v('eyes')) s.eye([hx + L * 0.05, y - high * 0.46], Math.max(1.3, es), iris(k), ga.look, ga.lid, k.accent);
    return;
  }
  if (kind === 'shrimp') {
    const arch = L * (0.1 + k.r(2) * 0.05), n = 9, m: V[] = []; for (let i = 0; i <= n; i++) { const q = i / n, kick = act === 'fear' ? Math.max(0, Math.sin(w)) * 1.2 : 0; m.push([L * (0.24 - q * 0.56 + kick * q * q * 0.2), -Math.sin(q * 2.5 + 0.3) * arch + q * q * L * (0.17 + kick * 0.16) + Math.sin(w - q * 3) * L * 0.008]); }
    for (let i = 2; i < 8; i++) { const p = m[i]!; s.tube([[p[0], p[1] + L * 0.03], [p[0] + L * 0.02 + Math.sin(w * 2 - i) * L * 0.03, p[1] + L * (0.15 - i * 0.008)]], [L * 0.018, 0.6], { ramp: k.accent, base: k.tone + 0.4 }); } s.bake({ shadow: 0 });
    const e = m[n]!; for (const q of [-0.6, 0, 0.6]) s.membrane([[e[0], e[1] - 1], [e[0], e[1] + 1]], [[e[0] - L * 0.12, e[1] + (q - 0.22) * L * 0.16], [e[0] - L * 0.12, e[1] + (q + 0.22) * L * 0.16]], fin(k, 3));
    s.tube(m, (q) => L * (0.075 - q * 0.045) * (1 + v('plates') * 0.04), { ...hard, paint: (u, vv, px, py) => { const a = coat(u, vv, px, py) ?? {}; return { ...a, add: (a.add ?? 0) + (u > 0.28 && (u * 11) % 1 < 0.22 ? -1.2 : 0) }; } }); s.tube([m[0]!, [L * 0.4, m[0]![1] - L * 0.04]], [L * 0.05, 0.6], hard); s.bake();
    if (claws) { claw([L * 0.34, m[0]![1] + L * 0.1], 0.15, L * 0.055, true); s.tube([[m[1]![0], m[1]![1] + L * 0.05], [L * 0.27, m[0]![1] + L * 0.13], [L * 0.34, m[0]![1] + L * 0.1]], [L * 0.022, L * 0.018], hard); s.bake({ shadow: 0.4 }); }
    feelers([L * 0.3, m[0]![1] - L * 0.02], L * (0.2 + v('smell') * 0.05), 0.9); if (v('eyes')) s.eye([L * 0.26, m[0]![1] - L * 0.035], es, iris(k), ga.look, ga.lid, k.body);
    return;
  }
  // land bodies: head, chest, belly
  const hover = fly && !down && act !== 'eat', bob = hover ? Math.sin(w) * L * 0.02 - L * 0.08 : Math.sin(w * 2) * run * L * 0.008, y = ground - L * (down ? 0.07 : 0.15 + v('legs') * 0.012) + bob, slim = kind === 'wing' ? k.r(2) : 0.5, many = kind === 'many';
  const chest: V = [L * 0.08, y], hd: V = [L * (many ? 0.36 : 0.23), y - L * 0.02], hr = L * (0.06 + k.r(3) * 0.025 + v('brain') * 0.004);
  const legAt = (i: number, near: boolean): void => { if (hover) { s.tube([[chest[0] - i * L * 0.05, y + L * 0.05], [chest[0] - i * L * 0.07 - L * 0.03, y + L * 0.12], [chest[0] - i * L * 0.08, y + L * 0.17]], [L * 0.016, L * 0.012, 0.55], { ramp: k.body, base: k.tone + (near ? 0 : -1) }); return; } leg([chest[0] + L * (0.05 - i * 0.05), y + L * 0.03], [0.17, 0.02, -0.17][i]!, w + i * 2.1 + (near ? 0 : Math.PI), near, 0.06 + v('legs') * 0.006, 0.019); };
  const wing = (near: boolean): void => {
    const big = k.r(4) > 0.5, beat = hover ? Math.sin(w + (near ? 0 : 0.4)) : -0.4, m = L * (0.3 + v('wings') * 0.04);
    for (const z of [0, 1]) { const a = hover ? 1.15 + beat * 0.75 + z * 0.55 : 2.75 + z * 0.12, r = m * (1 - z * 0.2), fat = big ? 0.55 : 0.24, b: V = [chest[0] + L * 0.02 - z * L * 0.05, y - L * 0.05], e: V[] = [], o: V[] = []; for (let i = 0; i <= 8; i++) { const q = i / 8, aa = a + (q - 0.5) * fat * 2, rr = r * (0.72 + 0.28 * Math.sin(q * 3.1)); o.push([b[0] + (q - 0.5) * 2, b[1]]); e.push([b[0] + Math.cos(aa) * rr, b[1] - Math.sin(aa) * rr]); }
      s.membrane(o, e, { ramp: big ? k.accent : 'ice', base: big ? 4 : 4.6, line: big ? 1.2 : 2.6, paint: (u, vv) => (big ? (vv > 0.84 ? { ramp: k.body, add: -1.6 } : Math.hypot(u - 0.5, (vv - 0.62) * 1.3) < 0.13 ? { ramp: k.belly, add: 1.6 } : Math.hypot(u - 0.5, (vv - 0.62) * 1.3) < 0.2 ? { ramp: k.body, add: -1.8 } : { add: (u * 6) % 1 < 0.16 ? -0.9 : 0.3 }) : { add: (u * 5) % 1 < 0.2 || (vv * 6 + u) % 1 < 0.14 ? -1.5 : 0.4, ...(vv > 0.86 ? { ramp: k.accent } : {}) }) }); }
    s.bake({ dim: near ? 0 : 1.1, shadow: near ? 0.4 : 0 });
  };
  if (many) { for (const near of [false, true]) { const n = 10 + v('legs') * 2; for (let i = 0; i < n; i++) { const x = L * 0.3 - (i / n) * L * 0.78; s.tube([[x, y + L * 0.03 - Math.sin(w - i * 0.5) * L * 0.015], [x + L * 0.02 + Math.cos(w * 2 - i * 0.9) * L * 0.02, ground - Math.max(0, Math.sin(w * 2 - i * 0.9)) * L * 0.03 - 1]], [L * 0.014, 0.6], { ramp: near ? k.accent : k.body, base: k.tone + (near ? 0.3 : -1) }); } s.bake({ shadow: 0 }); if (!near) { const m: V[] = []; for (let i = 0; i <= 16; i++) m.push([L * 0.36 - (i / 16) * L * 0.84, y - Math.sin(w - i * 0.55) * L * 0.016]); s.tube(m, (q) => L * 0.052 * (q > 0.9 ? 1 - (q - 0.9) * 6 : 1), { ...hard, paint: (u, vv, px, py) => { const a = coat(u, vv, px, py) ?? {}; return { ...a, add: (a.add ?? 0) + ((u * 15) % 1 < 0.22 ? -1.5 : (u * 15) % 1 > 0.8 ? 0.6 : 0) }; } }); s.bake(); } } } else {
    if (kind === 'wing') wing(false);
    for (let i = 2; i >= 0; i--) legAt(i, false); if (kind === 'sting') leg([chest[0] - L * 0.1, y + L * 0.03], -0.26, w + 5, false, 0.07, 0.02); s.bake({ shadow: 0 });
    const mark = Math.floor(hash2(k.id, 63, 911) * 5), long = kind === 'wing' ? 0.2 + (1 - slim) * 0.18 : [0.24, 0.36, 0.16, 0.26, 0.3][mark]!, belly: V = [chest[0] - L * (0.06 + long * 0.62), y + (kind === 'wing' ? -L * 0.01 : -L * 0.015)], br = L * (kind === 'wing' ? 0.035 + slim * 0.06 : (0.1 + k.r(5) * 0.05) * [1, 0.74, 1.3, 1, 0.9][mark]!);
    const ring = (u: number): number => ((u * 6) % 1 < 0.2 ? -1.2 : 0.1);
    s.tube([[chest[0] - L * 0.05, y], belly, [belly[0] - L * long * 0.55, belly[1] + L * 0.02 * Math.sin(w)]], (q) => br * (0.5 + 0.55 * Math.sin(0.3 + q * 2.5)), { ...hard, paint: (u, vv, px, py) => { const a = coat(u, vv, px, py) ?? {}; return { ...a, add: (a.add ?? 0) + ring(u) }; } });
    s.blob(chest, L * 0.095, L * 0.075, hard, 0, 4); s.bake();
    if ((kind === 'beetle' && v('plates') > 1) || v('shell')) { s.blob([belly[0] + L * 0.03, belly[1] - L * 0.02], L * [0.2, 0.25, 0.17, 0.2, 0.22][mark]!, br * 1.15, { ...hard, ramp: mark % 2 ? k.body : k.accent, gloss: 1.2, paint: (u, vv) => mark === 2 && Math.hypot((u * 4) % 1 - 0.5, (vv * 2 + 4) % 1 - 0.5) < 0.27 ? { ramp: k.belly, add: 0.9 } : mark === 3 && (u * 5) % 1 < 0.4 ? { ramp: k.belly, add: 0.2 } : ({ add: Math.abs(vv - 0.1) < 0.05 ? -1.4 : (Math.floor(u * 7) + Math.floor(vv * 3 + 9)) % 3 === 0 && k.v('pattern') ? -0.7 : 0.2 }) }); s.bake({ shadow: 0.7 }); }
    if (kind === 'beetle' && mark === 4) { s.tube(curve([[hd[0], hd[1] - L * 0.03], [hd[0] + L * 0.13, hd[1] - L * 0.06], [hd[0] + L * 0.16, hd[1] - L * 0.2]], 8), [L * 0.032, 0.7], { ...hard, ramp: k.accent }); s.bake({ shadow: 0.3 }); } // a horn
    for (let i = 0; i < 4; i++) spikes([belly[0] + (i - 1.5) * L * 0.09, belly[1] - br * 0.9], 1.8 + i * 0.12); s.bake({ shadow: 0 });
    if (kind === 'sting') { const e: V = [belly[0] - L * long * 0.5, belly[1]], hit = act === 'fight' ? Math.sin(w) * L * 0.06 : 0, p = curve([e, [e[0] - L * 0.13, e[1] - L * 0.08], [e[0] - L * 0.11, e[1] - L * 0.25], [e[0] + L * 0.05 + hit, e[1] - L * 0.3]], 14); s.tube(p, (u) => L * 0.036 * (1 - u * 0.4), { ...hard, paint: (u) => ({ add: (u * 6) % 1 < 0.22 ? -1.4 : 0.1 }) }); const q = p[p.length - 1]!; s.blob(q, L * 0.036, L * 0.03, { ramp: 'coral', base: 4.5, gloss: 1 }, 0, 3); s.tube([q, [q[0] + L * 0.07, q[1] + L * 0.05]], [L * 0.016, 0.5], { ramp: 'coral', base: 3.4 }); s.bake({ shadow: 0.3 }); }
    for (let i = 2; i >= 0; i--) legAt(i, true); if (kind === 'sting') leg([chest[0] - L * 0.1, y + L * 0.03], -0.24, w + 2, true, 0.08, 0.02); s.bake({ shadow: 0.5 });
  }
  s.blob(hd, hr * 1.08, hr, { ...hard, base: k.tone + 0.3 }); s.bake({ shadow: 0.5 });
  if (claws) for (const near of [false, true]) { const p: V = [hd[0] + L * 0.13, hd[1] + L * (near ? 0.06 : 0.03)]; s.tube([[chest[0] + L * 0.05, y + L * 0.03], [hd[0] + L * 0.05, hd[1] + L * 0.11], p], [L * 0.022, L * 0.018], { ...hard, base: k.tone - (near ? 0 : 1) }); claw(p, 0.25, L * 0.05, near); s.bake({ dim: near ? 0 : 0.8, shadow: near ? 0.5 : 0 }); }
  feelers([hd[0] + hr * 0.5, hd[1] - hr * 0.7], L * (0.1 + v('smell') * 0.03), 1); if (v('jaws') && !claws) { const o = act === 'eat' || act === 'fight' ? Math.abs(Math.sin(w)) : 0.3; for (const q of [-1, 1]) s.tube([[hd[0] + hr * 0.7, hd[1] + hr * 0.5], [hd[0] + hr * 1.6, hd[1] + hr * (0.6 + q * o * 0.5)]], [hr * 0.22, 0.6], { ramp: 'ochre', base: 4.6 }); s.bake({ shadow: 0 }); }
  if (v('eyes')) s.eye([hd[0] + hr * 0.2, hd[1] - hr * 0.2], clamp(es * (kind === 'wing' ? 1.1 : 0.85), 1.1, hr * 0.8), iris(k), ga.look, ga.lid, k.accent);
  if (kind === 'wing') wing(true);
}

const PLANS: Record<Plan, Draw> = {
  cell: plants.ball, film: plants.film, ball: plants.ball, sponge: plants.sponge, polyp: plants.polyp, weed: plants.weed, moss: plants.moss, fern: plants.fern, tree: plants.tree,
  jelly, worm, snail, squid, bug, fish, beast: land.beast, flyer: land.flyer, folk: land.folk,
};
