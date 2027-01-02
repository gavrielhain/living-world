import { bank, Dice, NEAR, WIDTH, type Land, type Thing } from './land';
/** What a Triceratops is doing with its body, as baked by the sculptor. */
export type Act = 'walk' | 'halt0' | 'halt5' | 'idle' | 'lower' | 'graze' | 'stoop' | 'drink';
export type Goal = { kind: 'graze' | 'drink' | 'rest' | 'join'; x: number; z: number; /** how it wants to stand there */ head: number; plant?: Thing; why: string };
type Spot = [number, number];
const TAU = Math.PI * 2;
export const turnTo = (a: number, b: number): number => { const d = (b - a) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const STRIDE = 2.5, REACH = 3.95; // metres of ground per round of the legs; from the hips to the plant it crops
const CRUISE = 1.2, TURN = 0.42; // m/s, radians per second: eight tonnes do not spin
const SECONDS: Record<Act, number> = { walk: 1, halt0: 1.1, halt5: 1.1, idle: 4.2, lower: 1.3, graze: 2.6, stoop: 1.5, drink: 2.4 };
/** x, z: where the hips stand. head: along x, + towards us. */
export class Trike {
  act: Act = 'idle'; t = 0; /** played in reverse: raising the head, setting off */ back = false;
  phase = 0; start = 0; speed = 0; hunger: number; thirst: number; stay: number; goal: Goal | undefined; path: Spot[] = []; yaw = 0; flip = false; stopping = false; waiting = false; waits = 0; eaten = 0;
  constructor(readonly id: number, public x: number, public z: number, public head: number, d: Dice) { this.hunger = d.in(0.3, 0.9); this.thirst = d.in(0.2, 0.75); this.stay = d.in(0.5, 5); this.t = d.in(0, 1); }
  /** The middle of the animal: the hips lie behind it. */
  get mid(): Spot { return [this.x + Math.cos(this.head) * 1.3, this.z - Math.sin(this.head) * 1.3]; }
}
const LONG = WIDTH, DEEP = 37;
export class Herd {
  readonly all: Trike[] = []; time = 0; readonly steps: { x: number; z: number; at: number }[] = []; readonly puffs: { x: number; z: number; at: number }[] = [];
  private readonly rough = new Float32Array(LONG * DEEP); // 0 free .. 1 closed
  private readonly hard = new Uint8Array(LONG * DEEP); // a trunk, a log or a rock
  constructor(private readonly land: Land, private readonly d: Dice) {}
  add(x: number, z: number, head: number): Trike { const a = new Trike(this.all.length, x, z, head, this.d); this.all.push(a); this.survey(); this.face(a); return a; }
  /** Learn the ground: where a body this wide can pass. */
  survey(): void {
    for (let z = 0; z < DEEP; z++) for (let x = 0; x < LONG; x++) { let r = z < NEAR || z > bank(x) - 2.2 || x < 5 || x > LONG - 6 ? 1 : 0; for (const t of this.land.things) if (t.r > 0.45 && !t.food) { const d = Math.hypot(t.x - x - 0.5, t.z - z - 0.5) - t.r; if (d < 2.1) { r = 1; this.hard[z * LONG + x] = 1; } else if (d < 4.5) r = Math.max(r, 0.9 * (1 - (d - 2.1) / 2.4)); } this.rough[z * LONG + x] = r; }
  }
  step(dt: number): void { this.time += dt; for (const a of this.all) this.live(a, dt); while (this.steps.length > 160 || (this.steps[0] && this.time - this.steps[0].at > 90)) this.steps.shift(); while (this.puffs[0] && this.time - this.puffs[0].at > 1.4) this.puffs.shift(); }

  // ---------------------------------------------------------------- what it wants
  private free(x: number, z: number, me: Trike, head: number): boolean { // the place itself, and the last steps towards it
    for (const l of [-6.5, -5, -3.5, -1.5, 0, 1.5, 2.6]) { const X = Math.floor(x + Math.cos(head) * l), Z = Math.floor(z - Math.sin(head) * l); if (X < 0 || Z < 0 || X >= LONG || Z >= DEEP) return false; if (l <= 0 ? this.rough[Z * LONG + X]! >= 1 : this.hard[Z * LONG + X]) return false; }
    const mx = x + Math.cos(head) * 1.3, mz = z - Math.sin(head) * 1.3;
    return !this.all.some((o) => o !== me && (Math.hypot(o.mid[0] - mx, (o.mid[1] - mz) * 1.3) < 7.5 || (!!o.goal && Math.hypot(o.goal.x - x, (o.goal.z - z) * 1.3) < 7.5)));
  }
  /** How far a place is for a heavy body, in metres: the way to where the last steps begin, and every turn on it. */
  private effort(a: Trike, x: number, z: number, head: number): number { const ex = x - Math.cos(head) * 5, ez = z + Math.sin(head) * 5, far = Math.hypot(ex - a.x, ez - a.z), dir = Math.atan2(a.z - ez, ex - a.x); return far + 5 + 5.5 * (far < 1.5 ? Math.abs(turnTo(a.head, head)) : Math.abs(turnTo(a.head, dir)) + Math.abs(turnTo(dir, head))); }
  /** One need leads. A goal once chosen is kept until it is done. */
  private choose(a: Trike): Goal {
    const mates = this.all.filter((o) => o !== a), n = Math.max(1, mates.length), cx = mates.reduce((s, o) => s + o.x, 0) / n, cz = mates.reduce((s, o) => s + o.z, 0) / n;
    if (a.thirst > 0.7 && a.thirst >= a.hunger - 0.1) {
      let best: Goal | undefined, cost = 1e9; for (let x = Math.max(9, a.x - 40); x < Math.min(WIDTH - 9, a.x + 40); x += 1.5) for (const s of [1, -1]) { const head = s > 0 ? -Math.PI / 3 : Math.PI + Math.PI / 3, z = bank(x + s * 2) - 3.3; if (!this.free(x, z, a, head)) continue; const c = this.effort(a, x, z, head) + 0.3 * Math.abs(x - cx); if (c < cost) { cost = c; best = { kind: 'drink', x, z, head, why: 'צמא, והולך אל הנהר' }; } }
      if (best) return best;
    }
    if (mates.length && Math.hypot(a.x - cx, a.z - cz) > 24) { const s = cx > a.x ? 1 : -1; for (let k = 0; k < 12; k++) { const x = cx - s * this.d.in(6, 12), z = clamp(cz + this.d.in(-8, 8), 3, 28), head = s > 0 ? 0.15 : Math.PI - 0.15; if (this.free(x, z, a, head)) return { kind: 'join', x, z, head, why: 'התרחק מהעדר וחוזר אליו' }; } }
    if (a.hunger > 0.3) { let best: Goal | undefined, worth = 0; for (const p of this.land.things) { if (!p.food || p.food < 0.3) continue; for (const s of [1, -1]) { const x = p.x - s * REACH, head = s > 0 ? 0.12 : Math.PI - 0.12; if (!this.free(x, p.z, a, head)) continue; const w = p.food / (5 + this.effort(a, x, p.z, head) + 0.4 * Math.hypot(p.x - cx, p.z - cz)); if (w > worth) { worth = w; best = { kind: 'graze', x, z: p.z, head, plant: p, why: 'רעב, ויש שם צמחים נמוכים' }; } } } if (best) return best; }
    return { kind: 'rest', x: a.x, z: a.z, head: a.head, why: 'שבע. נח ומשגיח על הסביבה' };
  }

  // ---------------------------------------------------------------- finding the way
  /** The cheapest way over the surveyed ground, around hard things and around those who stand. */
  private route(a: Trike, to: Spot): Spot[] | undefined {
    const N = LONG * DEEP, cost = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), extra = new Float32Array(N);
    for (const o of this.all) if (o !== a) for (const [ox, oz] of [o.mid, o.act === 'walk' && o.goal ? [o.goal.x, o.goal.z] : o.mid] as Spot[]) for (let z = Math.max(0, Math.floor(oz - 7)); z < Math.min(DEEP, oz + 7); z++) for (let x = Math.max(0, Math.floor(ox - 9)); x < Math.min(LONG, ox + 9); x++) { const d = Math.hypot((x + 0.5 - ox) * 0.8, z + 0.5 - oz); if (d < 6) extra[z * LONG + x] = Math.max(extra[z * LONG + x]!, d < 4.2 ? 60 : 8 * (6 - d)); }
    const S = clamp(Math.floor(a.z), 0, DEEP - 1) * LONG + clamp(Math.floor(a.x), 0, LONG - 1), E = clamp(Math.floor(to[1]), 0, DEEP - 1) * LONG + clamp(Math.floor(to[0]), 0, LONG - 1);
    const heap: [number, number][] = [[0, S]]; cost[S] = 0; const ex = E % LONG, ez = Math.floor(E / LONG);
    const push = (v: [number, number]): void => { heap.push(v); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; } };
    const pop = (): [number, number] => { const top = heap[0]!, l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { let m = i; for (const c of [i * 2 + 1, i * 2 + 2]) if (c < heap.length && heap[c]![0] < heap[m]![0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i]!, heap[m]!]; i = m; } } return top; };
    while (heap.length) { const [, c] = pop(); if (c === E) break; const x = c % LONG, z = (c - x) / LONG; for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) { const X = x + dx, Z = z + dz; if ((!dx && !dz) || X < 0 || Z < 0 || X >= LONG || Z >= DEEP) continue; const q = Z * LONG + X, r = this.rough[q]!; if (r >= 1 && q !== E && this.rough[c]! < 1) continue; const g = cost[c]! + Math.hypot(dx, dz) * (1 + r * 6 + (r >= 1 ? 40 : 0) + extra[q]!); if (g < cost[q]! - 1e-4) { cost[q] = g; from[q] = c; push([g + Math.hypot(X - ex, Z - ez), q]); } } }
    if (cost[E]! > 1e8) return undefined; const raw: Spot[] = []; for (let c = E; c !== -1 && c !== S; c = from[c]!) raw.push([(c % LONG) + 0.5, Math.floor(c / LONG) + 0.5]); raw.reverse(); raw.push(to);
    for (let k = 0; k < 6; k++) for (let i = 1; i < raw.length - 1; i++) { const p = raw[i - 1]!, n = raw[i + 1]!, x = (raw[i]![0] * 2 + p[0] + n[0]) / 4, z = (raw[i]![1] * 2 + p[1] + n[1]) / 4; if (this.rough[Math.floor(z) * LONG + Math.floor(x)]! < 1) raw[i] = [x, z]; }
    return raw;
  }
  private plan(a: Trike, g: Goal): boolean {
    const back = g.kind === 'join' ? 0 : 5, via: Spot = [g.x - Math.cos(g.head) * back, clamp(g.z + Math.sin(g.head) * back, NEAR + 0.5, bank(g.x) - 2.6)], near = Math.hypot(a.x - g.x, a.z - g.z) < 9 && Math.abs(turnTo(a.head, Math.atan2(a.z - g.z, g.x - a.x))) < 0.35 && Math.abs(turnTo(a.head, g.head)) < 0.5;
    const way = near || !back ? this.route(a, [g.x, g.z]) : this.route(a, via); if (!way) return false; if (!near && back) for (let i = 1; i <= 5; i++) way.push([via[0] + ((g.x - via[0]) * i) / 5, via[1] + ((g.z - via[1]) * i) / 5]);
    a.path = way; return true;
  }
  private setOff(a: Trike): void { if (!a.goal || !this.plan(a, a.goal)) { a.goal = undefined; a.stay = 3; return; } a.waiting = false; a.start = 0; a.speed = 0; this.play(a, 'halt0', true); }

  // ---------------------------------------------------------------- living through a moment
  private play(a: Trike, act: Act, back = false): void { a.act = act; a.t = 0; a.back = back; }
  private live(a: Trike, dt: number): void {
    a.hunger = Math.min(1, a.hunger + dt / 420); a.thirst = Math.min(1, a.thirst + dt / 300);
    if (a.act === 'walk') { this.walk(a, dt); this.face(a); return; }
    a.t += dt / SECONDS[a.act]; if (a.t < 1) { this.eat(a, dt); return; }
    switch (a.act) {
      case 'halt0': case 'halt5': if (a.back) { a.act = 'walk'; a.phase = a.start; a.t = 0; } else { this.play(a, 'idle'); if (a.waiting) a.stay = this.d.in(1.5, 3); else this.arrive(a); } return;
      case 'lower': this.play(a, a.back ? 'idle' : 'graze'); return;
      case 'stoop': this.play(a, a.back ? 'idle' : 'drink'); return;
      case 'graze': a.t -= 1; if (a.hunger < 0.05 || !(a.goal?.plant?.food && a.goal.plant.food > 0.05)) { a.goal = undefined; a.stay = this.d.in(3, 9); this.play(a, 'lower', true); } return;
      case 'drink': a.t -= 1; if (a.thirst < 0.05) { a.goal = undefined; a.stay = this.d.in(3, 8); this.play(a, 'stoop', true); } return;
      default: a.t -= 1; a.stay -= SECONDS.idle; if (a.stay > 0) return; if (a.waiting && a.goal && a.waits < 4) { this.setOff(a); return; } a.waiting = false; a.waits = 0;
        a.goal = this.choose(a); if (a.goal.kind === 'rest') a.stay = this.d.in(12, 30); else this.setOff(a);
    }
  }
  private eat(a: Trike, dt: number): void { if (a.act === 'graze') { a.hunger = Math.max(0, a.hunger - dt / 75); const p = a.goal?.plant; if (p?.food) p.food = Math.max(0, p.food - dt / 70); a.eaten += dt; } else if (a.act === 'drink') a.thirst = Math.max(0, a.thirst - dt / 26); for (const p of this.land.things) if (p.food !== undefined && p.food < 1) p.food = Math.min(1, p.food + dt / 2400); }
  private arrive(a: Trike): void { const g = a.goal; a.speed = 0; if (g?.kind === 'graze') this.play(a, 'lower'); else if (g?.kind === 'drink') this.play(a, 'stoop'); else { a.goal = undefined; a.stay = this.d.in(4, 12); } }
  /** Someone stands on the way ahead, or will cross it: the one who came second stops and lets the other pass. */
  private held(a: Trike): boolean {
    const [mx, mz] = a.mid, ux = Math.cos(a.head), uz = -Math.sin(a.head);
    return this.all.some((o) => { if (o === a) return false; const moving = o.act === 'walk' && !o.stopping; const close = Math.hypot(o.mid[0] - mx, (o.mid[1] - mz) * 1.2) < 5.2; if (moving && o.id > a.id && !close) return false; const v = moving ? o.speed : 0, c = Math.cos(o.head), n = Math.sin(o.head);
      if ((o.mid[0] - mx) * ux + (o.mid[1] - mz) * uz < 0) return false;
      for (let t = 0; t < 6; t += 1) { const at = this.along(a, t * CRUISE), q = Math.hypot(o.mid[0] + c * v * t - at[0], (o.mid[1] - n * v * t - at[1]) * 1.2); if (q < 4.0) return true; } return false; });
  }
  /** Where the middle of the body will be after so many metres of its way. */
  private along(a: Trike, l: number): Spot { let x = a.x, z = a.z, left = l + 1.3; for (const [X, Z] of a.path) { const d = Math.hypot(X - x, Z - z); if (d >= left) return [x + ((X - x) * left) / d, z + ((Z - z) * left) / d]; left -= d; x = X; z = Z; } return [x, z]; }
  private walk(a: Trike, dt: number): void {
    while (a.path.length > 1 && Math.hypot(a.path[0]![0] - a.x, a.path[0]![1] - a.z) < 2.0) a.path.shift();
    const [tx, tz] = a.path[0]!, g = a.goal!, last = a.path.length === 1, far = Math.hypot(g.x - a.x, g.z - a.z), ux = Math.cos(a.head), uz = -Math.sin(a.head), ahead = (g.x - a.x) * ux + (g.z - a.z) * uz;
    const off = last && far < 1.6 ? turnTo(a.head, g.head) : turnTo(a.head, Math.atan2(-(tz - a.z), tx - a.x)), slow = Math.max(0.25, 1 - Math.abs(off) * 1.5), near = last && far < 2.5 ? Math.max(0.35, far / 2.5) : 1;
    a.speed = Math.max(0.15, a.speed + clamp(CRUISE * slow * near - a.speed, -0.7 * dt, 0.45 * dt)); a.head += clamp(off, -TURN * dt, TURN * dt) * Math.min(1, 0.45 + a.speed / CRUISE);
    const p = a.phase; a.phase += (a.speed * dt) / STRIDE; const c = Math.cos(a.head), n = Math.sin(a.head); a.x += c * a.speed * dt; a.z -= n * a.speed * dt;
    // each foot leaves its mark when it comes down
    for (let i = 0; i < 4; i++) { const at = i * 0.25; if (Math.floor(a.phase - at) > Math.floor(p - at)) { const fore = i % 2, s = i < 2 ? 1 : -1, l = (fore ? 2.34 : 0.14) + STRIDE * 0.34, w = (fore ? 0.72 : 0.56) * s, m = { x: a.x + c * l + n * w, z: a.z - n * l - c * w, at: this.time }; this.steps.push(m); if (fore) this.puffs.push(m); } }
    if (last && (far < 0.5 || (far < 3 && ahead < 0.25))) a.stopping = true; else if (!a.stopping && this.held(a)) { a.stopping = true; a.waiting = true; a.waits++; }
    if (a.stopping && Math.floor(a.phase * 2) > Math.floor(p * 2)) { a.stopping = false; this.play(a, Math.floor(a.phase * 2) % 2 ? 'halt5' : 'halt0'); }
  }
  /** Which of the baked turns to show; it changes only when the body has clearly turned. */
  private face(a: Trike): void { const c = Math.cos(a.head), y = (Math.asin(Math.sin(a.head)) * 180) / Math.PI; if (a.flip ? c > 0.04 : c < -0.04) a.flip = !a.flip; if (Math.abs(y - a.yaw) > 13) a.yaw = clamp(Math.round(y / 20) * 20, -80, 80); }
}
