import { Frame } from '../beast/body';
import { KINDS } from '../beast/kinds';
import { soaring } from '../beast/quetz';
import type { Act } from '../beast/species';
import { clamp } from '../gfx/m34';
import { he, NATURE, small, type Beast, type Goal, type Kind, type What, type Wound } from './beast';
import { bank, Dice, Land, NEAR, WIDTH } from './land';
import { think } from './minds';
import { nameFor } from './names';
import { Ways, type Dear, type Spot } from './way';
const TAU = Math.PI * 2;
export const turnTo = (a: number, b: number): number => { const d = (b - a) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
/** Something that happened and can be told later. */
export interface Deed { n: number; evening: number; at: number; what: string; who: number; to?: number; x: number; note?: string | number; /** 1: who was small, 2: the other was small, 3: both */ f?: number }
/** Who a beast was, kept after it is gone. */
export interface Past { id: number; kind: Kind; name: string; male: boolean; mother?: number; father?: number; born: number }
export interface State { v: 1; land: number; dice: number; time: number; evening: number; dusk: number; ids: number; rain: number; wet: number; beasts: Beast[]; people: Past[]; deeds: Deed[]; plants: [number, number, number][]; cleared: [number, number][]; counts: number; /** the last lightning */ bolt?: number; /** months since the first evening */ months: number; /** whose life is being written */ hero?: number }
export const EVENING = 600; // seconds of one evening
export interface Lead { id: number; x: number; z: number; run: boolean; fly?: boolean }
export class Life {
  s: State; land: Land; ways: Ways; readonly d: Dice; readonly frames = new Map<number, Frame>(); lead: Lead | undefined;
  /** marks that only the eye needs */ steps: { x: number; z: number; at: number; w: number }[] = []; puffs: { x: number; z: number; at: number; big: number }[] = []; blood: { x: number; z: number; at: number; r: number }[] = []; bolts: { x: number; z: number; at: number; seed: number }[] = []; glows: { kind: string; id?: number; x: number; z: number; y: number; at: number }[] = []; /** sounds and shakes for whoever shows this */ onEvent: (what: string, x: number) => void = () => {};
  private thought = 0; private readonly pace = new Map<number, { g: Goal; x: number; z: number; h: number; at: number }>();
  constructor(s: State) { this.s = s; this.d = new Dice(1); this.d.s = s.dice; this.land = new Land(s.land); for (const [x, z] of s.cleared) this.land.clear(x, z); this.ways = new Ways(this.land); for (const [i, food, burnt] of s.plants) { const t = this.land.things[i]; if (!t) continue; if (food >= 0) t.food = food; if (burnt) t.burnt = burnt; } for (const b of s.beasts) this.embody(b); }
  /** A new valley, with its herds in their places. */
  static begin(seed: number): Life {
    const L = new Life({ v: 1, land: seed % 9 + 1, dice: (seed * 2654435761 + 77) >>> 0 || 1, time: 0, evening: 1, dusk: 0, ids: 0, rain: 0, wet: 0, beasts: [], people: [], deeds: [], plants: [], cleared: [], counts: 0, months: 0 }), d = L.d;
    const put = (kind: Kind, x: number, z: number, male: boolean, age: number, more: Partial<Beast> = {}): Beast => { const p = L.ways.open(x, z); return L.add(kind, p[0], p[1], { male, age, head: d.next() < 0.5 ? d.in(-0.4, 0.4) : Math.PI + d.in(-0.4, 0.4), ...more }); };
    const t1 = put('trike', 58, 13, false, 19), t2 = put('trike', 68, 20, true, 24); put('trike', 48, 20, false, 15); put('trike', 62, 6, false, 1.1, { mother: t1.id, father: t2.id }); put('trike', 75, 11, true, 6.5, { mother: t1.id, father: t2.id });
    const e1 = put('edmo', 118, 15, false, 17); put('edmo', 128, 22, false, 13); const e2 = put('edmo', 132, 9, true, 21); put('edmo', 108, 23, true, 9); put('edmo', 121, 8, false, 1.3, { mother: e1.id, father: e2.id });
    put('anky', 92, 21, true, 22); const r = put('rex', 205, 18, false, 20, { hunger: 0.42 }); put('rex', 214, 12, true, 8, { mother: r.id, hunger: 0.4 }); put('quetz', 88, 29, false, 11); const q = put('quetz', 30, 24, true, 14); q.y = 13; q.v = 10; q.hunger = 0.2; q.goal = { what: 'fly', x: 90, z: 30, run: 1, there: false, since: 0, why: 'דואה על האוויר החם ומחפש מזון מלמעלה' };
    L.s.hero = 4; return L;
  }
  /** Everything that must be kept, as plain data. */
  pack(): State { const s = this.s; s.dice = this.d.s; s.plants = []; this.land.things.forEach((t, i) => { if (t.food !== undefined && t.food < 0.999 || t.burnt) s.plants.push([i, t.food ?? -1, t.burnt ?? 0]); }); return structuredClone(s); }
  // ---------------------------------------------------------------- bodies
  private embody(b: Beast): Frame { const f = new Frame(KINDS[b.kind]!, b.x, b.z, b.head, b.size); this.frames.set(b.id, f); if (b.dead) { f.act = 'dead'; f.fall = b.fall; f.now = { ...f.now, ...KINDS[b.kind]!.acts.dead(9), roll: (KINDS[b.kind]!.acts.dead(9).roll ?? 0) * b.fall }; } else f.play(b.act); if (b.y > 0.3) f.now.fold = 1; return f; }
  frame(b: Beast): Frame { return this.frames.get(b.id) ?? this.embody(b); }
  static grown(kind: Kind, age: number): number { const a = { trike: 4.5, rex: 7, edmo: 3.8, anky: 4.5, quetz: 3 }[kind], lo = KINDS[kind]!.size[0]; return lo + (1 - lo) * (1 - Math.exp(-((age / a) ** 1.25))); }
  add(kind: Kind, x: number, z: number, o: Partial<Beast> = {}): Beast {
    const d = this.d, male = o.male ?? d.next() < 0.5, age = o.age ?? d.in(9, 22), id = ++this.s.ids;
    const b: Beast = { id, kind, name: nameFor(d, male, new Set(this.s.people.map((p) => p.name))), male, age, size: o.size ?? Life.grown(kind, age), x, z, y: 0, head: 0, v: 0, spin: 0, hunger: d.in(0.25, 0.7), thirst: d.in(0.1, 0.65), tired: d.in(0, 0.5), wind: 1, hp: 1, fear: 0, wounds: [], act: 'idle', until: 0, next: this.s.time + d.in(0.2, 3), path: [], planned: 0, waits: 0, meat: 1, fall: 1, frozen: 0, flap: d.next(), beat: 0, tries: 0, born: -1, did: {}, ...o };
    this.s.beasts.push(b); this.s.people.push({ id, kind, name: b.name, male, born: b.born, ...(b.mother ? { mother: b.mother } : {}), ...(b.father ? { father: b.father } : {}) });
    let cut = false; for (const t of this.land.hard(x)) if (Math.hypot(t.x - x, t.z - z) < t.r + 1.5) cut = true; if (cut) { this.s.cleared.push([x, z]); this.land.clear(x, z); this.ways.survey(); }
    this.embody(b); return b;
  }
  get(id: number | undefined): Beast | undefined { return id === undefined ? undefined : this.s.beasts.find((b) => b.id === id); }
  past(id: number | undefined): Past | undefined { return id === undefined ? undefined : this.s.people.find((b) => b.id === id); }
  get alive(): Beast[] { return this.s.beasts.filter((b) => !b.dead); }
  mates(b: Beast): Beast[] { return NATURE[b.kind].herd ? this.s.beasts.filter((o) => o !== b && o.kind === b.kind && !o.dead) : []; }
  far(a: { x: number; z: number }, b: { x: number; z: number }): number { return Math.hypot(a.x - b.x, a.z - b.z); }
  reach(b: Beast): number { return KINDS[b.kind]!.mouth * b.size; }
  /** A point so many metres ahead of the hips. */
  ahead(b: Beast, l: number): Spot { return [b.x + Math.cos(b.head) * l, b.z - Math.sin(b.head) * l]; }
  mid(b: Beast): Spot { return this.ahead(b, this.reach(b) * 0.35); }
  private spine(b: Beast): [Spot, Spot] { return [this.ahead(b, -0.10 * KINDS[b.kind]!.long * b.size), this.ahead(b, this.reach(b) * 0.72)]; }
  /** How far a point is from the skin of a body. */
  skin(x: number, z: number, b: Beast): number { const [p, q] = this.spine(b); return near(x, z, p, q) - NATURE[b.kind].r * b.size; }
  deed(what: string, who: Beast, to?: Beast | undefined, note?: string | number): void { const f = (small(who) ? 1 : 0) + (to && small(to) ? 2 : 0); this.s.deeds.push({ n: ++this.s.counts, evening: this.s.evening, at: Math.round(this.s.dusk), what, who: who.id, x: Math.round(who.x), ...(to ? { to: to.id } : {}), ...(note !== undefined ? { note } : {}), ...(f ? { f } : {}) }); who.did[what] = (who.did[what] ?? 0) + 1; if (this.s.deeds.length > 900) this.trim(); }
  /** Forget small things first, and never what belongs to the life that is being written. */
  private trim(): void { const keep = new Set(['born', 'evening', 'left', 'rain', 'sky', 'came', 'killed', 'died', 'orphan', 'lost', 'faced', 'bit', 'struck', 'saved', 'hand']); const h = this.s.hero; let drop = 200; this.s.deeds = this.s.deeds.filter((d) => d.who === h || d.to === h || keep.has(d.what) || drop-- <= 0); if (this.s.deeds.length > 1400) this.s.deeds.splice(0, 300); }

  // ---------------------------------------------------------------- a moment
  /** Time passes in even small steps, whatever the speed. */
  step(dt: number): void { const n = Math.max(1, Math.ceil(dt / 0.034)); for (let i = 0; i < n; i++) this.tick(dt / n); this.s.dice = this.d.s; }
  private tick(dt: number): void {
    const s = this.s; s.time += dt; s.dusk += dt; s.rain = Math.max(0, s.rain - dt); s.wet += clamp((s.rain > 0 ? 1 : 0) - s.wet, -dt / 14, dt / 5);
    this.thought += dt; if (this.thought > 1) { this.thought = 0; const k = s.wet > 0.5 ? 6 : 1; for (const t of this.land.things) { if (t.food !== undefined && t.food < 1) t.food = Math.min(1, t.food + k / 1500); if (t.burnt && t.burnt > 0) { if (s.wet > 0.4 || s.time - t.burnt > 50) t.burnt = -1; } } }
    for (const b of s.beasts) this.live(b, dt);
    this.shove(dt);
    for (const b of s.beasts) { if (b.frozen > s.time) continue; const f = this.frame(b); if (f.act !== b.act) f.play(b.act); f.size = b.size; this.gaze(b, f, dt); if (b.y > 0.02 && !b.dead) { b.flap += dt * (1.05 + 0.25 * b.beat); f.air = soaring(b.flap, b.beat, clamp(-b.spin * 1.1, -0.6, 0.6), s.time); f.gait.place(b.x, b.z, b.head); f.step(dt, b.x, b.z, b.head, 0, 0); } else { f.air = undefined; for (const m of f.step(dt, b.x, b.z, b.head, b.v, b.spin)) this.mark(b, m.x, m.z); } }
    while (this.steps.length > 300 || (this.steps[0] && s.time - this.steps[0].at > 90)) this.steps.shift(); while (this.puffs[0] && s.time - this.puffs[0].at > 1.6) this.puffs.shift(); while (this.blood[0] && s.time - this.blood[0].at > 240) this.blood.shift(); while (this.bolts[0] && s.time - this.bolts[0].at > 2) this.bolts.shift(); while (this.glows[0] && s.time - this.glows[0].at > 3) this.glows.shift();
  }
  private mark(b: Beast, x: number, z: number): void { if (b.kind === 'quetz') return; this.steps.push({ x, z, at: this.s.time, w: b.size * (b.kind === 'rex' ? 1.15 : 0.85) }); const run = b.v > KINDS[b.kind]!.gait.pace * 1.8 * Math.sqrt(b.size); if (this.s.wet < 0.5 && (run || b.size > 0.8)) this.puffs.push({ x, z, at: this.s.time, big: run ? 1.7 : 1 }); if (run && b.size > 0.8) this.onEvent('thud', x); }
  private gaze(b: Beast, f: Frame, dt: number): void { let want = 0; const t = b.danger && this.s.time - b.danger.at < 6 ? this.get(b.danger.who) : b.goal?.who !== undefined ? this.get(b.goal.who) : undefined; if (t && t !== b && !['eat', 'drink', 'sleep', 'dead'].includes(b.act)) want = clamp(turnTo(b.head, Math.atan2(b.z - t.z, t.x - b.x)), -1.1, 1.1); f.gaze += clamp(want - f.gaze, -1.4 * dt, 1.4 * dt); }
  private live(b: Beast, dt: number): void {
    const s = this.s, n = NATURE[b.kind]; if (b.dead) { b.v = 0; if (b.y > 0) { b.y = Math.max(0, b.y - 9 * dt); } return; } if (b.frozen > s.time) { b.v = b.spin = 0; return; }
    b.hunger = Math.min(1, b.hunger + dt / (n.meat ? 680 : 420)); b.thirst = Math.min(1, b.thirst + dt / (s.wet > 0.5 ? 900 : 340)); b.tired = clamp(b.tired + dt / 420, 0, 1); b.hp = Math.min(1, b.hp + dt / 700); b.fear = Math.max(0, b.fear - dt / 16);
    const gait = KINDS[b.kind]!.gait; if (b.v > gait.pace * 1.5 * Math.sqrt(b.size)) { b.wind = Math.max(0, b.wind - dt / n.breath); b.tired = Math.min(1, b.tired + dt / 200); } else b.wind = Math.min(1, b.wind + dt / 45); for (const w of b.wounds) w.fresh = Math.max(0, w.fresh - dt / 420);
    if (b.blow && s.time >= b.blow.at) { const t = this.get(b.blow.who); delete b.blow; if (t) this.land1(b, t); }
    if (this.lead?.id === b.id) { this.led(b, dt); return; }
    if (b.y > 0.02) { this.notice(b); if (s.time >= b.next) { b.next = s.time + 0.5; think(this, b); } this.air(b, dt); return; }
    this.notice(b); if (s.time >= b.next && s.time >= b.until) { b.next = s.time + 0.3 + (b.id % 5) * 0.02; think(this, b); }
    if (s.time < b.until) { this.steer(b, dt, 0, b.head); return; }
    const g = b.goal; if (!g) { this.steer(b, dt, 0, b.head); b.act = 'idle'; return; }
    if (!g.there) { b.act = g.what === 'stand' ? 'threat' : 'idle'; if (this.travel(b, g, dt)) { g.there = true; b.waits = 0; } return; }
    const off = g.head === undefined ? 0 : turnTo(b.head, g.head); this.steer(b, dt, 0, Math.abs(off) > (g.what === 'stand' ? 0.12 : 0.30) || Math.abs(b.spin) > 0.05 ? (g.head ?? b.head) : b.head);
    if (Math.abs(off) < 0.5) this.doing(b, g, dt); else b.act = g.what === 'stand' ? 'threat' : 'idle';
  }
  /** What is done at the place itself. */
  private doing(b: Beast, g: Goal, dt: number): void {
    const A: Partial<Record<What, Act>> = { graze: 'eat', drink: 'drink', guard: 'look', sleep: 'sleep', stand: 'threat', feed: 'eat', peck: 'eat', mourn: 'idle' }; b.act = A[g.what] ?? 'idle';
    if (g.what === 'graze') { b.hunger = Math.max(0, b.hunger - dt / 80); const p = this.land.things[g.thing!]; if (p?.food) p.food = Math.max(0, p.food - dt / 90); }
    else if (g.what === 'drink') b.thirst = Math.max(0, b.thirst - dt / 24); else if (g.what === 'peck') { b.hunger = Math.max(0, b.hunger - dt / 60); b.thirst = Math.max(0, b.thirst - dt / 60); } else if (g.what === 'sleep') { b.tired = Math.max(0, b.tired - dt / 55); b.hp = Math.min(1, b.hp + dt / 260); }
    else if (g.what === 'feed') { const c = this.get(g.who); if (c?.dead && c.meat > 0) { const m = dt * b.size * b.size / (b.kind === 'quetz' ? 2400 : 130) / Math.max(0.15, c.size ** 2.4); c.meat = Math.max(0, c.meat - m); b.hunger = Math.max(0, b.hunger - dt / (b.kind === 'quetz' ? 60 : 70)); if (this.d.next() < dt * 0.5) { const [x, z] = this.ahead(b, this.reach(b)); this.spill(x, z, 1); } } }
    else if (g.what === 'rest') b.tired = Math.max(0, b.tired - dt / 200);
  }
  spill(x: number, z: number, n: number): void { for (let i = 0; i < n; i++) this.blood.push({ x: x + this.d.in(-0.9, 0.9), z: z + this.d.in(-0.7, 0.7), at: this.s.time, r: this.d.in(0.1, 0.34) }); if (this.blood.length > 90) this.blood.splice(0, this.blood.length - 90); }

  // ---------------------------------------------------------------- moving
  /** What a body can do now: wounds and weariness slow it. */
  quick(b: Beast): { pace: number; fast: number } { const g = KINDS[b.kind]!.gait, k = Math.sqrt(b.size), leg = b.wounds.reduce((m, w) => Math.max(m, w.where === 'leg' ? w.fresh : w.fresh * 0.3), 0), f = (1 - 0.42 * leg) * (0.65 + 0.35 * b.hp); return { pace: g.pace * k * (1 - 0.25 * leg), fast: (g.pace + (g.fast - g.pace) * f * (b.wind > 0 ? 1 : 0.35)) * k }; }
  steer(b: Beast, dt: number, speed: number, dir: number): void {
    const n = NATURE[b.kind], light = 1.5 - 0.5 * b.size, off = turnTo(b.head, dir), rising = this.frame(b).now.tuck > 0.25, want = rising ? 0 : speed * clamp(1.25 - Math.abs(off) * 1.05, 0.22, 1), rate = Math.min(n.turn * light * (b.v > 2.5 ? 1.6 : 1), (n.grip * light) / Math.max(0.4, b.v)) * (b.v < 0.15 ? 0.75 : 1) * (rising ? 0 : 1), spin = clamp(off * 1.7, -rate, rate);
    b.spin += clamp(spin - b.spin, -rate * 3 * dt - 0.2 * dt, rate * 3 * dt + 0.2 * dt); b.head += b.spin * dt; if (b.head > Math.PI) b.head -= TAU; else if (b.head < -Math.PI) b.head += TAU;
    const gentle = speed < 2 ? 0.5 : 1; b.v = Math.max(0, b.v + clamp(want - b.v, -n.brake * (speed < 0.01 ? 0.8 : 1) * dt, n.push * gentle * light * dt)); if (b.v < 0.02 && want === 0) b.v = 0;
    b.x += Math.cos(b.head) * b.v * dt; b.z -= Math.sin(b.head) * b.v * dt; if (b.y <= 0.02) this.keepOut(b);
  }
  /** No part of a body enters a trunk, a stone or the deep water. */
  private keepOut(b: Beast): void {
    const m = this.reach(b), r = NATURE[b.kind].r * b.size * 0.75, lim = bank(b.x) - 0.9 - 0.9 * b.size, x0 = b.x, z0 = b.z;
    for (let k0 = 0; k0 < 3; k0++) { for (const [l, k] of [[-0.15, 1], [0.25, 1], [0.62, 0.9], [0.8, 0.6]] as const) { const [x, z] = this.ahead(b, l * m); for (const t of this.land.hard(x)) { const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz) || 0.01, in1 = t.r + r * k - d; if (in1 <= 0) continue; const pz = (dz / d) * in1; if (b.z + pz > lim || b.z + pz < NEAR) b.x += (dx < 0 ? -1 : 1) * in1; else { b.x += (dx / d) * in1; b.z += pz; } b.v *= 0.97; } } if (b.z > lim) b.z = lim; if (b.z < NEAR) b.z = NEAR; b.x = clamp(b.x, 4, WIDTH - 4); }
    const d = Math.hypot(b.x - x0, b.z - z0), most = 0.05 + b.v * 0.034; if (d > most && z0 <= lim + 0.3) { b.x = x0 + ((b.x - x0) * most) / d; b.z = z0 + ((b.z - z0) * most) / d; }
  }
  /** Two bodies cannot be in one place: the lighter gives way. */
  private shove(dt: number): void {
    const a = this.s.beasts, from = a.map((b) => [b.x, b.z] as Spot); for (let i = 0; i < a.length; i++) for (let k = i + 1; k < a.length; k++) { const p = a[i]!, q = a[k]!; if (p.y > 1.5 || q.y > 1.5 || Math.abs(p.x - q.x) > 14 || Math.abs(p.z - q.z) > 12) continue; const [A, B] = this.spine(p), [C, D] = this.spine(q), [d, nx, nz] = apart(A, B, C, D), eats = p.dead || q.dead, gap = (NATURE[p.kind].r * p.size + NATURE[q.kind].r * q.size) * (eats ? 0.7 : 1) + (eats ? 0 : 0.15) - d; if (gap <= 0) continue; const mp = p.dead || p.frozen > this.s.time ? 1e6 : NATURE[p.kind].mass * p.size ** 3, mq = q.dead || q.frozen > this.s.time ? 1e6 : NATURE[q.kind].mass * q.size ** 3, move = Math.min(gap, 1.7 * dt, (0.4 + gap * 3) * dt), wp = mq / (mp + mq); if (!p.dead) { p.x += nx * move * wp; p.z += nz * move * wp; this.keepOut(p); } if (!q.dead) { q.x -= nx * move * (1 - wp); q.z -= nz * move * (1 - wp); this.keepOut(q); } }
    a.forEach((b, i) => { const dx = b.x - from[i]![0], dz = b.z - from[i]![1], d = Math.hypot(dx, dz), most = 1.7 * dt; if (d > most) { b.x = from[i]![0] + (dx * most) / d; b.z = from[i]![1] + (dz * most) / d; } });
  }
  private plan(b: Beast, g: Goal): boolean {
    b.planned = this.s.time; const back = g.head !== undefined && !g.run && ['graze', 'drink', 'feed'].includes(g.what) ? Math.min(5, 1.3 * this.reach(b)) : 0, ways = this.ways;
    const dear: Dear[] = []; for (const o of this.s.beasts) { if (o === b || o.y > 1 || o.id === g.who) continue; const [x, z] = this.mid(o), moving = o.v > 0.3; if (!moving || o.dead) dear.push({ x, z, r: 3.2 + 3 * o.size + 2 * b.size, cost: 40 }); if (o.kind === 'rex' && !o.dead && b.kind !== 'rex' && b.fear > 0.1) dear.push({ x, z, r: 22, cost: 30 }); }
    { const k = 2.5 + 2.5 * b.size; dear.push({ x: b.x - Math.cos(b.head) * k, z: b.z + Math.sin(b.head) * k, r: k, cost: 9 * b.size }); } // a long body would rather go on than turn on the spot, and keeps to the side it has begun to turn to
    const via: Spot = back ? ways.open(g.x - Math.cos(g.head!) * back, g.z + Math.sin(g.head!) * back, 4) : [g.x, g.z], close = Math.hypot(b.x - g.x, b.z - g.z) < back * 1.6 && g.head !== undefined && Math.abs(turnTo(b.head, g.head)) < 0.7, to: Spot = close || !back ? [g.x, g.z] : via;
    const free = ways.clear(b.x, b.z, to[0], to[1]) && !dear.some((o) => near(o.x, o.z, [b.x, b.z], to) < 3.5 + 1.5 * b.size && Math.hypot(o.x - b.x, o.z - b.z) < Math.hypot(to[0] - b.x, to[1] - b.z) + 3), way = free ? [to] : ways.route(b.x, b.z, to, dear); if (!way) return false;
    if (to === via) for (let i = 1; i <= 4; i++) way.push([via[0] + ((g.x - via[0]) * i) / 4, via[1] + ((g.z - via[1]) * i) / 4]); b.path = way; return true;
  }
  /** One step of the way. True when it is there. */
  private travel(b: Beast, g: Goal, dt: number): boolean {
    const q = this.quick(b), speed = g.run >= 1 ? q.fast : q.pace + (q.fast - q.pace) * g.run, fresh = g.run ? 0.9 : 6; if (!b.path.length || this.s.time - b.planned > fresh) { if (!this.plan(b, g)) { b.goal = undefined; b.next = this.s.time + 1; this.steer(b, dt, 0, b.head); return false; } }
    const look = 1.1 + 1.0 * b.size + b.v * 0.55; while (b.path.length > 1 && Math.hypot(b.path[0]![0] - b.x, b.path[0]![1] - b.z) < look) b.path.shift();
    const [tx, tz] = b.path[0]!, last = b.path.length === 1, far = Math.hypot(g.x - b.x, g.z - b.z), on = (g.x - b.x) * Math.cos(b.head) - (g.z - b.z) * Math.sin(b.head), dir = last && far < 1.3 && g.head !== undefined ? g.head : Math.atan2(b.z - tz, tx - b.x), arrive = last ? clamp(far / (g.run ? 4 + b.v : 2.2), 0.3, 1) : 1;
    if (this.balked(b, g)) return g.there; const wait = g.run < 0.3 && this.held(b); if (wait) { b.waits += dt; if (b.waits > 3) { b.waits = 0; b.path = []; } } else b.waits = Math.max(0, b.waits - dt); this.steer(b, dt, wait ? 0 : speed * arrive, dir);
    const easy = g.head === undefined && !g.run && (far < 0.6 + 0.7 * b.size || (far < 4.5 && (Math.abs(turnTo(b.head, dir)) > 0.8 || this.s.beasts.some((o) => o !== b && o.y < 1 && Math.hypot(o.x - g.x, o.z - g.z) < 4)))); // a place without an exact spot: nobody circles to touch the very point, or pushes another away from it
    return easy || (last && (far < 0.45 || (far < 2.4 && on < 0.15))) || (g.run > 0 && far < 1.6);
  }
  /** No way forward for some seconds: be content with this place if the mouth reaches, or else choose something different. */
  private balked(b: Beast, g: Goal): boolean {
    const p = this.pace.get(b.id), now = this.s.time, close = !g.run && Math.hypot(g.x - b.x, g.z - b.z) < 9; if (!close) delete g.near; else g.near ??= now;
    const round = close && now - g.near! > 14; /* it has been near the place for long and still does not get there */ if (!round && (!p || p.g !== g || Math.hypot(p.x - b.x, p.z - b.z) > 0.6 || Math.abs(turnTo(p.h, b.head)) > 0.5)) { this.pace.set(b.id, { g, x: b.x, z: b.z, h: b.head, at: now }); return false; } if ((!round && now - p!.at < 5) || g.what === 'flee' || g.what === 'chase') return false; this.pace.delete(b.id);
    const [x, z] = this.ahead(b, this.reach(b)), t = g.what === 'graze' ? this.land.things[g.thing!] : undefined, c = g.what === 'feed' ? this.get(g.who) : undefined; if ((t && Math.hypot(t.x - x, t.z - z) < 1.8) || (c && this.skin(x, z, c) < 1.4) || (g.what === 'drink' && z > bank(x) - 0.5)) { g.head = b.head; g.there = true; return true; }
    b.did['no' + g.what] = g.what === 'graze' ? g.thing! : g.what === 'feed' ? g.who! : g.x; this.set(b, 'rest', b.x, b.z, he(b, 'עצר ומחפש דרך אחרת', 'עצרה ומחפשת דרך אחרת'), { there: true }); return true;
  }
  /** Someone stands on the way or will cross it: the one who came later lets the other pass. */
  private held(b: Beast): boolean {
    const [mx, mz] = this.mid(b), ux = Math.cos(b.head), uz = -Math.sin(b.head), r = NATURE[b.kind].r * b.size + this.reach(b) * 0.3; for (const o of this.s.beasts) { if (o === b || o.y > 1.5 || o.id === b.goal?.who || o.mother === b.id || b.mother === o.id) continue; const [ox, oz] = this.mid(o), d = Math.hypot(ox - mx, oz - mz); if (d > 16 || (ox - mx) * ux + (oz - mz) * uz < 0.3) continue; const moving = o.v > 0.25, R = r + NATURE[o.kind].r * o.size + this.reach(o) * 0.22; if (moving && o.id > b.id && d > R * 1.25) continue; const c = Math.cos(o.head) * o.v, n = -Math.sin(o.head) * o.v; for (let t = 0; t < 4; t += 0.8) { const [X, Z] = this.along(b, Math.max(0.6, b.v) * t); if (Math.hypot(ox + c * t - X, oz + n * t - Z) < R) return true; } } return false;
  }
  private along(b: Beast, l: number): Spot { let x = b.x, z = b.z, left = l + this.reach(b) * 0.35; for (const [X, Z] of b.path) { const d = Math.hypot(X - x, Z - z); if (d >= left) return [x + ((X - x) * left) / d, z + ((Z - z) * left) / d]; left -= d; x = X; z = Z; } return [x, z]; }

  // ---------------------------------------------------------------- senses, fear and blows
  private notice(b: Beast): void {
    const s = this.s; if (b.kind === 'rex' || (Math.floor(s.time * 4) + b.id) % 2) return; for (const r of s.beasts) { if (r.kind !== 'rex' || r.dead || r.frozen > s.time || r.size < 0.4) continue; const d = this.far(b, r), w = r.goal?.what, tense = b.fear > 0.2; if (w === 'sleep') continue; const sees = b.act === 'sleep' ? 9 : w === 'chase' ? 46 : w === 'stalk' ? (b.act === 'look' ? 27 : b.act === 'eat' || b.act === 'drink' ? 12 : 17) : tense ? 15 : b.act === 'look' ? 13 : 9, hunts = w === 'chase' || w === 'stalk' || this.lead?.id === r.id; if (d > sees * (b.kind === 'quetz' ? 0.5 : 1)) continue;
      const fresh = !b.danger || s.time - b.danger.at > 14 || b.danger.who !== r.id; b.danger = { x: r.x, z: r.z, at: s.time, who: r.id }; if (!hunts && d > 5) { b.fear = Math.max(b.fear, 0.3); continue; } b.fear = 1; if (fresh) { b.next = s.time; if (NATURE[b.kind].herd) this.alarm(b, r, d); } }
  }
  /** One sees, all know. */
  private alarm(b: Beast, r: Beast, d: number): void { let first = true; for (const o of this.mates(b)) { if (o.danger && this.s.time - o.danger.at < 14) { first = false; continue; } if (this.far(o, b) > 48) continue; o.danger = { x: r.x, z: r.z, at: this.s.time, who: r.id }; o.fear = Math.max(o.fear, 0.9); o.next = Math.max(o.next, this.s.time + 0.15 + this.far(o, b) / 70); } if (!first) return; if (d > 11 && b.size > 0.6) { b.act = 'call'; b.until = this.s.time + 0.8; } this.deed('alarm', b, r); this.onEvent('call', b.x); }
  /** Start a blow at someone; it lands a moment later, if he is still there. */
  swing(b: Beast, t: Beast): void { if (b.blow || this.s.time < b.until || (this.lead?.id !== b.id && this.s.time < (b.did.again ?? 0)) || (t.kind === 'rex' && this.s.time < (t.did.struck ?? 0))) return; b.did.again = this.s.time + (b.kind === 'rex' ? 1.5 : 2.6); const len = { rex: 1.0, trike: 0.9, anky: 0.7, edmo: 0.9, quetz: 0.6 }[b.kind]; this.frame(b).play('idle'); b.act = 'strike'; b.until = this.s.time + len; b.blow = { at: this.s.time + len * 0.5, who: t.id }; }
  /** Where its weapon is: the mouth, the horns or the club. */
  arm(b: Beast): Spot { return b.kind === 'anky' ? this.ahead(b, -3.3 * b.size) : b.kind === 'edmo' ? this.ahead(b, -4 * b.size) : this.ahead(b, this.reach(b) + (b.kind === 'trike' ? 0.5 : 0)); }
  private land1(b: Beast, t: Beast): void {
    if (t.dead || t.y > 2) return; const [x, z] = this.arm(b), gap = this.skin(x, z, t); if (gap > (b.kind === 'rex' ? 1.6 : 2.1)) { this.deed('missed', b, t); return; }
    const heavy = Math.sqrt(clamp((NATURE[b.kind].mass * b.size ** 2) / (NATURE[t.kind].mass * t.size ** 2), 0.15, 9)), base = { rex: 0.34, trike: 0.12, anky: 0.17, edmo: 0.07, quetz: 0.1 }[b.kind], armour = t.kind === 'anky' ? 0.18 : 1;
    const from = Math.abs(turnTo(t.head, Math.atan2(t.z - b.z, b.x - t.x))), where: Wound['where'] = b.kind === 'anky' ? 'leg' : from > 2.3 ? 'tail' : from < 0.8 ? 'neck' : this.d.next() < 0.4 ? 'leg' : 'side'; this.hurt(t, base * heavy * armour, { by: b.kind, who: b.id, evening: this.s.evening, where, fresh: 1 }); this.deed(b.kind === 'rex' ? 'bit' : 'struck', b, t, where); this.spill(x, z, armour < 1 ? 1 : 5); this.onEvent('hit', b.x);
    if (t.kind === 'rex' && b.kind !== 'rex' && t.hp < 0.16 && this.d.next() < 0.96) t.hp = 0.16; if (t.hp <= 0) this.die(t, 'hunt', b); else if (t.kind === 'rex') { t.did.struck = this.s.time + 2.5; t.fear = 1; t.danger = { x: b.x, z: b.z, at: this.s.time, who: b.id }; t.next = t.until; }
  }
  hurt(t: Beast, by: number, w: Wound): void { t.hp -= by; t.wounds.push(w); if (t.wounds.length > 7) t.wounds.splice(t.wounds.findIndex((q) => q.fresh < 0.2), 1); t.until = this.s.time + 0.7; t.act = 'hurt'; t.v *= 0.72; delete t.blow; t.fear = 1; }
  die(t: Beast, how: NonNullable<Beast['dead']>['how'], by?: Beast): void { t.hp = 0; t.dead = { at: this.s.time, evening: this.s.evening, how, ...(by ? { by: by.id } : {}) }; t.fall = Math.cos(t.head) > 0 ? -1 : 1; t.act = 'dead'; t.v = t.spin = 0; delete t.goal; delete t.blow; this.frame(t).fall = t.fall; this.deed('died', t, by, how); if (by) this.deed('killed', by, t); const m = this.get(t.mother); if (m && !m.dead && small(t)) this.deed('lost', m, t); for (const c of this.alive) if (c.mother === t.id && c.size < 0.9) { this.deed('orphan', c, t); c.did.grief = this.s.time; } if (this.lead?.id === t.id) this.lead = undefined; this.onEvent('fall', t.x); }

  // ---------------------------------------------------------------- in the air
  launch(b: Beast, x: number, z: number, why: string): void { if (b.y < 0.03) { b.y = 0.03; b.v = Math.max(b.v, 2.5); this.onEvent('wing', b.x); for (let i = 0; i < 4; i++) this.puffs.push({ x: b.x + this.d.in(-1, 1), z: b.z, at: this.s.time, big: 1.8 }); } b.act = 'idle'; b.goal = { what: 'fly', x, z, run: 1, there: false, since: this.s.time, why }; }
  private air(b: Beast, dt: number, stick?: [number, number]): void {
    const g = b.goal, landing = g?.what === 'land';
    if (landing && g) { // it comes down where it is heading. If that is water or the edge of the valley, it rises, turns inwards and tries once more
      const miss = Math.hypot(g.x - b.x, g.z - b.z) < 14 && Math.abs(turnTo(b.head, Math.atan2(b.z - g.z, g.x - b.x))) > 0.7, [x, z] = this.ahead(b, b.y * 3 + 3), good = x > 8 && x < WIDTH - 8 && z > 4 && z < bank(x) - 2.5;
      if (g.round) { const way = b.x < WIDTH / 2 ? 1 : -1; g.x = b.x + way * 30; g.z = 16; if (b.x > 2 && b.x < WIDTH - 2 && b.z < bank(b.x) + 4 && Math.abs(turnTo(b.head, Math.atan2(b.z - g.z, g.x - b.x))) < 0.3) { const p = this.ways.open(b.x + Math.cos(b.head) * 30, b.z - Math.sin(b.head) * 30, 8); g.x = p[0]; g.z = p[1]; g.round = false; } }
      else if (b.y < 4.5 && miss && good) { const p = this.ways.open(x, z, 4), side = Math.abs(turnTo(b.head, Math.atan2(b.z - p[1], p[0] - b.x))) > 0.7; g.x = side ? x : p[0]; g.z = side ? z : p[1]; } else if ((miss && b.y < 4.5) || (b.y < 1.5 && !good)) g.round = true;
    }
    const dx = (g?.x ?? b.x) - b.x, dz = (g?.z ?? b.z) - b.z, far = Math.hypot(dx, dz), led = this.lead?.id === b.id, dir = stick ? Math.atan2(-stick[1], stick[0]) : led && !landing ? b.head : Math.atan2(-dz, dx), off = turnTo(b.head, dir), rate = clamp(off * 1.2, -0.62, 0.62); b.spin += clamp(rate - b.spin, -0.8 * dt, 0.8 * dt); b.head += b.spin * dt; if (b.head > Math.PI) b.head -= TAU; else if (b.head < -Math.PI) b.head += TAU;
    const high = g?.round ? 7 : landing ? Math.min(11, Math.max(0, far - 2.5) * 0.24) : 11 + 2.5 * Math.sin(this.s.time * 0.11 + b.id), fast = g?.round ? 7 : landing ? clamp(far * 0.35, 3.2, 10) : b.y < 3 ? 7 : 10.5; b.v += clamp(fast - b.v, -2.6 * dt, 3.0 * dt); const climb = clamp((high - b.y) * 0.7, landing ? -2.6 : -1.2, 2.6) * (b.y < 1 && !landing ? 0.7 : 1); b.y = Math.max(landing && !g?.round ? 0 : 0.03, b.y + climb * dt);
    const work = climb > 0.5 || (landing && b.y < 2.6) || b.v < 7 ? 1 : Math.sin(this.s.time * 0.37 + b.id * 2) > 0.75 ? 0.75 : 0; b.beat += clamp(work - b.beat, -1.1 * dt, 2.4 * dt); b.x += Math.cos(b.head) * b.v * dt; b.z -= Math.sin(b.head) * b.v * dt; b.x = clamp(b.x, -25, WIDTH + 25); b.z = clamp(b.z, 2, 56);
    if (landing && !g?.round && b.y < 0.06) { b.y = 0; b.beat = 0; b.v = Math.min(b.v, 2.2); b.z = Math.min(b.z, bank(b.x) - 1.5); delete b.goal; b.next = this.s.time + 0.8; b.path = []; for (let i = 0; i < 3; i++) this.puffs.push({ x: b.x + this.d.in(-1, 1), z: b.z, at: this.s.time, big: 1.5 }); this.deed('landed', b); } else if (!landing && far < 14 && g) g.there = true;
  }

  // ---------------------------------------------------------------- led by a hand
  private led(b: Beast, dt: number): void {
    const L = this.lead!, l = Math.hypot(L.x, L.z), now = this.s.time; if (b.goal?.what === 'land' && b.y > 0.02 && L.fly === false) { this.air(b, dt); return; } b.goal = { what: 'led', x: b.x, z: b.z, run: 0, there: true, since: now, why: he(b, 'הולך אחרי הרצון שלך', 'הולכת אחרי הרצון שלך') };
    if (b.kind === 'quetz' && b.y > 0.02) { if (L.fly === false) { const [x, z] = this.ways.open(b.x + Math.cos(b.head) * (b.y * 1.2 + 2), clamp(b.z - Math.sin(b.head) * (b.y * 1.2 + 2), 4, 30)); b.goal = { ...b.goal, what: 'land', x, z }; this.air(b, dt); return; } this.air(b, dt, l > 0.15 ? [L.x, L.z] : undefined); return; }
    if (b.kind === 'quetz' && L.fly) { this.launch(b, b.x + Math.cos(b.head) * 60, b.z, ''); return; }
    if (now < b.until) { this.steer(b, dt, 0, b.head); return; } const q = this.quick(b), speed = l < 0.12 ? 0 : L.run ? q.pace + (q.fast - q.pace) * l : q.pace * Math.min(1, l * 1.15); if (l > 0.12) { b.act = 'idle'; this.steer(b, dt, speed, Math.atan2(-L.z, L.x)); return; } this.steer(b, dt, 0, b.head);
    if (b.act === 'eat') { const c = this.food(b); if (!c || b.hunger <= 0) b.act = 'idle'; else { b.hunger = Math.max(0, b.hunger - dt / 60); if ('meat' in c) c.meat = Math.max(0, c.meat - dt / 200); else if (c.food) c.food = Math.max(0, c.food - dt / 90); } } else if (b.act === 'drink') { b.thirst = Math.max(0, b.thirst - dt / 20); if (b.thirst <= 0) b.act = 'idle'; } else if (b.act === 'sleep') b.tired = Math.max(0, b.tired - dt / 40); else b.act = 'idle';
  }
  /** What it could eat right where it stands. */
  food(b: Beast): Beast | { food?: number } | undefined { const [x, z] = this.ahead(b, this.reach(b)); return NATURE[b.kind].meat ? this.s.beasts.find((c) => c.dead && c.meat > 0.02 && this.skin(x, z, c) < 1.8) : this.land.things.find((t) => t.food !== undefined && t.food > 0.05 && Math.hypot(t.x - x, t.z - z) < 2.4); }
  /** One press: a blow, a bite of food or water, a call, lying down. Says what came of it, in Hebrew. */
  order(what: 'hit' | 'eat' | 'call' | 'lie'): string {
    const b = this.get(this.lead?.id); if (!b || b.dead || this.s.time < b.until) return ''; if (b.y > 0.5) return what === 'call' ? (this.onEvent('call', b.x), '') : 'באוויר אפשר רק לעוף ולקרוא';
    if (what === 'hit') { const [x, z] = this.arm(b), t = this.alive.filter((o) => o !== b && o.y < 2).sort((p, q) => this.skin(x, z, p) - this.skin(x, z, q))[0]; if (t && this.skin(x, z, t) < 2.4) this.swing(b, t); else { this.frame(b).play('idle'); b.act = 'strike'; b.until = this.s.time + 0.9; return 'אף אחד לא קרוב מספיק'; } return ''; }
    if (what === 'call') { b.act = 'call'; b.until = this.s.time + 1.4; this.onEvent('call', b.x); let n = 0; for (const o of this.alive) { if (o === b || this.far(o, b) > 60) continue; if (b.kind === 'rex' && o.kind !== 'rex') { if (this.far(o, b) < 32) { o.danger = { x: b.x, z: b.z, at: this.s.time, who: b.id }; o.fear = 1; o.next = this.s.time + 0.2; } } else if (o.kind === b.kind && o.fear < 0.3 && o.y < 1) { const p = this.ways.open(b.x + this.d.in(-8, 8), b.z + this.d.in(-5, 5)); this.set(o, 'join', p[0], p[1], he(o, 'שמע קריאה של בן מינו ובא', 'שמעה קריאה של בן מינה ובאה'), { who: b.id, run: 0.25 }); n++; } } return n ? 'הקריאה נשמעה. באים אליך' : ''; }
    if (what === 'lie') { b.act = b.act === 'sleep' ? 'idle' : 'sleep'; return ''; }
    const [x, z] = this.ahead(b, this.reach(b)); if (z > bank(x) - 0.9) { b.act = 'drink'; return ''; } if (this.food(b)) { b.act = 'eat'; return ''; } return NATURE[b.kind].meat ? 'אין כאן בשר. צריך לצוד או למצוא פגר' : 'אין כאן מה לאכול. מחפשים צמח נמוך, או מים';
  }
  /** Something that happened to the whole valley. */
  event(what: string, x = 0, note?: string | number): void { this.s.deeds.push({ n: ++this.s.counts, evening: this.s.evening, at: Math.round(this.s.dusk), what, who: 0, x: Math.round(x), ...(note !== undefined ? { note } : {}) }); }
  forget(b: Beast): void { this.s.beasts.splice(this.s.beasts.indexOf(b), 1); this.frames.delete(b.id); this.pace.delete(b.id); if (this.lead?.id === b.id) this.lead = undefined; }
  set(b: Beast, what: What, x: number, z: number, why: string, o: Partial<Goal> = {}): void { b.goal = { what, x, z, run: 0, there: false, since: this.s.time, why, ...o }; b.path = []; b.waits = 0; }
}
/** From a point to a line between two places. */
export function near(x: number, z: number, [ax, az]: Spot, [bx, bz]: Spot): number { const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - ax - dx * t, z - az - dz * t); }
/** How far apart two such lines are, and which way the first must move. */
function apart(A: Spot, B: Spot, C: Spot, D: Spot): [number, number, number] {
  let best = 1e9, nx = 1, nz = 0; const t = (p: Spot, a: Spot, b: Spot, s: number): void => { const dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = p[0] - a[0] - dx * k, ez = p[1] - a[1] - dz * k, d = Math.hypot(ex, ez); if (d < best) { best = d; nx = (ex / (d || 1)) * s; nz = (ez / (d || 1)) * s; } };
  t(A, C, D, 1); t(B, C, D, 1); t(C, A, B, -1); t(D, A, B, -1);
  const o = (p: Spot, q: Spot, r: Spot): number => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (o(A, B, C) * o(A, B, D) < 0 && o(C, D, A) * o(C, D, B) < 0) return [-best, -nx, -nz]; return [best, nx, nz];
}
