import { BAYER4, clamp, lerp, smooth } from './bitmap';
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

// ---------------------------------------------------------------- under the open sky
type LandEnv = 'shore' | 'forest' | 'plain' | 'desert' | 'tundra';
/** A range of hills as real height: spurs run down from the crest and catch the light. */
function ridge(rel: Relief, base: number, height: number, seed: number, wave: number, rough: number, z0: number, flat = 0): Float32Array {
  const { w, h } = rel, top = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    let q = loopFbm(x, 5, wave, 1, seed, 4, w), sharp = 1 - Math.abs(loopFbm(x, 9, wave * 1.9, 1, seed + 3, 3, w) - 0.5) * 2;
    q = clamp((q - 0.28) * 1.9, 0, 1); sharp = Math.pow(sharp, 2);
    let k = lerp(q, q * sharp, rough);
    if (flat) k = Math.round(smooth(0.3, 0.52, q) * flat) / flat * 0.92 + k * 0.08; // tables of hard rock with cliffs
    top[x] = base - height * k;
    for (let y = Math.max(0, Math.floor(top[x]!)); y < h; y++) {
      const d = y - top[x]!, fold = loopFbm(x + d * 0.25, y * 0.35, 0.05, 0.05, seed + 7, 3, w) + 0.5 * loopFbm(x - d * 0.3, y * 0.6, 0.13, 0.08, seed + 8, 2, w);
      const z = z0 + d * (flat ? 0.5 : 0.62) + fold * (10 + Math.min(26, d * 0.35)) * (0.4 + rough * 0.8), i = rel.idx(x, y);
      if (z < rel.z[i]!) continue;
      rel.z[i] = z; rel.mat[i] = MAT.crust; rel.tone[i] = d;
    }
  }
  return top;
}
/** Soft open ground, seen a little from above. */
function ground(rel: Relief, top: number, seed: number, bump: number): void {
  const { w, h } = rel;
  for (let x = 0; x < w; x++) { const c = crest(x, top, seed, w); for (let y = Math.max(0, Math.ceil(c)); y < h; y++) {
    const t = (y - c) / (h - top), i = rel.idx(x, y), s = 0.3 + t;
    rel.z[i] = 2 + t * 96 + (loopFbm(x, y * 2.4, 0.02, 0.02, seed + 7, 3, w) - 0.5) * bump * s + (noise2(x * 0.45, y * 0.7, seed) - 0.5) * 1.1;
    rel.mat[i] = MAT.sand; rel.tone[i] = t;
  } }
}
/** A trunk that fell long ago, soft with moss. */
function log(rel: Relief, rng: Rng, x: number, y: number, len: number, r: number, z: number): void {
  const a = rng.range(-0.16, 0.16), id = rng.int(1, 1e5);
  for (let k = 0; k < len; k += r * 0.45) rel.lump(x + k, y + k * a + Math.sin(k * 0.05 + id) * 2, r * 1.1, r * (0.9 - (k / len) * 0.25), z, r, MAT.floor, 0.18, id + (k | 0), 0.2);
  for (let k = 0; k < 3; k++) { const q = rng.range(0.2, 0.9) * len; for (let j = 0; j < 5; j++) rel.lump(x + q + j * r * 0.25, y + q * a - r * 0.7 - j * r * 0.45, r * 0.34, r * 0.4, z + 4, r * 0.3, MAT.floor, 0.1, id + j, 0); }
}
const LAND: Record<LandEnv, { top: number; bump: number; far: [number, number]; hills: [number, number]; rough: number; stones: number }> = {
  shore: { top: 176, bump: 9, far: [40, 0.006], hills: [56, 0.011], rough: 0.8, stones: 12 },
  forest: { top: 214, bump: 26, far: [120, 0.007], hills: [90, 0.012], rough: 0.35, stones: 8 },
  plain: { top: 196, bump: 22, far: [130, 0.008], hills: [56, 0.01], rough: 0.5, stones: 5 },
  desert: { top: 210, bump: 0, far: [150, 0.007], hills: [150, 0.008], rough: 0.5, stones: 7 },
  tundra: { top: 206, bump: 18, far: [210, 0.009], hills: [90, 0.011], rough: 1, stones: 9 },
};
function paintLand(env: LandEnv, seed: number, alive: number): PaintedScene {
  const rng = Rng.from(env + seed), P = LAND[env], layers: SceneLayer[] = [], sea = env === 'shore';
  {
    const w = 512, h = 520, rel = new Relief(w, h), base = h - (sea ? 228 : P.top + 2);
    const top = ridge(rel, base, P.far[0] * rng.range(0.85, 1.15), seed + 101, P.far[1], sea ? 0.8 : 1 * P.rough + 0.25, 0, env === 'desert' ? 3 : 0);
    layers.push({ w, h, parallax: 0.3, depth: 0.85, pixels: rel.shade((x, y, _m, l, _u, _c, d) => {
      if (sea && y > base - 4) return [0, 0];
      const by = dither(x, y), haze = smooth(base + 30, base - 90, y);
      if ((env === 'tundra' || env === 'plain') && d < (env === 'tundra' ? 120 : 26) * (0.5 + loopFbm(x, y, 0.06, 0.06, seed, 2, w)) && top[x]! < base - 50) return [R.ice, 3.1 + l * 2.6];
      if (env === 'desert') return [by < 0.5 ? R.haze : R.coral, 3.1 + l * 1.5 + (Math.sin(d * 0.5 + loopFbm(x, 2, 0.03, 1, seed, 2, w) * 5) > 0.5 ? 0.5 : 0) + (1 - haze) * 0.7];
      return [by < 0.35 + haze * 0.4 ? R.violet : R.ice, (by < 0.35 + haze * 0.4 ? 3.2 : 2.3) + l * 1.5 + (1 - haze) * 0.9];
    }, []).pack(), vents: [] });
  }
  let back: Perch[] = [];
  {
    const w = 640, h = 600, rel = new Relief(w, h), base = h - (sea ? 196 : P.top - 12);
    const top = ridge(rel, base, P.hills[0] * rng.range(0.85, 1.15), seed + 121, P.hills[1], P.rough * 0.75, 4, env === 'desert' ? 4 : 0);
    for (let x = 12; x < w; x += rng.range(9, 30)) { const i = Math.floor(x), y = top[i]! + rng.range(3, 50); if (y < base + 6 && (!sea || top[i]! < base - 12)) back.push({ x: i, y: sea ? top[i]! + 2 : y, r: 8 }); }
    back.sort((a, b) => a.y - b.y);
    layers.push({ w, h, parallax: 0.6, depth: 0.42, pixels: rel.shade((x, y, _m, l, u, _c, d) => {
      if (sea && y > base - 3) return [0, 0];
      const by = dither(x, y), q = loopFbm(x, y * 1.6, 0.03, 0.03, seed + 9, 3, w);
      if (env === 'desert') return [q > 0.5 ? R.haze : R.ochre, 2.6 + l * 2.3 + (Math.sin(d * 0.32 + loopFbm(x, 2, 0.03, 1, seed, 2, w) * 6) > 0.35 ? 0.7 : -0.1)];
      if (env === 'tundra') return q + u * 0.5 > 0.42 ? [R.ice, 3.3 + l * 2.3] : [by < 0.5 ? R.stone : R.violet, 2 + l * 2];
      if (sea) return u * 0.6 + q > 0.72 - alive * 0.1 ? [R.leaf, 2.6 + l * 2] : [by < 0.4 ? R.violet : R.stone, 2.2 + l * 2.2];
      const green = alive * 1.15 > by * 0.35 + (1 - q) * 0.75;
      return green ? [env === 'plain' && q > 0.5 ? R.ochre : by < 0.3 ? R.mint : R.leaf, (env === 'forest' ? 2 : 2.7) + l * 2.1 + (noise2(x * 0.5, y * 0.8, seed) > 0.7 ? 0.5 : 0)] : [by < 0.5 ? R.haze : R.violet, 2.3 + l * 2.1];
    }, []).pack(), vents: [] });
  }
  const rel = new Relief(W, H), top = H - P.top, rocks: Perch[] = [];
  if (env === 'desert' || sea) sandFloor(rel, top, seed + 31, env === 'desert' ? 0.62 : 1.25); else ground(rel, top, seed + 31, P.bump);
  boulders(rel, rng, P.stones, top + 26, H - 16, 5, env === 'forest' ? 16 : 24).forEach((q) => rocks.push(q));
  if (sea) for (let k = 0; k < 2; k++) { const x = rng.range(0, W); mound(rel, rng, x, H - rng.range(90, 130), rng.range(90, 150), rng.range(40, 90), 19, 40); rocks.push({ x, y: H - 100, r: 62 }); }
  if (env === 'forest') for (let k = 0; k < 3; k++) { const x = (k + rng.range(0.1, 0.7)) * (W / 3), y = H - rng.range(40, 150), l = rng.range(50, 100), r = rng.range(6, 11); log(rel, rng, x, y, l, r, 2 + ((y - top) / (H - top)) * 96); rocks.push({ x: x + l * 0.25, y, r: l * 0.25 }, { x: x + l * 0.75, y, r: l * 0.25 }); }
  // still water: a pool on the beach, a pond on the plain, a hole in the ice
  const pools = Array.from({ length: env === 'desert' ? (seed % 3 ? 0 : 1) : 2 }, (_, k) => ({ x: ((k + rng.range(0.15, 0.85)) / 2) * W, y: H - rng.range(54, P.top - 60), rx: rng.range(54, sea ? 90 : 120), ry: rng.range(9, 16) })).filter((p) => !rocks.some((q) => Math.abs(q.x - p.x) < q.r + p.rx && Math.abs(q.y - p.y) < q.r + p.ry));
  const wet = (x: number, y: number): number => { let m = 9; for (const p of pools) { let dx = x - p.x; dx -= Math.round(dx / W) * W; m = Math.min(m, Math.hypot(dx / p.rx, (y - p.y) / p.ry) + (loopFbm(x, y * 2, 0.03, 0.03, seed + 61, 2, W) - 0.5) * 0.7); } return m; };
  const b = rel.shade((x, y, m, l, u, c, t) => {
    const by = dither(x, y), q = loopFbm(x, y * 2.2, 0.011, 0.013, seed + 8, 3, W), fine = noise2(x * 0.9, y * 1.1, seed);
    if (m === MAT.sand) {
      const k = wet(x, y), lush = alive * (env === 'desert' ? 0.12 : sea ? 0.2 : 1) + (k < 1.9 && alive ? (1.9 - k) * 0.5 : 0);
      if (k < 1.09) return [R.basalt, 2.5 + l + (by < 0.4 ? 0.6 : 0)]; if (k < 1.3 && by < (1.3 - k) * 4) return [env === 'tundra' ? R.ice : R.basalt, env === 'tundra' ? 5 : 3.2 + l];
      if (env === 'desert') return sandPaint(x, y, seed, l, c, t, [R.ochre, R.haze]);
      if (env === 'tundra') {
        if (q > 0.56 + 0.1 * by || u > 0.75) { const bare = q > 0.6; return bare && alive > 0.2 && fine > 0.45 ? [R.leaf, 2.3 + l * 2] : [by < 0.6 ? R.stone : R.ochre, 2 + l * 2]; }
        return [l < 0.34 && by < 0.6 ? R.violet : R.ice, 4 + l * 2.5 + (fine > 0.85 ? 0.7 : 0)];
      }
      if (sea) { if (t > 2 && by < 0.1) return [R.ice, 5]; const near = smooth(top + 54, top + 16, y); if (near > by) return [by < 0.5 ? R.basalt : R.haze, 2.7 + l * 1.3]; return sandPaint(x, y, seed, l, c, t * 0.6, [R.haze, R.ochre]); }
      // grass where there is life, bare young earth where there is none
      if (lush * 1.25 > q + 0.22 + by * 0.22) {
        const dry = env === 'plain' && loopFbm(x, y * 2, 0.007, 0.012, seed + 77, 2, W) + by * 0.1 > 0.52;
        const blade = noise2(x * 1.1, y * 0.34, seed + 5), s = (env === 'forest' ? 1.9 : 2.5) + l * 2.3 + (blade > 0.68 ? 1 : blade < 0.26 ? -0.8 : 0) + (q > 0.6 ? 0.4 : 0);
        return [dry ? R.ochre : l < 0.3 && by < 0.45 ? R.mint : R.leaf, dry ? s + 0.7 : s];
      }
      return [q + by * 0.2 > 0.62 ? R.haze : R.basalt, (env === 'forest' ? 2 : 2.5) + l * 2 + (fine > 0.84 ? 1 : 0)];
    }
    if (m === MAT.floor) { // bark
      if (u + loopFbm(x, y, 0.06, 0.08, seed + 3, 2, W) * 0.6 > 0.72) return [R.mint, 2 + l * 2.8 + (fine > 0.7 ? 0.8 : 0)];
      return [R.basalt, 1.4 + l * 3 + (noise2(x * 0.3, y * 1.2, seed) > 0.62 ? -0.9 : 0.2)];
    }
    let ramp: number = l > 0.5 && (l - 0.5) * 2.4 > by ? (env === 'desert' ? R.haze : R.stone) : env === 'desert' ? R.coral : R.basalt, s = 2.2 + l * 3 + t + stoneGrain(x, y, seed) * 0.9;
    if (env === 'desert' && ramp === R.coral) s -= 0.6;
    const cap = loopFbm(x, y, 0.05, 0.08, seed + 33, 3, W) * 0.7 + clamp(u, 0, 0.8) * 0.6;
    if (env === 'tundra' && cap > 0.66) { ramp = R.ice; s = 4.4 + l * 2; } else if (alive > 0.1 && env !== 'desert' && cap > 1.02 - alive * 0.3) { ramp = sea ? R.mint : R.leaf; s = 1.8 + l * 2.8 + (fine > 0.7 ? 0.7 : 0); }
    return [ramp, c > 0 ? Math.min(s, lerp(2.4, 0.8, c)) : s];
  }, []);
  const pixels = b.pack();
  for (const p of pools) for (let X = Math.floor(p.x - p.rx * 1.5); X < p.x + p.rx * 1.5; X++) { const x = ((X % W) + W) % W; let far = 0; for (let y = Math.floor(p.y - p.ry * 1.6); y < Math.min(H, p.y + p.ry * 1.6); y++) { const i = y * W + x; if (rel.mat[i] !== MAT.sand || wet(x, y) > 1) { far = 0; continue; } pixels[i * 4] = R.ice; pixels[i * 4 + 1] = 0; pixels[i * 4 + 2] = ++far; pixels[i * 4 + 3] = 56; b.ramp[i] = 0; } }
  const grass = env === 'desert' ? 10 : sea ? 26 : env === 'tundra' ? 60 : env === 'forest' ? 130 : 260;
  layers.push({ w: W, h: H, parallax: 1, depth: 0.05, pixels, vents: [], tufts: plant(b, rng, Math.round(alive * grass), { [R.leaf]: 5, [R.ochre]: 6, [R.mint]: 5 }, env === 'plain' ? 7 : 10, (y) => lerp(0.1, env === 'plain' ? 2.7 : 2, smooth(top, H - 20, y)), top) });
  const fr = front(seed, env === 'tundra' ? R.ice : env === 'desert' ? R.basalt : R.leaf);
  if (alive > 0.3 && (env === 'plain' || env === 'forest')) fr.tufts = Array.from({ length: 46 }, () => ({ x: rng.range(0, fr.w), y: fr.h - rng.range(0, 8), kind: 5, size: rng.int(3, 4) }));
  layers.push(fr);
  return { kind: 'field', env, w: W, h: H, layers, floor: floorOf(top, seed + 31), perches: ledges(rel, seed, 18, [MAT.sand]).slice(0, 30), rocks, back };
}

/** Every place where large bodies can live. */
export function paintHabitat(env: Env, seed: number, alive: number): PaintedScene {
  if (env === 'reef') return paintReef(seed, alive);
  if (env in LAND) return paintLand(env as LandEnv, seed, alive);
  return paintScene('field', env, seed, alive);
}
