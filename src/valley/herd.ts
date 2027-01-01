import { bank, Dice, NEAR, WIDTH, type Land, type Thing } from './land';
/** What a Triceratops is doing with its body, as baked by the sculptor. */
export type Act = 'walk' | 'halt0' | 'halt5' | 'idle' | 'lower' | 'graze' | 'stoop' | 'drink';
export type Goal = { kind: 'graze' | 'drink' | 'rest' | 'join'; x: number; z: number; head: number; plant?: Thing; why: string };
const TAU = Math.PI * 2;
const turnTo = (a: number, b: number): number => { const d = (b - a) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
/** Head along x, + towards us. */
export class Trike {
  act: Act = 'idle'; t = 0; back = false; // back: the act is played in reverse (raising the head, setting off)
  phase = 0; speed = 0; hunger: number; thirst: number; stay = 0; goal: Goal | undefined; yaw = 0; flip = false; via: [number, number] | undefined; start = 0; wait = false;
  constructor(readonly id: number, public x: number, public z: number, public head: number, d: Dice) { this.hunger = d.in(0.3, 0.9); this.thirst = d.in(0.2, 0.8); this.stay = d.in(0, 4); this.t = d.in(0, 1); }
}
const STRIDE = 2.5, CRUISE = 1.25, TURN = 0.42; // metres, m/s, radians per second: eight tonnes do not spin
const SECONDS: Record<Act, number> = { walk: 1, halt0: 1.1, halt5: 1.1, idle: 4.2, lower: 1.3, graze: 2.6, stoop: 1.5, drink: 2.4 };
export class Herd {
  readonly all: Trike[] = []; time = 0; readonly steps: { x: number; z: number; at: number; flip: boolean }[] = []; readonly puffs: { x: number; z: number; at: number }[] = [];
  constructor(private readonly land: Land, private readonly d: Dice) {}
  add(x: number, z: number, head: number): Trike { const a = new Trike(this.all.length, x, z, head, this.d); this.all.push(a); return a; }
  step(dt: number): void { this.time += dt; for (const a of this.all) this.live(a, dt); while (this.steps.length > 160 || (this.steps[0] && this.time - this.steps[0].at > 90)) this.steps.shift(); while (this.puffs[0] && this.time - this.puffs[0].at > 1.4) this.puffs.shift(); }

  /** One need leads. A goal once chosen is kept until it is done. */
  private choose(a: Trike): Goal {
    const mates = this.all.filter((o) => o !== a), cx = mates.reduce((s, o) => s + o.x, 0) / Math.max(1, mates.length), cz = mates.reduce((s, o) => s + o.z, 0) / Math.max(1, mates.length);
    if (a.thirst > 0.7 && a.thirst >= a.hunger) { const side = Math.cos(a.head) < 0 ? -1 : 1; let best = a.x, cost = 1e9; for (let x = Math.max(8, a.x - 30); x < Math.min(WIDTH - 8, a.x + 30); x += 2) { const c = Math.abs(x - a.x) + 30 * Number(this.blocked(x, bank(x) - 4, a, 2.4)); if (c < cost) { cost = c; best = x; } } const h = side > 0 ? -Math.PI / 3 : Math.PI + Math.PI / 3; return { kind: 'drink', x: best, z: bank(best) - 2.9, head: h, why: 'צמא' }; }
    if (mates.length && Math.hypot(a.x - cx, a.z - cz) > 26) return { kind: 'join', x: cx - Math.sign(cx - a.x) * 9, z: Math.min(28, Math.max(5, cz + this.d.in(-4, 4))), head: cx > a.x ? 0.2 : Math.PI - 0.2, why: 'התרחק מהעדר' };
    if (a.hunger > 0.35) { let best: Thing | undefined, worth = 0, side = 1; for (const p of this.land.things) { if (!p.food || p.food < 0.25 || mates.some((o) => o.goal?.plant === p)) continue; for (const s of [1, -1]) { const X = p.x - s * REACH, dist = Math.hypot(X - a.x, (p.z - a.z) * 1.2); if (X < 6 || X > WIDTH - 6 || this.blocked(X, p.z, a, 2.2)) continue; const w = p.food / (6 + dist + 0.35 * Math.hypot(p.x - cx, p.z - cz) + (Math.cos(a.head) * s < 0 ? 7 : 0)); if (w > worth) { worth = w; best = p; side = s; } } } if (best) return { kind: 'graze', x: best.x - side * REACH, z: best.z, head: side > 0 ? 0.12 : Math.PI - 0.12, plant: best, why: 'רעב, ויש כאן צמחים נמוכים' }; }
    return { kind: 'rest', x: a.x, z: a.z, head: a.head, why: 'שבע, נח ומשגיח' };
  }
  private blocked(x: number, z: number, me: Trike, r: number): boolean { return this.land.things.some((t) => t.r > 0.45 && !t.food && Math.hypot(t.x - x, t.z - z) < t.r + r) || this.all.some((o) => o !== me && Math.hypot(o.x - x, (o.z - z) * 1.3) < 5.5); }

  private play(a: Trike, act: Act, back = false): void { a.act = act; a.t = 0; a.back = back; }
  private live(a: Trike, dt: number): void {
    a.hunger = Math.min(1, a.hunger + dt / 260); a.thirst = Math.min(1, a.thirst + dt / 210);
    a.t += a.act === 'walk' ? 0 : dt / SECONDS[a.act];
    const over = a.t >= 1;
    if (a.act === 'walk') { this.walk(a, dt); }
    else if (a.act === 'halt0' || a.act === 'halt5') { if (over) { if (a.back) { a.act = 'walk'; a.phase = a.start; } else { this.play(a, 'idle'); this.arrive(a); } } }
    else if (a.act === 'lower' || a.act === 'stoop') { if (over) { if (a.back) this.play(a, 'idle'); else this.play(a, a.act === 'lower' ? 'graze' : 'drink'); } }
    else { if (over) { a.t -= 1; }
      if (a.act === 'graze') { a.hunger = Math.max(0, a.hunger - dt / 22); const p = a.goal?.plant; if (p?.food) p.food = Math.max(0, p.food - dt / 60); if (over && (a.hunger < 0.06 || !p?.food || p.food < 0.05)) { this.play(a, 'lower', true); a.goal = undefined; a.stay = this.d.in(2, 6); } }
      else if (a.act === 'drink') { a.thirst = Math.max(0, a.thirst - dt / 14); if (over && a.thirst < 0.04) { this.play(a, 'stoop', true); a.goal = undefined; a.stay = this.d.in(2, 5); } }
      else { a.stay -= dt; if (a.stay <= 0 && over) { const g = this.choose(a); a.goal = g; if (g.kind === 'rest') a.stay = this.d.in(6, 14); else if (Math.hypot(g.x - a.x, g.z - a.z) < 0.7) this.arrive(a); else { a.via = this.entry(a, g); a.start = 0; this.play(a, 'halt0', true); } } }
    }
    this.face(a);
  }
  /** Come in along the line in which it wants to stand. */
  private entry(a: Trike, g: Goal): [number, number] | undefined { if (g.kind === 'join') return undefined; const back = 6, x = g.x - Math.cos(g.head) * back, z = g.z + Math.sin(g.head) * back; return Math.hypot(a.x - g.x, a.z - g.z) < 5 && Math.abs(turnTo(a.head, g.head)) < 0.5 ? undefined : [x, Math.min(bank(x) - 2.5, Math.max(NEAR, z))]; }
  private arrive(a: Trike): void { const g = a.goal; a.speed = 0; if (!g) { a.stay = 2; return; } if (g.kind === 'graze') this.play(a, 'lower'); else if (g.kind === 'drink') this.play(a, 'stoop'); else { a.goal = undefined; a.stay = this.d.in(3, 8); } }
  private walk(a: Trike, dt: number): void {
    const g = a.goal!; if (a.via && Math.hypot(a.via[0] - a.x, a.via[1] - a.z) < 2.4) a.via = undefined; const [tx, tz] = a.via ?? [g.x, g.z]; let dx = tx - a.x, dz = tz - a.z; const far = Math.hypot(dx, dz);
    // around what stands in the way, on the shorter side
    const ux = Math.cos(a.head), uz = -Math.sin(a.head);
    for (const o of [...this.land.things.filter((t) => t.r > 0.45 && t !== g.plant), ...this.all.filter((q) => q !== a).map((q) => ({ x: q.x, z: q.z, r: 2.6 }))]) { const ox = o.x - a.x, oz = o.z - a.z, along = ox * ux + oz * uz, off = ox * -uz + oz * ux, clear = o.r + 2.1; if (along > -1 && along < 9 && along < far + 1 && Math.abs(off) < clear) { const k = (clear - Math.abs(off)) / clear * (1 - Math.max(0, along) / 9) * 12, s = off > 0 ? -1 : 1; dx += -uz * s * k; dz += ux * s * k; } }
    const want = Math.atan2(-dz, dx), off = turnTo(a.head, want), slow = Math.max(0.35, 1 - Math.abs(off) * 0.75);
    const near = !a.via && far < 2.2 ? Math.max(0.35, far / 2.2) : 1; a.speed += Math.max(-0.7 * dt, Math.min(0.45 * dt, CRUISE * slow * near - a.speed)); a.speed = Math.max(0.2, a.speed);
    a.head += Math.max(-TURN * dt, Math.min(TURN * dt, off)) * Math.min(1, 0.45 + a.speed / CRUISE); const p = a.phase; a.phase += (a.speed * dt) / STRIDE; a.x += Math.cos(a.head) * a.speed * dt; a.z -= Math.sin(a.head) * a.speed * dt; a.z = Math.max(NEAR, a.z);
    // each foot leaves its mark when it comes down
    const at = [0, 0.25, 0.5, 0.75]; for (let i = 0; i < 4; i++) if (Math.floor(a.phase - at[i]!) > Math.floor(p - at[i]!)) { const fore = i % 2, s = i < 2 ? 1 : -1, l = (fore ? 2.34 : 0.14) + STRIDE * 0.34, w = (fore ? 0.72 : 0.56) * s, c = Math.cos(a.head), n = Math.sin(a.head); this.steps.push({ x: a.x + c * l - n * w * 1, z: a.z - n * l - c * w, at: this.time, flip: c < 0 }); if (fore) this.puffs.push({ x: a.x + c * l, z: a.z - n * l - c * w, at: this.time }); }
    const done = !a.via && (far < 0.45 || (far < 2.5 && (dx * ux + dz * uz) < 0.1)); if ((done || a.wait) && Math.floor(a.phase * 2) > Math.floor(p * 2)) { const half = Math.floor(a.phase * 2) % 2; a.wait = false; this.play(a, half ? 'halt5' : 'halt0'); } else if (done) a.wait = true;
  }
  /** Which of the baked turns to show; it changes only when the body has clearly turned. */
  private face(a: Trike): void { const c = Math.cos(a.head), y = (Math.asin(Math.sin(a.head)) * 180) / Math.PI; if (a.flip ? c > 0.04 : c < -0.04) a.flip = !a.flip; if (Math.abs(y - a.yaw) > 13) a.yaw = Math.max(-80, Math.min(80, Math.round(y / 20) * 20)); }
}
export const REACH = 3.95;
