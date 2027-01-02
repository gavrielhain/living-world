import { bank, NEAR, WIDTH, type Land } from './land';
export type Spot = [number, number];
export const LONG = WIDTH, DEEP = 37;
/** How dear a place is to walk on besides its ground: others who stand there, danger. */
export interface Dear { x: number; z: number; r: number; cost: number }
/** The ground as a walker knows it, one cell a metre: 0 free .. 1 closed. */
export class Ways {
  readonly rough = new Float32Array(LONG * DEEP);
  private readonly cost = new Float32Array(LONG * DEEP); private readonly from = new Int32Array(LONG * DEEP); private readonly extra = new Float32Array(LONG * DEEP);
  constructor(private readonly land: Land) { this.survey(); }
  survey(): void {
    this.land.survey();
    for (let z = 0; z < DEEP; z++) for (let x = 0; x < LONG; x++) { let r = z < NEAR || z > bank(x) - 2.2 || x < 5 || x > LONG - 6 ? 1 : 0; for (const t of this.land.hard(x)) { const d = Math.hypot(t.x - x - 0.5, t.z - z - 0.5) - t.r; if (d < 2.1) r = 1; else if (d < 4.5) r = Math.max(r, 0.9 * (1 - (d - 2.1) / 2.4)); } this.rough[z * LONG + x] = r; }
  }
  at(x: number, z: number): number { const X = Math.floor(x), Z = Math.floor(z); return X < 0 || Z < 0 || X >= LONG || Z >= DEEP ? 1 : this.rough[Z * LONG + X]!; }
  /** Nothing hard between two places. */
  clear(x0: number, z0: number, x1: number, z1: number): boolean { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0)); for (let i = 1; i < n; i++) if (this.at(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n) > 0.55) return false; return true; }
  /** The nearest open place. */
  open(x: number, z: number, far = 12): Spot { x = Math.max(6, Math.min(LONG - 7, x)); z = Math.max(NEAR + 1, Math.min(bank(x) - 3, z)); for (let r = 0; r <= far; r += 1.5) for (let a = 0; a < (r ? 10 : 1); a++) { const X = x + Math.cos(a * 0.628) * r, Z = z + Math.sin(a * 0.628) * r; if (this.at(X, Z) < 0.5) return [X, Z]; } return [x, z]; }
  /** The cheapest way, around hard things and dear places. */
  route(ax: number, az: number, to: Spot, dear: Dear[]): Spot[] | undefined {
    const N = LONG * DEEP, { cost, from, extra, rough } = this; cost.fill(1e9); from.fill(-1); extra.fill(0);
    for (const d of dear) for (let z = Math.max(0, Math.floor(d.z - d.r)); z < Math.min(DEEP, d.z + d.r); z++) for (let x = Math.max(0, Math.floor(d.x - d.r)); x < Math.min(LONG, d.x + d.r); x++) { const k = 1 - Math.hypot(x + 0.5 - d.x, z + 0.5 - d.z) / d.r; if (k > 0) extra[z * LONG + x]! += d.cost * k; }
    const cl = (v: number, m: number): number => Math.max(0, Math.min(m, Math.floor(v))), S = cl(az, DEEP - 1) * LONG + cl(ax, LONG - 1), E = cl(to[1], DEEP - 1) * LONG + cl(to[0], LONG - 1), heap: [number, number][] = [[0, S]], ex = E % LONG, ez = Math.floor(E / LONG); cost[S] = 0; void N;
    const push = (v: [number, number]): void => { heap.push(v); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; } };
    const pop = (): [number, number] => { const top = heap[0]!, l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; for (const c of [i * 2 + 1, i * 2 + 2]) if (c < heap.length && heap[c]![0] < heap[m]![0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } } return top; };
    while (heap.length) { const [, c] = pop(); if (c === E) break; const x = c % LONG, z = (c - x) / LONG; for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { const X = x + dx, Z = z + dz; if ((!dx && !dz) || X < 0 || Z < 0 || X >= LONG || Z >= DEEP) continue; const q = Z * LONG + X, r = rough[q]!; if (r >= 1 && q !== E && rough[c]! < 1) continue; const g = cost[c]! + Math.hypot(dx, dz) * (1 + r * 6 + (r >= 1 ? 40 : 0) + extra[q]!); if (g < cost[q]! - 1e-4) { cost[q] = g; from[q] = c; push([g + Math.hypot(X - ex, Z - ez), q]); } } }
    if (cost[E]! > 1e8) return undefined; const raw: Spot[] = []; for (let c = E; c !== -1 && c !== S; c = from[c]!) raw.push([(c % LONG) + 0.5, Math.floor(c / LONG) + 0.5]); raw.reverse(); raw.push(to);
    for (let k = 0; k < 6; k++) for (let i = 1; i < raw.length - 1; i++) { const p = raw[i - 1]!, n = raw[i + 1]!, x = (raw[i]![0] * 2 + p[0] + n[0]) / 4, z = (raw[i]![1] * 2 + p[1] + n[1]) / 4; if (this.at(x, z) < 1) raw[i] = [x, z]; }
    return raw;
  }
}
