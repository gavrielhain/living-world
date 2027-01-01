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

/** Five ways to walk on a spine: runner, low crawler, heavy one, tower with a long neck, and two-legged hunter. */
export function beast(c: Ctx): void {
  const { s, k, act, t, w, L } = c, v = k.v, lie = sleepy(act), ground = L * 0.42;
  const kind = v('size') >= 10 && !v('hunt') ? 3 : v('legs') < 3 && !v('blood') ? 1 : v('jaws') > 1 && k.r(1) > 0.5 ? 4 : v('store') > 1 || v('shell') || v('plates') > 1 || k.r(1) > 0.68 ? 2 : k.r(1) < 0.22 ? 1 : 0;
  const fat = L * ([0.1, 0.08, 0.17, 0.13, 0.1][kind]! + k.r(2) * 0.035 + v('store') * 0.006), high = L * ([0.25, 0.07, 0.13, 0.24, 0.24][kind]! + v('legs') * 0.012 + k.r(3) * 0.04) * (lie ? 0.12 : 1), half = L * [0.17, 0.2, 0.19, 0.17, 0.12][kind]!;
  const bob = act === 'move' ? Math.abs(Math.sin(w)) * L * 0.012 : Math.sin(w) * L * 0.005, y = ground - high - fat * 0.75 + bob;
  const skin = hide(k, { gloss: tuft(k) ? 0 : 0.7, belly: k.belly }), fur = skin.paint!;
  if (tuft(k)) skin.paint = (u, vv, x, yy) => { const a = fur(u, vv, x, yy) ?? {}; return { ...a, add: (a.add ?? 0) + (hash2(x, yy >> 1, 5) > 0.72 ? 0.8 : hash2(x, yy >> 1, 6) > 0.8 ? -0.8 : 0) }; };
  const grazing = act === 'eat' && !v('jaws'), neck = L * [0.13, 0.05, 0.04, 0.3, 0.1][kind]! * (0.8 + k.r(4) * 0.4), up = (grazing ? -0.8 : act === 'fight' ? 0.1 : lie ? -0.25 : [0.85, 0.2, 0.2, 1.05, 0.7][kind]!) + Math.sin(w) * 0.03, hr = L * ([0.068, 0.062, 0.088, 0.055, 0.082][kind]! + v('brain') * 0.006 + v('jaws') * 0.003);
  const tiltUp = kind === 4 ? 0.14 * L : 0, chest: V = [half, y - tiltUp * 0.6], hips: V = [-half, y + tiltUp * 0.2], hd: V = [chest[0] + Math.cos(up) * (neck + hr * 1.2), chest[1] - fat * 0.3 - Math.sin(up) * (neck + hr * 1.1)];
  const tl = L * [0.15, 0.36, 0.1, 0.3, 0.32][kind]! * (0.75 + k.r(5) * 0.5), tw = Math.sin(w * (act === 'court' ? 2 : 1)) * L * 0.03, heavy = kind === 1 || kind >= 3, tail = curve([hips, [hips[0] - tl * 0.5, hips[1] - fat * 0.1 + tw * 0.4 + high * (heavy ? 0.25 : 0.1)], [hips[0] - tl, hips[1] + (kind === 4 ? -L * 0.05 : heavy ? high * 0.8 : k.r(6) > 0.5 ? -L * 0.1 : high * 0.4) - tw]], 9);
  const hipsAt: V[] = kind === 4 ? [[hips[0] + L * 0.05, hips[1] + fat * 0.35], [hips[0] + L * 0.05, hips[1] + fat * 0.35]] : [[half * 0.84, chest[1] + fat * 0.4], [-half * 0.84, hips[1] + fat * 0.4]], thick = L * [0.03, 0.03, 0.048, 0.046, 0.044][kind]! * (0.85 + k.r(7) * 0.4);
  const two = kind === 4, far = two ? [hipsAt[0]!] : hipsAt;
  if (kind === 1) { // legs held out to the sides
    const walk = act === 'move' || act === 'fear' ? 1 : 0; for (const near of [false, true]) { if (near) continue; for (const [i, h] of hipsAt.entries()) { const ph = w + i * Math.PI + (near ? 0 : Math.PI); s.tube([[h[0], h[1] - 1], [h[0] + L * 0.05 * (i ? -1 : 1), h[1] - L * 0.01], [h[0] + L * 0.05 * (i ? -1 : 1) + Math.cos(ph) * walk * L * 0.04, ground - Math.max(0, Math.sin(ph)) * walk * L * 0.03]], [thick * 1.1, thick, thick * 0.6], { ...skin, belly: skin.ramp }); } } s.bake({ dim: 1, shadow: 0 });
  } else legs(c, far, ground, thick, false, skin);
  s.tube(tail, heavy ? [fat * 0.86, fat * 0.46, 0.8] : k.r(8) > 0.5 ? [fat * 0.5, fat * 0.34, fat * 0.3] : [fat * 0.24, fat * 0.16, fat * 0.36], skin); s.bake({ shadow: 0 });
  const mid: V = [0, (hips[1] + chest[1]) / 2 + fat * (kind === 2 ? -0.1 : 0.05)];
  s.tube(curve([[hips[0] - fat * 0.25, hips[1]], hips, mid, chest, [chest[0] + fat * 0.25, chest[1] - fat * 0.05]], 14), [fat * 0.6, fat * 0.95, fat, fat * (0.96 + k.r(9) * 0.14), fat * 0.66], skin);
  s.tube(curve([[chest[0] - fat * 0.3, chest[1] - fat * 0.05], [chest[0] + Math.cos(up) * neck * 0.5, chest[1] - fat * 0.3 - Math.sin(up) * neck * 0.5], hd], 10), [fat * (kind === 3 ? 0.72 : 0.86), fat * (kind === 2 ? 0.8 : 0.52), hr * 0.76], skin); s.bake({ shadow: 0.8 });
  if (v('shell') || v('plates') > 2) { s.blob([0, mid[1] - fat * 0.3], half * 1.25, fat * 1.02, { ramp: 'ochre', base: k.tone + 0.2, gloss: 0.9, paint: (u, vv) => { const a = u * 5 + (Math.floor(vv * 2.5 + 5) & 1) * 0.5; return { add: Math.abs((a % 1) - 0.5) > 0.4 || (vv * 2.5 + 5) % 1 < 0.14 ? -1.3 : 0.2 }; } }); s.bake({ shadow: 0.9 }); }
  if (v('spikes') || (v('display') && k.r(10) > 0.5) || (v('plates') && v('plates') < 3)) { const n = 8, big = v('display') > 1 ? 0.05 : 0; for (let i = 0; i < n; i++) { const q = i / (n - 1), x = hips[0] + q * (chest[0] - hips[0]), yy = hips[1] + q * (chest[1] - hips[1]), h = L * (0.03 + big + v('spikes') * 0.022 + v('plates') * 0.014) * Math.sin(0.4 + q * 2.4); s.membrane([[x - L * 0.028, yy - fat * 0.84], [x + L * 0.028, yy - fat * 0.84]], [[x - L * 0.024, yy - fat * 0.9 - h], [x - L * 0.004, yy - fat * 0.9 - h]], { ramp: v('plates') ? 'ochre' : k.accent, base: 4.4, paint: (_u, vv) => ({ add: vv * 1.2 - 0.4 }) }); } s.bake({ shadow: 0.4 }); }
  if (tuft(k) && k.r(11) > 0.4) { for (let i = 0; i < 11; i++) { const q = i / 10, x = chest[0] + (hd[0] - chest[0]) * q, yy = chest[1] - fat * 0.5 + (hd[1] - hr * 0.5 - chest[1] + fat * 0.5) * q; s.tube([[x, yy], [x - L * 0.045, yy + L * (kind === 2 ? 0.03 : -0.015) + Math.sin(w + i) * 0.8]], [L * 0.024, 0.6], { ramp: k.accent, base: 3.5 + (i % 2) * 0.8 }); } s.bake({ shadow: 0.5 }); }
  if (kind === 1) { const walk = act === 'move' || act === 'fear' ? 1 : 0; for (const [i, h] of hipsAt.entries()) { const ph = w + i * Math.PI; s.tube(curve([[h[0], h[1] - L * 0.01], [h[0] + L * 0.045 * (i ? -1 : 1), h[1] + L * 0.01], [h[0] + L * 0.03 * (i ? -1 : 1) + Math.cos(ph) * walk * L * 0.045, ground - Math.max(0, Math.sin(ph)) * walk * L * 0.03]], 6), [thick * 1.3, thick * 1.1, thick * 0.7], { ...skin, belly: skin.ramp }); s.bake({ shadow: 0.7 }); } } else legs(c, two ? [[hipsAt[0]![0], hipsAt[0]![1]]] : [[half * 0.78, chest[1] + fat * 0.45], [-half * 0.78, hips[1] + fat * 0.45]], ground, thick * 1.15, true, skin);
  if (two) { const r = act === 'eat' || act === 'fight' ? Math.sin(w) * L * 0.02 : 0; s.tube(curve([[chest[0], chest[1] + fat * 0.3], [chest[0] + L * 0.06, chest[1] + fat * 0.9], [chest[0] + L * 0.1 + r, chest[1] + fat * 0.7]], 6), [L * 0.026, L * 0.018, 0.7], skin); s.bake({ shadow: 0.6 }); }
  head(c, hd, hr, lie ? 0.25 : grazing ? 0.75 : 0.08, skin); void t;
}
/** A fish that came ashore: it props itself on fins that are turning into legs, and drags a swimmer's tail behind. */
export function wader(c: Ctx): void {
  const { s, k, act, t, w, L } = c, v = k.v, lie = sleepy(act), ground = L * 0.42, walk = act === 'move' || act === 'fear' ? 1 : 0, skin = hide(k), fat = L * (0.085 + k.r(2) * 0.04), sway = Math.sin(w) * (walk ? 1 : 0.35);
  const push = walk * Math.max(0, Math.sin(w)) * L * 0.02, y = ground - fat * (lie ? 0.9 : 1.25) - v('legs') * L * 0.012, chest: V = [L * 0.17, y - L * 0.035 - push], mid: V = [0, y], hips: V = [-L * 0.16, y + fat * 0.14];
  const long = L * (0.3 + k.r(5) * 0.12), tail = curve([hips, [hips[0] - long * 0.5, ground - fat * 0.5 + sway * L * 0.012], [hips[0] - long, ground - fat * 0.34 - sway * L * 0.03]], 9), high = L * (0.05 + v('fins') * 0.018 + k.r(7) * 0.03);
  // the tail is still an oar, with its rays above and below
  s.membrane(tail.slice(2), tail.slice(2).map((q, i, a) => [q[0] - L * 0.03, q[1] - high * (0.5 + Math.sin((i / (a.length - 1)) * 2.5))] as V), fin(k, 11)); s.bake({ shadow: 0 });
  const limb = (near: boolean, i: number): void => {
    const h: V = [i ? hips[0] + L * 0.03 : chest[0] - L * 0.02, (i ? hips[1] : chest[1]) + fat * 0.45], ph = w + i * Math.PI + (near ? 0 : Math.PI), side = i ? -1 : 1, size = L * (i ? 0.03 : 0.038) * (0.9 + k.r(9) * 0.4), foot: V = [h[0] + side * L * 0.03 + Math.cos(ph) * walk * L * 0.045 - (near ? 0 : L * 0.03), ground - Math.max(0, Math.sin(ph)) * walk * L * 0.035], knee: V = [(h[0] + foot[0]) / 2 + side * L * 0.045, h[1] + L * 0.015];
    s.membrane([[foot[0] - L * 0.012, foot[1] - L * 0.03], [foot[0] + L * 0.014, foot[1] - L * 0.03]], [[foot[0] - L * 0.05, foot[1] + 0.5], [foot[0], foot[1] + 1.5], [foot[0] + L * 0.062, foot[1] + 0.5]], fin(k, 5));
    s.tube(curve([h, knee, [foot[0], foot[1] - L * 0.02]], 7), (u) => size * (1.25 - u * 0.5), skin); s.bake({ dim: near ? 0 : 1.1, shadow: near ? 0.7 : 0 });
  };
  limb(false, 0); limb(false, 1);
  if (v('fins') || v('spikes') || v('display')) { const b: V[] = [], e: V[] = [], hh = L * (0.05 + k.r(11) * 0.09 + v('display') * 0.03); for (let i = 0; i <= 8; i++) { const q = i / 8, x = L * (0.1 - q * 0.26), yy = y - fat * 0.82 - (1 - q) * L * 0.02; b.push([x, yy]); e.push([x - hh * 0.5, yy - hh * Math.sin(0.5 + q * 2.3) * (act === 'fear' || act === 'court' || act === 'fight' ? 1.35 : 1)]); } s.membrane(b, e, fin(k, 9, v('display') > 1 ? k.belly : k.accent)); s.bake({ shadow: 0 }); }
  const up = act === 'eat' ? -0.35 + Math.sin(w) * 0.1 : lie ? -0.2 : act === 'fight' ? 0.45 : 0.22 + Math.sin(w) * 0.04, hr = L * (0.07 + k.r(6) * 0.02 + v('brain') * 0.002), hd: V = [chest[0] + Math.cos(up) * (fat + hr * 0.9), chest[1] - Math.sin(up) * (fat + hr) + fat * 0.1];
  s.tube(tail, [fat * 0.82, fat * 0.42, 0.9], skin); s.tube(curve([[hips[0] - fat * 0.2, hips[1]], hips, mid, chest, [(chest[0] + hd[0]) / 2, (chest[1] + hd[1]) / 2], hd], 16), [fat * 0.7, fat * 0.85, fat, fat * 1.02, fat * 0.86, hr * 0.9], skin); s.bake({ shadow: 0.8 });
  if (v('shell') || v('plates')) { for (let i = 4; i >= 0; i--) s.blob([chest[0] - i * L * 0.075, y - fat * 0.32 - L * 0.01], L * 0.05, fat * 0.72, { ramp: k.r(14) > 0.5 ? 'stone' : 'ochre', base: k.tone + 0.3, gloss: 0.6, line: 1 }, 0.1, 30 - i); s.bake({ shadow: 0.8 }); }
  limb(true, 0); limb(true, 1);
  head(c, hd, hr, lie ? 0.2 : act === 'eat' ? 0.5 : 0.02, skin); void t;
}
/** A squid that came ashore: a soft head carried on arms that learned to walk. */
export function strider(c: Ctx): void {
  const { s, k, act, t, w, L } = c, v = k.v, lie = sleepy(act), ground = L * 0.42, walk = act === 'move' || act === 'fear' ? 1 : 0.15, skin = hide(k, { from: 0.55 }), fat = L * (0.12 + k.r(1) * 0.04), arms = 6 + Math.min(2, v('arms')), tall = L * (lie ? 0.06 : 0.17 + k.r(2) * 0.09), y = ground - tall - fat * 0.4 + Math.sin(w * 2) * L * 0.008 * walk;
  const arm = (i: number, near: boolean): void => {
    const q = (i / (arms - 1)) * 2 - 1, ph = w + i * 2.1, grab = act === 'eat' || act === 'fight' ? i === arms - 1 : false, len = L * (0.16 + Math.abs(q) * 0.2), foot: V = grab ? [L * 0.36, y + Math.sin(w) * L * 0.06] : [q * len + Math.cos(ph) * walk * L * 0.05 * (1 - Math.abs(q) * 0.3) + L * 0.02, ground - Math.max(0, Math.sin(ph)) * walk * L * 0.045], from: V = [q * fat * 0.62 + L * 0.03, y + fat * 0.3], tip: V = [foot[0] + Math.sign(q || 1) * L * 0.07, foot[1] - L * (0.01 + 0.02 * Math.abs(Math.sin(ph)))];
    s.tube(curve([from, [from[0] + q * L * 0.1, (from[1] + foot[1]) / 2 - tall * 0.3], foot, tip], 12), (u) => Math.max(0.7, L * 0.034 * (1 - u * 0.72)), { ...skin, base: k.tone + (near ? 0.3 : -0.6), paint: (u, vv) => (vv > 0.25 ? { ramp: k.belly, add: (u * 13) % 1 > 0.5 ? 0.9 : 0 } : { add: u * 0.8 }) }, i % 2);
  };
  for (let i = 1; i < arms; i += 2) arm(i, false); s.bake({ dim: 0.8, shadow: 0 });
  const lean = L * (0.06 + k.r(3) * 0.12), puff = 1 + Math.sin(w) * 0.03, top: V = [-lean * 1.7, y - fat * (1.3 + k.r(4) * 0.7)];
  if (v('shell')) { const r = fat * 1.15, x = -L * 0.07, yy = y - fat * 0.75; s.blob([x, yy], r, r * 0.94, { ramp: k.accent, base: k.tone + 0.9, gloss: 1, line: 1, paint: (u, vv) => { const a = Math.hypot((u - 0.5) * 2, vv), b2 = Math.atan2(vv, (u - 0.5) * 2); return { add: Math.abs(((a * 2.1 + b2 / 6.28 + 9) % 1) - 0.5) < 0.13 ? -1.5 : (b2 * 4 + 20) % 1 < 0.2 ? -0.6 : 0.2 }; } }); s.bake({ shadow: 0.6 }); }
  else { if (v('fins')) { for (const q of [-1, 1]) s.membrane([[top[0] + L * 0.05 * q, top[1] + fat * 0.7], [top[0] + L * 0.02 * q, top[1]]], [[top[0] + q * L * 0.13, top[1] + fat * 0.5 + Math.sin(w) * 1.2], [top[0] + q * L * 0.1, top[1] - L * 0.03]], fin(k, 5)); s.bake({ shadow: 0 }); } s.tube(curve([[L * 0.01, y], [-lean * 0.6, y - fat * 0.8], top], 10), [fat * 0.9, fat * 1.08 * puff, fat * 0.95 * puff, fat * 0.5], skin); s.bake({ shadow: 0.6 }); }
  s.blob([L * 0.05, y - fat * 0.05], fat * 0.98, fat * 0.82, skin); s.bake({ shadow: 0.6 });
  for (let i = 0; i < arms; i += 2) arm(i, true); if (act === 'eat' || act === 'fight') arm(arms - 1, true); s.bake({ shadow: 0.8 });
  if (v('eyes')) { const ga = gaze(act, t); s.eye([L * 0.1, y - fat * 0.3], clamp(eyeSize(k, L) * 1.1, 1.3, fat * 0.5), iris(k), ga.look, ga.lid, k.body); }
}
export function flyer(c: Ctx): void {
  const { s, k, act, w, L } = c, v = k.v, land = sleepy(act) || act === 'eat' || act === 'idle', feather = v('fur') > 0, skin = hide(k, { gloss: 0.2 });
  // every line of fliers settles on its own figure: neck, bill, tail, wing and legs are chosen apart, so hundreds of silhouettes are possible
  const neck = Math.floor(k.r(5) * 3.999), bill = Math.floor(k.r(4) * 4.999), rear = Math.floor(k.r(3) * 4.999), broad = k.r(2), long = neck > 1 ? 0.07 + k.r(8) * 0.1 : 0, fat = L * (0.08 + k.r(1) * 0.07);
  const ground = L * 0.3, y = land ? ground - L * (0.16 + long) : Math.sin(w) * -L * 0.025, tilt = land ? -0.35 : 0;
  const peck = act === 'eat' ? Math.max(0, Math.sin(w)) * 0.8 : 0; // the head goes down to the food and up again to look around
  const body = curve([[-L * 0.16, y - Math.sin(tilt) * L * -0.1], [0, y], [L * 0.12, y + Math.sin(tilt) * L * 0.1]], 8), nk = [0, 0.03, 0.1, 0.17][neck]!, hr = L * (0.062 + k.r(6) * 0.035), hd: V = [L * (0.17 + nk * (land ? 0.6 : 1)), y + Math.sin(tilt) * L * 0.2 - L * (0.035 + nk * (land ? 1.25 : 0.2)) + peck * (ground - y + L * (0.05 + nk))];
  const wing = (near: boolean): void => {
    const beat = land ? -0.15 : Math.sin(w), span0 = L * (0.36 + v('wings') * 0.04 + (1 - broad) * 0.16), depth = 0.1 + broad * 0.07, root: V = [L * 0.07, y - fat * 0.5], back: V = [-L * depth, y - fat * 0.2], n = 9, tips: V[] = [], base: V[] = [];
    for (let i = 0; i <= n; i++) {
      const q = i / n, a = land ? 3.02 + q * 0.2 : Math.PI * 0.5 + 0.25 + q * (0.8 + broad * 0.65), notch = feather ? (i % 2 ? 0.93 - broad * 0.06 : 1) : 1 - 0.2 * Math.abs(Math.sin(q * Math.PI * 3)), len = span0 * (land ? 0.9 - q * 0.4 : 1 - q * (0.66 - broad * 0.44)) * notch;
      base.push([root[0] + (back[0] - root[0]) * q, root[1] + (back[1] - root[1]) * q]); tips.push([root[0] + Math.cos(a) * len * 0.85 * (near ? 1 : 0.9), root[1] - Math.sin(a) * len * (land ? -0.1 : beat) - (land ? 0 : L * 0.02) - Math.abs(Math.cos(beat)) * L * 0.02]);
    }
    const bars = k.r(9);
    s.membrane(base, tips, { ramp: k.body, base: k.tone + 0.4, line: 1.1, paint: (u, vv) => ({ add: (feather ? ((u * n) % 1 < 0.2 ? -1 : 0.2) : (u * 3.02) % 1 < 0.1 ? 1.2 : -0.4) + (vv < 0.3 ? 0.5 : 0) - (vv > 0.8 ? 0.4 : 0), ...(!feather ? { ramp: k.belly } : bars < 0.35 ? (vv > 0.62 ? { ramp: k.accent } : vv > 0.5 ? { ramp: k.belly } : {}) : bars < 0.65 ? (vv < 0.34 ? { ramp: k.accent } : {}) : bars < 0.85 ? (Math.floor(vv * 5) % 2 ? { ramp: k.belly } : {}) : vv > 0.78 ? { ramp: 'abyss' } : {}) }) }, 0, 0.3); s.bake({ dim: near ? 0 : 1, shadow: near ? 0.6 : 0 });
  };
  wing(false);
  const ty = land ? L * 0.06 : 0, tx = -L * 0.13, fan = fin(k, 4), sw = Math.sin(w - 1) * L * 0.012;
  const plume = (x: number, yy: number, wide: number): void => s.membrane([[tx, y - 1], [tx, y + fat * 0.4]], [[x, yy - wide], [x, yy + wide]], fan);
  if (rear === 0) plume(-L * 0.3, y + L * 0.015 + ty, L * 0.035); // plain
  else if (rear === 1) { const n = 6, b: V[] = [], e: V[] = []; for (let i = 0; i <= n; i++) { const a = Math.PI + (i / n - 0.5) * (land ? 1 : 1.5) - (land ? 0.25 : 0); b.push([tx, y + (i / n) * fat * 0.3]); e.push([tx + Math.cos(a) * L * 0.2, y + Math.sin(a) * L * 0.2 + ty * 0.4]); } s.membrane(b, e, fan); } // a fan
  else if (rear === 2) for (const z of [-1, 1]) s.membrane([[tx, y + z], [tx, y + z * 3]], [[-L * 0.37, y + z * L * 0.085 + ty], [-L * 0.27, y + z * L * 0.012 + ty]], fan); // a fork
  else if (rear === 3) for (const z of [0, 1]) s.tube(curve([[tx, y], [-L * 0.3, y + L * 0.03 * z + ty + sw], [-L * (0.52 - z * 0.08), y + L * (0.07 + z * 0.05) + ty * 1.3 - sw * 2]], 8), [L * 0.02, L * 0.012, L * 0.024], { ramp: z ? k.belly : k.accent, base: k.tone + 1 }); // two streamers
  else plume(-L * 0.2, y + ty * 0.5, L * 0.05); // a stub
  s.bake({ shadow: 0 });
  if (land) for (const q of [-1, 1]) { const knee: V = [L * 0.01 * q - L * long * 0.3, y + fat * 0.8 + (ground - y - fat * 0.8) * 0.5]; s.line([L * 0.01 * q, y + fat * 0.8], knee, 'ochre', q > 0 ? 4.6 : 3); s.line(knee, [L * 0.02 * q + 1, ground], 'ochre', q > 0 ? 4.6 : 3); s.line([L * 0.02 * q - 1, ground], [L * 0.02 * q + 3, ground], 'ochre', 4.2); }
  else for (const q of [0, 1]) s.line([L * 0.01 - q * 2, y + fat * 0.6], [-L * (0.13 + long * 1.6) - q * 2, y + fat * (long ? 0.72 : 1.15) + q], 'ochre', 4.4 - q);
  s.tube(body, [fat * 0.45, fat * 0.95, fat, fat * 0.72], skin); s.tube(curve([[L * 0.1, y + Math.sin(tilt) * L * 0.1], [L * 0.1 + (hd[0] - L * 0.1) * (land ? 0.75 : 0.5), (y + hd[1]) / 2 + (neck > 1 && land ? L * 0.03 : 0)], hd], 8), [fat * (neck > 1 ? 0.5 : 0.75), hr * 0.55, hr * 0.6], skin); s.blob(hd, hr, hr * 0.94, skin); s.bake();
  const ga = gaze(act, c.t), open = act === 'eat' || act === 'fight' ? 0.5 : 0.08, horn: [RampName, number] = k.r(10) < 0.6 ? ['ochre', 4.6] : k.r(10) < 0.85 ? ['ember', 4.6] : ['basalt', 4.4];
  const bl = L * [0.07, 0.19, 0.11, 0.13, 0.15][bill]!, bt = L * [0.032, 0.02, 0.036, 0.022, 0.05][bill]!, bx = hd[0] + hr * 0.72, by = hd[1], drop = [0, 0.02, 0.05, 0, 0.03][bill]! * L;
  s.tube(curve([[bx, by], [bx + bl * 0.6, by - (bill === 2 || bill === 4 ? L * 0.008 : 0)], [bx + bl, by + drop - open * 2]], 8), [bt, bt * (bill === 3 ? 0.7 : 0.8), bill === 3 ? bt * 1.5 : 0.6], { ramp: horn[0], base: horn[1] });
  s.tube([[bx, by + L * 0.018], [bx + bl * 0.8, by + L * 0.02 + drop * 0.5 + open * L * 0.05]], [bt * 0.7, bill === 3 ? bt : 0.55], { ramp: horn[0], base: horn[1] - 1.1 }); s.bake({ shadow: 0.2 });
  if (v('display') || k.r(11) > 0.72) { for (let i = 0; i < 3; i++) s.tube([[hd[0] - L * 0.02, hd[1] - L * 0.04], [hd[0] - L * (0.07 + i * 0.03), hd[1] - L * (0.13 - i * 0.03)]], [L * 0.012, L * 0.016], { ramp: k.accent, base: 4.8 }); s.bake({ shadow: 0 }); }
  if (v('eyes')) s.eye([hd[0] + L * 0.014, hd[1] - L * 0.014], clamp(eyeSize(k, L) * 0.85, 1.1, hr * 0.62), iris(k), ga.look, ga.lid, k.body);
  wing(true);
}
/** Someone who walks upright, makes things and speaks. */
/** Someone who stands upright, makes things and speaks. Large head, clever hands, clothes of their people. */
export function folk(c: Ctx): void {
  const { s, k, act, t, w, L } = c, v = k.v, lie = sleepy(act), ground = L * 0.44, skin = hide(k, { gloss: 0.3, from: 0.45 }), walk = act === 'move' || act === 'fear', cloth: RampName = (['coral', 'ochre', 'violet', 'lagoon', 'ember', 'ice'] as RampName[])[Math.floor(k.r(13) * 6)]!, trim: RampName = cloth === 'ochre' ? 'ember' : 'ochre';
  const r = L * (0.118 + v('brain') * 0.005), fat = L * (0.062 + k.r(2) * 0.025), leg = L * (0.19 + k.r(3) * 0.05);
  const hip: V = [0, ground - (lie ? fat : leg + fat * 0.5)], chest: V = lie ? [L * 0.2, ground - fat] : [L * 0.012 + (act === 'fear' ? L * 0.04 : 0), hip[1] - L * (0.15 + k.r(4) * 0.04) + Math.sin(w * 2) * L * 0.006], hd: V = lie ? [L * 0.36, ground - r * 0.85] : [chest[0] + L * 0.035, chest[1] - r * 1.12];
  const limb = (a: V, b: V, d: number, bend: number, sk: Skin): void => { const len = Math.max(L * 0.05, Math.hypot(b[0] - a[0], b[1] - a[1])) * 0.55; s.tube(curve([a, reach(a, b, len, len, bend), b], 8), [d, d * 0.84, d * 0.72], sk); };
  const plain: Skin = { ...skin, belly: skin.ramp };
  const foot = (near: boolean): V => { const q = walk ? step(-(t + (near ? 0 : 0.5)), L * 0.19, L * 0.055) : ([near ? L * 0.035 : -L * 0.045, 0] as V); return lie ? [-L * (near ? 0.2 : 0.16), ground - 1] : [q[0], ground + q[1] - L * 0.012]; };
  const stepOn = (near: boolean): void => { const f = foot(near); limb([hip[0] + (near ? L * 0.02 : -L * 0.02), hip[1]], f, L * 0.038, 1, plain); s.tube([[f[0] - L * 0.012, f[1]], [f[0] + L * 0.05, f[1] + L * 0.004]], [L * 0.027, L * 0.019], plain); s.bake({ dim: near ? 0 : 1, shadow: near ? 0.7 : 0 }); };
  const hand = (near: boolean): V => { const z = near ? 1 : -1; return act === 'court' || act === 'birth' ? [chest[0] + L * 0.17 * z, chest[1] - L * (0.07 + 0.06 * Math.sin(w + z))] : act === 'fight' ? [chest[0] + L * (0.17 + 0.07 * Math.sin(w)), chest[1] - L * 0.04 * z] : act === 'eat' ? [hd[0] + r * 1.1, hd[1] + r * (0.75 + 0.3 * Math.sin(w))] : walk ? [chest[0] + Math.sin(w + (near ? Math.PI : 0)) * L * 0.12, chest[1] + L * 0.13] : lie ? [chest[0] + L * 0.06, ground - 2] : [chest[0] + L * (near ? 0.085 : -0.07), chest[1] + L * (0.14 + 0.01 * Math.sin(w))]; };
  const tool = v('tools') > 0 && !lie && k.r(42) > 0.25, arm = (near: boolean): void => {
    const h = hand(near);
    if (near && tool) { const a = act === 'fight' ? 0.15 : 1.3, n = L * 0.42, p: V = [h[0] + Math.cos(a) * n * 0.72, h[1] - Math.sin(a) * n * 0.72]; s.tube([[h[0] - Math.cos(a) * n * 0.45, h[1] + Math.sin(a) * n * 0.45], p], [L * 0.013, L * 0.013], { ramp: 'haze', base: 3.2 }); s.tube([p, [p[0] + Math.cos(a) * L * 0.08, p[1] - Math.sin(a) * L * 0.08]], [L * 0.026, 0.6], { ramp: v('tools') > 1 ? 'ochre' : 'stone', base: 5, gloss: 1 }); s.bake({ shadow: 0.3 }); }
    limb([chest[0] + (near ? L * 0.012 : -L * 0.02), chest[1] + L * 0.012], h, L * 0.031, -1, plain); s.blob(h, L * 0.03, L * 0.03, plain); s.bake({ dim: near ? 0 : 1, shadow: near ? 0.7 : 0 });
  };
  if (k.r(5) > 0.35) { s.tube(curve([hip, [-L * 0.13, hip[1] + L * 0.05], [-L * 0.25, hip[1] - L * 0.02 + Math.sin(w) * L * 0.03]], 9), [L * 0.042, L * 0.028, k.r(6) > 0.5 ? L * 0.04 : 0.8], plain); s.bake({ shadow: 0 }); }
  arm(false); stepOn(false);
  s.tube([hip, [(hip[0] + chest[0]) / 2, (hip[1] + chest[1]) / 2], chest], [fat * 1.02, fat * 1.05, fat * 0.92], skin); s.tube([chest, hd], [fat * 0.62, fat * 0.6], skin); s.bake();
  stepOn(true);
  if (v('tools') || v('speech')) {
    const long = k.r(14) > 0.45, a: V = long ? [chest[0], chest[1] - L * 0.02] : [hip[0], hip[1] - L * 0.05], b: V = [hip[0], hip[1] + L * (long ? 0.1 : 0.07)];
    if (!lie) { const B: V[] = [], E: V[] = [], n = 6, sw = Math.sin(w) * (walk ? 0.02 : 0.006) * L; for (let i = 0; i <= n; i++) { const q = i / n - 0.5; B.push([a[0] + q * fat * 1.9, a[1]]); E.push([b[0] + q * fat * 2.9 - sw * 1.2, b[1] + (i % 2 ? 0 : L * 0.008)]); } s.membrane(B, E, { ramp: cloth, base: 4, line: 1, paint: (u, vv) => { const fold = (0.42 - u) * 1.6 + ((u * 4.3) % 1 < 0.24 ? -0.7 : 0); return vv > 0.8 ? { ramp: trim, add: 0.5 + fold } : long && vv < 0.13 ? { ramp: trim, add: 0.5 } : { add: fold + (k.r(15) > 0.5 && (vv * 5) % 1 < 0.22 ? 1 : 0) }; } }, 9, 0.7); }
    s.bake({ shadow: 0.5 });
  }
  head(c, hd, r, lie ? 0.3 : act === 'court' ? -0.2 : 0, skin);
  if (v('speech') > 1 || v('display')) { for (let i = 0; i < 3; i++) s.tube([[hd[0] - r * 0.5 + i * r * 0.2, hd[1] - r * 0.85], [hd[0] - r * (1.1 - i * 0.35), hd[1] - r * (1.5 + (i % 2) * 0.25)]], [L * 0.014, L * 0.022, 0.6], { ramp: i % 2 ? trim : cloth, base: 4.8 }); s.bake({ shadow: 0.3 }); }
  arm(true);
  if (v('speech') && (act === 'court' || act === 'birth')) for (let i = 0; i < 3; i++) if (t * 3 > i) s.pixel([hd[0] + r * (1.9 + i * 0.4), hd[1] - r * (0.1 + i * 0.35)], 'ochre', 6.4);
}
