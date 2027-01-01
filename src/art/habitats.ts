import { BAYER4, Bitmap, clamp, lerp, smooth } from './bitmap';
import { R } from './palette';
import { Relief, stoneGrain } from './relief';
import { MAT, farPaint, loopFbm, plant, type Env, type PaintedScene, type Perch, type SceneLayer } from './vent-field';
import { H, W, boulders, front, paintScene, sandFloor } from './envs';
import { Rng, hash2, noise2 } from '../sim/rng';

/** Places for large bodies. The ground is seen a little from above, so those who walk have room in front of each other. */
const dither = (x: number, y: number): number => BAYER4[(y & 3) * 4 + (x & 3)]!;

/** Ledges: where stone ends and open water or air begins above it, wide enough to stand on. */
export function ledges(rel: Relief, seed: number, gap = 13, skip: number[] = [MAT.sand, MAT.floor]): Perch[] {
  const out: Perch[] = [], { w, h } = rel, ok = (x: number, y: number): boolean => { const i = rel.idx(x, y); return rel.z[i]! > -1e5 && !skip.includes(rel.mat[i]!); };
  for (let x = 0; x < w; x += 3) for (let y = 40; y < h - 14; y++) {
    if (!ok(x, y) || (ok(x, y - 4) && rel.get(x, y) - rel.get(x, y - 4) < 7)) continue;
    let r = 0;
    while (r < 26 && ok(x - r, y + 5) && ok(x + r, y + 5) && !(ok(x - r, y - 6) && rel.get(x - r, y - 6) > rel.get(x, y) - 2) && !(ok(x + r, y - 6) && rel.get(x + r, y - 6) > rel.get(x, y) - 2)) r += 2;
    if (r >= 7 && !out.some((q) => Math.abs(q.x - x) < gap && Math.abs(q.y - y) < gap)) out.push({ x, y, r });
    y += 6;
  }
  void seed;
  return out;
}
const crest = (x: number, top: number, seed: number, w: number): number => top + (loopFbm(x, 3, 0.012, 1, seed + 1, 2, w) - 0.5) * 44;
const floorOf = (top: number, seed: number, w = W): Float32Array => Float32Array.from({ length: w }, (_, x) => crest(x, top, seed, w));

/** A reef: dead skeletons of a million years, piled into shelves, arches and knobs. */
function mound(rel: Relief, rng: Rng, x0: number, base: number, width: number, height: number, lump: number, z: number): void {
  const seed = rng.int(1, 1e6), lean = rng.range(-0.25, 0.25), tiers = Math.max(3, Math.round(height / (lump * 1.5)));
  for (let t = 0; t <= tiers; t++) {
    const q = t / tiers, y = base - q * height, half = (width / 2) * (1 - Math.pow(q, 1.7) * 0.72) * (0.82 + 0.36 * noise2(t * 1.3, 2, seed)), cx = x0 + lean * q * width;
    const n = Math.max(2, Math.round((half * 2) / (lump * 1.05)));
    for (let i = 0; i < n; i++) {
      const s = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, r = lump * rng.range(0.72, 1.3);
      rel.lump(cx + s * half + rng.gauss() * 3, y + rng.gauss() * lump * 0.3, r * rng.range(0.95, 1.35), r * rng.range(0.7, 1), z + Math.sqrt(Math.max(0, 1 - s * s)) * width * 0.2 - q * 6 + rng.range(0, 4), r * 0.95, MAT.rock, 0.42, rng.int(1, 1e6), rng.gauss() * 0.25);
    }
    // shelves that grow outward to catch the light, each shading the one below
    if (t > 0 && t < tiers && rng.chance(0.75)) for (const side of rng.chance(0.4) ? [-1, 1] : [rng.chance(0.5) ? 1 : -1]) {
      const r = lump * rng.range(1.1, 2), sx = cx + side * (half + r * 0.35);
      for (let k = 0; k < 3; k++) rel.lump(sx + side * (k - 1) * r * 0.5, y - lump * 0.5 + k * 1.4, r * (1 - k * 0.14), lump * rng.range(0.26, 0.38), z + width * 0.2 + 8 + k * 2, lump * 0.5, MAT.crust, 0.34, rng.int(1, 1e6), 0.4);
    }
  }
  for (let i = 0; i < 7; i++) { const r = lump * rng.range(0.25, 0.6); rel.lump(x0 + rng.range(-0.8, 0.8) * width, base + rng.range(0, 14), r * 1.2, r * 0.8, z + 22, r * 0.8, MAT.rock, 0.3, rng.int(1, 1e6), 0.1); }
}
/** Living crusts in patches with their own outlines, each kind with its own grain. Three kinds rule each reef. */
function crust(x: number, y: number, seed: number, l: number, u: number, c: number, t: number, alive: number, w = W, size = 30): [number, number] {
  const by = dither(x, y), cover = loopFbm(x, y, 0.03, 0.042, seed + 31, 3, w) + clamp(u, 0, 0.8) * 0.3;
  let ramp: number = l > 0.55 && (l - 0.55) * 2.2 > by ? R.haze : R.stone, s = 2.4 + l * 2.9 + t + stoneGrain(x, y, seed) * 0.7;
  if (l < 0.24 && by < 0.55) { ramp = R.violet; s = Math.min(s, 2.1); }
  const bar = 0.84 - alive * 0.22;
  if (cover > bar && c < 0.45) {
    // the nearest founder of a colony owns this spot; where two meet there is a thin dark line
    const cols = Math.round(w / size), cw = w / cols, X = x + (noise2(x * 0.12, y * 0.12, seed) - 0.5) * 16, Y = y + (noise2(x * 0.12 + 9, y * 0.12, seed + 1) - 0.5) * 16, ci = Math.floor(X / cw), cj = Math.floor(Y / cw);
    let d0 = 1e9, d1 = 1e9, k = 0;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { const m = ((i % cols) + cols) % cols, dx = (i + 0.15 + hash2(m, j, seed + 2) * 0.7) * cw - X, dy = (j + 0.15 + hash2(m, j, seed + 3) * 0.7) * cw - Y, q = dx * dx + dy * dy; if (q < d0) { d1 = d0; d0 = q; k = Math.floor(hash2(m, j, seed + 4) * 10); } else if (q < d1) d1 = q; }
    const edge = Math.sqrt(d1) - Math.sqrt(d0), rules = [[R.coral, R.ochre, R.violet], [R.mint, R.coral, R.haze], [R.ochre, R.mint, R.violet], [R.violet, R.coral, R.mint]][seed % 4]!;
    if (k < 8) {
      ramp = rules[k < 4 ? 0 : k < 6 ? 1 : 2]!;
      const g = k % 4, dots = noise2(x * 0.95, y * 0.95, seed + k), fold = Math.sin(x * 0.6 + Math.sin(y * 0.45 + x * 0.1) * 2.2 + y * 0.4);
      s = 1.9 + l * 3 + (g === 0 ? (dots > 0.66 ? 1 : 0) : g === 1 ? (fold > 0.6 ? 0.9 : fold < -0.7 ? -0.6 : 0) : g === 2 ? ((x + (y >> 1)) % 4 === 0 && y % 3 === 0 ? 1.1 : 0) : dots < 0.22 ? -0.8 : 0);
      if (cover < bar + 0.02 || edge < 1.6) s = Math.min(s, 1.5);
    }
  }
  if (c > 0) s = Math.min(s, lerp(2.5, 0.7, c));
  return [ramp, s];
}
const sandPaint = (x: number, y: number, seed: number, l: number, c: number, t: number, warm: [number, number], w = W): [number, number] => {
  const by = dither(x, y), first = loopFbm(x, y, 0.008, 0.02, seed + 8, 2, w) + (by - 0.5) * 0.09 > 0.47;
  let ramp = first ? warm[0] : warm[1], s = (first ? 4 : 3.5) + l * 1.7 + t * 0.5 + (noise2(x * 0.9, y * 0.9, seed) > 0.8 ? 0.8 : 0) - (noise2(x * 0.7 + 9, y * 0.7, seed) > 0.86 ? 1 : 0);
  if (l < 0.3 && by < 0.5) { ramp = R.violet; s = Math.min(s, 3); }
  return [ramp, c > 0 ? s - 0.6 : s];
};

function paintReef(seed: number, alive: number): PaintedScene {
  const rng = Rng.from('reef' + seed), layers: SceneLayer[] = [];
  {
    const w = 512, h = 520, rel = new Relief(w, h);
    sandFloor(rel, h - 146, seed + 11, 0.5);
    for (let x = 30; x < w; x += rng.range(90, 150)) mound(rel, rng, x, h - 124, rng.range(70, 130), rng.range(50, 190), 12, 6);
    layers.push({ w, h, parallax: 0.35, depth: 0.8, pixels: rel.shade((x, y, m, l, u, c, t) => (m === MAT.sand ? [R.lagoon, 4.3 + l * 0.8 + t * 0.25] : farPaint(R.abyss, 3.5, 1, seed)(x, y, m, l, u, c)), []).pack(), vents: [] });
  }
  let back: Perch[] = [];
  {
    const w = 640, h = 600, rel = new Relief(w, h);
    sandFloor(rel, h - 170, seed + 21, 0.8);
    for (let x = rng.range(20, 90); x < w - 40; x += rng.range(120, 200)) mound(rel, rng, x, h - 128, rng.range(90, 170), rng.range(60, 250), 15, 12);
    back = ledges(rel, seed, 16);
    layers.push({ w, h, parallax: 0.62, depth: 0.42, pixels: rel.shade((x, y, m, l, u, c, t) => {
      if (m === MAT.sand) return [dither(x, y) < 0.5 ? R.lagoon : R.haze, 3.9 + l * 1.3 + t * 0.4];
      const [r, s] = crust(x, y, seed, l, u, c, t, alive * 0.8, w, 22);
      return [r === R.stone || r === R.haze || r === R.violet ? R.abyss : r, lerp(s, 3.1, 0.42)];
    }, []).pack(), vents: [] });
  }
  const rel = new Relief(W, H), top = H - 206;
  sandFloor(rel, top, seed + 31, 1);
  const rocks: Perch[] = [], x0 = rng.range(0, W);
  const spots: [number, number, number, number, number][] = [[0, -150, 230, 300, 24], [0.34, -138, 150, 120, 21], [0.55, -120, 210, 210, 25], [0.8, -146, 120, 70, 18], [0.2, -66, 84, 40, 17], [0.47, -44, 70, 30, 16], [0.72, -58, 110, 52, 19]];
  for (const [q, dy, wd, hg, lump] of spots) { const x = (x0 + q * W + rng.range(-20, 20)) % W, y = H + dy, k = rng.range(0.85, 1.15); mound(rel, rng, x, y, wd * k, hg * k, lump, 2 + ((y - top) / (H - top)) * 96); rocks.push({ x, y, r: wd * k * 0.5 }); }
  boulders(rel, rng, 9, H - 150, H - 20, 4, 11).forEach((q) => rocks.push(q));
  const perches = ledges(rel, seed);
  const b = rel.shade((x, y, m, l, u, c, t) => (m === MAT.sand ? sandPaint(x, y, seed, l, c, t, [R.ochre, R.haze]) : crust(x, y, seed, l, u, c, t, alive)), []);
  layers.push({ w: W, h: H, parallax: 1, depth: 0.08, pixels: b.pack(), vents: [], tufts: plant(b, rng, Math.round(alive * 90), { [R.mint]: 0, [R.coral]: 1 }, 12, (y) => (y < top ? 0.8 : lerp(0.2, 2.6, smooth(top, H - 20, y)))) });
  layers.push(front(seed, R.basalt));
  return { kind: 'field', env: 'reef', w: W, h: H, layers, floor: floorOf(top, seed + 31), perches, rocks, back };
}

/** Every place where large bodies can live. */
export function paintHabitat(env: Env, seed: number, alive: number): PaintedScene {
  if (env === 'reef') return paintReef(seed, alive);
  const s = paintScene('field', env, seed, alive);
  s.floor ??= new Float32Array(s.w).fill(s.h - 150);
  return s;
}
void Bitmap; void hash2;
