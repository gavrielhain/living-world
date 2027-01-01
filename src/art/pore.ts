import { BAYER4, Bitmap, clamp, smooth, span } from './bitmap';
import { R } from './palette';
import { Relief, type Glow } from './relief';
import { rootTuft, type PaintedScene, type SceneLayer, type Tuft, type Vent } from './vent-field';
import { Rng, hash2, noise2, noise2p } from '../sim/rng';

/**
 * Environment 1, close view: the inside of a chimney wall. Mineral foam, a
 * honeycomb of tiny warm rooms where the first cells live. The walls are a
 * continuous function of world position, so any zoom shows the same rooms.
 */
export const PORE_W = 720;
export const PORE_H = 900;

/** Seamless noise in world space with roughly `scale` world units per feature. */
export const pn = (x: number, y: number, scale: number, seed: number): number => {
  const n = Math.max(1, Math.round(PORE_W / scale));
  const q = n / PORE_W;
  return noise2p(x * q, y * q, seed, n);
};

/** Remembers how far around a looked-at pixel there is certainly nothing. `slope`: how fast that certainty runs out per pixel. */
export class Clear {
  private readonly until: Float32Array;
  constructor(private readonly w: number, private readonly slope: number, private readonly top = 0) { this.until = new Float32Array(w).fill(-1e9); }
  at(x: number, y: number): boolean {
    return this.until[x]! > y - this.top;
  }
  mark(x: number, y: number, room: number): void {
    const n = Math.floor(room / this.slope);
    for (let q = Math.max(0, x - n); q <= Math.min(this.w - 1, x + n); q++) { const v = y - this.top + n - Math.abs(q - x) + 0.5; if (v > this.until[q]!) this.until[q] = v; }
  }
}

interface Foam { cell: number; wall: number; ramp: number; lo: number; range: number; parallax: number; depth: number; warm: number }
const FOAMS: Foam[] = [
  { cell: 120, wall: 17, ramp: R.abyss, lo: 1.5, range: 0.9, parallax: 0.45, depth: 0.8, warm: 0.5 },
  { cell: 206, wall: 21, ramp: R.violet, lo: 0.75, range: 1.45, parallax: 0.72, depth: 0.4, warm: 1 },
  { cell: 360, wall: 27, ramp: R.basalt, lo: 2.5, range: 3.1, parallax: 1, depth: 0.05, warm: 1 },
];

const NEAR = new Float64Array(50);
interface Room { d: number; ang: number; id: number }
/** Distance to the nearest wall centre of a foam, in world units. Wraps with the scene width. */
function foamAt(f: Foam, x: number, y: number, seed: number): Room {
  const cols = Math.max(2, Math.round(PORE_W / f.cell));
  const cw = PORE_W / cols;
  // walls bend and swell
  const wx = (pn(x, y, 60, seed + 1) - 0.5) * f.cell * 0.2;
  y += (pn(x, y, 60, seed + 2) - 0.5) * f.cell * 0.2;
  x += wx;
  const ci = Math.floor(x / cw), cj = Math.floor(y / cw);
  let f1 = 1e9, ax = 0, ay = 0, id = 0, n = 0;
  for (let j = cj - 2; j <= cj + 2; j++)
    for (let i = ci - 2; i <= ci + 2; i++) {
      const wi = ((i % cols) + cols) % cols;
      const px = (i + 0.5 + (hash2(wi, j, seed) - 0.5) * 0.86 + (j & 1 ? 0.25 : -0.25)) * cw;
      const py = (j + 0.5 + (hash2(wi, j, seed + 9) - 0.5) * 0.8) * cw;
      const d = span(px - x, py - y);
      NEAR[n++] = px;
      NEAR[n++] = py;
      if (d < f1) { f1 = d; ax = px; ay = py; id = wi * 131 + j; }
    }
  // true distance to the closest of all shared walls, so junctions never tear
  let best = 1e9, bx = ax, by = ay;
  for (let q = 0; q < n; q += 2) {
    const px = NEAR[q]!, py = NEAR[q + 1]!;
    const gap = span(px - ax, py - ay);
    if (gap < 1e-6) continue;
    const d = ((px - x) ** 2 + (py - y) ** 2 - f1 * f1) / (2 * gap);
    if (d < best) { best = d; bx = px; by = py; }
  }
  return { d: best, ang: Math.atan2(by - ay, bx - ax), id };
}

/** True where the main walls are solid; cells use it to steer. */
export function poreSolid(seed: number, x: number, y: number): boolean {
  const f = FOAMS[2]!;
  return foamAt(f, x, y, seed + 200).d < f.wall * wallSwell(f, x, y, seed + 200) + 2;
}
const wallSwell = (f: Foam, x: number, y: number, seed: number): number => 0.6 + 0.85 * pn(x, y, f.cell * 0.45, seed + 3);

function hotSpots(seed: number, i: number): Vent[] {
  const rng = Rng.from(`seep${seed}/${i}`);
  const f = FOAMS[i]!;
  const out: Vent[] = [];
  for (let k = 0; k < 900 && out.length < (i === 1 ? 10 : 8); k++) {
    const x = rng.range(0, PORE_W), y = rng.range(40, PORE_H - 20);
    if (foamAt(f, x, y, seed + i * 100).d > 2.5) continue;
    if (out.some((v) => span(v.x - x, v.y - y) < 130)) continue;
    out.push({ x, y, r: i === 2 ? rng.range(6, 10) : rng.range(4, 7), power: rng.range(0.7, 1), kind: 'shimmer' });
  }
  return out;
}

/** The scene repeats sideways; picks the copy of x closest to where we look. */
export const nearTo = (c: number) => (x: number): number => x - Math.round((x - c) / PORE_W) * PORE_W;

/** Broken stone: flat plates at different tilts, with a crack between neighbours. Repeats sideways like everything here. */
interface Plate { lift: number; crack: number; tone: number }
function plateAt(wx: number, wy: number, size: number, seed: number): Plate {
  const n = Math.round(PORE_W / size), c = PORE_W / n;
  const bx = pn(wx, wy, 15, seed + 1) - 0.5, by = pn(wx, wy, 15, seed + 2) - 0.5; // edges are never ruler-straight
  const X = wx + bx * size * 0.55, Y = wy + by * size * 0.55;
  const gx = Math.floor(X / c), gy = Math.floor(Y / c);
  let d1 = 1e9, d2 = 1e9, id = 0, px = 0, py = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const a = (((gx + i) % n) + n) % n, b = gy + j;
    const qx = (gx + i + 0.15 + 0.7 * hash2(a, b, seed)) * c - X, qy = (b + 0.15 + 0.7 * hash2(a, b, seed + 1)) * c - Y;
    const d = span(qx, qy * 1.25);
    if (d < d1) { d2 = d1; d1 = d; id = a * 131 + b; px = qx; py = qy; } else if (d < d2) d2 = d;
  }
  const t = hash2(id, 5, seed) * 6.283, k = 0.16 + 0.3 * hash2(id, 6, seed);
  return { lift: (px * Math.cos(t) + py * Math.sin(t)) * k + hash2(id, 7, seed) * 2.4, crack: d2 - d1, tone: hash2(id, 8, seed) - 0.5 };
}
/** Little round holes where gas once bubbled out of the stone: depth 0..1, and how far we are from the rim. */
function pitAt(wx: number, wy: number, seed: number): number {
  const n = Math.round(PORE_W / 23), c = PORE_W / n;
  const gx = Math.floor(wx / c), gy = Math.floor(wy / c);
  let best = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const a = (((gx + i) % n) + n) % n, b = gy + j;
    if (hash2(a, b, seed + 9) < 0.45) continue;
    const qx = (gx + i + 0.2 + 0.6 * hash2(a, b, seed + 10)) * c - wx, qy = (b + 0.2 + 0.6 * hash2(a, b, seed + 11)) * c - wy;
    best = Math.min(best, span(qx, qy * 1.2) / (1.3 + 3.1 * hash2(a, b, seed + 12) ** 2));
  }
  return best;
}

/** Paint one foam layer. (ox, oy) is the world position of pixel (0,0) and k the magnification. */
function paintFoam(seed0: number, i: number, w: number, h: number, ox: number, oy: number, k: number, alive: number): { b: Bitmap; vents: Vent[]; tufts: Tuft[] } {
  const tufts: Tuft[] = [];
  const mats = 0.42 + (1 - alive) * 0.6;
  const f = FOAMS[i]!;
  const seed = seed0 + i * 100;
  const rel = new Relief(w, h);
  const plates: [Plate, Plate, number][] = [], plate = i === 2 ? new Int32Array(w * h) : undefined;
  // most of a room is open water: a wall this far away cannot reach the next pixels either
  const reach = f.wall * 1.86, free = new Clear(w, 3.2 / k);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (free.at(x, y)) continue;
      const wx = ox + x / k, wy = oy + y / k;
      const room = foamAt(f, wx, wy, seed);
      if (room.d > reach) { free.mark(x, y, room.d - reach); continue; }
      const th = f.wall * wallSwell(f, wx, wy, seed);
      // rounded knobs of mineral along the wall
      const knob = pn(wx, wy, 17, seed + 5) * 0.65 + pn(wx, wy, 8, seed + 6) * 0.35;
      const e = 1 - room.d / (th * (0.72 + knob * 0.56));
      if (e <= 0) continue;
      const idx = y * w + x;
      const round = Math.sqrt(1 - (1 - e) * (1 - e));
      const lumps = (Math.abs(pn(wx, wy, 21, seed + 7) - 0.5) * -15 + (knob - 0.5) * 9 + (pn(wx, wy, 4, seed + 8) - 0.5) * 1.5) * Math.min(1, th / 20);
      if (i === 2) {
        const big = plateAt(wx, wy, 27, seed + 60), small = plateAt(wx, wy, 11, seed + 70), pit = pitAt(wx, wy, seed + 80);
        plate![idx] = plates.push([big, small, pit]) - 1;
        const inside = Math.min(1, th / 20) * clamp(e * 3, 0, 1);
        rel.z[idx] = (round * th * 0.9 + (knob - 0.5) * 7 + (big.lift * 1.5 + small.lift * 0.55 - (big.crack < 1.3 ? 1.6 : 0) - (pit < 1 ? 2.6 * (1 - pit * pit) : 0)) * inside) * k;
      } else rel.z[idx] = (round * th * 0.9 + lumps) * k;
      rel.tone[idx] = e;
      rel.mat[idx] = room.id & 255;
    }
  const near = nearTo(ox + w / 2 / k);
  const vents = hotSpots(seed0, i).map((v) => ({ ...v, x: ((k === 1 ? v.x : near(v.x)) - ox) * k, y: (v.y - oy) * k, r: v.r * k }));
  if (k === 1) for (const v of vents) v.x = ((v.x % PORE_W) + PORE_W) % PORE_W;
  const glows: Glow[] = vents.map((v) => ({ x: v.x, y: v.y, r: (i === 2 ? 120 : 90) * k, power: 1.5 * f.warm * v.power }));
  const b = rel.shade((x, y, _m, light, up, crease, e) => {
    const wx = ox + x / k, wy = oy + y / k;
    const by = BAYER4[(y & 3) * 4 + (x & 3)]!;
    let ramp: number = f.ramp;
    let s = f.lo + light * f.range + (pn(wx, wy, 5, seed + 21) + pn(wx, wy, 11, seed + 22) - 1) * (i === 2 ? 0.8 : 0.3);
    if (i < 2) return [ramp, crease > 0.3 ? f.lo - 0.8 : s];
    const [big, small, pit] = plates[plate![y * w + x]!]!;
    s = f.lo + light * f.range * 1.06 + big.tone * 0.7 + small.tone * 0.45 + (k > 1 && noise2(x * 0.5, y * 0.5, seed) > 0.8 ? 0.45 : 0);
    if (e > 0.12) {
      const line = k > 1 ? 0.62 : 0.5; // cracks stay one or two pixels wide at any magnification
      if (big.crack < line * 1.5) s = Math.min(s, 1.1); else if (big.crack < line * 2.9 && light > 0.45) s += 0.9;
      else if (k > 1 && small.crack < line * 0.8) s -= 0.9;
      if (pit < 0.82) s = Math.min(s, 0.9); else if (pit < 1.3 && light > 0.35) s += 0.8;
    }
    // pyrite fills some of the cracks
    const vein = pn(wx, wy, 60, seed + 40) > 0.56 && big.crack < 1.15 ? 0 : 1;
    if (vein < 0.5 && e > 0.3) { ramp = R.ochre; s = 2.4 + light * 3.2 + (hash2(Math.round(wx * 2), Math.round(wy * 2), seed) > 0.86 ? 2 : 0); }
    // living film along the inner lip of the walls
    const film = e < 0.2 + 0.22 * pn(wx, wy, 11, seed + 44) && pn(wx, wy, 45, seed + 45) > mats;
    if (film) {
      ramp = pn(wx, wy, 90, seed + 46) > 0.5 ? R.coral : R.mint;
      s = 1.9 + light * 2.8 + (pn(wx, wy, 2.4, seed) > 0.68 ? 1 : 0);
    } else if (ramp === R.basalt && light > 0.55 && (light - 0.62) * 2 > by) { ramp = R.stone; }
    if (crease > 0.2) s = Math.min(s, 1.4);
    if (e < 0.05) s = Math.min(s, light > 0.5 ? s : 1.2);
    return [ramp, s + up * 0.3];
  }, glows);
  // the seeps themselves: small bright pores with a mineral lip
  for (const v of vents) {
    const r = v.r * (i === 2 ? 0.95 : 0.6);
    for (let y = -Math.ceil(r + 2); y <= r + 2; y++)
      for (let x = -Math.ceil(r + 2); x <= r + 2; x++) {
        const q = span(x, y * 1.35) / r + (noise2(x * 0.6 + v.x, y * 0.6, seed) - 0.5) * 0.35;
        const X = Math.round(v.x + x), Y = Math.round(v.y + y);
        const Xw = k === 1 ? ((X % w) + w) % w : X;
        if (q > 1.25 || !b.rampAt(Xw, Y)) continue;
        if (q > 0.92) b.set(Xw, Y, i === 2 ? R.ochre : R.coral, x + y < 0 ? 2 : 5, 0.8);
        else b.set(Xw, Y, R.ember, clamp(7.4 - q * 3.4, 3, 7), 1);
      }
  }
  if (i === 2) {
    growFringe(b, seed, ox, oy, k, mats + 0.02, tufts);
    growCrystals(b, seed, ox, oy, k);
  }
  return { b, vents, tufts };
}

/** Living threads that hang from the film into the open room. */
function growFringe(b: Bitmap, seed: number, ox: number, oy: number, k: number, mats: number, tufts: Tuft[]): void {
  const f = FOAMS[2]!;
  const rng = Rng.from('fringe' + seed);
  const near = k === 1 ? (x: number): number => x : nearTo(ox + b.w / 2 / k);
  for (let n = 0; n < 9000; n++) {
    const wx = near(rng.range(0, PORE_W)), wy = rng.range(0, PORE_H);
    const len = rng.range(3, 9), curl = rng.range(-0.12, 0.12), pick = rng.next();
    const room = foamAt(f, wx, wy, seed);
    const th = f.wall * wallSwell(f, wx, wy, seed);
    const e = 1 - room.d / th;
    if (e < 0.02 || e > 0.22 || pn(wx, wy, 45, seed + 45) < mats) continue;
    const sx = k === 1 ? Math.round(wx) % PORE_W : Math.round((wx - ox) * k);
    if (!b.rampAt(sx, Math.round((wy - oy) * k))) continue;
    const ramp = pn(wx, wy, 90, seed + 46) > 0.5 ? R.coral : R.mint;
    let a = room.ang + Math.PI;
    if (len > 5.6) { // the long ones sway, so they are drawn in motion
      const X = (wx - ox) * k, Y = (wy - oy) * k;
      if (k === 1 || (X > -30 && X < b.w + 30 && Y > -30 && Y < b.h + 30)) rootTuft(tufts, X, Y, a, ramp === R.coral ? 1 : 0, k > 1 ? (len > 7 ? 4 : 3) : len > 7.4 ? 3 : 2, k > 1 ? 17 : 11);
      continue;
    }
    let x = wx, y = wy;
    const steps = Math.round(len * k);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const s = Math.round(2 + t * 3 + (pick > 0.6 ? 1 : 0));
      b.set(k === 1 ? ((Math.round(x) % PORE_W) + PORE_W) % PORE_W : Math.round((x - ox) * k), Math.round((y - oy) * k), ramp, i === steps && pick > 0.75 ? 7 : s, 0.05);
      a += curl;
      x += Math.cos(a) / k;
      y += (Math.sin(a) - 0.25 * t) / k;
    }
  }
}

/** Pyrite cubes and gypsum needles rooted on the walls, placed in world space. */
function growCrystals(b: Bitmap, seed: number, ox: number, oy: number, k: number): void {
  const f = FOAMS[2]!;
  const rng = Rng.from('crystal' + seed);
  const near = k === 1 ? (x: number): number => x : nearTo(ox + b.w / 2 / k);
  for (let n = 0; n < 420; n++) {
    const wx = near(rng.range(0, PORE_W)), wy = rng.range(0, PORE_H);
    const size = rng.range(2.2, 5.5) * k;
    const kind = rng.next();
    const lean = rng.range(-0.7, 0.7);
    const len = rng.range(6, 15) * k;
    const room = foamAt(f, wx, wy, seed);
    const th = f.wall * wallSwell(f, wx, wy, seed);
    if (room.d > th * 0.72 || room.d < th * 0.3) continue;
    const X = (wx - ox) * k, Y = (wy - oy) * k;
    if (X < -20 || Y < -20 || X > b.w + 20 || Y > b.h + 20) continue;
    if (kind < 0.45) { // cube, three visible faces
      const s = Math.max(2, Math.round(size));
      for (let y = 0; y < s * 2; y++)
        for (let x = -s; x <= s; x++) {
          const top = Math.abs(x) * 0.5 + Math.abs(y - s * 0.5) <= s * 0.5;
          const body = y >= s * 0.5 && y <= s * 1.5 - Math.abs(x) * 0.5;
          if (!top && !body) continue;
          const shade = top ? 6 : x < 0 ? 4 : 2;
          const rim = (top && Math.abs(x) * 0.5 + Math.abs(y - s * 0.5) > s * 0.5 - 0.6) || (body && x === 0);
          b.set(Math.round(X + x), Math.round(Y + y - s), R.ochre, rim ? Math.min(7, shade + 1) : shade, 0.12);
        }
    } else { // needle spray pointing into the room
      const dir = room.ang + Math.PI + lean;
      for (let j = 0; j < 4; j++) {
        const a = dir + (j - 1.5) * 0.32;
        const L = len * (0.55 + 0.45 * hash2(j, n, seed));
        const half = Math.max(0.6, 0.85 * k * 0.8);
        for (let v = 0; v < L; v += 0.4) {
          const wd = half * Math.min(1, (L - v) / (L * 0.4));
          for (let u = -wd; u <= wd; u += 0.4) {
            const lit = u * Math.sin(a) * 0.6 - u * Math.cos(a) * 0.8 > 0;
            b.set(Math.round(X + Math.cos(a) * v - Math.sin(a) * u), Math.round(Y + Math.sin(a) * v + Math.cos(a) * u), R.violet, (lit ? 5 : 3) + (v > L * 0.6 ? 1 : 0), 0.1);
          }
        }
      }
    }
  }
}

/** Tallest view the painting must fill, in art pixels. */
export const PORE_VIEW = 840;
export const wrapSize = (i: number): [number, number] => [PORE_W, Math.ceil(PORE_H * FOAMS[i]!.parallax + PORE_VIEW * (1 - FOAMS[i]!.parallax))];

/** Dark arcs right in front of the lens. */
function frame(seed: number, w: number, h: number, k: number): Bitmap {
  const rel = new Relief(w, h);
  const rng = Rng.from('frame' + seed + k);
  const edge = (x: number, y: number, n: number, big: number): void => {
    for (let i = 0; i < n; i++) {
      const r = rng.range(16, 34) * big;
      rel.lump(x + rng.range(-46, 46) * big, y + rng.range(-20, 20) * big, r, r * rng.range(0.7, 1.1), rng.range(0, 12), r * 0.6, 0, 0.5, rng.int(1, 9999));
    }
  };
  if (k === 1) for (let x = 0; x < w; x += rng.range(230, 420)) { edge(x, h - 6, 5, 1.1); if (rng.chance(0.6)) edge(x + 160, 12, 4, 1); }
  else { edge(w * 0.5 - 170, h * 0.5 + 330, 7, 1.7); edge(w * 0.5 + 190, h * 0.5 - 330, 6, 1.6); }
  return rel.shade((x, y, _m, light) => [noise2(x * 0.05, y * 0.05, seed) > 0.62 ? R.violet : R.basalt, clamp(0.3 + smooth(0.4, 1, light) * 2, 0, 3)], []);
}

export function paintPore(seed: number, alive = 1): PaintedScene {
  const layers: SceneLayer[] = FOAMS.map((f, i) => {
    const [w, h] = wrapSize(i);
    const { b, vents, tufts } = paintFoam(seed, i, w, h, 0, 0, 1, alive);
    return { w, h, parallax: f.parallax, depth: f.depth, pixels: b.pack(), vents, tufts };
  });
  const fr = frame(seed, 1000, 1090, 1);
  layers.push({ w: fr.w, h: fr.h, parallax: 1.36, depth: 0, pixels: fr.pack(), vents: [] });
  return { kind: 'pore', env: 'vent', w: PORE_W, h: PORE_H, layers };
}

export const HERO_ZOOM = 2.2;
/**
 * The same rooms magnified around one cell. `centres` are the layer positions
 * (from the pore view) that must sit in the middle of the new view.
 */
export function paintHero(seed: number, centres: [number, number][], alive = 1, w = 460, h = 800): PaintedScene {
  const layers: SceneLayer[] = FOAMS.map((f, i) => {
    const [cx, cy] = centres[i]!;
    const { b, vents, tufts } = paintFoam(seed, i, w, h, cx - w / 2 / HERO_ZOOM, cy - h / 2 / HERO_ZOOM, HERO_ZOOM, alive);
    return { w, h, parallax: f.parallax, depth: f.depth, pixels: b.pack(), tufts, vents: vents.filter((v) => v.x > -100 && v.x < w + 100 && v.y > -100 && v.y < h + 100) };
  });
  const fr = frame(seed, w + 160, h + 120, 2);
  layers.push({ w: fr.w, h: fr.h, parallax: 1.36, depth: 0, pixels: fr.pack(), vents: [] });
  return { kind: 'hero', env: 'vent', w, h, layers };
}
