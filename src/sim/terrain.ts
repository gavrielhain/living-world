import { Rng, fbm3, noise3 } from './rng';
import { latOf, lonOf, toDir } from './grid';

export const MAP_W = 1024;
export const MAP_H = 512;

export interface Spot { lat: number; lon: number; power: number }
export interface Terrain {
  height: Int16Array; // metres, equirectangular, row 0 = north pole
  volcanoes: Spot[];
  vents: Spot[]; // shallow warm vents where life may begin
  landShare: number;
}

/** Height at a direction, bilinear. */
export function heightAt(t: Terrain, lat: number, lon: number): number {
  const u = ((lon / (Math.PI * 2) + 0.5) * MAP_W - 0.5 + MAP_W) % MAP_W;
  const v = Math.max(0, Math.min(MAP_H - 1.001, (0.5 - lat / Math.PI) * MAP_H - 0.5));
  const x = Math.floor(u), y = Math.floor(v), fx = u - x, fy = v - y;
  const h = (i: number, j: number): number => t.height[Math.min(MAP_H - 1, j) * MAP_W + (i % MAP_W)]!;
  return (h(x, y) * (1 - fx) + h(x + 1, y) * fx) * (1 - fy) + (h(x, y + 1) * (1 - fx) + h(x + 1, y + 1) * fx) * fy;
}

/** Build a planet surface from drifting plates. Same seed, same planet. */
export function buildTerrain(seed: string, progress: (p: number) => void = () => {}): Terrain {
  const rng = Rng.from('terrain:' + seed);
  const ns = rng.int(1, 1e6);
  const nPlates = rng.int(9, 17);
  const landTarget = rng.range(0.13, 0.36);
  const plates = Array.from({ length: nPlates }, () => {
    const z = rng.range(-1, 1), a = rng.range(0, Math.PI * 2), r = Math.sqrt(1 - z * z);
    const axis = [rng.gauss(), rng.gauss(), rng.gauss()];
    const l = Math.hypot(...axis) || 1;
    return { p: [r * Math.cos(a), z, r * Math.sin(a)], w: axis.map((q) => (q / l) * rng.range(0.4, 1)), land: rng.chance(0.42) ? rng.range(0.25, 0.75) : rng.range(-0.65, -0.3), bias: rng.range(-0.1, 0.12) };
  });
  const raw = new Float32Array(MAP_W * MAP_H);
  const ridge = new Float32Array(MAP_W * MAP_H);
  const arc = new Float32Array(MAP_W * MAP_H);
  for (let j = 0; j < MAP_H; j++) {
    const lat = (0.5 - (j + 0.5) / MAP_H) * Math.PI;
    if ((j & 31) === 0) progress(j / MAP_H);
    for (let i = 0; i < MAP_W; i++) {
      const lon = ((i + 0.5) / MAP_W - 0.5) * Math.PI * 2;
      const [x, y, z] = toDir(lat, lon);
      // ragged plate edges
      const wx = x + (fbm3(x * 2.6, y * 2.6, z * 2.6, ns, 4) - 0.5) * 0.62;
      const wy = y + (fbm3(x * 2.6 + 9, y * 2.6, z * 2.6, ns + 1, 4) - 0.5) * 0.62;
      const wz = z + (fbm3(x * 2.6, y * 2.6 + 9, z * 2.6, ns + 2, 4) - 0.5) * 0.62;
      let d1 = 9, d2 = 9, a = 0, b = 0;
      for (let k = 0; k < nPlates; k++) {
        const p = plates[k]!;
        const d = Math.hypot(wx - p.p[0]!, wy - p.p[1]!, wz - p.p[2]!) + p.bias;
        if (d < d1) { d2 = d1; b = a; d1 = d; a = k; } else if (d < d2) { d2 = d; b = k; }
      }
      const A = plates[a]!, B = plates[b]!;
      const edge = Math.max(0, 1 - (d2 - d1) / 0.2);
      // relative drift across the boundary: positive = collision
      const rel = [A.w[0]! - B.w[0]!, A.w[1]! - B.w[1]!, A.w[2]! - B.w[2]!];
      const vel = [rel[1]! * z - rel[2]! * y, rel[2]! * x - rel[0]! * z, rel[0]! * y - rel[1]! * x];
      const nrm = [B.p[0]! - A.p[0]!, B.p[1]! - A.p[1]!, B.p[2]! - A.p[2]!];
      const push = (vel[0]! * nrm[0]! + vel[1]! * nrm[1]! + vel[2]! * nrm[2]!) / (Math.hypot(...nrm) || 1);
      const k = j * MAP_W + i;
      const soft = Math.min(1, (d2 - d1) / 0.24);
      let e = A.land * (0.5 + 0.5 * soft) + B.land * (0.5 - 0.5 * soft);
      e += (fbm3(x * 2.1, y * 2.1, z * 2.1, ns + 7, 5) - 0.5) * 1.25;
      const crest = 1 - Math.abs(noise3(x * 7, y * 7, z * 7, ns + 11) - 0.5) * 2;
      if (push > 0.05) {
        const m = Math.pow(edge, 1.6) * Math.min(1, push * 1.4);
        e += m * (0.35 + 0.75 * crest) * (A.land > 0 || B.land > 0 ? 0.85 : 0.6);
        arc[k] = m;
      } else if (push < -0.05) {
        const m = Math.pow(edge, 2.2) * Math.min(1, -push * 1.5);
        e += m * (A.land < 0 ? 0.42 : -0.32);
        ridge[k] = m;
      }
      e += (fbm3(x * 9, y * 9, z * 9, ns + 20, 4) - 0.5) * 0.3;
      raw[k] = e;
    }
  }
  // sea level: the height below which the chosen share of the area lies
  const sample: { e: number; w: number }[] = [];
  for (let j = 0; j < MAP_H; j += 4) for (let i = 0; i < MAP_W; i += 4) sample.push({ e: raw[j * MAP_W + i]!, w: Math.cos((0.5 - (j + 0.5) / MAP_H) * Math.PI) });
  sample.sort((p, q) => q.e - p.e);
  const total = sample.reduce((s, q) => s + q.w, 0);
  let acc = 0, sea = 0;
  for (const s of sample) { acc += s.w; if (acc / total >= landTarget) { sea = s.e; break; } }
  const top = sample[0]!.e - sea, low = sea - sample[sample.length - 1]!.e;
  const height = new Int16Array(MAP_W * MAP_H);
  for (let k = 0; k < raw.length; k++) {
    const e = raw[k]! - sea;
    height[k] = Math.round(e >= 0 ? Math.pow(Math.min(1, e / top), 1.45) * 6200 + 8 : -Math.pow(Math.min(1, -e / low), 1.15) * 6400 - 6);
  }
  // hot places
  const at = (i: number, j: number): number => j * MAP_W + i;
  const pickSpots = (score: (k: number) => number, count: number, gap: number): Spot[] => {
    const cand: { i: number; j: number; s: number }[] = [];
    for (let n = 0; n < 26000; n++) {
      const y = rng.range(-0.97, 0.97);
      const j = Math.min(MAP_H - 1, Math.floor((0.5 - Math.asin(y) / Math.PI) * MAP_H)), i = rng.int(0, MAP_W - 1);
      const s = score(at(i, j));
      if (s > 0) cand.push({ i, j, s: s * rng.range(0.6, 1) });
    }
    cand.sort((p, q) => q.s - p.s);
    const out: (Spot & { d: number[] })[] = [];
    for (const c of cand) {
      const lat = (0.5 - (c.j + 0.5) / MAP_H) * Math.PI, lon = ((c.i + 0.5) / MAP_W - 0.5) * Math.PI * 2;
      const d = toDir(lat, lon);
      if (out.some((o) => o.d[0]! * d[0] + o.d[1]! * d[1] + o.d[2]! * d[2] > Math.cos(gap))) continue;
      out.push({ lat, lon, power: Math.min(1, 0.45 + c.s * 0.55), d });
      if (out.length >= count) break;
    }
    return out.map(({ lat, lon, power }) => ({ lat, lon, power }));
  };
  const volcanoes = pickSpots((k) => (height[k]! > 60 ? arc[k]! + 0.05 : 0), rng.int(16, 30), 0.12);
  for (const v of volcanoes) stampCone(height, v);
  // vents need water above them but still a little light: 30-600 m, warm crust below
  const vents = pickSpots((k) => {
    const h = height[k]!;
    const lat = (0.5 - (Math.floor(k / MAP_W) + 0.5) / MAP_H) * Math.PI;
    if (Math.abs(lat) > 0.85) return 0;
    return h > -25 || h < -900 ? 0 : (0.12 + ridge[k]! * 1.2 + arc[k]! * 0.5) * (h > -450 ? 1 : 0.6);
  }, 26, 0.17);
  progress(1);
  return { height, volcanoes, vents, landShare: landTarget };
}

function stampCone(height: Int16Array, v: Spot): void {
  const ci = (v.lon / (Math.PI * 2) + 0.5) * MAP_W, cj = (0.5 - v.lat / Math.PI) * MAP_H;
  const sx = 1 / Math.max(0.2, Math.cos(v.lat));
  for (let dj = -4; dj <= 4; dj++)
    for (let di = -Math.ceil(4 * sx); di <= 4 * sx; di++) {
      const j = Math.floor(cj) + dj, i = (((Math.floor(ci) + di) % MAP_W) + MAP_W) % MAP_W;
      if (j < 0 || j >= MAP_H) continue;
      const q = Math.hypot(di / sx, dj) / 3.6;
      if (q >= 1) continue;
      const k = j * MAP_W + i;
      const rise = (1 - q) * (1500 + 1900 * v.power) * (q < 0.12 ? 0.8 : 1);
      height[k] = Math.min(7800, Math.max(height[k]!, height[k]! * 0.6 + rise));
    }
}
export { latOf, lonOf };
