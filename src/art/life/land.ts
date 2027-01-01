import type { RampName } from '../palette';
import { hash2 } from '../../sim/rng';
import { eyeSize, fin, gaze, hide, iris, type Act, type Ctx, type Look } from './creature';
import { clamp, curve, type Skin, type V } from './sculpt';

/** A leg of two bones that really reaches the ground. */
const reach = (hip: V, foot: V, a: number, b: number, bend: number): V => {
  const dx = foot[0] - hip[0], dy = foot[1] - hip[1], d = clamp(Math.hypot(dx, dy), Math.abs(a - b) + 0.01, a + b - 0.01), q = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - q * q)), ux = dx / d, uy = dy / d;
  return [hip[0] + ux * q - uy * h * bend, hip[1] + uy * q + ux * h * bend];
};
/** One step: on the ground it slides back with the earth, in the air it swings forward. */
const step = (ph: number, long: number, high: number): V => { const q = ((ph % 1) + 1) % 1; return q < 0.6 ? [long * (0.5 - q / 0.6), 0] : [long * ((q - 0.6) / 0.4 - 0.5), -Math.sin(((q - 0.6) / 0.4) * Math.PI) * high]; };
const tuft = (k: Look): boolean => k.v('fur') > 0;

/** Head of anything with a spine and land under it: skull, jaw, ear or horn, one good eye. */
function head({ s, k, act, t, w, L }: Ctx, at: V, r: number, pitch: number, skin: Skin): void {
  const v = k.v, c = Math.cos(pitch), d = Math.sin(pitch), P = (x: number, y: number): V => [at[0] + x * c - y * d, at[1] + x * d + y * c], long = 0.8 + k.r(31) * 0.9 + v('jaws') * 0.12 - v('brain') * 0.06, bite = act === 'eat' ? Math.abs(Math.sin(w)) * 0.5 : act === 'fight' ? 0.55 : 0.05, dome = 1 + v('brain') * 0.06;
  const ears = k.r(32), horn = v('spikes') + (v('display') > 1 ? 1 : 0);
  if (v('ears')) for (const q of [1, 0]) { const n = r * (0.5 + v('ears') * 0.28 + ears * 0.8), x = -0.35 * r - q * r * 0.25; s.membrane([P(x - r * 0.2, -r * 0.7 * dome), P(x + r * 0.25, -r * 0.75 * dome)], [P(x - r * (0.35 + (act === 'fear' ? 0.6 : 0)), -r * 0.7 * dome - n), P(x - r * 0.1, -r * 0.7 * dome - n * 0.94)], { ramp: k.body, base: k.tone - q, line: 1, paint: (u) => (u > 0.35 && u < 0.8 ? { ramp: k.belly, add: 0.6 } : undefined) }); s.bake({ dim: q * 0.7, shadow: 0 }); }
  s.tube([P(r * 0.1, r * 0.42), P(r * long * 1.35, r * (0.42 + bite))], [r * 0.4, r * 0.22], { ...skin, ramp: k.belly === skin.ramp ? skin.ramp : k.belly, base: k.tone + 0.5 });
  s.bake({ shadow: 0 });
  if (v('jaws') > 1 && L > 28) for (let i = 0; i < 3; i++) s.pixel(P(r * (long * 1.2 - i * 0.3), r * 0.42), 'ice', 6.6);
  s.blob(at, r * 1.02, r * 0.95 * dome, skin, pitch);
  s.tube([P(r * 0.2, r * 0.05), P(r * long * 1.45, r * 0.18)], [r * 0.66, r * (0.3 + k.r(33) * 0.16)], skin, 0);
  s.bake({ shadow: 0.5 });
  s.pixel(P(r * long * 1.62, 0), 'abyss', 0.6);
  if (horn) for (const q of [1, 0]) { const n = r * (0.5 + horn * 0.45), b = k.r(34) - 0.4; s.tube(curve([P(-r * 0.1 - q * 2, -r * 0.8 * dome), P(r * (0.1 + b) - q * 2, -r * 0.8 * dome - n * 0.7), P(r * (0.1 + b * 2.4) - q * 2, -r * 0.8 * dome - n)], 6), [r * 0.2, r * 0.13, 0.55], { ramp: 'ochre', base: 4.3 - q, paint: (u) => ({ add: (u * 5) % 1 < 0.3 ? -0.8 : 0 }) }); s.bake({ shadow: 0.3 }); }
  if (v('eyes')) { const ga = gaze(act, t); s.eye(P(r * 0.34, -r * 0.16), clamp(eyeSize(k, L) * 0.92, 1.1, r * 0.5), iris(k), ga.look, ga.lid, skin.ramp); }
}
function legs(c: Ctx, hips: V[], ground: number, size: number, near: boolean, skin: Skin): void {
  const { s, k, act, t, L } = c, run = act === 'move' || act === 'fear' ? 1 : 0, wide = L * (act === 'fear' ? 0.2 : 0.13), digit = k.r(35) > 0.5;
  hips.forEach((h, i) => {
    const ph = t + (i % 2 ? 0.5 : 0) + (near ? 0 : 0.5) + i * 0.06, q: V = run ? step(-ph, wide, L * 0.05) : [near ? 0 : L * 0.03, 0], foot: V = [h[0] + q[0] + (i ? -L * 0.01 : L * 0.01), ground + q[1]], len = Math.max(ground - h[1], L * 0.06) * 0.56;
    const knee = reach(h, [foot[0], foot[1] - L * 0.02], len, len, i ? -1 : 1), sk: Skin = { ...skin, belly: skin.ramp };
    s.tube(curve([h, knee, [foot[0], foot[1] - L * 0.015]], 8), (u) => size * (u < 0.35 ? 1.25 - u : 0.9 - u * 0.5), sk); s.tube([[foot[0] - L * 0.008, foot[1] - 1], [foot[0] + L * (digit ? 0.035 : 0.018), foot[1]]], [size * 0.55, size * 0.34], { ramp: k.v('jaws') > 1 ? k.accent : 'basalt', base: 3 });
    s.bake({ dim: near ? 0 : 1, shadow: near ? 0.7 : 0 });
  });
}
const sleepy = (a: Act): boolean => a === 'sleep' || a === 'die';

export function beast(c: Ctx): void {
  const { s, k, act, t, w, L } = c, v = k.v, lie = sleepy(act), ground = L * 0.42, fat = L * (0.1 + k.r(1) * 0.07 + v('store') * 0.008), high = L * (0.1 + v('legs') * 0.045 + k.r(2) * 0.08) * (lie ? 0.15 : 1), bob = act === 'move' ? Math.abs(Math.sin(w)) * L * 0.012 : Math.sin(w) * L * 0.005, y = ground - high - fat * 0.8 + bob, half = L * (0.17 + k.r(3) * 0.06);
  const skin = hide(k, { gloss: tuft(k) ? 0 : 0.7 }), fur = skin.paint!;
  if (tuft(k)) skin.paint = (u, vv, x, yy) => { const a = fur(u, vv, x, yy) ?? {}; return { ...a, add: (a.add ?? 0) + (hash2(x, yy >> 1, 5) > 0.72 ? 0.8 : hash2(x, yy >> 1, 6) > 0.8 ? -0.8 : 0) }; };
  const neck = L * (0.05 + k.r(4) * 0.16), up = act === 'eat' && v('graze') ? -0.75 : act === 'fight' ? 0.15 : lie ? -0.25 : 0.75, hr = L * (0.062 + v('brain') * 0.006 + v('jaws') * 0.004), chest: V = [half, y], hd: V = [half + Math.cos(up) * (neck + hr * 1.4), y - fat * 0.25 - Math.sin(up) * (neck + hr * 1.2)];
  const tl = L * (0.12 + k.r(5) * 0.24), tw = Math.sin(w * (act === 'court' ? 2 : 1)) * L * 0.03, tail = curve([[-half, y - fat * 0.2], [-half - tl * 0.5, y - fat * 0.1 + tw * 0.4 + high * 0.1], [-half - tl, y + fat * 0.1 - tw + (k.r(6) > 0.5 ? -L * 0.1 : high * 0.4)]], 8);
  legs(c, [[half * 0.86, y + fat * 0.4], [-half * 0.86, y + fat * 0.4]], ground, L * (0.028 + k.r(7) * 0.014), false, skin);
  s.tube(tail, k.r(8) > 0.55 ? [fat * 0.7, fat * 0.35, 0.8] : [fat * 0.25, fat * 0.18, fat * 0.34], skin); s.bake({ shadow: 0 });
  s.tube(curve([[-half, y], [0, y + fat * 0.08], chest], 10), [fat * 0.94, fat, fat * (0.95 + k.r(9) * 0.2)], skin);
  s.tube(curve([chest, [half + Math.cos(up) * neck * 0.6, y - fat * 0.35 - Math.sin(up) * neck * 0.55], hd], 8), [fat * 0.82, fat * 0.55, hr * 0.8], skin); s.bake({ shadow: 0.8 });
  const back = v('spikes') || (v('display') && k.r(10) > 0.5) || v('plates');
  if (back) { const n = 7; for (let i = 0; i < n; i++) { const q = i / (n - 1), x = -half + q * half * 2, h = L * (0.03 + v('spikes') * 0.022 + v('plates') * 0.012) * Math.sin(0.4 + q * 2.4); s.membrane([[x - L * 0.025, y - fat * 0.86], [x + L * 0.025, y - fat * 0.86]], [[x - L * 0.022, y - fat * 0.9 - h], [x - L * 0.005, y - fat * 0.9 - h]], { ramp: v('plates') ? 'stone' : k.accent, base: 4.4 }); } s.bake({ shadow: 0.4 }); }
  if (tuft(k) && k.r(11) > 0.45) { for (let i = 0; i < 9; i++) { const q = i / 8, x = chest[0] + (hd[0] - chest[0]) * q, yy = y - fat * 0.5 + (hd[1] - hr * 0.5 - y + fat * 0.5) * q; s.tube([[x, yy], [x - L * 0.035, yy - L * 0.02 + Math.sin(w + i) * 0.8]], [L * 0.02, 0.6], { ramp: k.accent, base: 3.6 + (i % 2) * 0.7 }); } s.bake({ shadow: 0.5 }); }
  legs(c, [[half * 0.8, y + fat * 0.45], [-half * 0.8, y + fat * 0.45]], ground, L * (0.034 + k.r(7) * 0.016), true, skin);
  head(c, hd, hr, lie ? 0.25 : act === 'eat' && v('graze') ? 0.7 : 0.08, skin); void t;
}
export function flyer(c: Ctx): void {
  const { s, k, act, w, L } = c, v = k.v, ground = L * 0.3, land = sleepy(act) || act === 'eat' || act === 'idle', y = land ? ground - L * 0.16 : Math.sin(w) * -L * 0.025, fat = L * (0.075 + k.r(1) * 0.03), skin = hide(k, { gloss: 0.2 }), feather = v('fur') > 0, tilt = land ? -0.35 : 0;
  const body = curve([[-L * 0.16, y - Math.sin(tilt) * L * -0.1], [0, y], [L * 0.12, y + Math.sin(tilt) * L * 0.1]], 8), hd: V = [L * 0.2, y + Math.sin(tilt) * L * 0.2 - L * 0.03];
  const wing = (near: boolean): void => {
    const beat = land ? -0.15 : Math.sin(w), span0 = L * (0.36 + v('wings') * 0.05 + k.r(2) * 0.06), root: V = [L * 0.07, y - fat * 0.5], back: V = [-L * 0.1, y - fat * 0.2], n = 9, tips: V[] = [], base: V[] = [];
    for (let i = 0; i <= n; i++) { const q = i / n, a = land ? 3.02 + q * 0.2 : Math.PI * 0.5 + 0.25 + q * 1.15, len = span0 * (land ? 0.9 - q * 0.4 : 1 - q * 0.42) * (feather && i % 2 ? 0.93 : 1); base.push([root[0] + (back[0] - root[0]) * q, root[1] + (back[1] - root[1]) * q]); tips.push([root[0] + Math.cos(a) * len * 0.85 * (near ? 1 : 0.9), root[1] - Math.sin(a) * len * (land ? -0.1 : beat) - (land ? 0 : L * 0.02) - Math.abs(Math.cos(beat)) * L * 0.02]); }
    s.membrane(base, tips, { ramp: near ? k.body : k.body, base: k.tone + 0.4, line: 1.1, paint: (u, vv) => ({ add: (feather ? ((u * n) % 1 < 0.2 ? -1 : 0.2) : (u * 4) % 1 < 0.14 ? 0.9 : -0.2) + (vv < 0.3 ? 0.5 : 0) - (vv > 0.8 ? 0.4 : 0), ...(vv > 0.62 ? { ramp: k.accent } : vv > 0.5 && feather ? { ramp: k.belly } : {}) }) }, 0, 0.3); s.bake({ dim: near ? 0 : 1, shadow: near ? 0.6 : 0 });
  };
  wing(false);
  s.membrane([[-L * 0.13, y - 1], [-L * 0.13, y + fat * 0.4]], [[-L * (0.3 + k.r(3) * 0.14), y - L * 0.02 + (land ? L * 0.06 : 0)], [-L * (0.3 + k.r(3) * 0.1), y + L * 0.05 + (land ? L * 0.06 : 0)]], fin(k, 4)); s.bake({ shadow: 0 });
  if (land) for (const q of [-1, 1]) { s.line([L * 0.01 * q, y + fat * 0.8], [L * 0.02 * q + 1, ground], 'ochre', q > 0 ? 4.6 : 3); s.line([L * 0.02 * q - 1, ground], [L * 0.02 * q + 3, ground], 'ochre', 4.2); } else for (const q of [0, 1]) s.line([-L * 0.03 - q * 2, y + fat * 0.8], [-L * 0.1 - q * 2, y + fat * 1.3], 'ochre', 4.2 - q);
  s.tube(body, [fat * 0.55, fat, fat * 0.8], skin); s.tube([[L * 0.1, y + Math.sin(tilt) * L * 0.1], hd], [fat * 0.7, fat * 0.56], skin); s.blob(hd, L * 0.06, L * 0.056, skin); s.bake();
  const ga = gaze(act, c.t), open = act === 'eat' || act === 'fight' ? 0.5 : 0.08, bl = L * (0.07 + k.r(4) * 0.12), bx = hd[0] + L * 0.045; s.tube([[bx, hd[1]], [bx + bl, hd[1] + L * 0.02 - open * 2]], [L * 0.026, 0.6], { ramp: 'ochre', base: 4.6 }); s.tube([[bx, hd[1] + L * 0.015], [bx + bl * 0.8, hd[1] + L * 0.03 + open * L * 0.05]], [L * 0.018, 0.55], { ramp: 'haze', base: 3.8 }); s.bake({ shadow: 0.2 });
  if (v('display')) { for (let i = 0; i < 3; i++) s.tube([[hd[0] - L * 0.02, hd[1] - L * 0.04], [hd[0] - L * (0.07 + i * 0.03), hd[1] - L * (0.13 - i * 0.03)]], [L * 0.012, L * 0.016], { ramp: k.accent, base: 4.8 }); s.bake({ shadow: 0 }); }
  if (v('eyes')) s.eye([hd[0] + L * 0.014, hd[1] - L * 0.014], clamp(eyeSize(k, L) * 0.8, 1.1, L * 0.04), iris(k), ga.look, ga.lid, k.body);
  wing(true);
}
/** Someone who walks upright, makes things and speaks. */
export function folk(c: Ctx): void {
  const { s, k, act, t, w, L } = c, v = k.v, lie = sleepy(act), ground = L * 0.42, skin = hide(k, { gloss: 0.3 }), walk = act === 'move' || act === 'fear', hip: V = [0, ground - L * (lie ? 0.07 : 0.24)], chest: V = lie ? [L * 0.14, ground - L * 0.09] : [L * 0.01 + (act === 'fear' ? L * 0.04 : 0), hip[1] - L * 0.17 + Math.sin(w * 2) * L * 0.006], hd: V = lie ? [L * 0.28, ground - L * 0.08] : [chest[0] + L * 0.03, chest[1] - L * 0.13], r = L * (0.085 + v('brain') * 0.005), cloth: RampName = (['coral', 'ochre', 'violet', 'lagoon', 'ember', 'ice'] as RampName[])[Math.floor(k.r(40) * 6)]!;
  const limb = (a: V, b: V, d: number, fat: number, bend: number, sk: Skin, l = 0.56): void => { const len = Math.max(L * 0.05, Math.hypot(b[0] - a[0], b[1] - a[1])) * l; s.tube(curve([a, reach(a, b, len, len, bend), b], 8), [fat, fat * 0.8, fat * 0.66], sk); void d; };
  const foot = (near: boolean): V => { const q = walk ? step(-(t + (near ? 0 : 0.5)), L * 0.15, L * 0.045) : [near ? L * 0.02 : -L * 0.035, 0] as V; return lie ? [-L * (near ? 0.18 : 0.14), ground - 1] : [q[0], ground + q[1] - 1]; };
  const hand = (near: boolean): V => { const z = near ? 1 : -1; return act === 'court' || act === 'birth' ? [chest[0] + L * 0.12 * z, chest[1] - L * (0.08 + 0.05 * Math.sin(w + z))] : act === 'fight' ? [chest[0] + L * (0.15 + 0.06 * Math.sin(w)), chest[1] - L * 0.05 * z] : act === 'eat' ? [hd[0] + r * 0.9, hd[1] + r * (0.6 + 0.3 * Math.sin(w))] : walk ? [chest[0] + Math.sin(w + (near ? Math.PI : 0)) * L * 0.1, chest[1] + L * 0.14] : lie ? [chest[0] + L * 0.05, ground - 2] : [chest[0] + L * (near ? 0.07 : -0.04), chest[1] + L * (0.16 + 0.01 * Math.sin(w))]; };
  const arm = (near: boolean): void => { const h = hand(near); limb([chest[0] + (near ? L * 0.01 : -L * 0.01), chest[1] + L * 0.01], h, 0, L * 0.024, -1, skin); s.blob(h, L * 0.022, L * 0.022, skin); s.bake({ dim: near ? 0 : 1, shadow: near ? 0.7 : 0 }); if (near && v('tools') && !lie) { const a = act === 'fight' ? 0.2 : 1.25, n = L * 0.3; s.line([h[0] - Math.cos(a) * n * 0.4, h[1] + Math.sin(a) * n * 0.4], [h[0] + Math.cos(a) * n * 0.7, h[1] - Math.sin(a) * n * 0.7], 'haze', 3.2); const p: V = [h[0] + Math.cos(a) * n * 0.78, h[1] - Math.sin(a) * n * 0.78]; s.membrane([[p[0] - 1.5, p[1] + 1], [p[0] + 1.5, p[1] + 1]], [[p[0], p[1] - L * 0.06], [p[0] + 0.6, p[1] - L * 0.06]], { ramp: v('tools') > 1 ? 'ochre' : 'stone', base: 5 }); s.bake({ shadow: 0 }); } };
  if (k.r(41) > 0.4) { s.tube(curve([hip, [-L * 0.1, hip[1] + L * 0.04], [-L * 0.2, hip[1] + Math.sin(w) * L * 0.03]], 8), [L * 0.032, L * 0.02, 0.8], skin); s.bake({ shadow: 0 }); }
  arm(false); limb(hip, foot(false), 0, L * 0.032, 1, skin, 0.54); s.bake({ dim: 1, shadow: 0 });
  s.tube([hip, [(hip[0] + chest[0]) / 2, (hip[1] + chest[1]) / 2], chest], [L * 0.052, L * 0.054, L * 0.062], skin); s.tube([chest, hd], [L * 0.034, L * 0.03], skin); s.bake();
  limb(hip, foot(true), 0, L * 0.036, 1, skin, 0.54); s.bake({ shadow: 0.7 });
  if (v('tools') && !lie) { s.membrane([[hip[0] - L * 0.055, hip[1] - L * 0.05], [hip[0] + L * 0.055, hip[1] - L * 0.05]], [[hip[0] - L * 0.075, hip[1] + L * 0.07], [hip[0] + L * 0.07 + Math.sin(w) * 1, hip[1] + L * 0.075]], { ramp: cloth, base: 4, line: 1, paint: (u, vv) => ({ add: (u * 5) % 1 < 0.25 ? -0.8 : vv > 0.8 ? 1.2 : 0 }) }, 0, 0.9); if (v('tools') > 1) s.membrane([[chest[0] - L * 0.05, chest[1] - L * 0.03], [chest[0] + L * 0.055, chest[1] - L * 0.03]], [[hip[0] - L * 0.05, hip[1] - L * 0.04], [hip[0] + L * 0.05, hip[1] - L * 0.04]], { ramp: cloth, base: 4.3, line: 1, paint: (u, vv) => ({ add: vv < 0.14 ? 1 : (vv * 4) % 1 < 0.2 ? -0.7 : 0 }) }, 0, 0.9); s.bake({ shadow: 0.5 }); }
  head(c, hd, r, lie ? 0.3 : act === 'court' ? -0.2 : 0, skin); arm(true);
  if (v('speech') && (act === 'court' || act === 'birth')) for (let i = 0; i < 3; i++) if (t * 3 > i) s.pixel([hd[0] + r * (2.1 + i * 0.5), hd[1] - r * (0.3 + i * 0.35)], 'ochre', 6.4);
}
