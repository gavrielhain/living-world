import { BAYER4, Bitmap, clamp, lerp, smooth } from './bitmap';
import { R } from './palette';
import { Relief, stoneGrain, type Glow } from './relief';
import { Rng, fbm2, noise2 } from '../sim/rng';

/** Environment 1, far view: "the garden of chimneys", a shallow warm sea 3.8 billion years ago. */
export interface Vent { x: number; y: number; r: number; power: number; kind: 'black' | 'white' | 'shimmer' }
/** Something rooted that leans with the current. kind is a row of TUFTS, size 0..4, grow -2..2 is the way it stands on its wall. */
export interface Tuft { x: number; y: number; kind: number; size: number; grow?: number }
/** Roots on walls in the close views. angle points away from the wall, 0 is right and -PI/2 is up. */
export function rootTuft(list: Tuft[], x: number, y: number, angle: number, kind: number, size: number, gap: number): void {
  const grow = Math.round(Math.atan2(Math.cos(angle), -Math.sin(angle)) / 0.6);
  if (Math.abs(grow) > 2 || list.length > 260 || list.some((q) => Math.abs(q.x - x) < gap && Math.abs(q.y - y) < gap)) return;
  list.push({ x: Math.round(x), y: Math.round(y), kind, size, grow });
}
export interface SceneLayer { w: number; h: number; parallax: number; depth: number; pixels: Uint8Array; vents: Vent[]; tufts?: Tuft[] }
/** The first three are also painted from very close; the others are places for large bodies. */
export type Env = 'vent' | 'shoal' | 'deep' | 'reef' | 'slope' | 'shore' | 'forest' | 'plain' | 'desert' | 'tundra';
/** A ledge where something can take root, and a stone to walk around or hide behind. */
export interface Perch { x: number; y: number; r: number }
export interface PaintedScene { kind: 'field' | 'pore' | 'hero'; env: Env; w: number; h: number; layers: SceneLayer[]; /** first row of walkable ground for every column */ floor?: Float32Array; perches?: Perch[]; rocks?: Perch[]; back?: Perch[] }

export const MAT = { rock: 0, pale: 1, crust: 2, floor: 3, sand: 4 } as const;

interface ChimneyOpts { x: number; base: number; height: number; r0: number; r1: number; z: number; lean: number; detail: number; mat: number }

/** Plant streamers wherever the painted picture shows a living film that faces up. */
export function plant(b: Bitmap, rng: Rng, n: number, kinds: Partial<Record<number, number>>, gap: number, size: (y: number) => number, y0 = 0): Tuft[] {
  const out: Tuft[] = [];
  for (let t = 0; t < n * 90 && out.length < n; t++) {
    const x = rng.int(0, b.w - 1), y = rng.int(y0, b.h - 6), i = y * b.w + x;
    const kind = kinds[b.ramp[i]!];
    if (kind === undefined || b.up[i]! < 0.12) continue;
    const s = size(y);
    if (out.some((q) => Math.abs(q.x - x) < gap * (0.6 + s * 0.3) && Math.abs(q.y - y) < gap * 0.45)) continue;
    out.push({ x, y: y + 1, kind, size: clamp(Math.round(s + rng.gauss() * 0.6), 0, 3) });
  }
  return out.sort((a, c) => a.y - c.y);
}

/** Grow one chimney out of mineral lumps; returns where its hot mouths are. */
function chimney(rel: Relief, rng: Rng, o: ChimneyOpts, depthLeft = 1): Vent[] {
  const vents: Vent[] = [];
  const seed = rng.int(1, 1e6);
  let x = o.x;
  let y = o.base;
  const top = o.base - o.height;
  const grain = clamp(o.r0 * 0.36, 2.2, 12); // no lump is ever bigger than this, so big towers stay lacy
  const path: [number, number, number][] = [];
  let drift = o.lean;
  while (y > top) {
    const t = (o.base - y) / o.height;
    const foot = Math.pow(1 - t, 6) * 0.75;
    const neck = 0.78 + 0.44 * noise2(y * 0.05, 3, seed) - 0.16 * smooth(0.5, 1, noise2(y * 0.16, 8, seed));
    const r = lerp(o.r0, o.r1, Math.pow(t, 0.68)) * (1 + foot) * neck;
    path.push([x, y, r]);
    drift = clamp(drift + rng.gauss() * 0.09, -0.6, 0.6);
    x += drift * Math.min(r, 16) * 0.3;
    const lump = Math.min(grain, r * 0.6);
    const n = Math.max(2, Math.round((r * 2.3) / lump));
    for (let i = 0; i < n; i++) {
      const s = (i / (n - 1)) * 2 - 1 + rng.gauss() * 0.06;
      const rr = lump * rng.range(0.62, 1.12);
      const off = s * Math.max(0, r - rr * 0.55);
      rel.lump(x + off, y + rng.gauss() * lump * 0.4, rr, rr * rng.range(1.2, 2.3), o.z + Math.sqrt(Math.max(0, 1 - s * s)) * r * 0.8, rr * 0.95, o.mat, 0.5, seed + i * 13, rng.gauss() * 0.24);
    }
    y -= Math.min(r, grain * 1.4) * 0.5;
  }
  if (depthLeft > 0) {
    // talus: fallen pieces that tie the foot to the sea floor
    const n = Math.round(o.r0 * 1.1);
    for (let i = 0; i < n; i++) {
      const s = rng.range(-1, 1);
      const rr = rng.range(0.3, 1) * grain * (1.15 - Math.abs(s) * 0.5);
      const ty = o.base + rng.range(-0.25, 0.5) * o.r0 * (1.15 - Math.abs(s));
      rel.lump(o.x + s * o.r0 * 2.6, ty, rr * 1.15, rr * rng.range(0.5, 0.8), floorZ(rel.h, ty) + 2 + (1 - Math.abs(s)) * 9, rr * 0.7, MAT.floor, 0.5, seed + 300 + i, rng.gauss() * 0.3);
    }
  }
  const along = (t: number): [number, number, number] => path[clamp(Math.floor(t * path.length), 0, path.length - 1)]!;
  // flanges: shelves of mineral that trap hot water underneath
  const shelves = Math.round((o.height / 58) * o.detail * rng.range(0.6, 1.2));
  for (let i = 0; i < shelves; i++) {
    const t = rng.range(0.22, 0.86);
    const [ax, sy, r] = along(t);
    const side = rng.chance(0.5) ? 1 : -1;
    const rx = clamp(r * rng.range(0.6, 0.95), 3, 24);
    const sx = ax + side * (r - rx * 0.35);
    for (let k = 0; k < 3; k++) rel.lump(sx + side * k * rx * 0.24, sy + k * 1.2, rx * (1 - k * 0.2), clamp(r * 0.17, 2, 4), o.z + r * 0.9 + k, r * 0.4, MAT.pale, 0.4, seed + 90 + i + k, 0.55);
    // drips under the shelf
    for (let k = 0; k < 4; k++) rel.lump(sx + rng.range(-0.7, 0.7) * rx, sy + r * 0.25, 1.4 + r * 0.05, rng.range(3, 4 + r * 0.38), o.z + r * 0.86, 2, MAT.pale, 0.2, seed + 130 + k, 0.1);
  }
  // side spires
  if (depthLeft > 0) {
    const kids = rng.int(1, 2 + Math.round(o.detail * 1.6));
    for (let i = 0; i < kids; i++) {
      const t = rng.range(0.05, 0.6);
      const [ax, ay, r] = along(t);
      const side = rng.chance(0.5) ? 1 : -1;
      vents.push(
        ...chimney(rel, rng, {
          x: ax + side * r * rng.range(0.7, 1.05), base: ay + r * 0.3, height: o.height * rng.range(0.2, 0.44) * (1 - t * 0.4),
          r0: clamp(r * rng.range(0.32, 0.5), 3, 13), r1: Math.max(2.2, o.r1 * 0.5), z: o.z + rng.range(-2, r * 0.6), lean: side * rng.range(0.05, 0.3), detail: o.detail * 0.6, mat: o.mat,
        }, depthLeft - 1),
      );
    }
  }
  // the mouth
  const mr = Math.max(2, o.r1 * 0.8);
  rel.lump(x, top + mr * 0.2, mr * 1.5, mr * 0.8, o.z + o.r1, mr * 0.8, MAT.crust, 0.35, seed + 70, 0.4);
  vents.push({ x, y: top - mr * 0.2, r: mr, power: clamp(mr / 9, 0.35, 1), kind: rng.chance(0.55) ? 'black' : 'white' });
  return vents;
}

/** Small faceted crystals, drawn plane by plane. */
function crystals(b: Bitmap, rng: Rng, x: number, y: number, n: number, ramp: number, size: number): void {
  const order = Array.from({ length: n }, () => ({ a: rng.range(-0.95, 0.95), l: rng.range(0.55, 1) * size })).sort((p, q) => p.l - q.l || p.a - q.a);
  for (const c of order.reverse()) {
    const w = Math.max(1.2, c.l * 0.2);
    const dx = Math.sin(c.a), dy = -Math.cos(c.a);
    for (let v = 0; v <= c.l + 0.01; v += 0.5) {
      const tip = clamp((c.l - v) / (w * 1.7), 0, 1);
      for (let u = -w; u <= w; u += 0.5) {
        const e = Math.abs(u) / (w * tip + 0.01);
        if (e > 1) continue;
        const px = Math.round(x + dx * v - dy * u);
        const py = Math.round(y + dy * v + dx * u);
        const side = u * -dy; // which facet faces the light
        const s = tip < 1 ? (side < 0 ? 7 : 5) : side < -w * 0.25 ? 6 : side < w * 0.4 ? 4 : 2;
        const X = ((px % b.w) + b.w) % b.w;
        if (py >= 0 && py < b.h) {
          const i = py * b.w + X;
          b.set(X, py, ramp, s - (v < 2 ? 1 : 0), b.warm[i]! * 0.7, 0.2);
        }
      }
    }
  }
}

/** Noise that closes on itself at the scene edge, so panning around never shows a seam. */
export const loopFbm = (x: number, y: number, fx: number, fy: number, seed: number, oct: number, w: number): number => {
  const a = fbm2(x * fx, y * fy, seed, oct);
  const k = smooth(w - 90, w - 1, x);
  return k > 0 ? lerp(a, fbm2((x - w) * fx, y * fy, seed, oct), k) : a;
};

/** `alive` 0..1: bare rock where nothing lives, full mats where the sea is crowded. */
export const rockPaint = (seed: number, vents: Vent[], w: number, hh: number, alive = 1) => {
  const bare = 0.8 + (1 - alive) * 0.5;
  const nearVent = (x: number, y: number): number => {
    let m = 0;
    for (const v of vents) {
      let dx = Math.abs(v.x - x);
      dx = Math.min(dx, w - dx);
      m = Math.max(m, 1 - Math.hypot(dx, (y - v.y) * 0.75) / (52 + v.r * 7));
    }
    return m;
  };
  return (x: number, y: number, mat: number, light: number, up: number, crease: number, tone: number): [number, number] => {
    let ramp: number = mat === MAT.pale || mat === MAT.crust ? R.stone : R.basalt;
    let s = 2.55 + light * 3.3 + tone + stoneGrain(x, y, seed) * (mat === MAT.floor ? 0.8 : 1);
    if (mat === MAT.pale) s += 0.5;
    if (mat === MAT.sand) {
      ramp = R.basalt;
      s = 2.9 + light * 2.4 + (Math.sin((y * 0.9 + fbm2(x * 0.03, y * 0.09, seed, 2) * 14)) > 0.55 ? 0.7 : 0);
    }
    // living crusts drape over warm, upward faces; one kind rules each neighbourhood
    const v = nearVent(x, y);
    const grow = loopFbm(x, y, 0.05, 0.085, seed + 31, 3, w) * 0.72 + v * 0.2 + clamp(up, 0, 0.75) * 0.5 + (mat === MAT.pale ? 0.1 : 0) - (mat === MAT.floor ? 0.06 : 0);
    if (grow > bare && crease < 0.4) {
      const zone = lerp(noise2((x / w) * 9, y * 0.004, seed + 77), noise2((x / w) * 9 - 9, y * 0.004, seed + 77), smooth(w * 0.85, w - 1, x));
      ramp = zone > 0.6 ? R.mint : zone > 0.36 ? R.coral : R.ochre;
      s = 2 + light * 2.9 + (noise2(x * 0.75, y * 0.75, seed) > 0.64 ? 0.9 : 0) + clamp((grow - bare) * 5, 0, 0.7);
      if (grow < bare + 0.025) s = Math.min(s, 1.7); // a shaded lip where the mat ends
    } else if (v > 0.8 && fbm2(x * 0.12, y * 0.12, seed + 3, 3) + (v - 0.8) * 1.4 > 0.66) {
      // sulphur bloom right around the mouths
      ramp = R.ochre;
      s = 2.3 + light * 3;
    }
    if (mat === MAT.floor) s = lerp(s, 1.4, 0.62 * smooth(0.86, 0.99, y / hh)) - 0.1;
    // cool water light on open faces, violet in the shade: the two hues that carve the rock
    if (ramp === R.basalt && light > 0.5 && v < 0.75 && (light - 0.5) * 3.2 > BAYER4[(y & 3) * 4 + (x & 3)]!) {
      ramp = mat === MAT.floor ? R.abyss : R.stone;
      if (mat === MAT.floor) s = clamp(s, 0, 5);
    }
    if (crease > 0) s = Math.min(s, Math.round(lerp(2.4, 0.8, crease)));
    return [ramp, s];
  };
};

export const farPaint = (ramp: number, lo: number, range: number, seed: number) =>
  (x: number, y: number, _m: number, light: number, _u: number, crease: number): [number, number] => {
    const s = lo + clamp(light, -0.2, 1) * range + stoneGrain(x, y, seed) * 0.3;
    return [ramp, crease > 0.3 ? lo - 0.45 : s];
  };

/** Height of the sea floor at screen row y: nearer rows rise toward the viewer and bury whatever stands behind. */
export const floorZ = (h: number, y: number): number => 2 + smooth(h - 112, h - 8, y) * 86;

export function floorLumps(rel: Relief, rng: Rng, y0: number, y1: number, size0: number, size1: number, z: number, mat: number): void {
  const seed = rng.int(1, 1e6);
  const rows = Math.max(3, Math.round((y1 - y0) / (size0 * 0.62)));
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const size = lerp(size0, size1, t);
    for (let x = 0; x < rel.w; x += size * rng.range(0.9, 1.5)) {
      const wave = (noise2((x / rel.w) * 6, 1, seed) * 0.6 + noise2(((x / rel.w) * 6) % 6, 9, seed) * 0.4 - 0.5) * 34 * (1 - t);
      const s = size * rng.range(0.55, 1.25);
      rel.lump(x, y0 + (y1 - y0) * t + wave + rng.gauss() * 3, s, s * rng.range(0.5, 0.8), z + floorZ(rel.h, y0 + (y1 - y0) * t), s * 0.62, mat, 0.45, seed + ((x * 7) | 0), rng.gauss() * 0.28);
    }
  }
  for (let y = Math.round(y1 - 4); y < rel.h; y++) for (let x = 0; x < rel.w; x++) {
    const i = rel.idx(x, y);
    if (rel.z[i]! < -1e5) { rel.z[i] = z; rel.mat[i] = mat; }
  }
}

const toGlow = (v: Vent, k = 1): Glow => ({ x: v.x, y: v.y - v.r, r: 36 + v.r * 11, power: (0.85 + v.power * 0.75) * k });

export function paintVentField(seed: number, alive = 1): PaintedScene {
  const rng = Rng.from('field' + seed);
  const layers: SceneLayer[] = [];

  { // far silhouettes, almost dissolved in the water
    const w = 512, h = 520;
    const rel = new Relief(w, h);
    const vents: Vent[] = [];
    let x = rng.range(0, 60);
    while (x < w - 30) {
      vents.push(...chimney(rel, rng, { x, base: h - 60, height: rng.range(90, 270), r0: rng.range(12, 24), r1: rng.range(3, 6), z: rng.range(-8, 0), lean: rng.gauss() * 0.1, detail: 0.7, mat: 0 }, 1));
      x += rng.range(56, 120);
    }
    floorLumps(rel, rng, h - 92, h, 20, 30, 0, MAT.floor);
    const b = rel.shade(farPaint(R.abyss, 2.35, 1.0, seed), vents.map((v) => toGlow(v, 0.3)));
    layers.push({ w, h, parallax: 0.35, depth: 0.8, pixels: b.pack(), vents: vents.filter((v) => v.r > 2.6) });
  }
  { // middle ground
    const w = 640, h = 600;
    const rel = new Relief(w, h);
    const vents: Vent[] = [];
    let x = rng.range(10, 80);
    while (x < w - 50) {
      vents.push(...chimney(rel, rng, { x, base: h - 62, height: rng.range(120, 330), r0: rng.range(19, 32), r1: rng.range(5, 9), z: rng.range(-10, 0), lean: rng.gauss() * 0.12, detail: 1, mat: 0 }, 1));
      x += rng.range(120, 210);
    }
    floorLumps(rel, rng, h - 100, h, 24, 36, 0, MAT.floor);
    const paint = rockPaint(seed + 5, vents, w, h, alive);
    const b = rel.shade((X, Y, m, l, u, c, t) => {
      const [r, s] = paint(X, Y, m, l, u, c, t);
      // sink into the blue: compress contrast, shift basalt to water colour
      const k = r === R.basalt || r === R.stone ? R.abyss : r;
      return [k, lerp(s, 2.4, 0.38) - (k === R.abyss ? 0.15 : 0.5)];
    }, vents.map((v) => toGlow(v, 0.7)));
    layers.push({ w, h, parallax: 0.62, depth: 0.45, pixels: b.pack(), vents });
  }
  const W = 864, H = 720;
  { // the garden itself
    const rel = new Relief(W, H);
    const vents: Vent[] = [];
    const spots = [0.12, 0.45, 0.78].map((q) => (q + rng.range(-0.05, 0.05)) * W);
    spots.forEach((x, i) => {
      const big = i === rng.int(0, 2) || i === 0;
      vents.push(...chimney(rel, rng, { x, base: H - 74 + rng.range(-10, 10), height: big ? rng.range(330, 420) : rng.range(190, 290), r0: big ? rng.range(36, 46) : rng.range(24, 32), r1: big ? 9 : 7, z: 10, lean: rng.gauss() * 0.13, detail: 1.6, mat: 0 }, 2));
      for (let k = 0; k < 3; k++) {
        const sx = x + rng.range(60, 150) * (rng.chance(0.5) ? 1 : -1);
        vents.push(...chimney(rel, rng, { x: sx, base: H - 66 + rng.range(-10, 22), height: rng.range(34, 110), r0: rng.range(9, 17), r1: rng.range(3, 6), z: 16, lean: rng.gauss() * 0.2, detail: 1, mat: 0 }, 1));
      }
    });
    floorLumps(rel, rng, H - 112, H - 8, 15, 38, 4, MAT.floor);
    const b = rel.shade(rockPaint(seed, vents, W, H, alive), vents.map((v) => toGlow(v)));
    // glowing throats
    for (const v of vents) {
      const rx = Math.max(1, v.r * 1.1), ry = Math.max(1, v.r * 0.44);
      for (let y = -Math.ceil(ry); y <= ry; y++)
        for (let x = -Math.ceil(rx); x <= rx; x++) {
          const q = Math.hypot(x / rx, y / ry);
          if (q <= 1.02) b.set((Math.round(v.x + x) + W) % W, Math.round(v.y + v.r * 0.35 + y), R.ember, clamp(7.3 - q * 3.6 + (y < 0 ? -0.6 : 0.6), 2, 7), 1, 0);
        }
    }
    // crystal gardens
    for (let i = 0; i < 26; i++) {
      const x = rng.int(0, W - 1);
      let y = H - 130;
      while (y < H - 12 && (!b.rampAt(x, y) || rng.chance(0.93))) y++;
      crystals(b, rng, x, y, rng.int(3, 7), rng.pick([R.violet, R.violet, R.ice, R.ochre]), rng.range(6, 17));
    }
    layers.push({ w: W, h: H, parallax: 1, depth: 0.08, pixels: b.pack(), vents, tufts: plant(b, rng, Math.round(alive * 110), { [R.mint]: 0, [R.coral]: 1 }, 9, (y) => lerp(0.2, 1.6, y / H)) });
  }
  { // dark frame close to the lens
    const w = 1180, h = 700;
    const rel = new Relief(w, h);
    for (let x = 0; x < w; x += rng.range(150, 330)) {
      const big = rng.chance(0.45);
      const n = rng.int(3, 6);
      for (let i = 0; i < n; i++) {
        const s = rng.range(24, 50) * (big ? 1.35 : 0.85);
        rel.lump(x + rng.range(-60, 60), h + 6 - rng.range(0, big ? 34 : 12), s, s * rng.range(0.6, 1), rng.range(0, 16), s * 0.6, 0, 0.8, rng.int(1, 9999));
      }
    }
    const paint = rockPaint(seed + 91, [], w, h);
    const b = rel.shade((X, Y, m, l, u, c, t) => {
      const [r, s] = paint(X, Y, m, l, u, c, t);
      return [r === R.basalt || r === R.stone ? R.basalt : r, clamp(0.35 + smooth(0.45, 1, l) * 2.3 + (r === R.basalt ? 0 : 0.4) + (s > 5.5 ? 0.4 : 0), 0, 4)];
    }, []);
    layers.push({ w, h, parallax: 1.38, depth: 0, pixels: b.pack(), vents: [] });
  }
  return { kind: 'field', env: 'vent', w: W, h: H, layers };
}
