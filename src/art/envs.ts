import { BAYER4, Bitmap, clamp, lerp, smooth } from './bitmap';
import { R } from './palette';
import { HERO_ZOOM, PORE_H, PORE_VIEW, PORE_W, nearTo, paintHero, paintPore, pn, poreSolid } from './pore';
import { Relief, stoneGrain } from './relief';
import { MAT, farPaint, floorLumps, loopFbm, paintVentField, plant, rootTuft, type Env, type PaintedScene, type SceneLayer, type Tuft } from './vent-field';
import { Rng, fbm2, hash2, noise2 } from '../sim/rng';

export type { Env } from './vent-field';
/**
 * Environments 2 and 3.
 * shoal: sunlit sand under moving light. Close up, every grain is a boulder of glass or stone.
 * deep:  cold pillows of old lava under falling mud. Close up, a card house of clay plates in the dark.
 */

// ---------------------------------------------------------------- close views
interface Style { cell: number; r: [number, number]; flat: [number, number]; tilt: number; parallax: number; depth: number; haze: number }
const SHOAL: Style[] = [
  { cell: 74, r: [0.34, 0.56], flat: [0.72, 1], tilt: 3.14, parallax: 0.45, depth: 0.8, haze: 1 },
  { cell: 128, r: [0.36, 0.58], flat: [0.72, 1], tilt: 3.14, parallax: 0.72, depth: 0.4, haze: 0.62 },
  { cell: 196, r: [0.36, 0.6], flat: [0.7, 1], tilt: 3.14, parallax: 1, depth: 0.05, haze: 0 },
];
const DEEP: Style[] = [
  { cell: 84, r: [0.44, 0.8], flat: [0.13, 0.26], tilt: 0.9, parallax: 0.45, depth: 0.8, haze: 1 },
  { cell: 132, r: [0.44, 0.8], flat: [0.12, 0.22], tilt: 0.9, parallax: 0.72, depth: 0.4, haze: 0.62 },
  { cell: 190, r: [0.42, 0.74], flat: [0.11, 0.2], tilt: 0.8, parallax: 1, depth: 0.05, haze: 0 },
];
const styles = (env: Env): Style[] => (env === 'shoal' ? SHOAL : DEEP);

/** One stone: a worn polygon with a flat front face and bevelled sides. */
interface Stone { x: number; y: number; r: number; order: number; kind: number; id: number; n: Float32Array; reach: number }
const SIDES = 8;
const books = new Map<string, (Stone | null)[]>();
const rowsOf = (cw: number): number => Math.ceil(PORE_H / cw) + 4;
function bookOf(env: Env, i: number, seed: number): { list: (Stone | null)[]; cols: number; cw: number } {
  const s = styles(env)[i]!;
  const cols = Math.max(3, Math.round(PORE_W / s.cell)), cw = PORE_W / cols;
  const key = `${env}${i}/${seed}`;
  let list = books.get(key);
  if (!list) {
    if (books.size > 12) books.clear();
    list = [];
    for (let j = -2; j < rowsOf(cw) - 2; j++) for (let c = 0; c < cols; c++) list.push(makeStone(env, s, seed + i * 100, c, j, cw));
    books.set(key, list);
  }
  return { list, cols, cw };
}
function makeStone(env: Env, s: Style, seed: number, c: number, j: number, cw: number): Stone | null {
  const h = (k: number): number => hash2(c * 7 + k * 131, j + 40, seed);
  const x = (c + 0.5 + (h(1) - 0.5) * 0.7 + (j & 1 ? 0.25 : -0.25)) * cw, y = (j + 0.5 + (h(2) - 0.5) * 0.7) * cw;
  const q = y / PORE_H;
  // sand lies in heaps with open water above; clay plates fill the dark loosely everywhere
  const heap = 0.34 + 0.34 * pn(x, 40, 260, seed + 3);
  const there = env === 'shoal' ? (q > heap ? 0.94 : q > heap - 0.16 ? 0.3 : 0.05) : 0.56 + 0.36 * smooth(0.2, 0.9, q);
  if (h(3) > there) return null;
  const r = cw * lerp(s.r[0], s.r[1], h(4)) * (env === 'shoal' && q < heap - 0.02 ? 0.55 : 1);
  const flat = lerp(s.flat[0], s.flat[1], h(5));
  const turn = (h(6) - 0.5) * 2 * s.tilt;
  const n = new Float32Array(SIDES * 3);
  let reach = 0;
  for (let k = 0; k < SIDES; k++) {
    const a = ((k + (h(10 + k) - 0.5) * 0.62) / SIDES) * Math.PI * 2;
    // distance of this side: an ellipse, chipped at random
    const d = Math.hypot(Math.cos(a), Math.sin(a) * flat) * (0.84 + 0.3 * h(30 + k)) * r;
    const ca = Math.cos(a + turn), sa = Math.sin(a + turn);
    n.set([ca, sa, d], k * 3);
    reach = Math.max(reach, d * 1.32);
  }
  return { x, y, r, order: h(7), kind: h(8), id: c * 97 + j, n, reach: env === 'deep' ? r * 1.25 : reach };
}
interface Hit { stone: Stone | null; e: number; e2: number; side: number; shade: number; dx: number; dy: number; near: number }
const HIT: Hit = { stone: null, e: 0, e2: 0, side: 0, shade: 0, dx: 0, dy: 0, near: 0 };
/** What lies at a world position. e: pixels (world units) inside the edge; e2: inside the second nearest side. */
function stoneAt(book: ReturnType<typeof bookOf>, x: number, y: number): Hit {
  const { list, cols, cw } = book;
  const ci = Math.floor(x / cw), cj = Math.floor(y / cw);
  const top = list.length / cols;
  HIT.stone = null;
  HIT.shade = 0;
  HIT.near = 99;
  let order = -1;
  let over = 0;
  for (let j = cj - 2; j <= cj + 2; j++) {
    const row = j + 2;
    if (row < 0 || row >= top) continue;
    for (let i = ci - 2; i <= ci + 2; i++) {
      const w = ((i % cols) + cols) % cols;
      const s = list[row * cols + w];
      if (!s) continue;
      const dx = x - (s.x + (i - w) * cw), dy = y - s.y;
      if (dx * dx + dy * dy > (s.reach + 8) * (s.reach + 8)) continue;
      let e = 1e9, e2 = 1e9, side = 0;
      for (let k = 0; k < SIDES; k++) {
        const d = s.n[k * 3 + 2]! - dx * s.n[k * 3]! - dy * s.n[k * 3 + 1]!;
        if (d < e) { e2 = e; e = d; side = k; } else if (d < e2) e2 = d;
      }
      HIT.near = Math.min(HIT.near, -e);
      if (e <= 0) { if (e > -7 && s.order > order) over = Math.max(over, (1 + e / 7) * (dy > 0 ? 1 : 0.35) * (s.order + 0.001)); continue; }
      if (s.order > order) { order = s.order; HIT.stone = s; HIT.e = e; HIT.e2 = e2; HIT.side = side; HIT.dx = dx; HIT.dy = dy; }
    }
  }
  HIT.shade = over > order && HIT.stone ? Math.min(1, over) : 0;
  return HIT;
}
export function placeSolid(env: Env, seed: number, x: number, y: number): boolean {
  if (env === 'vent') return poreSolid(seed, x, y);
  const h = stoneAt(bookOf(env, 2, seed), ((x % PORE_W) + PORE_W) % PORE_W, y);
  return !!h.stone || h.near < 7;
}

const LX = -0.56, LY = -0.83;
const SANDS = [
  // ramp, base shade, glassy
  [R.haze, 4.3, 1], [R.ochre, 4.2, 0], [R.ochre, 4.5, 1], [R.ice, 4.2, 1], [R.haze, 3.9, 0], [R.ochre, 4, 0], [R.basalt, 3.5, 0], [R.haze, 4, 1], [R.coral, 3.6, 0], [R.ochre, 4.3, 1], [R.leaf, 3.5, 1], [R.stone, 3.9, 0],
] as const;
const CLAYS = [[R.basalt, 2.9, 0], [R.abyss, 3.1, 0], [R.violet, 2.5, 0], [R.stone, 2.8, 0], [R.basalt, 2.4, 0]] as const;

function paintStones(env: Env, seed0: number, i: number, w: number, h: number, ox: number, oy: number, k: number, alive: number, tufts: Tuft[] = []): Bitmap {
  const s = styles(env)[i]!;
  const book = bookOf(env, i, seed0);
  const seed = seed0 + i * 100;
  const b = new Bitmap(w, h);
  const sand = env === 'shoal';
  const px = 1 / k; // one art pixel in world units
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const wx = ox + x * px;
      // worn edges: bend the lookup a little
      const X = (((wx + (pn(wx, oy + y * px, 15, seed + 1) - 0.5) * (sand ? 5 : 7)) % PORE_W) + PORE_W) % PORE_W;
      const wy = oy + y * px, Y = wy + (pn(wx, wy, 15, seed + 2) - 0.5) * (sand ? 5 : 7);
      const hit = stoneAt(book, X, Y);
      const st = hit.stone;
      if (!st) continue;
      const by = BAYER4[(y & 3) * 4 + (x & 3)]!;
      const kinds = sand ? SANDS : CLAYS;
      const [r0, base, glass] = kinds[Math.floor(st.kind * kinds.length)]!;
      let ramp: number = r0;
      const nx = st.n[hit.side * 3]!, ny = st.n[hit.side * 3 + 1]!;
      const lit = nx * LX + ny * LY;
      const bevel = sand ? st.r * (0.2 + 0.2 * hash2(st.id, hit.side, seed)) : 2.6;
      const front = hit.e > bevel;
      let v: number, up = 0;
      if (front) {
        // the front face is broken by one or two cleavage steps
        const a = hash2(st.id, 3, seed) * Math.PI, q = hit.dx * Math.cos(a) + hit.dy * Math.sin(a) + (hash2(st.id, 4, seed) - 0.5) * st.r * 0.7;
        const a2 = a + 1.1 + hash2(st.id, 5, seed), q2 = hit.dx * Math.cos(a2) + hit.dy * Math.sin(a2) - st.r * 0.2;
        v = base + (q > 0 ? 0.55 : -0.25) + (sand && q2 > 0 ? -0.7 : 0.1) - ((hit.dx * -LX + hit.dy * -LY) / st.r) * 0.75;
        if (sand && (Math.abs(q) < px * 0.6 || (Math.abs(q2) < px * 0.6 && q > 0))) v += glass ? 1.6 : -1.1;
        v += (pn(wx, wy, 9, seed + 7) - 0.5) * (glass ? 0.7 : 1.7) + (pn(wx, wy, 3.4, seed + 8) > 0.72 && !glass ? -1 : 0);
        up = sand ? 0.25 : 0;
        if (!sand) { // plates are stacked sheets seen from the side
          const along = hit.dx * st.n[0]! + hit.dy * st.n[1]!, across = -hit.dx * st.n[1]! + hit.dy * st.n[0]!;
          const sheet = Math.sin(across * 1.7 + pn(along + 300, 7, 20, seed) * 3);
          if (sheet > 0.72) v -= 1;
          if (pn(along + 400, across + 50, 12, seed + 4) > 0.7) v += 0.6;
        }
      } else {
        v = base + lit * (glass ? 2.4 : 2.1) + (sand ? 0 : 0.2);
        if (glass && lit < -0.35) v += 1.5 + lit; // light that went through the grain comes out on the far side
        up = clamp(-ny, 0, 1) * 0.9;
        if (hit.e2 - hit.e < px * 0.9) v += lit > 0 ? 0.9 : -0.6; // the ridge between two sides
      }
      if (hit.e < px * 1.1) v = lit > 0.25 ? Math.max(v, base + 2.3) : Math.min(v, 1.1 + lit * 0.3);
      if (glass && front && hit.dx * LX + hit.dy * LY > st.r * 0.28 && hit.e - bevel < px * 2.6 && hash2(st.id, 9, seed) > 0.35) v = 7;
      if (hit.shade > 0) v -= hit.shade * 2.1;
      if (sand && !s.haze) {
        // sand throws warm light back up at the undersides, so no face is ever dead black
        const low = clamp(-lit, 0, 1);
        if (!front && low > 0.2) { v = Math.max(v, 1.5 + low * 0.9 + (pn(wx, wy, 7, seed + 9) - 0.5) * 1.2); if (low * 0.8 > by) ramp = glass ? r0 : R.haze; }
        // thin bands: the stone was mud once, and mud comes in layers
        if (front && !glass) {
          const t = hash2(st.id, 6, seed) * 3.1416, band = Math.sin((hit.dx * Math.cos(t) + hit.dy * Math.sin(t)) * 0.42 + pn(wx, wy, 34, seed + 11) * 7 + st.id);
          v += band > 0.55 ? 0.6 : band < -0.72 ? -0.7 : 0;
        }
        // light gathers inside clear grains, low on the side away from the sun
        if (front && glass) { const q = Math.hypot(hit.dx + LX * st.r * 0.3, hit.dy + LY * st.r * 0.26) / st.r; if (q < 0.3) v += (0.3 - q) * 7; }
      }
      if (!sand && !s.haze && !front && lit < -0.2 && by < 0.5) ramp = R.violet; // cold glow of the dark under each plate
      // what lives here coats the upper faces
      const film = alive > 0 && !s.haze && ny < 0.25 && hit.e < (sand ? 3.4 : 2.6) + 5 * pn(wx, wy, 13, seed + 44) && pn(wx, wy, 52, seed + 45) > 0.98 - alive * 0.5;
      if (film) {
        ramp = pn(wx, wy, 110, seed + 46) > 0.5 ? (sand ? R.mint : R.ochre) : sand ? R.coral : pn(wx, wy, 70, seed + 47) > 0.5 ? R.mint : R.coral;
        v = 2.5 + clamp(lit, -0.4, 1) * 2 + (pn(wx, wy, 2.6, seed) > 0.66 ? 1.2 : 0) + (hit.e < px * 1.1 ? 1 : 0);
      }
      if (s.haze) { // farther stones dissolve into the water colour
        const target = sand ? (s.haze > 0.8 ? 4.1 : 3.7) : s.haze > 0.8 ? 1.25 : 1.6;
        v = lerp(v, target, sand ? 0.5 + s.haze * 0.32 : 0.42 + s.haze * 0.3);
        if (by < s.haze * (sand ? 1.1 : 1.3)) ramp = sand ? (s.haze > 0.8 ? R.lagoon : R.abyss) : R.abyss;
        // faint colonies on far plates, like windows of a town at night
        if (!sand && alive > 0.2 && hit.e < 3 && lit > 0 && s.haze < 0.9 && pn(wx, wy, 40, seed + 48) > 0.62 && pn(wx, wy, 3, seed + 49) > 0.6) { ramp = pn(wx, wy, 90, seed + 50) > 0.5 ? R.lagoon : R.violet; v = 4.2; }
        up *= 0.5;
      }
      b.set(x, y, ramp, clamp(v, 0, 7), 0, clamp(up, 0, 1));
    }
  if (!s.haze && alive > 0) threads(b, env, seed0, ox, oy, k, alive, tufts);
  return b;
}
/** Living threads and, in the deep, strings of fallen crumbs. */
function threads(b: Bitmap, env: Env, seed0: number, ox: number, oy: number, k: number, alive: number, tufts: Tuft[]): void {
  const book = bookOf(env, 2, seed0), seed = seed0 + 200;
  const rng = Rng.from('threads' + seed0);
  const near = k === 1 ? (x: number): number => x : nearTo(ox + b.w / 2 / k);
  for (let n = 0; n < 15000; n++) {
    const wx = near(rng.range(0, PORE_W)), wy = rng.range(0, PORE_H), len = rng.range(3, 10), curl = rng.range(-0.13, 0.13), tip = rng.next();
    const at = ((wx % PORE_W) + PORE_W) % PORE_W;
    if (pn(wx, wy, 52, seed + 45) < 1 - alive * 0.5) continue;
    const hit = stoneAt(book, at, wy);
    if (!hit.stone || hit.e > 2.2) continue;
    const nx = hit.stone.n[hit.side * 3]!, ny = hit.stone.n[hit.side * 3 + 1]!;
    if (ny > 0.35) continue;
    const warm = pn(wx, wy, 110, seed + 46) > 0.5, ramp = env === 'shoal' ? (warm ? R.mint : R.coral) : warm ? R.ochre : R.violet;
    if (len > 5.4) { // the long ones are alive to the current and are drawn in motion
      const X = k === 1 ? at : (wx - ox) * k, Y = (wy - oy) * k;
      if (k === 1 || (X > -30 && X < b.w + 30 && Y > -30 && Y < b.h + 30)) rootTuft(tufts, X - nx * 2, Y - ny * 2, Math.atan2(ny, nx), env === 'shoal' ? (warm ? 0 : 1) : warm ? 2 : 3, k > 1 ? (len > 7 ? 4 : 3) : len > 7 ? 3 : 2, k > 1 ? 17 : 11);
      continue;
    }
    if (n > 5200) continue;
    let a = Math.atan2(ny, nx), x = wx, y = wy;
    const steps = Math.round(len * k);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      b.set(k === 1 ? ((Math.round(x) % PORE_W) + PORE_W) % PORE_W : Math.round((x - ox) * k), Math.round((y - oy) * k), ramp, i === steps && tip > 0.7 ? 7 : 2.2 + t * 2.8, 0, 0.1);
      a += curl;
      x += Math.cos(a) / k;
      y += (Math.sin(a) - 0.3 * t) / k;
    }
  }
}
function closeFrame(env: Env, seed: number, w: number, h: number, hero: boolean): Bitmap {
  const rel = new Relief(w, h);
  const rng = Rng.from('front' + env + seed + Number(hero));
  const pile = (x: number, y: number, n: number, big: number): void => {
    for (let i = 0; i < n; i++) { const r = rng.range(18, 36) * big; rel.lump(x + rng.range(-52, 52) * big, y + rng.range(-16, 16) * big, r, r * rng.range(0.6, 1), rng.range(0, 12), r * 0.6, 0, 0.3, rng.int(1, 9999)); }
  };
  if (!hero) for (let x = 0; x < w; x += rng.range(260, 460)) pile(x, h + 2, 5, 1.05);
  else { pile(w * 0.5 - 175, h * 0.5 + 345, 7, 1.6); pile(w * 0.5 + 200, h * 0.5 + 360, 5, 1.4); }
  return rel.shade((_x, _y, _m, light) => [env === 'shoal' ? R.abyss : R.basalt, clamp(0.3 + smooth(0.4, 1, light) * 2, 0, 3)], []);
}
function paintClose(env: Env, seed: number, alive: number): PaintedScene {
  const layers: SceneLayer[] = styles(env).map((s, i) => {
    const w = PORE_W, h = Math.ceil(PORE_H * s.parallax + PORE_VIEW * (1 - s.parallax));
    const tufts: Tuft[] = [];
    return { w, h, parallax: s.parallax, depth: s.depth, pixels: paintStones(env, seed, i, w, h, 0, 0, 1, alive, tufts).pack(), vents: [], tufts };
  });
  const fr = closeFrame(env, seed, 1000, 1090, false);
  layers.push({ w: fr.w, h: fr.h, parallax: 1.36, depth: 0, pixels: fr.pack(), vents: [] });
  return { kind: 'pore', env, w: PORE_W, h: PORE_H, layers };
}
function paintCloseHero(env: Env, seed: number, centres: [number, number][], alive: number, w = 460, h = 800): PaintedScene {
  const layers: SceneLayer[] = styles(env).map((s, i) => {
    const [cx, cy] = centres[i]!;
    const tufts: Tuft[] = [];
    return { w, h, parallax: s.parallax, depth: s.depth, pixels: paintStones(env, seed, i, w, h, cx - w / 2 / HERO_ZOOM, cy - h / 2 / HERO_ZOOM, HERO_ZOOM, alive, tufts).pack(), vents: [], tufts };
  });
  const fr = closeFrame(env, seed, w + 160, h + 120, true);
  layers.push({ w: fr.w, h: fr.h, parallax: 1.36, depth: 0, pixels: fr.pack(), vents: [] });
  return { kind: 'hero', env, w, h, layers };
}

// ---------------------------------------------------------------- far views
const W = 864, H = 720;

/** Rippled sand seen in perspective, laid into a relief as real height. */
function sandFloor(rel: Relief, top: number, seed: number, scale: number): void {
  const { w, h } = rel;
  for (let y = Math.max(0, Math.floor(top - 26)); y < h; y++)
    for (let x = 0; x < w; x++) {
      const crest = top + (loopFbm(x, 3, 0.012, 1, seed + 1, 2, w) - 0.5) * 44;
      if (y < crest) continue;
      const t = (y - crest) / (h - top);
      const far = 1 / (0.16 + t);
      const bend = (loopFbm(x, y * 2.2, 0.007, 0.006, seed + 2, 2, w) - 0.5) * 3.4 + (loopFbm(x, y * 3, 0.03, 0.03, seed + 6, 2, w) - 0.5) * 0.9;
      const ph = far * 7 * scale + bend;
      const f = ph - Math.floor(ph);
      const size = 0.7 + t * 9;
      const wave = f < 0.68 ? smooth(0, 0.68, f) : 1 - smooth(0.68, 1, f);
      const i = rel.idx(x, y);
      rel.z[i] = 2 + t * 96 + wave * size * (0.7 + 0.5 * loopFbm(x, y, 0.014, 0.03, seed + 7, 2, w)) + (noise2(x * 0.5, y * 0.5, seed) - 0.5) * 0.5;
      rel.mat[i] = MAT.sand;
      rel.tone[i] = wave;
    }
}
function boulders(rel: Relief, rng: Rng, n: number, y0: number, y1: number, r0: number, r1: number): { x: number; y: number; r: number }[] {
  const out: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < n; i++) {
    const t = rng.next(), x = ((i + rng.range(0.1, 0.9)) / n) * rel.w, y = lerp(y0, y1, t), r = lerp(r0, r1, t * 0.6 + rng.next() * 0.4);
    const z = 2 + clamp((y - y0) / (rel.h - y0), 0, 1) * 96;
    const k = rng.int(2, 4);
    for (let j = 0; j < k; j++) {
      const q = r * (j ? rng.range(0.35, 0.62) : 1), dx = j ? rng.range(-1, 1) * r * 1.1 : 0;
      rel.lump(x + dx, y - q * 0.42 + (j ? rng.range(0, 4) : 0), q * rng.range(1, 1.35), q * rng.range(0.68, 0.95), z + (j ? 6 : 0), q * 0.9, MAT.rock, 0.3, rng.int(1, 1e6), rng.gauss() * 0.25);
    }
    out.push({ x, y, r });
  }
  return out;
}
/** One six-sided column between two points, seen from a little above: two or three faces, joints, a worn lid. */
function prism(rel: Relief, x0: number, y0: number, x1: number, y1: number, size: number, z: number, id: number, bow: number, slant: number, lying = false): void {
  const len = Math.hypot(x1 - x0, y1 - y0), ax = (x1 - x0) / len, ay = (y1 - y0) / len, half = size / 2, cap = size * 0.3;
  const turn = (hash2(id, 1, 5) - 0.5) * 0.5, a = -0.45 + turn, b = 0.45 + turn, drum = size * (1.1 + hash2(id, 3, 5) * 1.5), phase = hash2(id, 2, 5) * 40;
  const pad = half + cap + Math.abs(bow) + Math.abs(slant) * half + 2;
  for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - pad)); y <= Math.min(rel.h - 1, Math.max(y0, y1) + pad); y++)
    for (let x = Math.floor(Math.min(x0, x1) - pad); x <= Math.max(x0, x1) + pad; x++) {
      const dx = x + 0.5 - x0, dy = y + 0.5 - y0;
      const s = dx * ax + dy * ay; // from the foot towards the lid
      if (s < -4) continue;
      const u = (dx * -ay + dy * ax - Math.sin(clamp(s / len, 0, 1) * Math.PI) * bow) / half;
      if (Math.abs(u) > 1) continue;
      const edge = u < a ? (u + 1) / (a + 1) : u > b ? (1 - u) / (1 - b) : 1;
      const end = len + slant * u * half, lid = end + cap * Math.sqrt(Math.max(0, 1 - u * u)) * 0.95, lip = end - cap * 0.5 * edge;
      if (s > lid) continue;
      const chipped = hash2(id, 7, 5) > 0.55 && s > lip - size * 0.5 && u * (hash2(id, 8, 5) > 0.5 ? 1 : -1) > 0.25 + noise2(x * 0.3, y * 0.3, id) * 0.5;
      if (chipped) continue;
      const joint = Math.floor((s + phase) / drum), crack = (s + phase + Math.abs(u) * 1.6) % drum < 1.1;
      const q = z + half * 0.85 * edge + (crack ? -2 : 0) + (hash2(joint, id, 6) - 0.5) * 1.6 + (s > lip ? (lid - s) * 0.95 - 6 : 0);
      const i = rel.idx(x, y);
      if (q < rel.z[i]!) continue;
      rel.z[i] = q; rel.mat[i] = MAT.crust; rel.glowCut[i] = 0;
      rel.tone[i] = (hash2(id, 4, 5) - 0.5) * 0.9 + (hash2(joint, id, 9) - 0.5) * 0.35 + (s > lip ? 1.1 : 0) - (lying ? 0 : smooth(0.35, 0, s / len) * 0.5);
    }
}
/** Basalt that cooled into columns. They lean together like a fan, bow, break at every height, and some have fallen. */
function columns(rel: Relief, rng: Rng, x0: number, base: number, width: number, height: number, size: number, z0: number): void {
  const fan = rng.range(0.1, 0.3), lean = rng.range(-0.12, 0.12), peak = rng.range(-0.45, 0.45), gap = rng.range(-0.7, 0.7);
  for (let row = 0; row < 3; row++) {
    let x = -width / 2 + row * size * rng.range(0.3, 0.7);
    while (x < width / 2) {
      const w = size * rng.range(0.62, 1.34), q = x / (width / 2), d = Math.min(1, Math.abs(q - peak) / (q > peak ? 1 - peak : 1 + peak));
      let step = (1 - Math.pow(d, 1.5)) * (1 - row * 0.3) * rng.range(0.72, 1.06);
      if (Math.abs(q - gap) < 0.13) step *= rng.range(0.25, 0.55); // a gap where the sea broke through
      step = Math.max(0.05, step);
      const foot = base + row * size * 0.42 + rng.range(-3, 6), tall = height * step;
      prism(rel, x0 + x, foot, x0 + x + tall * (lean + q * fan), foot - tall, w, z0 + row * size * 0.75 + rng.range(0, 4), rng.int(1, 9999), rng.gauss() * tall * 0.018 - q * tall * 0.035, rng.gauss() * 0.4);
      x += w * rng.range(0.84, 1.0);
    }
  }
  // what fell lies where it fell, half in the sand
  for (let k = 0, n = Math.round(width / 75); k < n; k++) {
    const s = rng.chance(0.5) ? 1 : -1, x = x0 + s * width * rng.range(0.3, 0.72), y = base + rng.range(8, 24), l = size * rng.range(1.6, 3.6), up = rng.range(-0.3, 0.16);
    prism(rel, x, y, x + s * l, y + up * l, size * rng.range(0.7, 0.95), z0 + 26 + k * 2, rng.int(1, 9999), 0, rng.gauss() * 0.4, true);
  }
  for (let k = 0; k < 6; k++) {
    const r = size * rng.range(0.18, 0.4), x = x0 + rng.range(-0.75, 0.75) * width, y = base + rng.range(4, 28);
    rel.lump(x, y - r * 0.3, r * 1.15, r * 0.85, z0 + 20, r * 0.7, MAT.rock, 0.2, rng.int(1, 9999), rng.range(-0.2, 0.4));
  }
}
function paintShoal(seed: number, alive: number): PaintedScene {
  const rng = Rng.from('shoal' + seed);
  const layers: SceneLayer[] = [];
  {
    const w = 512, h = 520, rel = new Relief(w, h);
    sandFloor(rel, h - 158, seed + 11, 0.5);
    columns(rel, rng, rng.range(60, 200), h - 128, 120, rng.range(120, 210), 13, 6); columns(rel, rng, rng.range(290, 420), h - 134, 90, rng.range(40, 110), 12, 6);
    layers.push({ w, h, parallax: 0.35, depth: 0.8, pixels: rel.shade((x, y, m, l, u, c, t) => (m === MAT.sand ? [R.lagoon, 4.05 + l * 0.8 + t * 0.25] : farPaint(R.abyss, 3.1, 0.9, seed)(x, y, m, l, u, c)), []).pack(), vents: [] });
  }
  {
    const w = 640, h = 600, rel = new Relief(w, h);
    sandFloor(rel, h - 176, seed + 21, 0.8);
    columns(rel, rng, rng.range(60, 560), h - 128, 170, rng.range(150, 260), 19, 12); columns(rel, rng, rng.range(60, 560), h - 120, 110, rng.range(40, 90), 17, 14); boulders(rel, rng, 4, h - 150, h - 100, 10, 24);
    const far = farPaint(R.abyss, 2.5, 1.7, seed + 3);
    layers.push({ w, h, parallax: 0.62, depth: 0.45, pixels: rel.shade((x, y, m, l, u, c, t) => {
      if (m !== MAT.sand) { const q = far(x, y, m, l, u, c); return u > 0.45 && alive > 0.3 && loopFbm(x, y, 0.06, 0.09, seed + 5, 2, w) > 0.72 - alive * 0.2 ? [R.mint, q[1] + 0.4] : q; }
      return [BAYER4[(y & 3) * 4 + (x & 3)]! < 0.45 ? R.lagoon : R.haze, 3.5 + l * 1.3 + t * 0.4];
    }, []).pack(), vents: [] });
  }
  {
    const rel = new Relief(W, H);
    sandFloor(rel, H - 212, seed + 31, 1);
    const big = boulders(rel, rng, 7, H - 190, H - 50, 9, 34);
    const wall = rng.range(0, W); // one tall stand of basalt gives the place a landmark
    columns(rel, rng, wall, H - 130, 210, rng.range(250, 350), 27, 34);
    columns(rel, rng, wall + rng.range(300, 520), H - 112, 150, rng.range(60, 130), 24, 40);
    // pebbles gather in front of the big stones
    for (let i = 0; i < 150; i++) { const q = big[i % big.length]!, x = q.x + rng.gauss() * q.r * 1.7, y = clamp(q.y + rng.range(-2, 26), H - 200, H - 8), r = rng.range(1.6, 6.5); rel.lump(x, y, r * 1.2, r * 0.8, 2 + ((y - H + 212) / 212) * 96 + 4, r * 0.8, MAT.rock, 0.12, rng.int(1, 1e6), rng.range(-0.3, 0.7)); }
    const warmSand = (x: number, y: number): boolean => loopFbm(x, y, 0.008, 0.02, seed + 8, 2, W) + (BAYER4[(y & 3) * 4 + (x & 3)]! - 0.5) * 0.09 > 0.47;
    const b = rel.shade((x, y, m, l, u, c, t) => {
      const by = BAYER4[(y & 3) * 4 + (x & 3)]!;
      if (m === MAT.sand) {
        let ramp: number = warmSand(x, y) ? R.ochre : R.haze;
        let s = (ramp === R.ochre ? 3.9 : 3.3) + l * 1.7 + t * 0.5 + (noise2(x * 0.9, y * 0.9, seed) > 0.8 ? 0.8 : 0) - (noise2(x * 0.7 + 9, y * 0.7, seed) > 0.86 ? 1 : 0);
        if (l < 0.3 && by < 0.5) { ramp = R.violet; s = Math.min(s, 3); } // cool shade in the troughs
        if (c > 0) s -= 0.5;
        // wrinkled films of living slime over quiet sand
        const mat = loopFbm(x, y * 2, 0.02, 0.022, seed + 9, 3, W);
        if (alive > 0 && mat > 0.84 - alive * 0.19) { const edge = mat < 0.852 - alive * 0.19; ramp = R.mint; s = edge ? 5.2 : 2.2 + l * 2 + (Math.sin(x * 0.35 + Math.sin(y * 0.5 + x * 0.05) * 3) > 0.5 ? 0.9 : 0); }
        return [ramp, s];
      }
      let ramp: number = R.basalt, s = 2.3 + l * 3 + t + stoneGrain(x, y, seed) * (m === MAT.crust ? 0.45 : 0.9);
      if (l > 0.5 && (l - 0.5) * 2.6 > by) ramp = R.stone;
      const grow = loopFbm(x, y, 0.05, 0.085, seed + 31, 3, W) * 0.72 + clamp(u, 0, 0.75) * 0.55;
      const bar = 0.8 + (1 - alive) * 0.6;
      if (grow > bar && c < 0.4) { ramp = noise2((x / W) * 9, y * 0.01, seed + 77) > 0.45 ? R.mint : R.coral; s = 2 + l * 3 + (noise2(x * 0.75, y * 0.75, seed) > 0.64 ? 0.9 : 0); if (grow < bar + 0.03) s = Math.min(s, 1.7); }
      if (c > 0) s = Math.min(s, Math.round(lerp(2.4, 0.8, c)));
      return [ramp, s];
    }, []);
    layers.push({ w: W, h: H, parallax: 1, depth: 0.08, pixels: b.pack(), vents: [], tufts: plant(b, rng, Math.round(alive * 150), { [R.mint]: 0, [R.coral]: 1 }, 11, (y) => (y < H - 215 ? 0.8 : lerp(0.2, 3, smooth(H - 215, H - 20, y)))) });
  }
  layers.push(front(seed, R.basalt));
  return { kind: 'field', env: 'shoal', w: W, h: H, layers };
}
function front(seed: number, ramp: number): SceneLayer {
  const w = 1180, h = 700, rel = new Relief(w, h), rng = Rng.from('lens' + seed);
  for (let x = 0; x < w; x += rng.range(190, 380)) {
    const big = rng.chance(0.4);
    for (let i = 0, n = rng.int(2, 5); i < n; i++) { const s = rng.range(24, 50) * (big ? 1.3 : 0.8); rel.lump(x + rng.range(-60, 60), h + 8 - rng.range(0, big ? 28 : 8), s, s * rng.range(0.5, 0.9), rng.range(0, 16), s * 0.6, 0, 0.45, rng.int(1, 9999)); }
  }
  return { w, h, parallax: 1.38, depth: 0, pixels: rel.shade((x, y, _m, l) => [ramp, clamp(0.35 + smooth(0.45, 1, l) * 2.3 + stoneGrain(x, y, seed) * 0.3, 0, 4)], []).pack(), vents: [] };
}

/** Pillow lava: bulging tubes with glassy, cracked skins. */
function pillows(rel: Relief, rng: Rng, x0: number, base: number, width: number, height: number, size: number): void {
  const n = Math.round(((width * height) / (size * size)) * 0.62);
  const at = Array.from({ length: n }, () => { const t = Math.pow(rng.next(), 1.15); return { t, x: rng.range(-1, 1) * (width / 2) * Math.pow(1 - t, 0.62) }; }).sort((a, b) => b.t - a.t);
  for (const { t, x } of at) {
    const s = size * rng.range(0.5, 1.45) * (1 - t * 0.3), q = x / (width / 2);
    const z = 30 + (1 - t) * 34 - Math.abs(q) * 12 + rng.range(0, 8), id = rng.int(1, 1e6), tone = rng.range(-0.5, 0.5);
    const long = rng.chance(0.45) ? rng.int(2, 4) : 1; // some are tubes that crawled downhill
    for (let k = 0; k < long; k++) rel.lump(x0 + x + k * s * 0.62 * Math.sign(q || 1), base - t * height + k * s * 0.5, s * (1.12 - k * 0.08), s * (0.84 - k * 0.05), z + k * 2.5, s * 0.95, MAT.rock, 0.16, id + k, tone);
  }
}
function paintDeep(seed: number, alive: number): PaintedScene {
  const rng = Rng.from('deep' + seed);
  const layers: SceneLayer[] = [];
  const glows: PaintedScene['layers'][number]['vents'] = [];
  const sizes: [number, number, number, number, number][] = [[512, 520, 0.35, 0.8, 9], [640, 600, 0.62, 0.45, 15]];
  sizes.forEach(([w, h, parallax, depth, size], i) => {
    const rel = new Relief(w, h);
    // an old fault: a cliff of stacked lava that loses itself in the dark above
    const cliff = rng.range(0.1, 0.9) * w, tall = i ? 330 : 400;
    for (let step = 0, y = h - 84; step < 9; step++) { const k = step / 9; pillows(rel, rng, cliff + rng.range(-16, 16) * (1 + k), y, (i ? 210 : 180) * (1 - k * 0.72), 64, size * 1.05); y -= tall / 9; }
    for (let x = rng.range(20, 110); x < w - 20; x += rng.range(120, 240)) pillows(rel, rng, x, h - 84, rng.range(70, 190), rng.range(30, i ? 150 : 190), size);
    floorLumps(rel, rng, h - 96, h, 22, 32, 0, MAT.floor);
    const mud = (x: number, y: number, u: number): boolean => u > 0.3 && loopFbm(x, y, 0.05, 0.07, seed + 3, 2, w) > 0.42;
    layers.push({ w, h, parallax, depth, pixels: rel.shade((x, y, _m, l, u, c) => [R.abyss, c > 0.3 ? 0.6 : (i ? 1.35 : 1.25) + clamp(l, -0.2, 1) * (i ? 1.75 : 0.95) + (mud(x, y, u) ? 0.55 : 0)], []).pack(), vents: [] });
  });
  {
    const rel = new Relief(W, H);
    const n = 3;
    for (let i = 0; i < n; i++) pillows(rel, rng, ((i + rng.range(0.25, 0.75)) / n) * W, H - 96 + rng.range(-8, 20), i === 0 ? rng.range(280, 340) : rng.range(170, 260), i === 0 ? rng.range(240, 320) : rng.range(60, 150), rng.range(19, 25));
    sandFloor(rel, H - 150, seed + 51, 0.42);
    for (let i = 0; i < 9; i++) pillows(rel, rng, rng.range(0, W), H - rng.range(14, 90), rng.range(34, 90), rng.range(8, 26), rng.range(12, 22));
    for (let i = 0; i < 90; i++) { // metal stones that take a million years to grow a finger's width
      const y = H - 8 - Math.pow(rng.next(), 1.3) * 128, near = (y - H + 150) / 150, r = lerp(1.2, 5.5, near) * rng.range(0.6, 1.2), x = Math.floor(rng.next() * 7) * (W / 7) + rng.gauss() * 60;
      rel.lump(x, y, r * 1.25, r * 0.85, 8 + near * 96, r, MAT.rock, 0.15, rng.int(1, 9999), -0.4);
    }
    // a lake under the sea: brine too heavy to mix, with a shore of its own
    const lake = { x: rng.range(0, W), y: H - 84, rx: rng.range(105, 135), ry: 21 };
    const shore = (x: number, y: number): number => { let dx = x - lake.x; dx -= Math.round(dx / W) * W; return Math.hypot(dx / lake.rx, (y - lake.y) / lake.ry) + (loopFbm(x, y * 2, 0.03, 0.03, seed + 61, 2, W) - 0.5) * 0.6; };
    const mats = Array.from({ length: Math.round(alive * 9) }, (_, i) => ({ x: ((i + rng.range(0.15, 0.85)) / (alive * 9)) * W, y: H - rng.range(26, 138), r: rng.range(13, 40), ramp: i % 3 ? R.ochre : R.violet, rim: i % 3 ? R.ember : R.coral }));
    glows.push(...mats.filter((q) => q.r > 22).map((q) => ({ x: q.x, y: q.y, r: 3.5, power: 0.55 * alive, kind: 'shimmer' as const })));
    const b = rel.shade((x, y, m, l, u, c, t) => {
      const by = BAYER4[(y & 3) * 4 + (x & 3)]!;
      let ramp: number = R.basalt;
      let s = 1.5 + l * 3.4 + t * 0.4;
      if (m === MAT.rock) { // glass skin: dark, wet, with fine polygonal cracks
        const crack = Math.abs(fbm2(x * 0.16, y * 0.16, seed + 4, 2) - 0.5);
        if (crack < 0.017) s -= 1.4;
        if (crack > 0.34) s += 0.5;
        if (l > 0.8 && crack > 0.03) { ramp = R.ice; s = l > 0.88 ? 4.6 : 3; } else if (l > 0.42 && (l - 0.42) * 2.6 > by) { ramp = R.abyss; s += 0.5; }
      }
      // pale mud settles on everything that faces up
      const mud = clamp(u, 0, 0.8) + loopFbm(x, y, 0.04, 0.06, seed + 6, 3, W) * 0.6 + (m === MAT.sand ? 9 : -0.3);
      if (mud > 0.74) {
        const soft = loopFbm(x, y * 2.2, 0.014, 0.02, seed + 17, 2, W) - 0.5; // slow dunes of ooze
        ramp = m === MAT.sand && l + soft * 0.9 < 0.44 && by < 0.6 ? R.violet : R.stone;
        s = (m === MAT.sand ? 1.5 + smooth(H - 150, H, y) * 1.1 : 2.1) + l * 1.9 + soft * 1.6;
if (m === MAT.sand && noise2(x * 0.5, y * 0.5, seed + 23) > 0.9) s += 0.8; // pale grains
        if (mud < 0.77) s -= 0.9;
      }
      // in the dark, whatever lives here lives on iron and crumbs: films that spread in rings from where they began
      for (const q of mats) {
        let dx = x - q.x;
        dx -= Math.round(dx / W) * W;
        const d = Math.hypot(dx, (y - q.y) * (m === MAT.sand ? 2.3 : 1.2)) / q.r + (fbm2(x * 0.07, y * 0.1, seed + q.r, 3) - 0.5) * 1.15;
        if (d > 1.25 || c > 0.35) continue;
        // thick in the middle, and only scattered tufts where it still grows outward
        const tuft = noise2(x * 0.42, y * 0.62, seed + 41), thick = 1.25 - d;
        if (thick < 0.95 && tuft + thick * 0.75 < 0.72 + by * 0.28) continue;
        const ring = Math.abs(((d * 3.4) % 1) - 0.5);
        ramp = q.ramp;
        s = 1.3 + l * 2 + (tuft > 0.68 ? 1.5 : 0) + (ring > 0.4 ? 0.7 : 0) + clamp(0.5 - d, 0, 0.5) * 2.2;
        if (tuft > 0.84 && d < 0.9) { ramp = q.rim; s = 4.3 + l; }
      }
      if (c > 0) s = m === MAT.sand ? s - 0.4 : Math.min(s, 1.2);
      const k = shore(x, y);
      if (m === MAT.sand && k < 1.34) { // salt crust, then a ring of whatever likes the edge
        if (k < 1.06) { ramp = R.ice; s = 4.4 + l * 1.2; }
        else if (k < 1.2 && alive > 0) { ramp = R.ochre; s = 2.6 + l * 2 + (noise2(x * 0.5, y * 0.8, seed + 62) > 0.6 ? 1.6 : 0); }
        else if (by < (1.34 - k) * 7) { ramp = R.basalt; s = 2.2 + l; }
      }
      return [ramp, s];
    }, []);
    const pixels = b.pack();
    for (let x = 0; x < W; x++) {
      let far = 0;
      for (let y = Math.floor(lake.y - lake.ry * 1.4); y < lake.y + lake.ry * 1.4; y++) {
        const i = y * W + x;
        if (rel.mat[i] !== MAT.sand || shore(x, y) > 1) { far = 0; continue; }
        pixels[i * 4 + 2] = ++far; pixels[i * 4 + 3] = 64;
        b.ramp[i] = R.abyss; // nothing is planted in it
      }
    }
    layers.push({ w: W, h: H, parallax: 1, depth: 0.08, pixels, vents: glows, tufts: plant(b, rng, Math.round(alive * 80), { [R.ochre]: 2, [R.violet]: 3 }, 9, (y) => lerp(0.6, 3, smooth(H - 150, H - 20, y)), H - 150) });
  }
  layers.push(front(seed, R.basalt));
  return { kind: 'field', env: 'deep', w: W, h: H, layers };
}

// ---------------------------------------------------------------- one door for all environments
export function paintScene(kind: 'field' | 'pore', env: Env, seed: number, alive: number): PaintedScene {
  if (kind === 'field') return env === 'vent' ? paintVentField(seed, alive) : env === 'shoal' ? paintShoal(seed, alive) : paintDeep(seed, alive);
  return env === 'vent' ? paintPore(seed, alive) : paintClose(env, seed, alive);
}
export const paintNear = (env: Env, seed: number, centres: [number, number][], alive: number): PaintedScene => (env === 'vent' ? paintHero(seed, centres, alive) : paintCloseHero(env, seed, centres, alive));
