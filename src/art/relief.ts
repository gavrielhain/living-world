import { Bitmap, clamp, lerp, smooth } from './bitmap';
import { fbm2, noise2 } from '../sim/rng';

/** A light that warms nearby surfaces when a relief is shaded. */
export interface Glow { x: number; y: number; r: number; power: number; z?: number }

/**
 * A small sculpting table: rock is built from overlapping lumps in a height
 * field, then lit once, so every pile of stone reads as a single body.
 * Wraps around horizontally, so a scene can be panned forever.
 */
export class Relief {
  readonly z: Float32Array;
  readonly mat: Uint8Array;
  readonly tone: Float32Array;
  readonly glowCut: Uint8Array;
  constructor(readonly w: number, readonly h: number) {
    this.z = new Float32Array(w * h).fill(-1e6);
    this.mat = new Uint8Array(w * h);
    this.tone = new Float32Array(w * h);
    this.glowCut = new Uint8Array(w * h);
  }
  idx(x: number, y: number): number {
    return y * this.w + (((x % this.w) + this.w) % this.w);
  }
  get(x: number, y: number): number {
    return y < 0 || y >= this.h ? -1e6 : this.z[this.idx(x, y)]!;
  }
  /** One ellipsoid lump. `rough` roughens its outline and its surface. */
  lump(cx: number, cy: number, rx: number, ry: number, z0: number, depth: number, mat: number, rough: number, seed: number, tone = 0): void {
    const x0 = Math.floor(cx - rx * 1.3), x1 = Math.ceil(cx + rx * 1.3);
    const y0 = Math.max(0, Math.floor(cy - ry * 1.3)), y1 = Math.min(this.h - 1, Math.ceil(cy + ry * 1.3));
    const f = 1.7 / Math.max(3, Math.min(rx, ry));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const e = 1 - dx * dx - dy * dy + (noise2(x * f, y * f, seed) - 0.5) * rough;
        if (e <= 0) continue;
        const z = z0 + depth * Math.sqrt(e) + (noise2(x * 0.33, y * 0.33, seed + 5) - 0.5) * rough * 2.2;
        const i = this.idx(x, y);
        if (z > this.z[i]!) {
          this.z[i] = z;
          this.mat[i] = mat;
          this.tone[i] = tone;
          this.glowCut[i] = 0;
        }
      }
  }
  /** Turn the sculpture into shaded index pixels. */
  shade(paint: (x: number, y: number, mat: number, light: number, up: number, crease: number, tone: number) => [ramp: number, shade: number], glows: Glow[], out = new Bitmap(this.w, this.h)): Bitmap {
    const { w, h } = this;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const z = this.z[i]!;
        if (z < -1e5) continue;
        const c = (v: number): number => (v < -1e5 ? z - 2.5 : clamp(v, z - 4, z + 4));
        const l = c(this.get(x - 1, y)), r = c(this.get(x + 1, y));
        const u = c(this.get(x, y - 1)), d = c(this.get(x, y + 1));
        const l2 = c(this.get(x - 2, y)), r2 = c(this.get(x + 2, y));
        const u2 = c(this.get(x, y - 2)), d2 = c(this.get(x, y + 2));
        let nx = (l - r) * 0.6 + (l2 - r2) * 0.3;
        let ny = (u - d) * 0.6 + (u2 - d2) * 0.3;
        const nl = Math.sqrt(nx * nx + ny * ny + 2.25);
        nx /= nl;
        ny /= nl;
        const nz = 1.5 / nl;
        // cool key light from the surface: upper left
        const key = nx * -0.5 + ny * -0.72 + nz * 0.48;
        // crease: something clearly in front of this pixel
        let front = 0;
        for (const [ax, ay] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
          const q = this.get(x + ax, y + ay);
          if (q - z > 2.6) front = Math.max(front, Math.min(1, (q - z) / 6));
        }
        let occ = 0;
        for (let k = 3; k <= 9; k += 3) {
          occ += smooth(1, 12, this.get(x - k, y - k) - z) + smooth(1, 12, this.get(x + k, y) - z) * 0.4 + smooth(1, 12, this.get(x, y - k) - z) * 0.8;
        }
        const light = key - occ * 0.13;
        const up = clamp(-ny * 1.35 + 0.1, 0, 1) * (1 - Math.min(1, occ * 0.4));
        let warm = 0;
        for (const g of glows) {
          let dx = g.x - x;
          if (dx > w / 2) dx -= w;
          if (dx < -w / 2) dx += w;
          const dy = g.y - y;
          const q = Math.sqrt(dx * dx + dy * dy);
          if (q > g.r) continue;
          const f = 1 - q / g.r;
          const facing = (nx * dx + ny * dy) / (q + 0.01);
          warm += g.power * f * f * clamp(0.32 + facing * 0.95, 0, 1.2);
        }
        const [ramp, s] = paint(x, y, this.mat[i]!, light, up, front, this.tone[i]!);
        out.set(x, y, ramp, clamp(s, 0, 7), clamp(warm, 0, 1), up);
      }
    return out;
  }
}

/** Strata, pits and scratches that give stone its grain. */
export function stoneGrain(x: number, y: number, seed: number): number {
  const strata = Math.sin((y + fbm2(x * 0.05, y * 0.05, seed, 2) * 16) * 0.62);
  const pits = fbm2(x * 0.21, y * 0.21, seed + 9, 3);
  return (strata > 0.72 ? 0.35 : strata < -0.8 ? -0.4 : 0) + (pits > 0.66 ? 0.45 : pits < 0.33 ? -0.5 : 0);
}
export { lerp };
