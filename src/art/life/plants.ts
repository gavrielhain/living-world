import type { RampName } from '../palette';
import { hash2, noise2 } from '../../sim/rng';
import { TAU, eyeSize, fin, gaze, hide, iris, type Ctx, type Look } from './creature';
import { leafHue } from './hue';
import { clamp, curve, type Skin, type V } from './sculpt';

/** Those who stay in one place, and those who are many small ones together. The ground is at y = +0.42 L. */
export const GROUND = 0.42;
const green = (k: Look): RampName => leafHue(k.g, k.r);
const sway = (w: number, x: number, h: number): number => Math.sin(w - h * 1.6 + x * 0.05) * h;

/** Which figure a cluster makes: what it lives on allows some figures, and each species settled on one of them. */
const figure = (k: Look): number => {
  const v = k.v, w = v('filter') >= 2 ? [2, 5, 9, 7] : v('light') >= 2 ? [3, 5, 6, 8, 9, 2] : v('hunt') >= 2 ? [2, 4, 7, 1] : v('tail') ? [4, 9, 7, 8, 2] : [1, 4, 5, 6, 8, 3];
  return w[Math.floor(hash2(k.id, 1, 911) * w.length)]!;
};
/** Many cells with different jobs, one body without a mouth. Each species settled on one way to be whole; false = the hollow globe. */
function union(s: Ctx['s'], k: Look, body: RampName, r: number, w: number, L: number, pulse: number): boolean {
  const v = k.v, light = v('light') >= 2, form = Math.floor(hash2(k.id, 4, 517) * (light ? 7 : 6.999)), R = r * pulse, a0 = k.r(5), many = k.r(23), spots = (u: number, vv: number): number => noise2(u * 9, vv * 5, k.id) * 0.8;
  const hairs = (x: number, y: number, a: number, q: number, i: number): void => { const b = a + Math.sin(w * 2 + i * 0.9) * 0.3; s.line([x, y], [x + Math.cos(b) * q, y + Math.sin(b) * q], k.accent, 5.4); };
  if (form === 1) { // a float with a sail of cells above and fishing lines below
    for (let i = 0; i < 4 + Math.round(many * 3); i++) { const x = (i / (3 + many * 3) - 0.5) * R * 1.3, n = L * (0.26 + hash2(i, 2, k.id) * 0.2); s.tube(curve([[x, R * 0.1], [x + Math.sin(w - 0.6) * 2, n * 0.55], [x + Math.sin(w - 1.6) * 4, n]], 8), [L * 0.014, L * 0.018, 0.6], { ramp: i % 2 ? k.accent : body, base: k.tone + 0.5, paint: (u) => ({ add: (u * 7) % 1 < 0.35 ? 1.1 : -0.3 }) }); }
    s.bake({ dim: 0.3, shadow: 0 });
    s.tube(curve([[-R * 1.05, -R * 0.1], [0, -R * (0.5 + a0 * 0.35)], [R * 1.05, -R * 0.12]], 12), [R * 0.16, R * (0.5 + a0 * 0.2), R * 0.2], { ramp: body, base: k.tone + 0.7, gloss: 1, line: 1.4, paint: (u, vv) => ({ add: spots(u, vv) * 0.6 + (Math.abs(vv) < 0.14 ? 0.7 : 0), ...(vv < -0.62 ? { ramp: k.accent } : {}) }) });
    s.bake({ shadow: 0.3 }); return true;
  }
  if (form === 2) { // a barrel open at both ends, hoops of cells around it
    const len = R * (0.8 + a0 * 0.4), hoops = 3 + Math.round(many * 3);
    for (let i = 0; i < 9; i++) hairs(-len, (i / 8 - 0.5) * R * 1.1, Math.PI + (i / 8 - 0.5) * -0.7, L * 0.08, i);
    s.tube(curve([[-len, 0], [-len * 0.3, Math.sin(w) * 1], [len * 0.4, 0], [len, 0]], 26), [R * 0.66, R * 0.84, R * 0.8, R * 0.6], { ramp: body, base: k.tone - 0.3, gloss: 1, line: 1.5, paint: (u, vv) => { const q = (u * hoops + 0.15 + vv * vv * 0.18) % 1; return q < 0.2 ? { ramp: k.accent, add: 0.9 } : { add: -0.5 + spots(u, vv) * 0.5, ...(Math.hypot((u - 0.5) * 2.6, (vv + 0.05) * 1.9) < 0.62 ? { ramp: k.belly, add: 1 } : {}) }; } }); s.bake();
    s.blob([len * 1.18, 0], R * 0.24, R * 0.6, { ramp: body, base: k.tone + 1.2, line: 1.2 }, 0, 20); s.bake({ shadow: 0 }); s.blob([len * 1.22, 0], R * 0.14, R * 0.44, { ramp: 'abyss', base: 1.4 }, 0, 30);
    s.bake({ shadow: 0.3 }); return true;
  }
  if (form === 3) { // a top: pointed below, belts of beating hairs, a tuft
    const y0 = -R * 0.8, y1 = R * (1 + a0 * 0.5);
    for (let i = 0; i < 5; i++) hairs((i - 2) * R * 0.1, y0 - R * 0.1, -Math.PI / 2 + (i - 2) * 0.22, L * 0.11, i);
    for (const q of [0.18, 0.52]) for (let i = 0; i < 12; i++) { const x = (i / 11 - 0.5) * 2, half = R * (q < 0.3 ? 0.86 : 0.74); hairs(x * half, y0 + (y1 - y0) * q + (1 - x * x) * 2, Math.PI / 2 - x * 1.15, L * 0.06, i); }
    s.tube(curve([[0, y0], [0, y0 + (y1 - y0) * 0.3], [0, y0 + (y1 - y0) * 0.65], [0, y1]], 26), [R * 0.45, R * 0.92, R * 0.66, R * 0.1], { ramp: body, base: k.tone + 0.3, gloss: 0.8, line: 1.3, paint: (u, vv) => (Math.abs(u - 0.2) < 0.045 || Math.abs(u - 0.54) < 0.04 ? { ramp: k.accent, add: 1.2 } : u > 0.72 ? { ramp: k.belly, add: 0.2 } : { add: spots(u, vv) * 0.5 }) });
    s.bake({ shadow: 0.3 });
    for (const q of [0.16, 0.5]) { const half = R * (q < 0.3 ? 0.84 : 0.76); for (let x = -half; x <= half; x++) { const y = y0 + (y1 - y0) * q + Math.sqrt(1 - (x / half) ** 2) * R * 0.22; s.pixel([x, y], k.accent, 5.6 - (x / half + 1) * 1.1); s.pixel([x, y + 1], k.accent, 4 - (x / half + 1) * 0.9); } }
    return true;
  }
  if (form === 4) { // a quilt: a flat leaf-shaped cushion of ribs
    const n = 7 + Math.round(many * 5), tilt = 0.5 + a0 * 0.3;
    for (let i = n; i >= -n; i--) { const q = i / n, h = Math.sqrt(1 - q * q * 0.92) * R * tilt * (1 + Math.sin(w - q * 4) * 0.05), x = q * R * 1.4; for (const z of [-1, 1]) s.tube([[x * 0.9, z * 1], [x, z * h]], [L * 0.02, R * 0.13], { ramp: (i + 99) % 3 ? body : k.accent, base: k.tone + (z < 0 ? 0.7 : -0.2) + ((i + 90) % 2) * 0.4, line: 0.8 }, n - Math.abs(i)); }
    s.bake({ shadow: 0.4 }); s.tube(curve([[-R * 1.3, 0], [0, 0], [R * 1.35, Math.sin(w)]], 12), [L * 0.016, L * 0.03, L * 0.024], { ramp: k.belly, base: k.tone + 1.3 });
    s.bake({ shadow: 0.3 }); return true;
  }
  if (form === 5) { // a tower of rings, each ring a family
    const n = 4 + Math.round(many * 3), high = R * (2.1 + a0 * 0.5);
    for (let i = n - 1; i >= 0; i--) { const q = i / (n - 1) - 0.5, wide = R * (0.44 + 0.42 * Math.cos(q * 2.6)) * (1 + Math.sin(w - i) * 0.05), x = Math.sin(w * 1 - i * 0.7) * L * 0.02; for (const b of [-1, 1]) for (let j = 0; j < 6; j++) { const u = (j + 0.5) / 6 - 0.5; s.blob([x + u * 2 * wide, q * high + b * (1 - u * u * 4) * wide * 0.3], R * 0.16, R * 0.16, { ramp: (i + j) % 4 === 0 ? k.accent : body, base: k.tone + (b > 0 ? 0.6 : -1), gloss: 1 }, 0, b * 3 + i * 0.1); } }
    s.bake({ shadow: 0.3 }); return true;
  }
  if (form === 6) { // a bunch of bladders on one short stalk, lit from inside
    const n = 5 + Math.round(many * 4); s.tube(curve([[0, R * 1.3], [Math.sin(w) * 1.5, R * 0.5], [0, 0]], 6), [L * 0.02, L * 0.03], { ramp: k.belly, base: k.tone });
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 4.3, q = R * (i % 2 ? 0.86 : 0.6), x = Math.cos(a) * q, y = Math.sin(a) * q * 0.9 + Math.sin(w + i) * 0.8, b = R * (0.3 + hash2(i, 6, k.id) * 0.2); s.tube([[0, R * 0.25], [x, y]], [L * 0.014, L * 0.014], { ramp: body, base: k.tone - 0.4 }); s.blob([x, y], b, b * 1.15, { ramp: body, base: k.tone + 0.5, gloss: 1, line: 1.4, paint: (u, vv) => (Math.hypot((u - 0.5) * 2, vv - 0.25) < 0.42 ? { ramp: k.accent, add: 1 } : { add: 0 }) }, 0, 3 + i % 2 * 2); }
    s.bake({ shadow: 0.3 }); return true;
  }
  return false;
}
/** Cells that stay together: balls, chains, stars, plates. The genes choose the figure. */
export function ball({ s, k, act, t, w, L }: Ctx): void {
  const v = k.v, kind = v('jobs') >= 2 ? 0 : figure(k), body = v('light') >= 2 ? green(k) : k.body, r = L * (kind === 0 ? 0.3 : 0.1 + k.r(2) * 0.05), pulse = 1 + Math.sin(w) * 0.03, gone = act === 'die' ? 1 - t * 0.5 : 1;
  const cell = (x: number, y: number, q: number, lift: number, i: number): void => {
    const gas = v('float') > 0 && hash2(i, 8, k.id) < 0.22; // here and there a cell full of gas, and the whole cluster hangs in the water
    s.blob([x, y], q * (gas ? 1.2 : 1), q * (gas ? 1.14 : 0.95), gas ? { ramp: k.belly, base: k.tone + 1.5, gloss: 1, line: 1.8 } : { ramp: body, base: k.tone + 0.2 + (hash2(i, 3, k.id) - 0.5) * 0.7, gloss: 1, paint: (u, vv) => (Math.hypot((u - 0.56) * 2, vv - 0.1) < 0.36 ? { ramp: k.accent, add: 1.2 } : { add: 0 }) }, 0, lift);
  };
  if (kind === 0 && union(s, k, body, r, w, L, pulse * gone)) return;
  if (kind === 0) { // a hollow globe, cells on its skin and daughters inside
    const R0 = r * pulse * gone, n = 34 + Math.round(k.r(3) * 20), turn = t * TAU * 0.25;
    s.blob([0, 0], R0, R0 * (0.94 + k.r(4) * 0.1), { ramp: body, base: k.tone - 0.7, gloss: 1, line: 1.4, paint: (u, vv) => ({ add: noise2(u * 7, vv * 4, k.id) * 0.5 }) });
    const kids = Math.round(k.r(5) * 7), kr = R0 * (kids < 2 ? 0.46 : kids < 4 ? 0.27 : 0.19), far = kids < 2 ? 0.12 : 0.44; for (let i = 0; i < Math.max(1, kids); i++) { const a = i * 2.3 + k.r(6) * 6 + w * 0.06, q = far * (i % 3 === 2 ? 0.6 : 1); s.blob([Math.cos(a) * R0 * q, Math.sin(a) * R0 * q], kr, kr, { ramp: k.accent, base: k.tone + 0.9, gloss: 1, line: 1.6 }, 0, R0 * 1.05); }
    s.bake({ shadow: 0 });
    for (let i = 0; i < n; i++) { const z = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + turn, q = Math.sqrt(1 - z * z), x = Math.cos(a) * q, d = Math.sin(a) * q; if (d < -0.15) continue; s.pixel([x * R0 * 0.95, z * R0 * 0.93], body, 5.2 + d * 1.5); if (L > 30) s.pixel([x * R0 * 0.95 + 1, z * R0 * 0.93], body, 4.2 + d); }
    if (v('tail')) for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, q = 1 + 0.12 * (0.7 + 0.3 * Math.sin(w * 2 + i * 1.7)); s.line([Math.cos(a) * R0, Math.sin(a) * R0], [Math.cos(a) * R0 * q * 1.04, Math.sin(a) * R0 * q * 1.04], body, 5.6); }
    if (v('spikes')) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; s.line([Math.cos(a) * R0, Math.sin(a) * R0], [Math.cos(a) * R0 * (1.2 + v('spikes') * 0.1), Math.sin(a) * R0 * (1.2 + v('spikes') * 0.1)], 'ice', 6); }
    return;
  }
  // where every cell sits: [x, y, radius, lift]. The family chooses the figure, each species its own measure of it
  const spots: [number, number, number, number][] = [], a0 = k.r(5), many = k.r(23), full = clamp(0.8 + v('size') * 0.1, 0.8, 1.3);
  const put = (x: number, y: number, q = 1, lift = 0): void => { spots.push([x, y, r * q * full, lift]); };
  const rod = (x: number, y: number, a: number, len: number, wide: number, i: number): void => { const c = Math.cos(a) * len, d = Math.sin(a) * len; wide *= 1.5; s.tube([[x - c, y - d], [x, y], [x + c, y + d]], [wide * 0.8, wide, wide * 0.8], { ramp: i % 5 === 4 ? k.accent : body, base: k.tone + 0.4 + (i % 2) * 0.35, gloss: 1, paint: (u, vv) => (Math.abs(u - 0.5) < 0.13 && Math.abs(vv) < 0.6 ? { ramp: k.accent, add: 1.2 } : undefined) }, i % 2); };
  if (kind === 1) { const n = 6 + Math.round(many * 7); for (let i = 0; i < n; i++) { const q = i / (n - 1) - 0.5; put(q * L * 0.86 * gone, Math.sin(w - q * 6) * L * 0.06 + Math.cos(q * 5 + a0 * 6) * L * 0.1, i % 4 === 3 ? 1.35 : 0.9, i); } } // a string of beads
  if (kind === 2) { const n = 6 + Math.round(many * 5), R0 = L * 0.25; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + Math.sin(w) * 0.08; put(Math.cos(a) * R0, Math.sin(a) * R0, 0.95); s.tube([[Math.cos(a) * R0 * 1.3, Math.sin(a) * R0 * 1.3], [Math.cos(a) * R0 * (1.7 + 0.08 * Math.sin(w + i)), Math.sin(a) * R0 * (1.7 + 0.08 * Math.sin(w + i))]], [L * 0.022, 0.6], { ramp: body, base: k.tone + 1 }); } put(0, 0, 1.1, 2); } // a star
  if (kind === 3) { const c = many > 0.5 ? 1.5 : 2; for (let yy = -c; yy <= c; yy++) for (let x = -c; x <= c; x++) { if (c === 2 && Math.abs(x) + Math.abs(yy) > 3) continue; const gap = c === 2 ? 0 : (Math.sign(x) * L * 0.02); put(x * r * full * 1.6 + gap + Math.sin(w + yy) * 0.6, yy * r * full * 1.55 + (c === 2 ? 0 : Math.sign(yy) * L * 0.02) + Math.cos(w + x) * 0.6, c === 2 ? 0.9 : 1.05, hash2(x, yy, 4) * 2); } } // a tablet
  if (kind === 4) { const n = 11 + Math.round(many * 8); for (let i = 0; i < n; i++) { const a = i * 2.4, q = Math.sqrt(i / n) * L * 0.3 * pulse; put(Math.cos(a) * q, Math.sin(a) * q * (0.75 + a0 * 0.3), 1.2 - (i / n) * 0.4, (n - i) * 1.5); } } // a berry
  if (kind === 5) { const grow = (x: number, yy: number, a: number, d: number, i: number): void => { put(x, yy, 1.1 - d * 0.1, d); if (d > 2) return; for (const z of d % 2 && many < 0.6 ? [0.12] : [-0.5, 0.5]) { const b = a + z * (1.15 + a0 * 0.5) + Math.sin(w + d) * 0.04, q = r * full * (1.72 - d * 0.1); grow(x + Math.cos(b) * q, yy + Math.sin(b) * q, b, d + 1, i * 2 + 1); } }; grow(0, L * 0.32, -Math.PI / 2, 0, 1); } // a little bush
  if (kind === 6) { const n = 6 + Math.round(many * 5); for (let i = 0; i < n; i++) { const q = i / (n - 1) - 0.5, z = i % 2 ? 1 : -1; rod(q * L * 0.74, z * L * 0.05 + Math.sin(w - q * 5) * L * 0.05, Math.PI / 2 + z * (0.35 + a0 * 0.4), L * 0.17, L * 0.042, i); } } // a folding ribbon of rods
  if (kind === 7) { const n = 7 + Math.round(many * 5); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + Math.sin(w) * 0.06; rod(Math.cos(a) * L * 0.22, Math.sin(a) * L * 0.22, a, L * 0.14 * pulse, L * (0.035 + a0 * 0.02), i); } } // a wheel of rods
  if (kind === 8) { const n = 16 + Math.round(many * 6); for (let i = 0; i < n; i++) { const a = i * 0.62 + w * 0.08, q = L * (0.05 + 0.3 * (i / n)); put(Math.cos(a) * q, Math.sin(a) * q, 0.62 + 0.35 * (i / n), i * 0.6); } } // a coil
  if (kind === 9) { const n = 9 + Math.round(many * 5); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + w * 0.05, q = L * 0.29 * pulse; put(Math.cos(a) * q, Math.sin(a) * q * (0.62 + a0 * 0.38), 0.95, Math.sin(a) * 3); } } // a ring
  const mid = (i: number): V => spots.length ? [spots[i]![0], spots[i]![1]] : [0, 0];
  const edge = spots.map((_q, i) => i).filter((i) => Math.hypot(...mid(i)) > L * 0.15);
  // what the genes add: threads that beat, thorns, sieve hairs, a bubble that carries
  if (v('tail')) for (const i of edge) { const [x, yy] = mid(i), a = Math.atan2(yy, x), q = r * (1.9 + v('tail') * 0.5); s.line([x, yy], [x + Math.cos(a + Math.sin(w * 2 + i) * 0.35) * q, yy + Math.sin(a + Math.sin(w * 2 + i) * 0.35) * q], body, 5.2); }
  if (v('spikes')) for (const i of edge) { const [x, yy] = mid(i), a = Math.atan2(yy, x), q = r * (1.9 + v('spikes') * 0.35); for (const z of [-0.3, 0.3]) s.line([x, yy], [x + Math.cos(a + z) * q, yy + Math.sin(a + z) * q], 'ice', 6); }
  if (v('filter') >= 2) for (const i of edge) { const [x, yy] = mid(i), a = Math.atan2(yy, x); for (const z of [-0.7, -0.25, 0.25, 0.7]) s.line([x, yy], [x + Math.cos(a + z) * r * 1.75, yy + Math.sin(a + z) * r * 1.75], k.accent, 5); }
  spots.forEach(([x, yy, q, lift], i) => cell(x, yy, q, lift, i));
  if (v('glow')) for (const i of edge) { const [x, yy] = mid(i); s.pixel([x, yy], 'mint', 7, 0.5); }
  s.bake({ soft: 0 });
}
/** A living carpet on the ground. */
export function film({ s, k, w, L }: Ctx): void {
  const c = k.v('light') ? green(k) : k.body, y = L * GROUND, n = 13, hump = 0.1 + k.r(1) * 0.12;
  const p: V[] = []; for (let i = 0; i <= n; i++) { const q = i / n; p.push([(q - 0.5) * L * 0.96, y - Math.sin(q * 3.14) * L * hump * (0.7 + 0.5 * noise2(i * 0.8, 2, k.id))]); }
  s.soil = s.h / 2 + y + 1; s.tube(p, (q) => L * (0.03 + 0.075 * Math.sin(q * 3.14)), { ramp: c, base: k.tone, gloss: 1, paint: (u, v) => ({ add: (noise2(u * 16, v * 2 + 4, k.id) - 0.5) * 1.8, ...(noise2(u * 9, v * 3 + 9, k.id + 3) > 0.7 ? { ramp: k.accent, add: 0.8 } : {}) }) });
  for (let i = 1; i < n; i++) { const a = p[i]!, h = L * (0.05 + 0.1 * hash2(i, 5, k.id)); s.tube([[a[0], a[1] - L * 0.05], [a[0] + sway(w, a[0], 1) * 1.2, a[1] - L * 0.07 - h]], [L * 0.022, L * 0.016], { ramp: i % 3 ? c : k.accent, base: k.tone + 0.9 }); }
  s.bake();
}
export function sponge({ s, k, act, w, L }: Ctx): void {
  const v = k.v, y = L * GROUND, kind = hash2(k.id, 1, 913), n = kind > 0.6 ? 1 : 3 + Math.round(k.r(2) * 3), breath = 1 + Math.sin(w) * 0.03, seed = k.id;
  const skin: Skin = { ramp: k.body, base: k.tone, belly: k.belly, from: 0.6, paint: (u, vv) => ({ add: noise2(u * 15, vv * 4 + 9, seed) > 0.6 ? -1.1 : noise2(u * 9, vv * 3, seed + 1) * 0.7 }) };
  for (let i = 0; i < n; i++) {
    const q = n > 1 ? i / (n - 1) - 0.5 : 0, h = L * (n > 1 ? 0.34 + 0.34 * hash2(i, 2, seed) : 0.6), r = L * (n > 1 ? 0.06 + 0.035 * hash2(i, 3, seed) : 0.13) * breath, x = q * L * 0.5, top: V = [x + q * L * 0.3, y - h];
    s.tube([[x, y], [x + q * L * 0.1, y - h * 0.5], top], n > 1 ? [r * 0.8, r, r * 1.08] : [r * 0.5, r * 1.1, r * (1.35 + k.r(3) * 0.6)], skin, i % 2 ? 0 : 3);
    s.bake({ shadow: 0.7 });
    const o = n > 1 ? r : r * (1.35 + k.r(3) * 0.6); s.blob([top[0], top[1] - o * 0.35], o * 0.98, o * 0.42, { ramp: k.belly, base: k.tone + 0.9, line: 1.5 }); s.bake({ shadow: 0 }); s.blob([top[0], top[1] - o * 0.3], o * 0.66, o * 0.25, { ramp: 'abyss', base: 1, line: -1 }); s.bake({ shadow: 0 });
    if (v('spikes')) for (let j = 0; j < 4; j++) { const a = -0.5 - j * 0.7; s.line([top[0] + Math.cos(a) * o, top[1] + Math.sin(a) * o * 0.4], [top[0] + Math.cos(a) * o * 1.5, top[1] + Math.sin(a) * o * 1.2], 'ice', 6); }
  }
  void act;
}
/** Corals and flowers that eat. Branches, domes, fans or a single large one. */
export function polyp({ s, k, act, t, w, L }: Ctx): void {
  const v = k.v, y = L * GROUND, kind = v('shell') || v('stem') ? 1 + Math.floor(hash2(k.id, 1, 913) * 3) : hash2(k.id, 1, 913) > 0.55 ? 1 + Math.floor(hash2(k.id, 2, 913) * 3) : 0, seed = k.id, shut = act === 'fear' || act === 'sleep' ? 0.35 : 1, grab = act === 'eat' ? 0.5 + 0.5 * Math.cos(w) : 1;
  const crown = (x: number, yy: number, r: number, n: number, ramp: RampName): void => {
    for (let i = 0; i < n; i++) { const q = n > 1 ? i / (n - 1) : 0.5, a = Math.PI * (0.06 + 0.88 * q), m = r * shut * (0.9 + 0.2 * hash2(i, 7, seed)), bend = Math.sin(w + i * 0.7) * 0.16 + (1 - grab) * (q < 0.5 ? 0.9 : -0.9); s.tube(curve([[x, yy], [x - Math.cos(a) * m * 0.6, yy - Math.sin(a) * m * 0.62], [x - Math.cos(a + bend) * m * 1.05, yy - Math.sin(a + bend) * m * 1.05]], 6), (u) => Math.max(0.6, r * 0.14 * (1 - u * 0.45)), { ramp, base: k.tone + 1 - (i % 2) * 0.7, line: 1.7, paint: (u) => (u > 0.84 ? { ramp: k.belly, add: 1.3 } : undefined) }, i % 2); }
  };
  if (kind === 0) {
    const h = L * (0.26 + k.r(3) * 0.2), r = L * (0.1 + k.r(4) * 0.05), lean = Math.sin(w) * L * 0.015, top: V = [lean, y - h];
    crown(top[0], top[1], L * 0.34, 9 + v('arms') * 2, k.accent); s.bake({ dim: 0.5, shadow: 0 });
    s.tube(curve([[0, y], [lean * 0.3, y - h * 0.5], top], 8), [r * 1.05, r * 0.72, r * 0.8, r * 1.25], hide(k, { from: 0.55 })); s.bake();
    s.blob([top[0], top[1] - r * 0.2], r * 1.22, r * 0.45, { ramp: k.belly, base: k.tone + 0.7 }); s.bake({ shadow: 0 }); s.blob([top[0], top[1] - r * 0.15], r * 0.5, r * 0.18 * (act === 'eat' ? 2 : 1), { ramp: 'abyss', base: 1, line: -1 });
    crown(top[0], top[1] + 1, L * 0.24, 6 + v('arms'), k.accent); s.bake({ shadow: 0.5 });
  } else if (kind === 1) { // antlers
    const tips: V[] = [], stone: Skin = { ramp: k.body, base: k.tone + 0.3, paint: (u, vv) => ({ add: (noise2(u * 12, vv * 3, seed) - 0.5) * 1.2 + u * 0.8 }) };
    const grow = (p: V, a: number, len: number, r: number, d: number, i: number): void => { const q: V = [p[0] + Math.cos(a) * len, p[1] - Math.sin(a) * len]; s.tube([p, q], [r, r * 0.82], stone, d); if (d >= 3) { tips.push(q); return; } const n = d === 0 ? 3 : 2; for (let j = 0; j < n; j++) grow(q, a + (j - (n - 1) / 2) * (0.62 + 0.3 * hash2(i, j + d * 3, seed)) + (hash2(i * 3 + j, d, seed + 5) - 0.5) * 0.3, len * (0.72 + 0.2 * hash2(j, i, seed)), r * 0.78, d + 1, i * 3 + j + 1); };
    grow([0, y], Math.PI / 2, L * 0.24, L * 0.06, 0, 1); s.bake();
    for (const p of tips) { s.blob(p, L * 0.035, L * 0.032, { ramp: k.belly, base: k.tone + 1.4, line: 2 }); s.bake({ shadow: 0 }); if (L > 26) for (let i = -1; i <= 1; i++) s.pixel([p[0] + i * 1.6, p[1] - L * 0.045 - (i ? 0 : 1)], k.accent, 5.4 + Math.sin(w + p[0]) * 0.8 * shut); }
  } else if (kind === 2) { // a dome with winding valleys
    s.soil = s.h / 2 + y + 1;
    const r = L * 0.38, hgt = r * (0.7 + k.r(5) * 0.25); s.blob([0, y], r, hgt, { ramp: k.body, base: k.tone, gloss: 0.4, paint: (u, vv) => { const q = noise2(u * 9 + noise2(u * 5, vv * 5, seed) * 3, vv * 7 + noise2(u * 6, vv * 6 + 7, seed) * 3, seed + 2), m = Math.abs(q - 0.5); return m < 0.07 ? { ramp: k.accent, add: 0.6 } : { add: m < 0.13 ? -1.1 : 0.45 }; } }); s.bake();
    for (let i = 0; i < 12; i++) { const a = Math.PI * (0.06 + (i / 11) * 0.88); s.pixel([-Math.cos(a) * r, y - Math.sin(a) * hgt - 1 - (Math.sin(w + i) > 0 ? 1 : 0) * shut], k.belly, 5.8); }
  } else { // a fan against the current
    const r = L * 0.46, lean = Math.sin(w) * 0.04, skin: Skin = { ramp: k.body, base: k.tone + 0.5, line: 1.6, paint: (u, vv) => ({ add: u * 1.1 + ((u * 9 + vv) % 1 < 0.2 ? 0.8 : 0) }) };
    const branch = (p: V, a: number, len: number, d: number, i: number): void => { const q: V = [p[0] + Math.cos(a + lean * d) * len, p[1] - Math.sin(a + lean * d) * len]; s.tube([p, q], [Math.max(0.65, L * 0.022 * (1 - d * 0.16)), Math.max(0.6, L * 0.018 * (1 - d * 0.18))], skin, d); if (d > 4) return; for (const z of d % 2 ? [-0.3, 0.34] : [-0.42, 0.06, 0.44]) if (hash2(i, d * 7 + Math.round(z * 10), seed) > 0.04) branch(q, a + z * (1.1 - d * 0.1), len * 0.84, d + 1, i * 3 + Math.round(z * 10)); };
    for (const q of [-0.5, 0, 0.5]) branch([0, y], Math.PI / 2 + q, r * 0.3, 0, 1 + Math.round(q * 2)); s.bake({ shadow: 0.3 });
  }
  if (v('glow')) for (let i = 0; i < 5; i++) s.pixel([(hash2(i, 1, seed) - 0.5) * L * 0.5, y - hash2(i, 2, seed) * L * 0.5], 'mint', 6.8, 0.4);
  void t; void gaze; void iris; void eyeSize;
}
/** Seaweed: ribbons, feathers, lettuce, or a tall kelp with floats. */
export function weed({ s, k, w, L }: Ctx): void {
  const v = k.v, y = L * GROUND, c = green(k), seed = k.id, kind = v('stem') >= 2 ? 3 : Math.floor(hash2(k.id, 1, 913) * 3), tall = L * (0.62 + v('stem') * 0.06 + k.r(2) * 0.16), blade = (add = 0): Skin => ({ ramp: c, base: k.tone + 0.2 + add, line: 1.3, flat: 0.5, paint: (u, vv) => ({ add: u * 1.3 + (Math.abs(vv) < 0.16 ? 0.7 : 0) - (Math.abs(vv) > 0.7 ? 0.3 : 0) + (v('pattern') && noise2(u * 9, vv * 2, seed) > 0.68 ? 1 : 0) }) });
  if (kind === 0) for (let i = 0; i < 6 + v('leaf') * 2; i++) { const q = i / (5 + v('leaf') * 2) - 0.5, h = tall * (0.55 + 0.5 * hash2(i, 1, seed)), p: V[] = []; for (let j = 0; j <= 5; j++) { const u = j / 5; p.push([q * L * 0.3 + q * u * L * 0.34 + sway(w + i * 0.5, i * 9, u) * L * 0.09, y - u * h]); } s.tube(curve(p, 12), (u) => L * 0.045 * (0.35 + Math.sin(Math.min(1, u * 1.15 + 0.1) * 2.7)) * (1 + 0.16 * Math.sin(u * 20 + i)), blade((i % 2) * -0.7), i % 2 ? 0 : 4); if (i % 2) s.bake({ shadow: 0.6 }); }
  if (kind === 1) { // feathers
    const p: V[] = []; for (const z of [-0.5, 0.02, 0.5]) { const h = tall * (1 - Math.abs(z) * 0.5), m: V[] = []; for (let j = 0; j <= 8; j++) { const u = j / 8; m.push([z * L * 0.1 + z * u * L * 0.5 + sway(w + z, 0, u) * L * 0.07, y - u * h]); } for (let j = 1; j <= 8; j++) for (const q of [-1, 1]) { const a = m[j]!, len = L * 0.13 * Math.sin(0.5 + (j / 8) * 2.2); s.tube([a, [a[0] + q * len, a[1] - len * 0.7 + Math.sin(w + j) * 0.8]], [L * 0.02, L * 0.014], { ramp: c, base: k.tone + 0.5 + j * 0.09, line: 1.5 }); } s.tube(m, [L * 0.022, L * 0.016, 0.8], { ramp: c, base: k.tone + 1.2 }, 3); s.bake({ shadow: 0.7 }); } void p; }
  if (kind === 2) for (let i = 0; i < 5 + v('leaf'); i++) { const q = i / (4 + v('leaf')) - 0.5, h = tall * (0.5 + 0.3 * hash2(i, 2, seed)), base: V[] = [], tip: V[] = []; for (let j = 0; j <= 7; j++) { const u = j / 7 - 0.5; base.push([q * L * 0.12 + u * L * 0.05, y]); tip.push([q * L * 0.62 + u * L * 0.34 + sway(w + i, 0, 1) * L * 0.04, y - h + Math.abs(u) * L * 0.16 + Math.sin(j * 2.6 + i + w * 1) * L * 0.022]); } s.membrane(base, tip, { ramp: i % 3 === 1 ? k.accent === c ? c : c : c, base: k.tone - 0.2 + (i % 2) * 0.5, line: 1.3, paint: (u, vv) => ({ add: vv * 1.5 + ((u * 7) % 1 < 0.2 ? 0.7 : 0) + (noise2(u * 6, vv * 6, seed + i) - 0.5) * 1.2 - (vv > 0.93 ? -0.8 : 0) }) }, 0, 0.7); s.bake({ shadow: 0.7 }); }
  if (kind === 3) { // kelp
    const n = 9, m: V[] = []; for (let j = 0; j <= n; j++) { const u = j / n; m.push([sway(w, 0, u) * L * 0.08, y - u * tall * 1.18]); }
    for (let j = 1; j <= n; j++) { const a = m[j]!, d = j % 2 ? 1 : -1, len = L * (0.24 + 0.08 * hash2(j, 1, seed)) * (1 - (j / n) * 0.25), droop = Math.sin(w - j * 0.5) * L * 0.02, p = curve([a, [a[0] + d * len * 0.5, a[1] - len * 0.18 + droop], [a[0] + d * len, a[1] + len * 0.16 + droop * 1.6]], 8); s.tube(p, (u) => L * 0.036 * Math.sin(0.35 + u * 2.6), blade(d > 0 ? 0.3 : -0.3)); s.blob([a[0] + d * L * 0.025, a[1]], L * 0.024, L * 0.03, { ramp: c, base: k.tone + 1.6, gloss: 1 }, 0, 4); if (j % 3 === 0) s.bake({ shadow: 0.6 }); }
    s.tube(m, [L * 0.026, L * 0.02, L * 0.014], { ramp: c, base: k.tone - 0.2 }, 2); s.bake({ shadow: 0.5 });
  }
  for (let i = -2; i <= 2; i++) s.line([0, y - 2], [i * L * 0.035, y + L * 0.02], c, 1.8);
}
const flowerAt = (c: Ctx, p: V, r: number, i: number): void => {
  const { s, k, w } = c, n = 5 + Math.round(k.r(23) * 2), petal: RampName = k.accent === green(k) ? 'coral' : k.accent;
  for (let j = 0; j < n; j++) { const a = (j / n) * TAU + i + Math.sin(w) * 0.05; s.blob([p[0] + Math.cos(a) * r * 0.75, p[1] + Math.sin(a) * r * 0.62], r * 0.62, r * 0.42, { ramp: petal, base: 4.9, line: 2.2 }, a); }
  s.blob(p, r * 0.42, r * 0.38, { ramp: 'ochre', base: 5.6, line: -1 }, 0, 4); s.bake({ shadow: 0.4, soft: 0 });
};
export function moss(c: Ctx): void {
  const { s, k, w, L } = c, v = k.v, y = L * GROUND, g = green(k), seed = k.id, n = 5 + Math.round(k.r(1) * 3);
  for (let i = 0; i < n; i++) { const q = i / (n - 1) - 0.5, r = L * (0.1 + 0.07 * hash2(i, 1, seed)) * (1 - Math.abs(q) * 0.7); s.blob([q * L * 0.74, y - r * 0.35], r * 1.25, r, { ramp: g, base: k.tone, paint: (u, vv) => ({ add: (noise2(u * 9, vv * 5, seed + i) - 0.42) * 2.4 - vv * 0.4 }) }, 0, hash2(i, 9, seed) * 4); }
  s.bake();
  for (let i = 0; i < 7 + v('spore') * 2; i++) { const x = (hash2(i, 4, seed) - 0.5) * L * 0.7, h = L * (0.12 + 0.14 * hash2(i, 5, seed)), b: V = [x + Math.sin(w + i) * 0.9, y - L * 0.08 - h]; s.line([x, y - L * 0.09], b, g, 4.6); s.pixel(b, k.accent, 5.8); s.pixel([b[0], b[1] - 1], k.accent, 5); }
  if (v('flower')) for (let i = 0; i < 3; i++) flowerAt(c, [(i - 1) * L * 0.22, y - L * (0.26 + 0.06 * (i % 2))], L * 0.055, i);
}
export function fern(c: Ctx): void {
  const { s, k, w, L } = c, v = k.v, y = L * GROUND, g = green(k), seed = k.id, one = (q: number): number => hash2(seed, q, 913), kind = Math.floor(one(1) * 6), n = 5 + v('leaf') * 2, tall = L * (0.5 + v('stem') * 0.1);
  const bloom = (x: number, yy: number, i: number): void => { if (v('flower')) flowerAt(c, [x, yy], L * 0.06, i); };
  if (kind === 3) { // horsetails: jointed stalks with a skirt of needles at every joint
    const m = 4 + Math.round(one(2) * 3); for (let i = 0; i < m; i++) { const q = i / (m - 1) - 0.5, h = tall * (0.65 + 0.5 * hash2(i, 2, seed)), r = L * 0.021; s.tube([[q * L * 0.5, y], [q * L * 0.56 + sway(w + i, 0, 1) * L * 0.03, y - h]], [r * 1.2, r * 0.6], { ramp: g, base: k.tone + 0.3, paint: (u) => ({ add: (u * 7) % 1 < 0.18 ? -1.4 : 0.3 }) }, 2);
      for (let j = 1; j < 7; j++) { const u = j / 7, x = q * L * (0.5 + 0.06 * u) + sway(w + i, 0, 1) * L * 0.03 * u, yy = y - u * h, len = L * 0.095 * (1.1 - u * 0.7); for (const d of [-1, -0.5, 0.5, 1]) s.tube([[x, yy], [x + d * len, yy - len * (0.9 - Math.abs(d) * 0.35)]], [0.8, 0.55], { ramp: g, base: k.tone + 0.9 - Math.abs(d) * 0.4, line: 1.5 }); }
      bloom(q * L * 0.56, y - h, i); s.bake({ shadow: 0.5 }); }
    return;
  }
  if (kind === 4) { // a fat rosette that keeps water in its leaves
    const m = 11, rr = L * (0.24 + one(2) * 0.1); for (const near of [0, 1]) { for (let i = 0; i < m - near * 3; i++) { const q = i / (m - 1 - near * 3), a = Math.PI * (0.04 + q * 0.92), l = rr * (1.25 - near * 0.35) * (0.9 + 0.2 * hash2(i, near, seed)), b: V = [-Math.cos(a) * l, y - L * 0.03 - Math.sin(a) * l * 1.05 + Math.sin(w + i) * 0.5]; s.tube([[0, y - L * 0.03], [b[0] * 0.55, y - (y - b[1]) * 0.5], b], [L * 0.03, L * 0.062, L * 0.018], { ramp: g, base: k.tone + near * 0.7, gloss: 1, paint: (u, vv) => (u > 0.86 ? { ramp: k.accent, add: 0.9 } : { add: Math.abs(vv) < 0.14 ? 0.5 : 0 }) }, Math.sin(a) * 3 + near * 4); } s.bake({ shadow: 0.7 }); }
    if (v('stem') > 1 || v('flower')) { const t2: V = [sway(w, 0, 1) * L * 0.03, y - tall]; s.tube([[0, y - rr * 0.7], t2], [L * 0.016, L * 0.01], { ramp: g, base: k.tone + 0.8 }); for (let i = 0; i < 5; i++) s.blob([t2[0] + (i % 2 ? 1 : -1) * L * 0.02, t2[1] + i * L * 0.035], L * 0.022, L * 0.018, { ramp: k.accent, base: 4.7 }, 0, i); s.bake({ shadow: 0.3 }); bloom(t2[0], t2[1], 1); }
    return;
  }
  if (kind === 5) { // croziers: stalks that open from a curl
    const m = 4 + Math.round(one(2) * 3); for (let i = 0; i < m; i++) { const q = i / (m - 1) - 0.5, h = tall * (0.55 + 0.45 * hash2(i, 2, seed)), d = q < 0 ? -1 : 1, x = q * L * 0.62 + sway(w + i, 0, 1) * L * 0.02, pth: V[] = [[q * L * 0.2, y], [x * 0.8, y - h * 0.6]]; for (let j = 0; j <= 12; j++) { const a = Math.PI * (d > 0 ? 1 : 0) + d * j * 0.62, rr = L * 0.085 * (1 - j / 14); pth.push([x + d * L * 0.085 + Math.cos(a) * rr, y - h - Math.sin(a) * rr * d * (d > 0 ? -1 : 1) * -1]); } s.tube(pth, (u) => L * 0.026 * (1 - u * 0.55), { ramp: g, base: k.tone + 0.4 + (i % 2) * 0.4, line: 1.2, paint: (u) => ({ add: (u * 22) % 1 < 0.3 ? 0.9 : -0.1 }) }, i); for (let j = 1; j < 6; j++) { const u = j / 7, px = q * L * 0.2 + (x * 0.8 - q * L * 0.2) * u, py = y - h * 0.6 * u; for (const z of [-1, 1]) s.tube([[px, py], [px + z * L * 0.07, py - L * 0.035]], [L * 0.014, 0.6], { ramp: g, base: k.tone + 0.9, line: 1.4 }); } bloom(x, y - h, i); } s.bake({ shadow: 0.6 });
    return;
  }
  const frond = (i: number): void => {
    const q = (i / (n - 1) - 0.5) * 2, h = tall * (1 - Math.abs(q) * 0.35), m = curve([[0, y], [q * L * 0.14, y - h * 0.6], [q * L * 0.34 + sway(w + i * 0.4, 0, 1) * L * 0.025, y - h * (1 - Math.abs(q) * 0.25)], [q * L * 0.48 + sway(w + i * 0.4, 0, 1) * L * 0.045, y - h * (0.86 - Math.abs(q) * 0.3)]], 12);
    if (kind === 0) for (let j = 3; j <= 12; j++) for (const d of [-1, 1]) { const a = m[j]!, b = m[j - 1]!, l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, nx = -(a[1] - b[1]) / l, ny = (a[0] - b[0]) / l, len = L * 0.1 * Math.sin(0.35 + (j / 12) * 2.6); s.tube([a, [a[0] + nx * d * len + (a[0] - b[0]) * 0.8, a[1] + ny * d * len + (a[1] - b[1]) * 0.8 + len * 0.15]], [L * 0.017, 0.6], { ramp: g, base: k.tone + (i % 2 ? -0.3 : 0.7) + d * -0.25, line: 1.5 }); }
    if (kind === 1) s.tube(m, (u) => L * 0.055 * Math.sin(0.25 + u * 2.75), { ramp: g, base: k.tone + (i % 2 ? -0.4 : 0.5), flat: 0.35, paint: (u, vv) => ({ add: Math.abs(vv) < 0.14 ? 1 : (u * 11 + Math.abs(vv)) % 1 < 0.2 ? -0.7 : 0 }) });
    if (kind === 2) { for (let j = 2; j <= 12; j += 2) { const a = m[j]!; s.blob([a[0] + (j % 4 ? 1 : -1) * L * 0.035, a[1]], L * 0.05, L * 0.034, { ramp: g, base: k.tone + 0.3 + (j % 4 ? 0.4 : 0), line: 1.3 }, j % 4 ? 0.5 : -0.5, 1); } }
    s.tube(m, [L * 0.018, L * 0.012, 0.7], { ramp: g, base: k.tone + 1 }, 2); s.bake({ shadow: 0.75 });
  };
  for (let i = 0; i < n; i += 2) frond(i); for (let i = 1; i < n; i += 2) frond(i);
  if (v('flower')) for (let i = 0; i < 3; i++) flowerAt(c, [(i - 1) * L * 0.2 + sway(w, 0, 1), y - tall * (0.9 + 0.12 * (i % 2))], L * 0.06, i);
}
export function tree(c: Ctx): void {
  const { s, k, w, L } = c, v = k.v, y = L * GROUND, g = green(k), seed = k.id, one = (n: number): number => hash2(seed, n, 913), kind = Math.floor(one(1) * 6), bark: RampName = (['basalt', 'haze', 'stone', 'ochre'] as RampName[])[Math.floor(one(2) * 4)]!, tall = L * (0.7 + one(3) * 0.2), lean = (one(4) - 0.5) * L * 0.14, wood: Skin = { ramp: bark, base: 2.9, line: 0.8, paint: (u, vv) => ({ add: (noise2(u * 5, vv * 5.5 + 5, seed) - 0.5) * 2.6 + (noise2(u * 16, vv * 9, seed + 3) > 0.74 ? -1 : 0) }) };
  const top: V = [lean + Math.sin(w) * L * 0.01, y - tall * 0.66], trunk = curve([[0, y], [lean * 0.2, y - tall * 0.3], top], 10), fat = L * (0.045 + v('stem') * 0.007);
  const puff = (p: V, r: number, i: number, dim = 0): void => { const q: V = [p[0] + Math.sin(w + i) * 0.8, p[1]]; s.blob(q, r * 1.15, r * 0.86, { ramp: g, base: k.tone + 0.35, line: 1.1, paint: (u, vv) => { const a = noise2(u * r * 0.42, vv * r * 0.3 + 5, seed + i), b = hash2(Math.floor(u * r * 1.1), Math.floor(vv * r * 0.6 + 20), seed), leaf = ((Math.floor(u * r * 1.3) + Math.floor(vv * r * 0.8) * 2) % 5 + 5) % 5 === 0; return { add: (a > 0.56 ? 1.1 : a < 0.38 ? -1.3 : 0) + (leaf ? 0.7 : 0) + (b > 0.88 ? 1 : b < 0.16 ? -0.9 : 0) }; } }); s.bake({ dim, shadow: 0.9 }); };
  s.soil = s.h / 2 + y + 2;
  const root = (d: number): void => { s.tube(curve([[d * fat * 0.35, y - L * 0.09], [d * fat * 1, y - L * 0.02], [d * fat * 2.3, y + 1]], 6), [fat * 0.55, fat * 0.45, 0.8], wood); };
  if (kind === 0) { // a broad crown
    for (let i = 0; i < 7; i++) puff([top[0] + (i - 3) * L * 0.085, top[1] + L * (0.01 + 0.035 * (i % 2)) - (3 - Math.abs(i - 3)) * L * 0.02], L * 0.085, i, 1.4);
    root(-1); root(1); s.tube(trunk, [fat * 1.3, fat * 0.95, fat * 0.7], wood); s.tube([trunk[6]!, [top[0] - L * 0.19, top[1] - L * 0.03]], [fat * 0.55, fat * 0.25], wood); s.tube([trunk[5]!, [top[0] + L * 0.2, top[1] - L * 0.02]], [fat * 0.55, fat * 0.25], wood); s.bake({ shadow: 0.6 });
    const n = 13 + v('leaf') * 2; for (let i = 0; i < n; i++) { const q = i / (n - 1), a = i * 2.4, row = 1 - q, wide = Math.sqrt(1 - Math.pow(row * 0.92, 2)); puff([top[0] + Math.sin(a * 1.7) * wide * L * 0.27 * (i % 3 ? 1 : 0.35), top[1] - L * (0.3 * row - 0.02) + Math.cos(a) * L * 0.02], L * (0.072 + 0.028 * hash2(i, 4, seed)), i + 9, q > 0.75 ? 0.3 : 0); }
  } else if (kind === 1) { // a palm of fronds
    root(-1); root(1); s.tube(trunk, [fat * 1.1, fat * 0.75, fat * 0.7], { ...wood, paint: (u) => ({ add: (u * 12) % 1 < 0.25 ? -1.3 : 0.3 }) }); s.bake();
    const n = 7 + 2 * Math.floor(one(5) * 3); for (const near of [0, 1]) { for (let i = near; i < n; i += 2) { const a = Math.PI * (i / (n - 1)), len = L * (0.3 + one(6) * 0.14), m = curve([top, [top[0] - Math.cos(a) * len * 0.55, top[1] - Math.sin(a) * len * 0.5 - L * 0.06], [top[0] - Math.cos(a) * len, top[1] - Math.sin(a) * len * 0.3 + L * 0.06 + Math.sin(w + i) * 1]], 10); for (let j = 2; j <= 10; j++) { const p = m[j]!; for (const d of [-1, 1]) s.tube([p, [p[0] + d * L * 0.012 - Math.cos(a) * L * 0.02, p[1] + L * (0.07 - j * 0.004)]], [L * 0.011, 0.55], { ramp: g, base: k.tone + near * 0.9, line: 1.4 }); } s.tube(m, [L * 0.014, 0.8], { ramp: g, base: k.tone + 1 + near * 0.5 }, 2); } s.bake({ dim: near ? 0 : 0.6, shadow: 0.7 }); }
  } else if (kind === 2) { // layered like a fir
    root(-1); root(1); s.tube([[0, y], [lean * 0.4, y - tall]], [fat * 1.1, fat * 0.3], wood); s.bake();
    const n = 4 + Math.floor(one(5) * 5), fat2 = 0.2 + one(6) * 0.16, droop = (one(7) - 0.35) * 0.12; for (let i = 0; i < n; i++) { const q = i / (n - 1), yy = y - tall * (0.24 + q * 0.7), r = L * (fat2 - q * (fat2 - 0.07)), x = lean * 0.4 * q + Math.sin(w - q) * L * 0.008 * (1 + q), tip: V[] = [], b: V[] = []; for (let j = 0; j <= 10; j++) { const u = j / 5 - 1; b.push([x + u * L * 0.02, yy - L * (0.6 / n)]); tip.push([x + u * r, yy + Math.abs(u) * L * (0.02 + droop) + (j % 2 ? -L * 0.025 : L * 0.022)]); } s.membrane(b, tip, { ramp: g, base: k.tone + 0.2 + q * 0.5, line: 1, paint: (u, vv) => ({ add: (0.45 - u) * 1.5 + vv * 0.7 + (noise2(u * 14, vv * 5, seed + i) - 0.5) * 2 }) }, 0, 0.6); s.bake({ shadow: 1.1 }); }
  } else if (kind === 4) { // a weeping tree: curtains that the wind combs
    root(-1); root(1); s.tube(trunk, [fat * 1.3, fat * 0.9, fat * 0.6], wood); s.bake();
    for (const near of [0, 1]) { const n = 11; for (let i = near; i < n; i += 2) { const q = i / (n - 1) - 0.5, r = L * (0.3 + one(6) * 0.08), h = L * (0.34 + 0.2 * hash2(i, 3, seed)) * (1 - Math.abs(q) * 0.2), p = curve([[top[0], top[1] - L * 0.04], [top[0] + q * r * 1.5, top[1] - L * (0.16 - Math.abs(q) * 0.12)], [top[0] + q * r * 2.1 + sway(w + i * 0.3, 0, 1) * L * 0.01, top[1] + h * 0.35], [top[0] + q * r * 2.2 + sway(w + i * 0.3, 0, 1) * L * 0.03, top[1] + h]], 14); s.tube(p, (u) => L * 0.034 * (1 - u * 0.55) * (1 + 0.25 * Math.sin(u * 30 + i)), { ramp: g, base: k.tone - 0.1 + near * 0.8 + (i % 4) * 0.12, line: 1.1, paint: (u, vv) => ({ add: (u * 17 + Math.abs(vv)) % 1 < 0.3 ? -0.9 : 0.35 }) }, i % 3); } s.bake({ dim: near ? 0 : 0.7, shadow: 0.8 }); }
    puff([top[0], top[1] - L * 0.07], L * 0.1, 3); puff([top[0] - L * 0.1, top[1] - L * 0.03], L * 0.075, 5); puff([top[0] + L * 0.1, top[1] - L * 0.03], L * 0.075, 7);
  } else if (kind === 5) { // a tall column of scales, with one great parasol on top
    root(-1); root(1); s.tube(curve([[0, y], [lean * 0.3, y - tall * 0.4], [lean, y - tall * 0.8]], 12), [fat * 1.35, fat * 0.95, fat * 0.85], { ramp: bark, base: 3.3, line: 0.9, paint: (u, vv) => { const a = u * 15, b = vv * 1.6 + (Math.floor(a) & 1) * 0.5 + 8; return { add: a % 1 < 0.22 || Math.abs((b % 1) - 0.5) > 0.4 ? -1.2 : 0.4 }; } }); s.bake();
    const cx = lean + Math.sin(w) * L * 0.01, cy = y - tall * 0.8, R1 = L * (0.26 + one(6) * 0.1), n = 13; for (const near of [0, 1]) { for (let i = near; i < n; i += 2) { const q = i / (n - 1) - 0.5, m = curve([[cx, cy], [cx + q * R1 * 1.3, cy - L * 0.16 * (1 - Math.abs(q))], [cx + q * R1 * 2, cy - L * 0.1 + Math.abs(q) * L * 0.18 + Math.sin(w + i) * 0.8]], 10); s.tube(m, (u) => L * 0.03 * Math.sin(0.5 + u * 2.3), { ramp: g, base: k.tone + 0.1 + near * 0.9 - Math.abs(q) * 0.5, line: 1.2, paint: (u, vv) => ({ add: Math.abs(vv) < 0.2 ? 0.9 : (u * 9) % 1 < 0.25 ? -0.7 : 0 }) }); } s.bake({ dim: near ? 0 : 0.5, shadow: 0.7 }); }
    for (let i = -1; i <= 1; i++) { s.blob([cx + i * L * 0.035, cy + L * 0.025], L * 0.022, L * 0.022, { ramp: k.accent, base: 4.6, gloss: 1 }); } s.bake({ shadow: 0.4 });
  } else { // flat clouds of leaves on bare branches
    root(-1); root(1); s.tube(trunk, [fat * 1.2, fat * 0.8, fat * 0.5], wood); const ends: V[] = [[-0.28, -0.02], [0.26, -0.07], [-0.1, -0.19], [0.1, -0.24]].map(([a, b]) => [top[0] + a! * L, top[1] + b! * L] as V); ends.forEach((p, i) => s.tube(curve([trunk[4 + i]!, [(trunk[4 + i]![0] + p[0]) / 2, p[1] + L * 0.07], p], 6), [fat * 0.55, fat * 0.28], wood)); s.bake();
    ends.forEach((p, i) => { for (const q of [-0.6, 0.6, 0]) puff([p[0] + q * L * 0.14, p[1] + Math.abs(q) * L * 0.02], L * 0.075, i * 3 + q * 2); });
  }
  if (v('flower')) for (let i = 0; i < 6; i++) { const a = i * 2.1; flowerAt(c, [top[0] + Math.cos(a) * L * 0.2, top[1] - L * 0.1 + Math.sin(a) * L * 0.12], L * 0.034, i); }
  void fin; void clamp;
}
