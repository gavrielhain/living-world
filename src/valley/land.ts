import type { Realm } from './realms';
/** The river valley: what stands where. Metres; x along the river, z away from us. Nothing here is drawn. */
export interface Thing { x: number; z: number; set: 'trees' | 'low'; name: string; r: number; /** food for those who crop low plants, 0..1 */ food?: number; tall?: number; phase: number; /** struck by lightning at this moment, and burning until rain or the end */ burnt?: number }
export const WIDTH = 240, DEEP = 58, NEAR = 0.8;
export const bank = (x: number): number => 33.5 + 2.6 * Math.sin(x * 0.071 + 1) + 1.5 * Math.sin(x * 0.19 + 2) + 0.5 * Math.sin(x * 0.53);
export class Dice { s: number; constructor(seed: number) { this.s = (seed * 2654435761 + 77) >>> 0; } next(): number { let s = this.s; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s = s >>> 0; return (this.s & 0xffffff) / 16777216; } in(a: number, b: number): number { return a + (b - a) * this.next(); } pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]!; } }
export class Land {
  readonly things: Thing[] = []; readonly front: Thing[] = []; readonly far: Thing[][] = [[], [], []]; /** where the river begins */ readonly bank = bank;
  constructor(seed: number, readonly realm: Realm) { const d = new Dice(seed); realm.plant(this, d, (set, name, x, z, r, food) => { this.things.push({ x, z, set, name, r, phase: d.in(0, 6.28), ...(food ? { food } : {}), ...(set === 'trees' ? { tall: this.tall(name) } : {}) }); }); }
  tall(name: string): number { return this.realm.tall[name]!; }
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
