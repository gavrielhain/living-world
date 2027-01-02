import { clamp } from '../gfx/m34';
import { he, type Beast, type Kind } from './beast';
import { bank, WIDTH } from './land';
import type { Life, State } from './life';
/** What the hand from outside can do. Every act leaves a deed, so that the stories can wonder about it. */
export const FROST = 40, RAIN = 70;
const glow = (L: Life, kind: string, b: { x: number; z: number; id?: number }): void => { L.glows.push({ kind, x: b.x, z: b.z, y: 0, at: L.s.time, ...(b.id ? { id: b.id } : {}) }); };
export const heal = (L: Life, b: Beast): void => { const was = b.hp < 0.8 || b.wounds.some((w) => w.fresh > 0.3); b.hp = 1; b.wind = 1; b.tired = Math.min(b.tired, 0.3); for (const w of b.wounds) w.fresh = 0; glow(L, 'heal', b); L.deed('hand', b, undefined, was ? 'heal' : 'light'); };
export const feed = (L: Life, b: Beast): void => { b.hunger = b.thirst = 0; glow(L, 'feed', b); L.deed('hand', b, undefined, 'feed'); };
export const freeze = (L: Life, b: Beast): boolean => { const on = b.frozen <= L.s.time; b.frozen = on ? L.s.time + FROST : 0; if (on) { b.v = b.spin = 0; L.deed('hand', b, undefined, 'ice'); } glow(L, 'ice', b); return on; };
export const kill = (L: Life, b: Beast): void => { glow(L, 'kill', b); b.frozen = 0; L.die(b, 'hand'); };
export function spot(L: Life, x: number, z: number): [number, number] { return L.ways.open(clamp(x, 6, WIDTH - 6), clamp(z, 3, bank(x) - 2.5)); }
export function move(L: Life, b: Beast, x: number, z: number): void { const [X, Z] = spot(L, x, z); glow(L, 'move', { x: b.x, z: b.z }); b.x = X; b.z = Z; b.y = 0; b.v = b.spin = 0; delete b.goal; delete b.danger; b.path = []; b.fear = 0.2; b.next = L.s.time + 0.6; L.frame(b).gait.place(X, Z, b.head); glow(L, 'move', b); L.deed('hand', b, undefined, 'move'); }
export function create(L: Life, kind: Kind, x: number, z: number, young = false): Beast { const [X, Z] = spot(L, x, z), b = L.add(kind, X, Z, { age: young ? L.d.in(0.7, 1.4) : L.d.in(11, 20), head: L.d.next() < 0.5 ? 0 : Math.PI, born: L.s.evening, hunger: kind === 'rex' ? 0.45 : 0.4 }); if (young) { b.did.small = 1; const m = L.mates(b).filter((o) => !o.male && o.size > 0.8).sort((p, q) => L.far(p, b) - L.far(q, b))[0]; if (m) b.did.guardian = m.id; } glow(L, 'make', b); L.deed('hand', b, undefined, 'make'); return b; }
export function rain(L: Life): void { L.s.rain = RAIN; L.event('rain'); L.onEvent('rain', 0); }
/** A bolt: a tree burns, whoever stood there falls, and everyone near runs. */
export function lightning(L: Life, x: number, z: number): string {
  const s = L.s, tree = L.land.things.filter((t) => t.tall && Math.hypot(t.x - x, t.z - z) < 4).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0], X = tree ? tree.x : clamp(x, 2, WIDTH - 2), Z = tree ? tree.z : clamp(z, 1, 50); s.bolt = s.time; L.bolts.push({ x: X, z: Z, at: s.time, seed: Math.floor(s.time * 10) % 997 }); if (tree && s.wet < 0.4) tree.burnt = s.time; else if (tree) tree.burnt = -1; L.onEvent('thunder', X);
  let fell = ''; for (const b of L.alive) { const d = Math.hypot(b.x - X, b.z - Z); if (b.y < 1 && L.skin(X, Z, b) < (tree ? 0.2 : 1.2)) { L.die(b, 'lightning'); fell = b.name; continue; } if (d > 34 || b.y > 1) continue; if (d < 18) L.deed('sky', b, undefined, tree ? 'tree' : 'ground'); b.fear = 0.9; if (L.lead?.id === b.id || b.frozen > s.time) continue; const way = Math.sign(b.x - X) || 1, to = b.x + way * L.d.in(18, 34), p = L.ways.open(to < 8 || to > WIDTH - 8 ? b.x - way * 30 : to, L.d.in(4, 27)); L.set(b, 'roam', p[0], p[1], he(b, 'נבהל מהברק ומתרחק', 'נבהלה מהברק ומתרחקת'), { run: 0.9 }); b.next = s.time + 3; }
  return fell;
}
/** Steps back: the valley as it was just before each act. */
export class Memory { private readonly list: { s: State; what: string }[] = []; keep(L: Life, what: string): void { this.list.push({ s: L.pack(), what }); if (this.list.length > 12) this.list.shift(); } get last(): string | undefined { return this.list.at(-1)?.what; } back(): { s: State; what: string } | undefined { return this.list.pop(); } clear(): void { this.list.length = 0; } }
