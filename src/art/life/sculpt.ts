import { Bitmap, clamp, smooth, span } from '../bitmap';
import { R, type RampName } from '../palette';
import { noise2 } from '../../sim/rng';

/**
 * Bodies are modelled, not stamped: soft tubes, blobs and thin membranes are
 * laid into groups, every group is lit as one piece by the one light of the
 * world (upper left), and only then turned into pixels of the palette.
 */
export type V = [number, number];
/** What a surface is made of. `paint` may change colour and shade from its own place on the body. */
export interface Skin {
  ramp: RampName;
  base?: number; // shade in neutral light
  belly?: RampName; // colour of the underside
  from?: number; // where the underside begins, -1 top .. 1 bottom
  gloss?: number; // wet shine
  flat?: number; // 0 round .. 1 paper
  paint?: (u: number, v: number, x: number, y: number) => { ramp?: RampName; add?: number } | undefined;
  line?: number; // shade of the outline, -1 none
  glow?: number; // light of its own
}
const LX = -0.5, LY = -0.72, LZ = 0.48;

class Group {
  readonly z: Float32Array;
  readonly nx: Float32Array;
  readonly ny: Float32Array;
  readonly u: Float32Array;
  readonly v: Float32Array;
  readonly skin: Uint8Array;
  skins: Skin[] = [];
  x0 = 1e9; y0 = 1e9; x1 = -1; y1 = -1;
  constructor(n: number) {
    this.z = new Float32Array(n).fill(-1e9);
    this.nx = new Float32Array(n); this.ny = new Float32Array(n);
    this.u = new Float32Array(n); this.v = new Float32Array(n);
    this.skin = new Uint8Array(n);
  }
}
/** A point list turned into a smooth curve. */
export function curve(p: V[], n = 14): V[] {
  const out: V[] = [], m = p.length - 1;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * m, k = Math.min(m - 1, Math.floor(t)), f = t - k;
    const a = p[Math.max(0, k - 1)]!, b = p[k]!, c = p[k + 1]!, d = p[Math.min(m, k + 2)]!;
    const q = (i2: 0 | 1): number => 0.5 * (2 * b[i2] + (c[i2] - a[i2]) * f + (2 * a[i2] - 5 * b[i2] + 4 * c[i2] - d[i2]) * f * f + (3 * b[i2] - a[i2] - 3 * c[i2] + d[i2]) * f * f * f);
    out.push([q(0), q(1)]);
  }
  return out;
}
/** Values along a body, smoothly joined. */
export const along = (k: number[], s: number): number => {
  const t = clamp(s, 0, 1) * (k.length - 1), i = Math.min(k.length - 2, Math.floor(t)), f = t - i, q = f * f * (3 - 2 * f);
  return k[i]! + (k[i + 1]! - k[i]!) * q;
};

export class Sculpt {
  readonly out: Bitmap;
  private g: Group;
  /** Turn and mirror of the whole creature, applied to every point before it is drawn. */
  private c = 1; private s = 0; private flip = 1; private ox = 0; private oy = 0;
  constructor(readonly w: number, readonly h: number) {
    this.out = new Bitmap(w, h);
    this.g = new Group(w * h);
    this.ox = w / 2; this.oy = h / 2;
  }
  pose(tilt: number, flip: number, ox = this.w / 2, oy = this.h / 2): void {
    this.c = Math.cos(tilt); this.s = Math.sin(tilt); this.flip = flip; this.ox = ox; this.oy = oy;
  }
  private at(p: V): V {
    const x = p[0] * this.c - p[1] * this.s, y = p[0] * this.s + p[1] * this.c;
    return [x * this.flip + this.ox, y + this.oy];
  }
  private slot(k: Skin): number {
    let i = this.g.skins.indexOf(k);
    if (i < 0) i = this.g.skins.push(k) - 1;
    return i;
  }
  /** Nothing is drawn below this row: whoever sits on the ground is cut off by it. */
  soil = 1e9;
  private dot(x: number, y: number, z: number, nx: number, ny: number, u: number, v: number, k: number): void {
    const g = this.g, i = y * this.w + x;
    if (y > this.soil) return;
    if (z <= g.z[i]!) return;
    g.z[i] = z; g.nx[i] = nx; g.ny[i] = ny; g.u[i] = u; g.v[i] = v; g.skin[i] = k;
    if (x < g.x0) g.x0 = x; if (x > g.x1) g.x1 = x; if (y < g.y0) g.y0 = y; if (y > g.y1) g.y1 = y;
  }
  /** A soft tube along a curve. `up` tells which side of it is the back. */
  tube(path: V[], radius: number[] | ((s: number) => number), skin: Skin, lift = 0): void {
    const k = this.slot(skin), n = path.length - 1, pts = path.map((p) => this.at(p));
    const rad = typeof radius === 'function' ? radius : (s: number): number => along(radius, s);
    const flat = 1 - (skin.flat ?? 0), way = (path[n]![0] < path[0]![0] ? -1 : 1) * -this.flip;
    for (let i = 0; i < n; i++) {
      const a = pts[i]!, b = pts[i + 1]!, ra = rad(i / n), rb = rad((i + 1) / n), r = Math.max(ra, rb, 0.55);
      const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy || 1e-6, len = Math.sqrt(len2);
      const X0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r)), X1 = Math.min(this.w - 1, Math.ceil(Math.max(a[0], b[0]) + r));
      const Y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r)), Y1 = Math.min(this.h - 1, Math.ceil(Math.max(a[1], b[1]) + r));
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        const px = x + 0.5 - a[0], py = y + 0.5 - a[1];
        const t = clamp((px * dx + py * dy) / len2, 0, 1);
        const qx = px - dx * t, qy = py - dy * t, d = span(qx, qy), R0 = Math.max(0.55, ra + (rb - ra) * t);
        if (d > R0) continue;
        const e = d / R0, z = Math.sqrt(1 - e * e);
        // side of the curve: -1 back, 1 belly, whatever way it is mirrored
        const side = ((px * dy - py * dx) / len) * way;
        this.dot(x, y, lift + z * R0 * flat, (qx / R0) * flat, (qy / R0) * flat, (i + t) / n, clamp(side / R0, -1, 1), k);
      }
    }
  }
  blob(p: V, rx: number, ry: number, skin: Skin, turn = 0, lift = 0): void {
    const k = this.slot(skin), q = this.at(p), flat = 1 - (skin.flat ?? 0);
    const a = (turn + Math.atan2(this.s, this.c)) * this.flip, c = Math.cos(a), s = Math.sin(a), r = Math.max(rx, ry) + 1;
    for (let y = Math.max(0, Math.floor(q[1] - r)); y <= Math.min(this.h - 1, Math.ceil(q[1] + r)); y++)
      for (let x = Math.max(0, Math.floor(q[0] - r)); x <= Math.min(this.w - 1, Math.ceil(q[0] + r)); x++) {
        const dx = x + 0.5 - q[0], dy = y + 0.5 - q[1];
        const u = (dx * c + dy * s) / rx, v = (-dx * s + dy * c) / ry, d2 = u * u + v * v;
        if (d2 > 1) continue;
        const z = Math.sqrt(1 - d2), nx = (u / rx) * c - (v / ry) * s, ny = (u / rx) * s + (v / ry) * c, m = Math.min(rx, ry);
        this.dot(x, y, lift + z * m * flat, nx * m * flat, ny * m * flat, (u * this.flip + 1) / 2, v, k);
      }
  }
  /** A thin skin stretched between a base line and a tip line. u runs along the base, v from base to tip. */
  membrane(base: V[], tips: V[], skin: Skin, lift = 0, bulge = 0.25): void {
    const k = this.slot(skin), n = base.length - 1;
    const A = base.map((p) => this.at(p)), B = tips.map((p) => this.at(p));
    const tri = (p: V, q: V, r: V, up: number, uq: number, ur: number, vp: number, vq: number, vr: number): void => {
      const det = (q[1] - r[1]) * (p[0] - r[0]) + (r[0] - q[0]) * (p[1] - r[1]);
      if (Math.abs(det) < 1e-6) return;
      const X0 = Math.max(0, Math.floor(Math.min(p[0], q[0], r[0]))), X1 = Math.min(this.w - 1, Math.ceil(Math.max(p[0], q[0], r[0])));
      const Y0 = Math.max(0, Math.floor(Math.min(p[1], q[1], r[1]))), Y1 = Math.min(this.h - 1, Math.ceil(Math.max(p[1], q[1], r[1])));
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        const fx = x + 0.5 - r[0], fy = y + 0.5 - r[1];
        const a = ((q[1] - r[1]) * fx + (r[0] - q[0]) * fy) / det, b = ((r[1] - p[1]) * fx + (p[0] - r[0]) * fy) / det, c = 1 - a - b;
        if (a < -0.02 || b < -0.02 || c < -0.02) continue;
        const u = a * up + b * uq + c * ur, v = a * vp + b * vq + c * vr;
        this.dot(x, y, lift + v * 0.01, (u - 0.5) * bulge * this.flip, (v - 0.5) * bulge, u, v, k);
      }
    };
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      tri(A[i]!, A[i + 1]!, B[i]!, u0, u1, u0, 0, 0, 1);
      tri(A[i + 1]!, B[i + 1]!, B[i]!, u1, u1, u0, 0, 1, 1);
    }
  }
  /** Light the group as one piece and lay it over what is already there. */
  bake(o: { dim?: number; shadow?: number; soft?: number } = {}): void {
    const g = this.g, { w, h, out } = this;
    if (g.x1 < 0) return;
    const has = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && g.z[y * w + x]! > -1e8;
    // a soft shadow on whatever lies behind, so parts sit on the body instead of floating
    const sh = o.shadow ?? 0.9;
    if (sh > 0) for (let y = g.y0; y <= Math.min(h - 1, g.y1 + 2); y++) for (let x = g.x0; x <= Math.min(w - 1, g.x1 + 2); x++) {
      const i = y * w + x;
      if (!out.ramp[i] || has(x, y)) continue;
      if (has(x - 1, y - 1) || has(x, y - 1)) out.shade[i] = Math.max(0.3, out.shade[i]! - sh); else if (has(x - 1, y - 2) || has(x, y - 2)) out.shade[i] = Math.max(0.3, out.shade[i]! - sh * 0.5);
    }
    const soft = o.soft ?? 1;
    for (let y = g.y0; y <= g.y1; y++) for (let x = g.x0; x <= g.x1; x++) {
      if (!has(x, y)) continue;
      const i = y * w + x;
      // neighbours share their slopes: joints melt together
      let nx = 0, ny = 0, m = 0;
      for (let b = -soft; b <= soft; b++) for (let a = -soft; a <= soft; a++) if (has(x + a, y + b)) { const q = (y + b) * w + x + a; nx += g.nx[q]!; ny += g.ny[q]!; m++; }
      nx /= m; ny /= m;
      const nz = Math.sqrt(Math.max(0.04, 1 - nx * nx - ny * ny)), skin = g.skins[g.skin[i]!]!;
      const lit = nx * LX + ny * LY + nz * LZ, u = g.u[i]!, v = g.v[i]!;
      let ramp = skin.ramp, shade = (skin.base ?? 3.5) + (lit - 0.36) * 2.9;
      if (skin.belly && v + (((x * 5 + y * 3) % 7) - 3) * 0.022 > (skin.from ?? 0.25)) { ramp = skin.belly; shade += 0.9; }
      const p = skin.paint?.(u, v, x, y);
      if (p) { if (p.ramp) ramp = p.ramp; shade += p.add ?? 0; }
      if ((skin.gloss ?? 0) > 0 && lit > 0.93) shade += 1.5 * skin.gloss!;
      // light that comes back from below keeps the shadow side alive
      if (lit < 0.05) shade += 0.45 * (0.05 - lit) + (ny > 0.5 ? 0.25 : 0);
      const edge = !has(x - 1, y) || !has(x + 1, y) || !has(x, y - 1) || !has(x, y + 1);
      if (edge && (skin.line ?? 1) >= 0) shade = Math.min(shade - 0.9, (skin.line ?? 1) + (lit > 0.45 ? 1.7 : lit > 0.1 ? 0.8 : 0));
      if (skin.glow) shade = Math.max(shade, 3.5) + skin.glow;
      out.set(x, y, R[ramp], clamp(shade - (o.dim ?? 0), 0.2, 7), skin.glow ? 0.2 * skin.glow : 0, clamp(-ny, 0, 1) * 0.8);
    }
    g.z.fill(-1e9); g.skins = []; g.x0 = g.y0 = 1e9; g.x1 = g.y1 = -1;
  }
  /** One exact pixel in body space. */
  pixel(p: V, ramp: RampName, shade: number, warm = 0): void {
    const q = this.at(p);
    this.out.set(Math.floor(q[0]), Math.floor(q[1]), R[ramp], shade, warm, 0);
  }
  line(a: V, b: V, ramp: RampName, shade: number, warm = 0): void {
    const A = this.at(a), B = this.at(b), n = Math.max(1, Math.ceil(Math.max(Math.abs(B[0] - A[0]), Math.abs(B[1] - A[1]))));
    for (let i = 0; i <= n; i++) this.out.set(Math.floor(A[0] + ((B[0] - A[0]) * i) / n), Math.floor(A[1] + ((B[1] - A[1]) * i) / n), R[ramp], shade, warm, 0);
  }
  /** An eye with a life in it. `look` turns the pupil, `lid` closes it (0 open, 1 shut). */
  eye(p: V, r: number, iris: RampName, look: V = [0.3, 0], lid = 0, lidRamp: RampName = iris): void {
    const q = this.at(p), cx = Math.floor(q[0]), cy = Math.floor(q[1]), o = this.out;
    if (r < 1.3) { o.set(cx, cy, R.abyss, lid > 0.5 ? 2 : 0); if (lid <= 0.5 && r > 0.8) { o.set(cx + 1, cy, R.abyss, 0); o.set(cx, cy - 1, R.ice, 7); } return; }
    const R0 = Math.round(r * 2) / 2, lx = look[0] * this.flip * R0 * 0.4, ly = look[1] * R0 * 0.4;
    for (let y = -Math.ceil(R0 + 1); y <= Math.ceil(R0 + 1); y++) for (let x = -Math.ceil(R0 + 1); x <= Math.ceil(R0 + 1); x++) {
      const d = span(x, y);
      if (d > R0 + 0.75) continue;
      if (d > R0 - 0.1) { o.set(cx + x, cy + y, R[lidRamp], y < 0 ? 1.2 : 2); continue; }
      if (y < -R0 + lid * 2 * R0) { o.set(cx + x, cy + y, R[lidRamp], 3.4 - y * 0.2); continue; }
      const e = span(x - lx, y - ly);
      if (e < R0 * 0.5) o.set(cx + x, cy + y, R.abyss, 0); else if (e < R0 * 0.86) o.set(cx + x, cy + y, R[iris], 4.4 + (y / R0) * 1.1); else o.set(cx + x, cy + y, R.ice, 6.2 - (y / R0) * 0.5);
    }
    if (lid < 0.5) { o.set(cx - Math.max(1, Math.round(R0 * 0.35)), cy - Math.max(1, Math.round(R0 * 0.4)), R.ice, 7); if (R0 >= 3) o.set(cx - Math.round(R0 * 0.35) + 1, cy - Math.round(R0 * 0.4), R.ice, 7); }
  }
}
/** Repeating things along a body, slightly irregular so that no stripe is a ruler. */
export const wavy = (u: number, v: number, seed: number, k = 6): number => noise2(u * k, v * 1.7 + 5, seed) - 0.5;
export { clamp, smooth, span };
