import { Bitmap, clamp } from './bitmap';
import { R } from './palette';
import { Rng, fbm2, noise2 } from '../sim/rng';

export const PUFF_RADII = [2, 3, 5, 7, 9, 12, 15, 19];
export const PUFF_VARIANTS = 3;

/** One billow of vent smoke: a cluster of lobes, cool light above, ember light below. */
export function puff(radius: number, variant: number, kind: 'black' | 'white'): Bitmap {
  const S = Math.ceil(radius * 2.7) | 1;
  const b = new Bitmap(S, S);
  const c = (S - 1) / 2;
  const rng = Rng.from(`puff${radius}/${variant}/${kind}`);
  const lobes = [{ x: 0, y: 0, r: radius * 0.72, z: 0 }];
  const n = radius < 4 ? 2 : radius < 8 ? 5 : 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const q = radius * rng.range(0.42, 0.62);
    lobes.push({ x: Math.cos(a) * q, y: Math.sin(a) * q * 0.9, r: radius * rng.range(0.34, 0.52), z: rng.range(0.1, 0.5) * radius });
  }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      let best = -1e9, nx = 0, ny = 0, second = -1e9;
      for (const l of lobes) {
        const dx = x - c - l.x, dy = y - c - l.y;
        const e = l.r * l.r - dx * dx - dy * dy;
        if (e <= 0) continue;
        const z = Math.sqrt(e) + l.z;
        if (z > best) { second = best; best = z; nx = dx / l.r; ny = dy / l.r; } else if (z > second) second = z;
      }
      if (best < -1e8) continue;
      const light = -nx * 0.55 - ny * 0.75;
      const crease = best - second < 0.9 && second > -1e8 ? 0.7 : 0;
      const grain = (noise2(x * 0.5, y * 0.5, variant + 3) - 0.5) * 0.4;
      const s = kind === 'black' ? 2.3 + light * 1.7 - crease + grain : 3.9 + light * 1.9 - crease + grain;
      b.set(x, y, kind === 'black' ? R.basalt : R.ice, clamp(s, 0.6, 7), clamp(0.5 + ny * 0.7, 0, 1));
    }
  return b;
}

/** Bubble with a thin rim, a wet highlight and a glint on the far side. */
export function bubble(r: number): Bitmap {
  const S = Math.ceil(r * 2 + 3) | 1;
  const b = new Bitmap(S, S);
  const c = (S - 1) / 2;
  if (r < 1) { b.set(c, c, R.ice, 5); return b; }
  if (r < 2) {
    for (const [x, y, s] of [[0, -1, 6], [-1, 0, 6], [1, 0, 4], [0, 1, 3]] as const) b.set(c + x, c + y, R.ice, s);
    return b;
  }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x - c, dy = y - c;
      const d = Math.hypot(dx, dy);
      if (d > r + 0.35 || d < r - 0.75) continue;
      const l = (-dx * 0.6 - dy * 0.8) / r;
      b.set(x, y, R.ice, Math.round(clamp(3.6 + l * 2.6 + (l < -0.8 ? 2 : 0), 2, 7)));
    }
  b.set(c - Math.round(r * 0.45), c - Math.round(r * 0.45), R.ice, 7);
  if (r > 3) { b.set(c - Math.round(r * 0.45) + 1, c - Math.round(r * 0.45), R.ice, 7); b.set(c - Math.round(r * 0.45), c - Math.round(r * 0.45) + 1, R.ice, 6); }
  return b;
}

/** Drifting specks: grains, organic threads, sparks of living cells seen from afar. */
export const MOTES: { ramp: number; dots: [number, number, number][] }[] = [
  { ramp: R.ice, dots: [[0, 0, 5]] },
  { ramp: R.ice, dots: [[0, 0, 4]] },
  { ramp: R.lagoon, dots: [[0, 0, 7]] },
  { ramp: R.ochre, dots: [[0, 0, 6], [1, 0, 4]] },
  { ramp: R.mint, dots: [[0, 0, 7], [1, 0, 5], [0, 1, 4]] },
  { ramp: R.mint, dots: [[0, 0, 7], [-1, 0, 4], [1, 0, 4], [0, 1, 4], [0, -1, 4]] },
  { ramp: R.coral, dots: [[0, 0, 6], [1, 1, 4], [2, 1, 3]] },
  { ramp: R.ember, dots: [[0, 0, 7], [0, 1, 5]] },
  { ramp: R.ember, dots: [[0, 0, 6]] },
  { ramp: R.coral, dots: [[0, 0, 7], [-1, 0, 4], [1, 0, 4], [0, 1, 4], [0, -1, 5]] },
];
export function mote(i: number): Bitmap {
  const b = new Bitmap(7, 7);
  const m = MOTES[i]!;
  for (const [x, y, s] of m.dots) b.set(3 + x, 3 + y, m.ramp, s);
  return b;
}

/** Streamers of living thread: base colour and the colour of the tips. */
export const TUFTS: [ramp: number, tip: number][] = [[R.mint, R.mint], [R.coral, R.coral], [R.ochre, R.ember], [R.violet, R.coral], [R.ice, R.ice], [R.leaf, R.leaf], [R.ochre, R.ochre]];
export const TUFT_BENDS = 17, TUFT_SIZES = 5, TUFT_VARIANTS = 2;
const TUFT_LEN = [6, 10, 15, 22, 36];
/** bend -1..1. Each thread follows the one before it a little late, so the whole tuft rolls instead of tilting. */
export function tuft(kind: number, size: number, variant: number, bend: number, grow = 0): Bitmap {
  const len = TUFT_LEN[size]!, S = len * 2 + 9, b = new Bitmap(S, S), c = S >> 1;
  const rng = Rng.from(`tuft${kind}/${size}/${variant}`);
  const [ramp, tip] = TUFTS[kind]!, n = [3, 4, 6, 8, 9][size]!, soft = [0.45, 0.6, 0.85, 1, 0.9][size]!; // short threads are stiff
  const order = Array.from({ length: n }, (_, i) => i).sort((p, q) => Math.abs(q - n / 2) - Math.abs(p - n / 2));
  for (const i of order) {
    const q = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, l = len * (i % 2 ? rng.range(0.42, 0.68) : rng.range(0.78, 1)) * (1 - Math.abs(q) * 0.3);
    const own = bend * soft * rng.range(0.8, 1.1) + q * 0.3 + rng.gauss() * 0.05, curl = rng.range(0.5, 1.3);
    const wide = q * (1 + size * 0.9);
    let x = c + Math.cos(grow * 0.6) * wide, y = c + Math.sin(grow * 0.6) * wide;
    const steps = Math.ceil(l);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, a = grow * 0.6 * (1 - t * 0.35) + own * Math.pow(t, 0.75) * 1.45 + Math.sin(t * 4 + variant) * 0.16 * curl;
      const end = k === steps;
      b.set(Math.round(x), Math.round(y), end ? tip : ramp, clamp(1.4 + t * 2.9 + (i % 2 ? 0.8 : 0) + (end ? 1.5 : 0), 1, 7));
      if (size > 3 && t < 0.8 && i % 2 === 0) b.set(Math.round(x) + 1, Math.round(y), ramp, 1 + t * 2.4);
      else if (size > 1 && t < 0.35) b.set(Math.round(x) + 1, Math.round(y), ramp, 1.4 + t * 2);
      x += Math.sin(a); y -= Math.cos(a);
    }
  }
  return b;
}
/** Grains lifted by a passing gust: a loose streak, never a line. */
export const WISPS = 4;
export function wisp(kind: 'sand' | 'silt', v: number): Bitmap {
  const w = 21 + v * 8, h = 15, b = new Bitmap(w, h), rng = Rng.from('wisp' + kind + v);
  for (let i = 0; i < w * 0.55; i++) {
    const t = rng.next(), x = t * w, y = h / 2 + rng.gauss() * (1.4 + t * 2.6) - t * 2;
    b.set(x, y, kind === 'sand' ? (rng.chance(0.7) ? R.ochre : R.haze) : R.stone, kind === 'sand' ? rng.int(5, 7) : rng.int(3, 6));
    if (rng.chance(0.3)) b.set(x + 1, y, kind === 'sand' ? R.ochre : R.stone, 5);
  }
  return b;
}
/** Marine snow: crumbs of everything that lived above, glued together. */
export const FLAKES = 6;
export function flake(i: number): Bitmap {
  const b = new Bitmap(9, 9), rng = Rng.from('flake' + i), n = [2, 3, 4, 6, 8, 11][i]!;
  let x = 4, y = 4;
  for (let k = 0; k < n; k++) { b.set(x, y, rng.chance(0.8) ? R.ice : R.stone, rng.int(3, 5) + (k === 0 ? 1 : 0)); x = clamp(x + rng.int(-1, 1), 1, 7); y = clamp(y + rng.int(-1, 1), 1, 7); }
  return b;
}

/** Food: a few hand-shaped crumbs of organic matter. */
export function crumb(i: number, r: number): Bitmap {
  const S = (r * 2 + 5) | 1;
  const b = new Bitmap(S, S);
  const c = (S - 1) / 2;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x - c, dy = y - c;
      const d = Math.hypot(dx, dy * 1.15) + (fbm2(x * 0.45 + i * 9, y * 0.45, i, 2) - 0.5) * r * 1.3;
      if (d > r) continue;
      const l = (-dx * 0.6 - dy * 0.8) / r;
      b.set(x, y, i % 2 ? R.ochre : R.coral, clamp(Math.round(4 + l * 2.6), 1, 7));
    }
  return b;
}
/** One falling drop, and the ring it leaves. */
export function drop(i: number): Bitmap { const b = new Bitmap(7, 17); for (let y = 0; y < 7 + i * 3; y++) b.set(3 - (y >> 2) + 1, y + 1, R.ice, 4.4 + y * 0.12); return b; }
export function splash(i: number): Bitmap { const b = new Bitmap(11, 7); for (const [x, y] of i ? [[1, 3], [9, 3], [3, 1], [7, 1]] : [[4, 4], [6, 4], [5, 2]]) b.set(x!, y!, R.ice, 6); return b; }
