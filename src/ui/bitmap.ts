import { PALETTE_RGB } from './palette';

/**
 * An index bitmap: every pixel holds a ramp id, a (possibly fractional) shade
 * 0..7, a warm-light amount and an "upward facing" amount used by caustics.
 * Fractional shades are turned into flat colour or careful dithering at the
 * very end, so light can move without ever leaving the palette.
 */
export class Bitmap {
  readonly ramp: Uint8Array;
  readonly shade: Float32Array;
  readonly warm: Float32Array;
  readonly up: Float32Array;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    const n = w * h;
    this.ramp = new Uint8Array(n);
    this.shade = new Float32Array(n);
    this.warm = new Float32Array(n);
    this.up = new Float32Array(n);
  }
  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }
  set(x: number, y: number, ramp: number, shade: number, warm = 0, up = 0): void {
    x |= 0;
    y |= 0;
    if (!this.inside(x, y)) return;
    const i = y * this.w + x;
    this.ramp[i] = ramp;
    this.shade[i] = shade;
    this.warm[i] = warm;
    this.up[i] = up;
  }
  rampAt(x: number, y: number): number {
    return this.inside(x, y) ? this.ramp[y * this.w + x]! : 0;
  }
  /** Copy another bitmap on top of this one. */
  blit(src: Bitmap, dx: number, dy: number): void {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const i = y * src.w + x;
        if (src.ramp[i]) this.set(x + dx, y + dy, src.ramp[i]!, src.shade[i]!, src.warm[i]!, src.up[i]!);
      }
  }
  /** Pack for the GPU: R ramp id, G shade*32, B warm, A up (0 = empty). */
  pack(out = new Uint8Array(this.w * this.h * 4)): Uint8Array {
    for (let i = 0; i < this.ramp.length; i++) {
      if (!this.ramp[i]) continue;
      out[i * 4] = this.ramp[i]!;
      out[i * 4 + 1] = clamp(this.shade[i]! * 32, 0, 255);
      out[i * 4 + 2] = clamp(this.warm[i]! * 255, 0, 255);
      out[i * 4 + 3] = 128 + clamp(this.up[i]! * 127, 0, 127);
    }
    return out;
  }
  /** Resolve to RGBA with the same quantiser the shader uses. */
  toRGBA(): Uint8ClampedArray<ArrayBuffer> {
    const out = new Uint8ClampedArray(this.w * this.h * 4);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const i = y * this.w + x;
        const r = this.ramp[i]!;
        if (!r) continue;
        const p = ((r - 1) * 8 + quantise(this.shade[i]!, x, y)) * 3;
        out[i * 4] = PALETTE_RGB[p]!;
        out[i * 4 + 1] = PALETTE_RGB[p + 1]!;
        out[i * 4 + 2] = PALETTE_RGB[p + 2]!;
        out[i * 4 + 3] = 255;
      }
    return out;
  }
}

export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/** Shade -> palette step. Dithers only in the middle band, so most areas stay flat and clean. */
export function quantise(shade: number, x: number, y: number): number {
  const s = clamp(shade, 0, 7);
  const base = Math.floor(s);
  const t = (s - base - 0.32) / 0.36;
  const up = t > BAYER4[(y & 3) * 4 + (x & 3)]! ? 1 : 0;
  return Math.min(7, base + up);
}

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Length of a vector. Math.hypot guards against overflow and is many times slower; painting asks millions of times. */
export const span = (x: number, y: number): number => Math.sqrt(x * x + y * y);
