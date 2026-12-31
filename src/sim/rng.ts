/** Seeded random generator (sfc32). State is plain numbers so it can be saved. */
export class Rng {
  constructor(public s: [number, number, number, number]) {}
  static from(seed: string | number): Rng {
    let h = 1779033703 ^ String(seed).length;
    for (const ch of String(seed)) {
      h = Math.imul(h ^ ch.codePointAt(0)!, 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    const next = (): number => {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return (h ^= h >>> 16) >>> 0;
    };
    const r = new Rng([next(), next(), next(), next()]);
    for (let i = 0; i < 12; i++) r.next();
    return r;
  }
  next(): number {
    const s = this.s;
    const t = (((s[0] + s[1]) | 0) + s[3]) | 0;
    s[3] = (s[3] + 1) | 0;
    s[0] = s[1] ^ (s[1] >>> 9);
    s[1] = (s[2] + (s[2] << 3)) | 0;
    s[2] = (s[2] << 21) | (s[2] >>> 11);
    s[2] = (s[2] + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
  int(a: number, b: number): number {
    return a + Math.floor(this.next() * (b - a + 1));
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)]!;
  }
  /** Roughly normal, mean 0, deviation about 1. */
  gauss(): number {
    return (this.next() + this.next() + this.next() + this.next() + this.next() + this.next() - 3) * 1.41;
  }
}

/** Stateless hashes for spatial noise. */
export function hash2(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function hash3(x: number, y: number, z: number, seed: number): number {
  return hash2(x + Math.imul(z | 0, 1619), y ^ Math.imul(z | 0, 31337), seed);
}
const fade = (t: number): number => t * t * (3 - 2 * t);
export function noise2(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = fade(x - xi);
  const v = fade(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Noise that repeats every `period` lattice cells along x. */
export function noise2p(x: number, y: number, seed: number, period: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = fade(x - xi);
  const v = fade(y - yi);
  const x0 = ((xi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const a = hash2(x0, yi, seed);
  const b = hash2(x1, yi, seed);
  const c = hash2(x0, yi + 1, seed);
  const d = hash2(x1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function noise3(x: number, y: number, z: number, seed: number): number {
  const zi = Math.floor(z);
  const w = fade(z - zi);
  const a = noise2(x + zi * 17.13, y - zi * 9.71, seed + zi * 131);
  const b = noise2(x + (zi + 1) * 17.13, y - (zi + 1) * 9.71, seed + (zi + 1) * 131);
  return a + (b - a) * w;
}
export function fbm2(x: number, y: number, seed: number, oct: number): number {
  let s = 0;
  let a = 0.5;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x, y, seed + i * 57);
    n += a;
    x = x * 2.03 + 11.7;
    y = y * 2.03 - 5.3;
    a *= 0.5;
  }
  return s / n;
}
export function fbm3(x: number, y: number, z: number, seed: number, oct: number): number {
  let s = 0;
  let a = 0.5;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise3(x, y, z, seed + i * 57);
    n += a;
    x = x * 2.03 + 3.1;
    y = y * 2.03 - 1.7;
    z = z * 2.03 + 7.9;
    a *= 0.5;
  }
  return s / n;
}
