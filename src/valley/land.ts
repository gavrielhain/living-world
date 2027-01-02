/** The river valley: what stands where. Metres; x along the river, z away from us. Nothing here is drawn. */
export interface Thing { x: number; z: number; set: 'trees' | 'low'; name: string; r: number; /** food for those who crop low plants, 0..1 */ food?: number; tall?: number; phase: number; /** struck by lightning at this moment, and burning until rain or the end */ burnt?: number }
export const WIDTH = 240, DEEP = 58, NEAR = 0.8;
export const bank = (x: number): number => 33.5 + 2.6 * Math.sin(x * 0.071 + 1) + 1.5 * Math.sin(x * 0.19 + 2) + 0.5 * Math.sin(x * 0.53);
export class Dice { s: number; constructor(seed: number) { this.s = (seed * 2654435761 + 77) >>> 0; } next(): number { let s = this.s; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s = s >>> 0; return (this.s & 0xffffff) / 16777216; } in(a: number, b: number): number { return a + (b - a) * this.next(); } pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]!; } }
const TALL: Record<string, number> = { broad0: 17, broad1: 13, broad2: 20, broad3: 15, con0: 27, con1: 22, con2: 31, palm0: 9, palm1: 6 };
export class Land {
  readonly things: Thing[] = []; readonly front: Thing[] = []; readonly far: Thing[][] = [[], [], []];
  constructor(seed: number) {
    const d = new Dice(seed), put = (set: Thing['set'], name: string, x: number, z: number, r: number, food?: number): void => { this.things.push({ x, z, set, name, r, phase: d.in(0, 6.28), ...(food ? { food } : {}), ...(set === 'trees' ? { tall: TALL[name]! } : {}) }); };
    // trees stand in groves, with open ground between them
    for (const g of [8, 30, 76, 104, 138, 171, 205, 231]) { const n = 2 + Math.floor(d.next() * 2); for (let i = 0; i < n; i++) { const x = g + d.in(-9, 9), name = d.pick(['broad0', 'broad1', 'broad2', 'broad3', 'con0', 'con1', 'palm0', 'palm1']), z = Math.min(bank(x) - 2, d.in(24, 32)), by = (r: number): boolean => this.things.some((t) => t.set === 'trees' && Math.hypot(t.x - x, t.z - z) < r); if (by(7.5) && !by(2.4)) continue; put('trees', name, x, z, 1.1); } }
    for (const t of this.things.slice()) for (let i = 0; i < 4; i++) put('low', d.pick(['fern0', 'fern1', 'fern2', 'herb0', 'herb1', 'bush0']), t.x + d.in(-3.5, 3.5), t.z + d.in(-1.6, 1.2), 0.3);
    for (let i = 0; i < 24; i++) { const x = (i + d.next()) * WIDTH / 24, z = d.in(3, 27); put('low', d.pick(['herb2', 'herb3', 'bush1', 'herb3', 'bush2']), x, z, 0.8, 1); for (let k = 0; k < 3; k++) put('low', d.pick(['herb0', 'herb1', 'fern0', 'fern1']), x + d.in(-3, 3), z + d.in(-2, 2), 0.2); }
    for (let i = 0; i < 112; i++) { const x = d.in(0, WIDTH); put('low', d.pick(['reed0', 'reed1', 'reed2', 'reed3', 'herb0']), x, bank(x) + d.in(-0.9, 0.7), 0.2); }
    for (let i = 0; i < 25; i++) { const k = Math.floor(d.next() * 4), x = d.in(0, WIDTH); const z = d.next() < 0.5 ? bank(x) + d.in(-1, 1.5) : d.in(2, 30); if (this.things.some((t) => t.r > 0.45 && Math.hypot(t.x - x, t.z - z) < t.r + 6)) continue; put('low', 'rock' + k, x, z, 0.5 + 0.35 * k); }
    put('low', 'log0', 52, 29.5, 2.2); put('low', 'log1', 93, 9, 1.6); put('low', 'log0', 184, 12, 2.2);
    for (let i = 0; i < 205; i++) this.front.push({ x: d.in(-20, WIDTH * 1.35), z: -d.in(0, 9), set: 'low', name: d.pick(['fern2', 'fern3', 'bush0', 'bush1', 'bush2', 'herb3', 'fern3']), r: 0, phase: d.in(0, 6) });
    this.front.sort((a, b) => b.z - a.z);
    for (let i = 0; i < 144; i++) { const x = d.in(0, WIDTH), z = d.in(1, 31); put('low', d.pick(['herb0', 'fern0', 'herb1', 'fern1', 'herb0', 'rock0']), x, z, 0.1); }
    const ROWS: [number, number, string[]][] = [[2.9, 300, ['broad0', 'broad1', 'broad2', 'broad3', 'con0', 'con1', 'broad2', 'palm0']], [2.1, 300, ['broad0', 'broad2', 'broad3', 'con0', 'con2', 'con1']], [1.4, 300, ['con0', 'con1', 'con2', 'broad0', 'broad2']]];
    ROWS.forEach(([gap, wide, kinds], i) => { for (let x = -60; x < wide; x += gap * d.in(0.5, 1.9) * (i ? 1 : 1.6)) { const gap = [[49, 69], [57, 79], [60, 95]][i]!; if (i < 2 && ((x > gap[0]! && x < gap[1]!) || Math.sin(x * 0.055 + 3.4 + i) + 0.4 * Math.sin(x * 0.13) > 0.95)) continue; const name = i === 2 && x > gap[0]! && x < gap[1]! ? d.pick(['broad1', 'broad3', 'palm1']) : d.pick(kinds); this.far[i]!.push({ x, z: 0, set: 'trees', name, r: 0, phase: d.in(0, 6), tall: TALL[name]! }); } });
  }
  /** What no body can pass: trunks, rocks and logs. Kept in strips of 8 metres. */
  private strips: Thing[][] = [];
  survey(): void { this.strips = Array.from({ length: Math.ceil(WIDTH / 8) + 1 }, () => []); for (const t of this.things) if (t.r > 0.45 && !t.food) for (let i = Math.max(0, Math.floor((t.x - 4) / 8)); i <= Math.min(this.strips.length - 1, Math.floor((t.x + 4) / 8)); i++) this.strips[i]!.push(t); }
  hard(x: number): Thing[] { return this.strips[Math.max(0, Math.min(this.strips.length - 1, Math.floor(x / 8)))] ?? []; }
  /** Nothing hard may lie where someone is standing. */
  clear(x: number, z: number): void { for (let i = this.things.length; i--;) { const t = this.things[i]!; if (Math.hypot(t.x - x - 1, t.z - z) < (t.r > 0.45 ? 5 : 2)) this.things.splice(i, 1); } }
  /** How much a tree keeps the evening sun off this spot, 0..1. The sun stands low, behind us all and to the right. */
  shadeAt(x: number, z: number): number { let s = 0; for (const t of this.things) if (t.tall) { const h = t.tall * 0.62 - 1.4, dx = (x - (t.x - LAY[0] * h)) / (t.tall * 0.42), dz = (z - (t.z - LAY[1] * h)) / (t.tall * 0.55); s = Math.max(s, 1 - Math.hypot(dx, dz)); } return Math.min(1, Math.max(0, s * 2.2)); }
}
/** Metres a shadow reaches per metre of height: to the left, and towards us. */
export const LAY: [number, number] = [1.5, 1.35];
