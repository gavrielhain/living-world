import { catches, bodyOf, type Body } from '../sim/body';
import { hash2, Rng } from '../sim/rng';
import { T, planOf, type Genome, type Plan } from '../sim/traits';
import type { Act } from '../art/life/creature';
import type { Thing } from '../art/life/village';
import { Mind, mindLevel, type Deed, type Mem, type MindSave } from './mind';

/**
 * The watched place. Its numbers become individuals, and every individual does
 * what its genes and its needs tell it: it smells, sees, hunts, hides, courts,
 * sleeps. Nothing moves without a reason, and the reason can be read by tapping.
 * No drawing here, so whole days can be tested without a screen.
 */
export type Food = 'gas' | 'soup' | 'dead' | 'light' | 'prey';
export interface Resident { id: number; name: string; many: string; genome: Genome; root: number; mass: number; share: number; main: Food; hunter: number; prey: number; born: number }
export type Mode = 'swim' | 'walk' | 'fixed' | 'drift' | 'fly';
export interface Kind extends Resident { body: Body; plan: Plan; mode: Mode; L: number; want: number; weight: number; v: (k: keyof typeof T) => number; eats: Map<number, number>; fearedBy: Map<number, number>; pace: number; sight: number; nightly: boolean; micro: boolean }
export type Why =
  | 'flee' | 'shell' | 'still' | 'dig' | 'bunch' | 'stalk' | 'chase' | 'ambush' | 'eat' | 'graze' | 'smell' | 'crumb' | 'carcass' | 'sift' | 'bask' | 'rise' | 'sink' | 'vent' | 'soup' | 'school' | 'court' | 'mate' | 'split' | 'brood'
  | 'guard' | 'mother' | 'rival' | 'sleep' | 'den' | 'drift' | 'digest' | 'seek' | 'stand' | 'snatch' | 'shut' | 'grow' | 'lost' | 'come' | 'dead' | 'old' | 'starve' | 'heal' | 'home' | 'talk' | 'build' | 'fire' | 'carry'
  | 'recall' | 'avoid' | 'pal' | 'look' | 'mourn' | 'play' | 'heard' | 'nurse' | 'safe';
export interface Agent {
  id: number; k: Kind; x: number; y: number; vx: number; vy: number; face: 1 | -1; tilt: number; heading: number;
  size: number; // 0.45 newborn .. 1 grown
  energy: number; age: number; span: number; sex: 0 | 1; kids: number; mother: number; born: number;
  act: Act; t: number; why: Why; other: number; about: number; // agent and species it has in mind
  tx: number; ty: number; haste: number; until: number; think: number;
  wind: number; // breath left for running
  rest: number; // earliest time to breed again
  /** in the air right now (for those who fly) */ air?: boolean; /** a roof or a crown it calls its own: x, y, and how near to us */ roost?: [number, number, number];
  fade: number; gone: boolean; dead: number; cause?: Why; by?: number;
  kept: boolean; home: [number, number]; bite: number; name?: string; person?: number; mind?: Mind; /** seconds it has stood frozen; patience comes back slowly */ hid: number; /** who was really after it */ hunter: number; /** last warning it ran from */ alarm: number;
}
export interface Crumb { x: number; y: number; k: number; kind: 'snow' | 'meat' | 'fruit' | 'seed'; left: number; ph: number }
export interface Arena {
  w: number; h: number; medium: 'water' | 'air' | 'pore';
  floor: (x: number) => number; bottom: number;
  solid: (x: number, y: number) => boolean;
  rocks: { x: number; y: number; r: number }[];
  perches: { x: number; y: number; r: number }[];
  vents: { x: number; y: number; r: number }[];
}
/** Something a people built here. */
export interface Built { what: Thing; x: number; y: number; L: number; style: number; wet: boolean; seed: number; lit: boolean }
export interface Hamlet { species: number; size: number; style: number; skills: string[]; seed: number }
export type Note = { what: 'birth' | 'death' | 'hunt' | 'escape' | 'mate' | 'rival' | 'come'; a: Agent; b?: Agent; cause?: Why };

const LONG = [6, 8, 10, 12, 14, 15, 20, 28, 40, 58, 78, 104];
export function kindOf(r: Resident, micro: boolean, air = false): Kind {
  const body = bodyOf(r.genome), v = (k: keyof typeof T): number => r.genome[T[k]]!, plan = body.plan, size = v('size');
  const walker = (air && (plan === 'squid' || plan === 'jelly' || plan === 'fish')) || plan === 'bug' || plan === 'snail' || plan === 'worm' || plan === 'beast' || plan === 'folk';
  const mode: Mode = body.fixed || plan === 'film' || (air && (plan === 'ball' || plan === 'cell')) ? 'fixed' : plan === 'flyer' || (plan === 'bug' && v('wings') >= 2 && body.land) ? 'fly' : walker ? 'walk' : plan === 'jelly' || (!micro && plan === 'ball') ? 'drift' : 'swim';
  let L = LONG[size]!;
  if (plan === 'tree') L = 120 + v('stem') * 12 + size * 4; else if (plan === 'weed') L = Math.max(30, L * (1 + v('stem') * 0.28)); else if (plan === 'fern') L = Math.max(30, L * 1.15); else if (plan === 'moss' || plan === 'film') L = Math.max(24, Math.min(44, L * 1.2)); else if (body.fixed) L = Math.max(26, L * 1.15);
  if (air && (plan === 'ball' || plan === 'cell')) L = Math.min(L, plan === 'cell' ? 12 : 22); // a ball of cells rests on wet ground
  if (plan === 'folk') L = Math.max(46, Math.min(70, L));
  if (micro) L = plan === 'cell' ? 30 : 34 + size * 5;
  const herd = v('herd'), few = size >= 9 ? 0.5 : size >= 7 ? 0.8 : 1;
  const want = Math.max(1, Math.min(micro ? 16 : body.fixed ? 24 : 14 + herd * 4, Math.round((1.2 + 3.4 * Math.log10(1 + r.mass * 14)) * few * (1 + herd * 0.45) * (plan === 'tree' ? 0.7 : body.fixed ? 2 : 1))));
  return {
    ...r, body, plan, mode, L: Math.round(L), want, weight: r.mass / want, v, eats: new Map(), fearedBy: new Map(), micro,
    pace: micro ? 9 + body.speed * 16 : (9 + 15 * Math.min(3.4, body.speed)) * (0.62 + L / 90), sight: micro ? 90 : 46 + 34 * Math.min(4, body.sense) + L * 0.5,
    nightly: v('eyes') >= 2 && v('ears') + v('smell') > 2 && r.id % 3 === 0,
  };
}
const wrap = (d: number, w: number): number => d - Math.round(d / w) * w;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

export class Stage {
  readonly agents: Agent[] = [];
  readonly crumbs: Crumb[] = [];
  kinds: Kind[] = [];
  notes: Note[] = [];
  /** Changes in the numbers of this place: species id -> living weight gained or lost. */
  readonly owed = new Map<number, number>();
  /** How much faster than life they live. */
  rush = 1;
  night = 0;
  tick = 0;
  time = 0;
  private next: number;
  private readonly rng: Rng;
  private byId = new Map<number, Agent>();
  constructor(readonly arena: Arena, seed: string, readonly micro = false) {
    this.rng = Rng.from('stage' + seed);
    this.next = 1 + Rng.from('faces' + seed).int(1, 9000) * 1000; // no two places have the same faces
  }
  // ---- a village: always built the same way in the same place
  readonly built: Built[] = [];
  /** Villagers who have just stopped to talk, for the app to listen to. */
  readonly chats: [Agent, Agent][] = [];
  private townsfolk = new Map<number, Built>();
  /** The middle of the village, if there is one. */
  get square(): Built | undefined { return this.built.find((b) => b.what === 'hearth'); }
  raise(towns: Hamlet[]): void {
    this.built.length = 0; this.townsfolk.clear();
    const A = this.arena, wet = A.medium !== 'air', r = Rng.from(`village${A.w}/${towns[0]?.seed ?? 0}`);
    towns.slice(0, 2).forEach((t, i) => {
      const cx = A.w * (0.3 + 0.5 * i), lit = t.skills.includes('fire'), put = (what: Thing, dx: number, deep: number, L: number): void => { const x = (((cx + dx) % A.w) + A.w) % A.w, top = A.floor(x); this.built.push({ what, x, y: top + 6 + deep * (A.bottom - top - 12), L, style: t.style, wet, seed: t.seed * 31 + this.built.length, lit }); };
      put('hearth', 0, 0.36, 62);
      this.townsfolk.set(t.species, this.built.at(-1)!);
      const n = Math.max(3, Math.min(7, Math.round(1.5 + Math.log2(Math.max(2, t.size)) * 0.6))), side = [-92, 96, -4, -196, 204, -300, 306];
      for (let q = 0; q < n; q++) put('hut', side[q]! + r.range(-9, 9), q === 2 ? 0.02 : 0.1 + r.next() * 0.16, r.range(104, 124));
      if (t.skills.includes('pots')) put('pots', -50, 0.44, 40);
      if (t.skills.includes('marks')) put('mark', 52, 0.22, 66);
      if (t.skills.includes('fields')) { put('field', 176, 0.72, 96); put('field', 288, 0.66, 96); }
      if (t.skills.includes('boats')) put('boat', -176, 0.8, 82);
      put('rack', -262, 0.55, 58);
    });
    for (const a of this.agents) if (a.k.mode === 'fixed' && this.crowds(a.x, a.y, a.k.L)) a.gone = true;
  }
  private crowds(x: number, y: number, L: number): boolean {
    return this.built.some((b) => Math.abs(wrap(b.x - x, this.arena.w)) < b.L * 0.42 + L * (L > 100 ? 0.3 : 0.2) && y > b.y - 12 && y < b.y + Math.max(24, L * 0.5));
  }
  /** A day among those who speak: work, company, and the evening around the light. */
  private townsman(a: Agent, fire: Built): void {
    const A = this.arena, r = this.rng, k = a.k, walk = k.mode === 'walk', at = (b: Built, dx: number, up = 0): [number, number] => { const x = b.x + dx; return [x, walk ? clamp(b.y + 3 + up * 0.2, A.floor(x) + 6, A.bottom) : clamp(b.y - b.L * 0.2 - up, 50, A.floor(x) + 10)]; };
    const huts = this.built.filter((b) => b.what === 'hut' && b.style === fire.style), hut = huts[a.id % Math.max(1, huts.length)] ?? fire;
    a.home = at(hut, 10); if (!walk) this.nest(a);
    if (a.haste > 0 && (a.why === 'carry' || a.why === 'build' || a.why === 'fire' || a.why === 'talk') && this.dist(a, { x: a.tx, y: a.ty }) > 9) return;
    if (this.night > 0.35) { const n = (a.id * 5) % 9, side = n % 2 ? 1 : -1, [x, y] = at(fire, side * (34 + n * 7), (n % 3) * 8); if (Math.abs(wrap(x - a.x, A.w)) + Math.abs(y - a.y) > 14) this.go(a, 'fire', x, y, 0.5); else { this.stay(a, 'fire', 'idle', 4 + r.next() * 5); a.face = side > 0 ? -1 : 1; } return; }
    const near = this.nearest(a, (o) => o.k === k && o.why !== 'sleep' && o.haste === 0, k.L * 1.6);
    if (near && a.why !== 'talk') { a.face = this.side(a, near) > 0 ? -1 : 1; near.face = a.face > 0 ? -1 : 1; this.stay(a, 'talk', 'idle', 3 + r.next() * 4, near); if (a.person && near.person) { this.chats.push([a, near]); if (this.chats.length > 4) this.chats.shift(); } return; }
    if (a.why === 'talk' && a.person && r.chance(0.5)) { const o = this.nearest(a, (q) => q.k === k && !!q.person && q.why !== 'sleep', 600); if (o) { this.go(a, 'talk', o.x + (this.side(a, o) > 0 ? -1 : 1) * k.L * 0.9, o.y, 0.5, 'move', o); return; } }
    const work = this.built.filter((b) => b.what !== 'hut'), job = r.chance(0.5) ? r.pick(work) : hut, [x, y] = at(job, (r.chance(0.5) ? 1 : -1) * r.range(12, job.L * 0.4), r.range(0, 22));
    if (this.dist(a, { x, y }) < 16) this.stay(a, 'build', 'eat', 2 + r.next() * 3); else this.go(a, job === hut ? 'carry' : job.what === 'hearth' ? 'talk' : 'build', x, y, 0.5);
  }
  /** Both stay where they are until they have finished. */
  hold(a: Agent, b: Agent, s: number): void { a.face = this.side(a, b) > 0 ? -1 : 1; b.face = a.face > 0 ? -1 : 1; this.stay(a, 'talk', 'idle', s, b); this.stay(b, 'talk', 'idle', s, a); }
  find(id: number): Agent | undefined {
    return this.byId.get(id);
  }
  /** Give the place its living: counts follow the numbers of the planet. */
  fill(list: Resident[], quiet = true): void {
    const was = new Map(this.kinds.map((k) => [k.id, k]));
    const air = this.arena.medium === 'air';
    if (air) list = list.filter((r) => !['jelly', 'squid', 'fish', 'weed', 'polyp', 'sponge'].includes(planOf(r.genome)) || r.genome[T.lungs]! > 0 || r.genome[T.skin]! > 1); // a few are washed ashore, but nobody hovers over the grass
    this.kinds = list.map((r) => { const k = kindOf(r, this.micro, air), o = was.get(r.id); if (this.townsfolk.has(r.id)) k.want = Math.max(7, Math.min(12, k.want)); return o && o.genome.every((g, i) => g === r.genome[i]) ? Object.assign(o, { mass: r.mass, share: r.share, main: r.main, name: r.name, want: k.want, weight: k.weight }) : k; });
    for (const a of this.kinds) {
      a.eats.clear(); a.fearedBy.clear();
      for (const b of this.kinds) { if (a === b) continue; const e = catches(a.body, b.body); if (e > 0.05) a.eats.set(b.id, e); const f = catches(b.body, a.body); if (f > 0.05 && !a.body.fixed) a.fearedBy.set(b.id, f); }
    }
    for (const a of this.agents) { const k = this.kinds.find((q) => q.id === a.k.id); if (k) a.k = k; else if (!a.dead) a.gone = true; }
    for (const k of [...this.kinds].sort((a, b) => b.L - a.L)) {
      const have = this.agents.filter((a) => a.k === k && !a.dead && !a.gone).length;
      for (let i = have; i < k.want; i++) this.settle(k, quiet);
    }
  }
  /** A new face: on its perch, or swimming in from beyond the edge. */
  settle(k: Kind, quiet: boolean, at?: [number, number]): Agent | undefined {
    const p = at ?? this.seat(k);
    if (!p) return undefined;
    const r = this.rng, a = this.make(k, p[0], p[1]);
    a.age = r.range(0.15, 0.7) * a.span; a.size = r.chance(0.2) ? r.range(0.6, 0.9) : 1; a.energy = r.range(0.45, 0.9); a.fade = quiet ? 0 : 1; a.born = this.tick - Math.round((a.age / a.span) * lifeTicks(k)); a.rest = this.time + r.range(4, 50);
    if (!quiet) { a.why = 'come'; this.notes.push({ what: 'come', a }); }
    a.mind?.tell('come', a.age / a.span); if (a.size >= 1) a.mind?.tell('grown', 0.2);
    return a;
  }
  private make(k: Kind, x: number, y: number): Agent {
    const r = this.rng, face = r.chance(0.5) ? 1 : -1;
    const a: Agent = {
      id: this.next++, k, x, y, vx: 0, vy: 0, face, tilt: 0, heading: face > 0 ? 0 : Math.PI, size: 1, energy: 0.7, age: 0, span: (k.body.fixed ? 900 : 260) * (0.8 + r.next() * 0.5) * (1 + k.v('size') * 0.05), sex: r.chance(0.5) ? 1 : 0, kids: 0, mother: 0, born: this.tick,
      act: 'idle', t: r.next(), why: 'stand', other: 0, about: 0, tx: x, ty: y, haste: 0.5, until: 0, think: this.time + r.next() * 0.8, wind: 1, rest: this.time + 20, fade: 1, gone: false, dead: 0, kept: false, home: [x, y], bite: 0, hid: 0, hunter: 0, alarm: -99,
    };
    this.wake(a);
    this.agents.push(a);
    this.byId.set(a.id, a);
    return a;
  }
  private wake(a: Agent): void { const l = mindLevel(a.k); if (l) a.mind = new Mind(a.id, a.k, l); else delete a.mind; }
  adopt(k: Kind, id: number, mind?: MindSave): Agent | undefined { // someone we already know comes back to the stage
    const a = this.settle(k, true);
    if (a) { this.byId.delete(a.id); a.id = id; this.next = Math.max(this.next, id + 1); this.byId.set(id, a); a.kept = true; this.wake(a); if (mind) { a.age = mind.age * a.span; a.born = this.tick - Math.round(mind.age * lifeTicks(k)); a.kids = mind.kids; a.size = mind.size; a.energy = mind.energy; a.sex = mind.sex; a.mind?.restore({ ...mind, mem: mind.mem.map((m) => ({ ...m, at: m.at - mind.at })), at: 0 }); } }
    return a;
  }
  private seat(k: Kind): [number, number] | null {
    const { arena: A, rng: r } = this;
    if (k.mode === 'fixed') {
      let best: [number, number] | null = null, score = -1e9;
      const foot = k.L * (k.plan === 'tree' ? 0.34 : 0.36);
      for (let i = 0; i < 46; i++) {
        const perch = A.perches.length && !k.micro && k.plan !== 'tree' && r.chance(0.62) ? r.pick(A.perches) : undefined;
        const x = perch ? perch.x + r.range(-0.4, 0.4) * perch.r : r.range(0, A.w), top = A.floor(x);
        let y = perch ? perch.y + 2 : top + 8 + Math.pow(r.next(), k.L > 90 ? 1.8 : 0.9) * (A.bottom - top - 14);
        if (k.micro) { y = r.range(80, A.h - 80); if (!A.solid(x, y + 8) || A.solid(x, y - 10)) continue; }
        else if (!perch && A.rocks.some((q) => Math.abs(wrap(q.x - x, A.w)) < q.r * 1.1 && y > q.y - q.r * 1.2 && y < q.y + q.r * 0.5)) continue;
        if (this.built.length && !k.micro && this.crowds(x, y, k.L)) continue;
        let near = 99;
        for (const o of this.agents) { if (o.k.mode !== 'fixed' || o.gone) continue; const d = Math.abs(wrap(o.x - x, A.w)) + Math.abs(o.y - y) * 1.7; near = Math.min(near, d / (foot + o.k.L * (o.k.plan === 'tree' ? 0.3 : 0.34))); }
        // kin like to stand together, but not on each other's toes
        let kin = 0; for (const o of this.agents) if (o.k === k && Math.abs(wrap(o.x - x, A.w)) < k.L * 2.6) kin++;
        const s = Math.min(1.1, near) * 3 + Math.min(3, kin) * 0.35 + (perch ? 0.5 : 0) + r.next() * 0.5;
        if (s > score) { score = s; best = [x, y]; }
      }
      return score > 1.5 || this.agents.length < 12 ? best : null;
    }
    for (let i = 0; i < 40; i++) {
      const x = r.range(0, A.w), top = A.floor(x);
      const y = k.mode === 'walk' ? r.range(top + 10, A.bottom) : k.micro ? r.range(60, A.h - 60) : A.medium === 'air' ? r.range(top - 190, top - 40) : r.range(Math.max(50, top - 330), top + 10);
      if (!A.solid(x, y)) return [x, y];
    }
    return null;
  }

  // ---------------------------------------------------------------- the clock
  step(dt: number, night = 0): void {
    dt = Math.min(dt, 0.1);
    this.time += dt;
    this.night += (night - this.night) * Math.min(1, dt * 0.25);
    for (let i = 0; i < this.plans.length; i++) if (this.plans[i]!.at <= this.time) this.plans.splice(i--, 1)[0]!.f();
    this.world(dt);
    for (const a of [...this.agents]) this.live(a, dt);
    for (let i = this.agents.length - 1; i >= 0; i--) { const a = this.agents[i]!; if (a.fade >= 1 && (a.gone || a.dead > 1.5)) { this.agents.splice(i, 1); this.byId.delete(a.id); } }
  }
  /** Things that fall, rot and ripen. */
  private world(dt: number): void {
    const { arena: A, rng: r, crumbs } = this;
    const rain = A.medium === 'air' ? 0.25 : this.micro ? 2.2 : 1.1;
    if (crumbs.length < (this.micro ? 46 : 60) && r.chance(rain * dt)) {
      if (A.medium === 'air') { const t = this.pick((a) => a.k.mode === 'fixed' && a.size > 0.8 && (a.k.plan === 'tree' || a.k.v('flower') > 0)); if (t) crumbs.push({ x: t.x + r.range(-0.2, 0.2) * t.k.L, y: t.y + r.range(4, 12), k: r.int(0, 5), kind: 'fruit', left: 40, ph: r.next() * 6 }); }
      else crumbs.push({ x: r.range(0, A.w), y: this.micro ? r.range(20, 120) : Math.max(20, A.floor(0) - 360), k: r.int(0, 5), kind: 'snow', left: 60, ph: r.next() * 6 });
    }
    for (let i = crumbs.length - 1; i >= 0; i--) {
      const c = crumbs[i]!;
      c.left -= dt;
      if (A.medium !== 'air') { const end = this.micro ? A.h - 30 : A.floor(c.x) + 14 + c.ph * 14, sink = c.kind === 'meat' ? 11 : 6.5; if (c.y < end && !A.solid(c.x, c.y + 3)) { c.y += sink * dt; c.x += (Math.sin(this.time * 0.7 + c.ph) * 4 + this.flow(c.x) * 5) * dt; } }
      c.x = ((c.x % A.w) + A.w) % A.w;
      if (c.left <= 0) crumbs.splice(i, 1);
    }
    // numbers keep their promise: if many were lost, others arrive from next door
    if (r.chance(dt * 0.35)) for (const k of this.kinds) { const n = this.agents.filter((a) => a.k === k && !a.dead && !a.gone).length; if (n < k.want * 0.55 && k.mass > 0.01) { const edge = this.edge(k); this.settle(k, false, k.mode === 'fixed' ? undefined : edge); break; } }
  }
  /** Where the eye of the player is, so that newcomers enter from outside the picture. */
  eye = 0;
  private edge(k: Kind): [number, number] | undefined {
    const p = this.seat(k);
    return p ? [(((this.eye + (this.rng.chance(0.5) ? 1 : -1) * 190) % this.arena.w) + this.arena.w) % this.arena.w, p[1]] : undefined;
  }
  flow(x: number): number {
    return 0.16 + Math.sin(x * 0.016 - this.time * 0.95) * 0.5 + Math.sin(x * 0.006 - this.time * 0.37 + 1.3) * 0.34;
  }
  private pick(ok: (a: Agent) => boolean): Agent | undefined {
    const l = this.agents.filter((a) => !a.dead && !a.gone && ok(a));
    return l.length ? this.rng.pick(l) : undefined;
  }
  private dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
    return Math.hypot(wrap(b.x - a.x, this.arena.w), b.y - a.y);
  }

  // ---------------------------------------------------------------- one life
  private live(a: Agent, dt: number): void {
    const k = a.k, quick = dt * this.rush;
    a.t += dt / seconds(a);
    if (a.dead) {
      a.dead += quick / 26; // a body lies there, and others eat from it
      if (a.act === 'die' && a.t > 0.99) a.t = 0.99;
      if (a.dead > 1.2) a.fade = Math.min(1, a.fade + dt * 0.7);
      if (k.mode === 'fly' && this.arena.medium === 'air') { a.roost = undefined; const g = this.perch(a) + k.L * 0.14; if (a.y < g) a.y = Math.min(g, a.y + 90 * dt); }
      if (this.arena.medium !== 'air' && k.mode !== 'fixed') { const g = this.micro ? 1e9 : this.arena.floor(a.x) + 16; if (a.y < g && !this.arena.solid(a.x, a.y + 4)) a.y += 9 * dt; }
      return;
    }
    if (a.gone) { a.fade = Math.min(1, a.fade + dt * 0.6); if (a.fade >= 1) return; } else a.fade = Math.max(0, a.fade - dt * 1.1);
    a.age += quick;
    const calm = a.act === 'sleep' ? 0.45 : a.act === 'move' ? 1 + a.haste * 0.5 : 0.8;
    a.energy -= (quick / (k.body.fixed ? 190 : 112 + k.v('size') * 6)) * calm * (1 - 0.1 * k.v('store'));
    if (a.size < 1) a.size = Math.min(1, a.size + (quick / (k.body.fixed ? 75 : 55)) * (a.energy > 0.35 ? 0.55 : 0.1));
    a.wind = clamp(a.wind + (a.haste > 1.1 ? -dt * (0.3 - 0.04 * k.v('blood') - 0.03 * k.v('oxy')) : dt * 0.13), 0, 1);
    if (a.mind && a.size >= 1 && a.age < a.span * 0.6) this.mark(a, 'grown', true); if (a.mind && a.age > a.span * 0.82) this.mark(a, 'old', true);
    a.hid = a.why === 'still' ? a.hid + dt : Math.max(0, a.hid - dt * 0.35);
    this.feed(a, quick);
    if (a.energy <= 0) { this.die(a, 'starve'); return; }
    if (a.age > a.span) { this.die(a, 'old'); return; }
    a.energy = Math.min(1, a.energy);
    if (this.time >= a.think) { a.think = this.time + 0.28 + this.rng.next() * 0.3; this.decide(a); }
    this.move(a, dt);
  }
  /** What comes in by itself wherever the body now is. */
  private feed(a: Agent, dt: number): void {
    const k = a.k, A = this.arena, day = 1 - this.night * 0.85;
    if (k.main === 'light') { const high = k.mode === 'fixed' || A.medium === 'air' ? 1 : clamp(1.25 - a.y / A.h, 0.3, 1); a.energy += dt * 0.024 * day * high; }
    if (k.main === 'soup') a.energy += dt * 0.017;
    if (k.main === 'gas') { let near = 0; for (const v of A.vents) near = Math.max(near, 1 - Math.hypot(wrap(v.x - a.x, A.w), (v.y - a.y) * 0.7) / 190); a.energy += dt * (0.008 + 0.022 * clamp(near, 0, 1)); }
    if (k.main === 'dead' && k.mode === 'fixed') a.energy += dt * 0.012;
    if (k.v('filter') && A.medium !== 'air') a.energy += dt * 0.0165 * (k.mode === 'fixed' ? 1 : 0.9);
    if (k.mode === 'fixed' && k.v('hunt') && k.main === 'prey') a.energy += dt * 0.006;
  }

  // ---------------------------------------------------------------- deciding
  private go(a: Agent, why: Why, x: number, y: number, haste: number, act: Act = 'move', other?: Agent): void {
    const A = this.arena;
    a.why = why; a.tx = ((x % A.w) + A.w) % A.w; a.ty = y; a.haste = haste; a.other = other?.id ?? 0; a.about = other?.k.id ?? 0;
    this.play(a, act);
  }
  private play(a: Agent, act: Act): void { if (a.act !== act) { a.act = act; a.t = act === 'die' || act === 'birth' || act === 'eat' ? 0 : a.t % 1; } }
  private stay(a: Agent, why: Why, act: Act, secs: number, other?: Agent): void { this.go(a, why, a.x, a.y, 0, act, other); a.until = this.time + secs; }

  private decide(a: Agent): void {
    const k = a.k, v = k.v, now = this.time;
    if (k.mode === 'fixed') return this.root(a);
    // 1. danger first
    let foe: Agent | undefined, near = 1e9;
    if (k.fearedBy.size) for (const o of this.agents) {
      const e = o.dead || o.gone ? undefined : k.fearedBy.get(o.k.id);
      if (!e || o.size < 0.7 || o.act === 'sleep') continue;
      const d = this.dist(a, o), onMe = o.other === a.id && (o.why === 'chase' || o.why === 'stalk'), hunts = o.why === 'stalk' || o.why === 'chase' || o.why === 'ambush';
      // two that could eat each other: the one with the better chance does not step aside
      if (!onMe && (k.eats.get(o.k.id) ?? 0) * a.size >= e * o.size) continue;
      const ease = hunts ? 1 : (o.energy > 0.62 ? 0.5 : 0.85) * (0.55 + 0.6 * Math.min(0.75, a.energy)); // whoever is full is no danger, and hunger makes brave
      const seen = k.sight * (o.why === 'stalk' ? 0.42 : o.why === 'ambush' ? 0.15 : o.why === 'chase' ? 1.15 : 0.5) * (a.act === 'sleep' ? 0.4 : 1) * (a.mind?.wary(o.k.id) ?? 1) * ease + (onMe ? 14 : 0);
      if (d < seen && d < near) { near = d; foe = o; if (onMe) a.hunter = o.id; }
    }
    if (foe) { if (a.mind && a.about !== foe.k.id) { this.remember(a, 'danger', foe, -0.45); if (foe.why === 'chase' || foe.why === 'stalk') this.warn(a, foe); } this.escape(a, foe, near); return; }
    if ((a.why === 'flee' || a.why === 'bunch') && near > k.sight * 1.3) { a.why = 'safe'; a.until = now + 1.2; this.play(a, 'idle'); a.haste = 0; const o = this.find(a.hunter); a.hunter = 0; if (o) { this.remember(a, 'escape', o, -0.6); this.mark(a, 'escape', false, o); this.notes.push({ what: 'escape', a, ...(o ? { b: o } : {}) }); } return; }
    if ((a.why === 'mourn' || a.why === 'heard') && (now < a.until || (a.haste > 0 && this.dist(a, { x: a.tx, y: a.ty }) > k.L * 0.7 && now < a.until + 9))) return;
    if (a.why === 'mourn' && a.haste > 0) { const o = this.find(a.other); this.stay(a, 'mourn', 'idle', 6 + this.rng.next() * 5, o); return; }
    if ((a.why === 'lost' || a.why === 'safe' || a.why === 'shell' || a.why === 'still' || a.why === 'dig') && now < a.until) return;
    // 2. children
    if (v('care') && a.kids) { const kid = this.agents.find((o) => o.mother === a.id && !o.dead && o.size < 0.8); if (kid) { const bad = this.agents.find((o) => !o.dead && kid.k.fearedBy.has(o.k.id) && this.dist(kid, o) < kid.k.sight * 1.1); if (bad && bad.k.v('size') <= v('size') + 1) { this.go(a, 'guard', bad.x, bad.y, 1.5, 'fight', bad); this.mark(kid, 'saved', false, bad); if (this.dist(a, bad) < a.k.L * 0.8) { bad.why = 'lost'; bad.about = a.k.id; this.go(bad, 'flee', bad.x + Math.sign(wrap(bad.x - a.x, this.arena.w)) * 120, bad.y - 10, 1.3, 'fear', a); } return; } } }
    // the young eat first: whoever cares goes over and shares
    if (v('care') && a.kids && a.energy > 0.5 && a.haste < 1.2) {
      const kid = a.why === 'nurse' ? this.find(a.other) : this.agents.find((o) => o.mother === a.id && !o.dead && o.size < 0.8 && o.energy < 0.6 && this.dist(a, o) < 260);
      if (kid && !kid.dead && !(a.why === 'nurse' && a.haste === 0)) {
        if (this.dist(a, kid) > (k.L + kid.k.L * kid.size) * 0.42) { this.go(a, 'nurse', kid.x - this.side(kid, a) * -k.L * 0.4, k.mode === 'walk' ? kid.y : kid.y - 3, 0.8, 'move', kid); return; }
        a.face = this.side(a, kid) > 0 ? -1 : 1; kid.face = a.face > 0 ? -1 : 1;
        const gift = Math.min(0.14, a.energy - 0.4); a.energy -= gift; kid.energy = Math.min(1, kid.energy + gift * 2.2); this.stay(a, 'nurse', 'eat', 2.2, kid); this.stay(kid, 'nurse', 'eat', 2, a); this.mark(kid, 'fed', true, a); return;
      }
    }
    const ma = a.mother && a.size < 0.8 ? this.find(a.mother) : undefined;
    if (ma && !ma.dead && ma.k.v('care') && a.energy > 0.3) { const d = this.dist(a, ma); if (d > k.L * 0.9) this.go(a, 'mother', ma.x - ma.face * ma.k.L * 0.45, ma.y + 2, d > 60 ? 1.1 : 0.6, 'move', ma); else if (!this.playing(a, ma)) this.stay(a, 'mother', 'idle', 0.5, ma); return; }
    // 3. finish what was begun
    if (a.why === 'eat' || a.why === 'graze' || a.why === 'carcass' || a.why === 'crumb' || a.why === 'chase' || a.why === 'stalk') if (this.meal(a)) return;
    if (now < a.until && a.haste === 0) { if (a.energy < 0.3 && a.why !== 'split' && a.why !== 'brood' && a.why !== 'mate') a.until = 0; else return; }
    if (a.why === 'court' && this.courting(a)) return;
    // 4. hunger
    if (a.energy < (v('store') ? 0.52 : 0.62)) { if (this.forage(a)) return; if (this.remembered(a)) return; }
    // 5. the next generation
    if (a.energy > 0.78 && a.size >= 1 && now > a.rest && this.breed(a)) return;
    // 6. night
    const dark = k.nightly ? 1 - this.night : this.night;
    if (v('nerves') && dark > 0.6 && a.energy > 0.34 && (!this.townsfolk.has(k.id) || a.id % 3 === 0)) { if (a.why !== 'sleep' && a.why !== 'den') this.nest(a); const d = this.dist(a, { x: a.home[0], y: a.home[1] }); if (d > 34 && a.why !== 'sleep') this.go(a, 'den', a.home[0], a.home[1], 0.6); else if (a.why !== 'sleep' || now > a.until) this.stay(a, 'sleep', 'sleep', 6 + this.rng.next() * 8); return; }
    // 7. rivals
    if (!v('herd') && (v('jaws') > 1 || v('display')) && a.size >= 1 && a.energy > 0.45) { const o = this.nearest(a, (q) => q.k === k && q.sex === a.sex && q.size >= 1 && q.why !== 'rival', k.L * 1.7); if (o && a.energy > o.energy && this.rng.chance(0.3)) { this.go(a, 'rival', o.x, o.y, 1, 'fight', o); this.go(o, 'rival', o.x + Math.sign(wrap(o.x - a.x, this.arena.w) || 1) * 130, o.y + this.rng.range(-20, 20), 1.1, 'move', a); a.until = now; this.remember(o, 'beaten', a, -0.35, a.id); this.remember(a, 'win', o, 0.3, o.id); this.mark(o, 'beaten', false, a); this.mark(a, 'win', false, o); this.notes.push({ what: 'rival', a, b: o }); return; } }
    if (this.minding(a)) return;
    this.routine(a);
  }
  /** What a body does when nothing presses: each by its own way of life. */
  private routine(a: Agent): void {
    const k = a.k, v = k.v, A = this.arena, r = this.rng, now = this.time, fire = this.townsfolk.get(k.id);
    if (fire) return this.townsman(a, fire);
    if (k.main === 'light' && k.mode !== 'walk') { // by day up to the light, by night down to the food in the deep
      const top = this.micro ? 70 : Math.max(60, A.floor(a.x) - 320), low = this.micro ? A.h * 0.55 : A.floor(a.x) - 70;
      const y = this.night > 0.5 ? low - (a.id % 7) * 9 : top + (a.id % 9) * 13, off = Math.abs(a.y - y);
      if (off > 20) this.go(a, this.night > 0.5 ? 'sink' : 'rise', a.x + this.flow(a.x) * 20, y, 0.5); else this.go(a, 'bask', a.x + this.flow(a.x) * 14, y + Math.sin(now * 0.4 + a.id) * 6, 0.22, 'idle');
      return;
    }
    if (k.main === 'gas' && A.vents.length) { const q = this.vent(a), d = this.dist(a, q); if (d > 62) this.go(a, 'vent', q.x + ((a.id * 37) % 60) - 30, q.y - 20 - ((a.id * 17) % 46), 0.6); else this.stay(a, 'vent', 'eat', 1.6 + r.next() * 2); return; }
    if (k.mode === 'drift') { const y = (this.micro ? A.h * 0.4 : A.floor(a.x) - 210) + Math.sin(a.id * 2.1) * 90; this.go(a, k.v('hunt') || k.v('filter') ? 'sift' : 'drift', a.x + this.flow(a.x) * 60, clamp(y + Math.sin(now * 0.21 + a.id) * 34, 40, A.h - 40), 0.35); return; }
    if (v('filter') && k.main === 'prey' && k.mode === 'swim' && a.energy < 0.9) { this.go(a, 'sift', a.x - 90, clamp(a.y + Math.sin(now * 0.3 + a.id) * 26, 60, this.ground(a.x) - 30), 0.5, 'eat'); return; }
    if (v('herd')) { // stay with the others: same way, not too close, not too far
      let n = 0, x = 0, y = 0, vx = 0;
      for (const o of this.agents) if (o !== a && o.k === k && !o.dead) { const dx = wrap(o.x - a.x, A.w), d = Math.hypot(dx, o.y - a.y); if (d < k.sight * 1.6) { n++; x += dx; y += o.y - a.y; vx += o.vx; } }
      if (n) {
        const way = Math.abs(vx / n) > 2 ? Math.sign(vx) : Math.sin(now * 0.05 + k.id) > 0 ? 1 : -1, turn = Math.sin(now * 0.05 + k.id) > 0 ? 1 : -1, w = Math.abs(vx / n) > 2 && way !== turn && !r.chance(0.12) ? way : turn;
        const level = k.mode === 'swim' ? clamp(a.y + (y / n) * 0.5 + Math.sin(now * 0.23 + k.id) * 20, 60, this.ground(a.x) - 24) : clamp(a.y + (y / n) * 0.4, A.floor(a.x) + 8, A.bottom);
        if (k.mode === 'walk' && Math.sin(now * 0.13 + a.id * 0.4 + k.id) > 0.25) { this.stay(a, k.v('graze') ? 'graze' : 'school', k.v('graze') ? 'eat' : 'idle', 1 + r.next() * 2); return; }
        this.go(a, 'school', a.x + w * 70 + (x / n) * 0.6, level, k.mode === 'swim' ? 0.62 : 0.42); return;
      }
      const o = this.nearest(a, (q) => q.k === k, 1e9);
      if (o) { this.go(a, 'lost', o.x, o.y, 0.8, 'move', o); return; }
    }
    if (a.energy > 0.72) { if (a.why !== 'digest' || now > a.until) { if (this.dist(a, { x: a.home[0], y: a.home[1] }) > 90 && v('nerves')) this.go(a, 'home', a.home[0], a.home[1], 0.45); else this.stay(a, 'digest', 'idle', 3 + r.next() * 5); } return; }
    if (this.forage(a)) return;
    this.wander(a);
  }
  /** Nothing to smell here: try the next good-looking place, and go all the way. */
  private wander(a: Agent): void {
    if (a.why === 'seek' && this.dist(a, { x: a.tx, y: a.ty }) > 24 && a.haste > 0) return;
    const A = this.arena, k = a.k, r = this.rng;
    const plants = this.agents.filter((o) => o.k.mode === 'fixed' && !o.dead), to = plants.length ? r.pick(plants) : undefined;
    const x = to ? to.x + r.range(-20, 20) : a.x + (r.chance(0.5) ? 1 : -1) * r.range(120, 260);
    this.go(a, 'seek', x, k.mode === 'walk' ? clamp(to?.y ?? a.y, A.floor(x) + 8, A.bottom) : clamp((to?.y ?? a.y) - r.range(10, 70), 50, this.ground(x) - 14), 0.55);
  }
  private ground(x: number): number { return this.micro ? this.arena.h - 20 : this.arena.floor(x); }
  private vent(a: Agent): { x: number; y: number } {
    let best = this.arena.vents[0]!, d = 1e9;
    for (const q of this.arena.vents) { const z = this.dist(a, q) + ((a.id * 7 + Math.round(q.x)) % 5) * 26; if (z < d) { d = z; best = q; } }
    return best;
  }
  private nearest(a: Agent, ok: (o: Agent) => boolean, reach: number): Agent | undefined {
    let best: Agent | undefined, d = reach;
    for (const o of this.agents) { if (o === a || o.dead || o.gone || !ok(o)) continue; const q = this.dist(a, o); if (q < d) { d = q; best = o; } }
    return best;
  }

  private escape(a: Agent, foe: Agent, d: number): void {
    const k = a.k, v = k.v, A = this.arena, now = this.time;
    if (v('shell') >= 2 && d < 44 + k.L) { if (a.why !== 'shell') this.stay(a, 'shell', 'fear', 2.4, foe); return; }
    if (v('burrow') && k.mode === 'walk' && d < 70) { if (a.why !== 'dig') this.stay(a, 'dig', 'sleep', 4, foe); return; }
    if (v('hide') >= 2 && d > 30 && foe.other !== a.id && a.hid < 7) { if (a.why !== 'still') this.stay(a, 'still', 'idle', 1.6, foe); return; } // but not for ever
    const pal = v('herd') ? this.nearest(a, (o) => o.k === k, k.sight * 2) : undefined;
    let dx = -Math.sign(wrap(foe.x - a.x, A.w) || 1), dy = clamp(a.y - foe.y, -1, 1);
    if (k.mode === 'fly') dy = -1;
    // towards cover, if there is any on this side
    const cover = this.agents.find((o) => o.k.mode === 'fixed' && !o.dead && o.k.L > k.L && Math.sign(wrap(o.x - a.x, A.w)) === dx && this.dist(a, o) < 150);
    let x = a.x + dx * 110, y = a.y + dy * 46;
    if (pal && this.dist(a, pal) > k.L * 1.2) { x = pal.x + dx * 40; y = pal.y; } else if (cover && v('nerves')) { x = cover.x; y = cover.y - cover.k.L * 0.2; }
    dx = dx || 1;
    void now;
    this.go(a, pal && v('herd') > 1 ? 'bunch' : 'flee', x, k.mode === 'walk' ? clamp(y, A.floor(x) + 6, A.bottom) : clamp(y, 40, this.ground(x) + 4), a.wind > 0.12 ? 1.9 : 1.1, a.wind > 0.3 && k.mode !== 'swim' ? 'move' : 'fear', foe);
  }

  /** Look and smell for something to eat. */
  private forage(a: Agent): boolean {
    const k = a.k, v = k.v, smell = k.sight * (1 + v('smell') * 0.3);
    if (k.main === 'light' || k.main === 'gas' || k.main === 'soup') { if (!(k.eats.size && a.energy < 0.4)) { if (k.main === 'soup') { const A = this.arena, p = this.pool(a); if (this.dist(a, p) > 30) this.go(a, 'soup', p.x, clamp(p.y, 50, this.ground(p.x) - 12), 0.5); else this.stay(a, 'soup', 'eat', 1.4 + this.rng.next()); void A; return true; } return false; } }
    // the dead do not run
    if (v('scav') || v('hunt')) { let best: Agent | undefined, d = smell * 2; for (const o of this.agents) if (o.dead && o.dead < 1 && o.k.mode !== 'fixed' && o.fade < 0.5) { const q = this.dist(a, o); if (q < d) { d = q; best = o; } } if (best) { this.go(a, 'carcass', best.x, best.y, 0.8, 'move', best); return true; } }
    let target: Agent | undefined, worth = 0;
    for (const o of this.agents) {
      const e = o.dead || o.gone ? undefined : k.eats.get(o.k.id);
      if (!e || (o.k.mode === 'fixed' && (o.size < 0.5 || o.k.plan === 'tree' && !v('graze')))) continue;
      const d = this.dist(a, o);
      if (d > smell * (o.k.mode === 'fixed' ? 3 : 1.25)) continue;
      const w = (e * (o.size < 0.8 ? 1.5 : 1) * (o.why === 'still' ? 0.3 : 1) * (o.id === a.other ? 1.5 : 1) * (this.chased(o, a) ? 0.3 : 1) * (a.mind && a.energy > 0.2 ? 1 - 0.75 * a.mind.dread(o.x, o.y, this.arena.w) : 1)) / (30 + d);
      if (w > worth) { worth = w; target = o; }
    }
    if (target) {
      if (target.k.mode === 'fixed') this.go(a, 'graze', target.x + this.side(a, target) * target.k.L * 0.3, this.reachY(a, target), 0.7, 'move', target);
      else if (k.body.sit > 0.7 && k.body.speed < 1.4) this.stay(a, 'ambush', 'idle', 2, target);
      else this.go(a, 'stalk', target.x, target.y, 0.55, 'move', target);
      return true;
    }
    if (v('scav') || v('filter') || v('graze') || k.main === 'dead' || (v('hunt') && this.micro)) { let best: Crumb | undefined, d = smell * 1.7; for (const c of this.crumbs) { const q = this.dist(a, c) + (k.mode === 'walk' && c.y < this.arena.floor(c.x) ? 60 : 0); if (q < d) { d = q; best = c; } } if (best) { this.go(a, 'crumb', best.x, k.mode === 'walk' ? clamp(best.y, this.arena.floor(best.x) + 6, this.arena.bottom) : best.y, 0.7); return true; } }
    if (k.main === 'dead' && k.mode === 'walk') { if (this.time > a.until) { const x = a.x + a.face * 40; this.go(a, 'smell', x, clamp(a.y + Math.sin(this.time * 0.2 + a.id) * 20, this.arena.floor(x) + 8, this.arena.bottom), 0.3, 'move'); a.energy += 0.02; } return true; }
    if (k.main === 'dead' || k.v('graze')) a.energy += 0.008; // films and dust that are too small to draw
    return false;
  }
  private chased(o: Agent, me: Agent): boolean { return this.agents.some((q) => q !== me && q.other === o.id && (q.why === 'chase' || q.why === 'eat')); }
  private side(a: Agent, o: Agent): number { return wrap(a.x - o.x, this.arena.w) < 0 ? -1 : 1; }
  private reachY(a: Agent, o: Agent): number { return a.k.mode === 'walk' ? clamp(o.y + 3, this.arena.floor(o.x) + 5, this.arena.bottom) : o.y - o.k.L * (0.15 + 0.3 * ((a.id % 5) / 5)); }
  /** Where the soup is thickest: slow clouds that travel with the current. */
  private pool(a: Agent): { x: number; y: number } {
    const A = this.arena, i = (a.id * 7 + Math.floor(this.time / 40)) % 5;
    return { x: (((i * A.w) / 5 + this.time * 2.5 + Math.sin(i * 9) * 60) % A.w + A.w) % A.w + ((a.id * 31) % 50) - 25, y: (this.micro ? A.h * (0.25 + 0.14 * i) : A.floor(0) - 60 - i * 44) + ((a.id * 17) % 40) - 20 };
  }
  /** Carry on with the food already chosen. False: it is gone, think again. */
  private meal(a: Agent): boolean {
    const k = a.k, now = this.time;
    if (a.why === 'crumb') {
      let best = -1, d = 1e9;
      this.crumbs.forEach((c, i) => { const q = Math.hypot(wrap(c.x - a.tx, this.arena.w), (c.y - a.ty) * 0.6); if (q < d) { d = q; best = i; } });
      if (best < 0 || d > 40) return false;
      const c = this.crumbs[best]!;
      a.tx = c.x; if (k.mode !== 'walk') a.ty = c.y;
      if (Math.abs(wrap(c.x - a.x, this.arena.w)) < 8 + k.L * 0.3 && Math.abs(c.y - a.y) < 14 + k.L * 0.3) { this.crumbs.splice(best, 1); a.energy += c.kind === 'snow' ? 0.14 : 0.24; this.stay(a, 'digest', 'eat', 0.9); this.mark(a, 'meal', true); }
      return true;
    }
    const o = this.find(a.other);
    if (!o || o.gone || o.fade > 0.5) return false;
    const d = this.dist(a, o), touch = (k.L * a.size + o.k.L * o.size) * 0.34 + 4;
    if (a.why === 'carcass' || (a.why === 'eat' && o.dead)) {
      if (!o.dead || o.dead > 1.15 || a.energy > 0.97) return false;
      if (d > touch) { a.tx = o.x; a.ty = o.y; return true; }
      a.why = 'eat'; a.haste = 0; a.tx = a.x; a.ty = a.y; this.play(a, 'eat');
      a.energy += 0.05; o.dead += 0.02 * (k.L / Math.max(10, o.k.L));
      return true;
    }
    if (o.dead) return false;
    if (a.why === 'graze') {
      if (o.size < 0.42 || a.energy > 0.95) return false;
      if (Math.hypot(wrap(a.tx - a.x, this.arena.w), a.ty - a.y) > 10 + k.L * 0.25) return true;
      a.haste = 0; this.play(a, 'eat'); a.face = this.side(a, o) > 0 ? -1 : 1;
      if (a.energy > 0.72 && a.mind) { this.remember(a, 'food', o, 0.4); this.mark(a, 'meal', true, o); } a.energy += 0.022; o.size -= 0.006 * (k.L / Math.max(20, o.k.L)); o.bite = now;
      return true;
    }
    // hunting: creep up, then everything at once
    const e = k.eats.get(o.k.id) ?? 0;
    if (a.why === 'stalk') {
      a.tx = o.x; a.ty = o.y;
      if (d < 46 + k.L * 0.8 + k.body.speed * 14 || o.why === 'flee') { this.go(a, 'chase', o.x, o.y, 2, 'move', o); a.until = now + 3.4 + k.v('blood') + k.v('legs') * 0.3; }
      return d < k.sight * 2;
    }
    if (d < touch) {
      const luck = clamp(0.24 + e * 0.55 + (o.size < 0.8 ? 0.2 : 0) + (o.act === 'sleep' ? 0.2 : 0), 0.08, 0.92);
      if (this.rng.chance(luck)) { o.by = k.id; this.die(o, 'eat', a); a.energy += 0.25 + 0.5 * Math.min(1, o.k.L / k.L); this.stay(a, 'eat', 'eat', 3, o); a.until = 0; a.haste = 0; this.remember(a, 'food', o, 0.6); this.mark(a, 'meal', true, o); this.notes.push({ what: 'hunt', a, b: o }); return true; }
      this.remember(o, 'hurt', a, -1); this.mark(o, 'hurt', false, a);
      a.wind = 0; this.stay(a, 'lost', 'idle', 2, o); this.go(o, 'flee', o.x + Math.sign(wrap(o.x - a.x, this.arena.w) || 1) * 120, o.y - 20, 2, 'fear', a); return true;
    }
    if (now > a.until || a.wind <= 0.05) { this.stay(a, 'lost', 'idle', 2.2, o); return true; }
    a.tx = o.x + o.vx * 0.3; a.ty = o.y + o.vy * 0.3; a.haste = 2;
    return true;
  }

  private breed(a: Agent): boolean {
    const k = a.k, now = this.time, n = this.agents.filter((o) => o.k === k && !o.dead && !o.gone).length;
    if (n >= k.want * 1.6 + 1) { a.rest = now + 20; return false; }
    if (!k.v('sex')) { a.rest = now + 45; this.stay(a, 'split', 'birth', 2.2); this.later(2, () => { if (!a.dead) this.birth(a, 1); }); return true; }
    const o = this.nearest(a, (q) => q.k === k && q.sex !== a.sex && q.size >= 1 && q.energy > 0.55 && now > q.rest - 8, k.sight * 3);
    if (!o) { a.rest = now + 8; return false; }
    this.go(a, 'court', o.x, o.y, 0.7, 'move', o); a.until = now + 14;
    return true;
  }
  private courting(a: Agent): boolean {
    const o = this.find(a.other), now = this.time, k = a.k;
    if (!o || o.dead || now > a.until) { a.rest = now + 12; a.until = 0; return false; }
    const d = this.dist(a, o), close = k.L * 0.75;
    if (d > close) { a.tx = o.x + this.side(a, o) * close * 0.7; a.ty = o.y; a.haste = 0.7; this.play(a, 'move'); if (o.haste < 1 && d < 90) this.stay(o, 'court', 'idle', 1, a); return true; }
    // face to face
    a.face = this.side(a, o) > 0 ? -1 : 1; o.face = a.face > 0 ? -1 : 1;
    this.stay(a, 'mate', 'court', 2.6, o); this.stay(o, 'mate', 'court', 2.6, a);
    a.rest = o.rest = now + 60;
    const ma = a.sex ? a : o;
    this.remember(a, 'mate', o, 0.8, o.id); this.remember(o, 'mate', a, 0.8, a.id); this.mark(a, 'mate', false, o); this.mark(o, 'mate', false, a);
    this.notes.push({ what: 'mate', a, b: o });
    this.later(2.7, () => { if (ma.dead) return; this.stay(ma, 'brood', 'birth', 2.4); this.later(2, () => { if (!ma.dead) this.birth(ma, ma.k.v('care') ? 1 : ma.k.v('size') < 8 ? 3 : 2); }); });
    return true;
  }
  private readonly plans: { at: number; f: () => void }[] = [];
  private later(s: number, f: () => void): void { this.plans.push({ at: this.time + s, f }); }
  private birth(a: Agent, n: number): void {
    for (let i = 0; i < n; i++) {
      const kid = this.make(a.k, a.x + this.rng.range(-0.3, 0.3) * a.k.L, a.y + this.rng.range(-2, 4));
      kid.size = a.k.v('sex') ? 0.45 : 0.7; kid.energy = 0.6; kid.mother = a.id; kid.fade = 0; kid.home = [...a.home]; kid.why = 'mother'; kid.mind?.tell('born', 0, '', a.id); if (a.k.v('care')) this.remember(a, 'kid', kid, 0.9, kid.id); this.mark(a, 'kid', false, kid);
      a.kids++;
      if (i === 0) this.notes.push({ what: 'birth', a, b: kid });
    }
    a.energy -= 0.3;
    this.owe(a.k, n * 0.5);
  }
  private owe(k: Kind, n: number): void { this.owed.set(k.id, (this.owed.get(k.id) ?? 0) + n * k.weight * 0.5); }
  private die(a: Agent, cause: Why, by?: Agent): void {
    a.dead = by ? 0.35 : 0.01; a.cause = cause; a.why = 'dead'; a.haste = 0; a.act = 'die'; a.t = 0;
    if (by) a.about = by.k.id;
    a.mind?.tell('end', Math.min(1, a.age / a.span), by?.k.name ?? '', by?.id ?? 0);
    this.witness(a, by);
    this.owe(a.k, -1);
    this.notes.push({ what: 'death', a, cause, ...(by ? { b: by } : {}) });
    if (this.arena.medium !== 'air' && !this.micro) for (let i = 0; i < 3; i++) this.crumbs.push({ x: a.x + this.rng.range(-8, 8), y: a.y, k: this.rng.int(0, 5), kind: 'meat', left: 30, ph: this.rng.next() * 6 });
  }
  /** Those who stand still have a life too. */
  private root(a: Agent): void {
    const k = a.k, now = this.time;
    if (now < a.until) return;
    if (now - a.bite < 1.5 && k.v('nerves')) { this.stay(a, 'shut', 'fear', 2.5); return; }
    if (k.plan === 'polyp' || k.plan === 'sponge') {
      if (k.plan === 'polyp') {
        const i = this.crumbs.findIndex((c) => Math.abs(wrap(c.x - a.x, this.arena.w)) < k.L * 0.5 && c.y > a.y - k.L * 0.9 && c.y < a.y);
        if (i >= 0) { this.crumbs.splice(i, 1); a.energy += 0.15; this.stay(a, 'snatch', 'eat', 1.4); return; }
        const o = this.nearest(a, (q) => q.k.mode !== 'fixed' && q.haste > 1 && q.k.L > 14, k.L * 0.8);
        if (o) { this.stay(a, 'shut', 'fear', 1.8, o); return; }
      }
      a.why = 'sift';
    } else a.why = this.night > 0.6 ? 'stand' : a.size < 0.98 ? 'grow' : k.main === 'light' ? 'bask' : 'stand';
    this.play(a, 'idle');
    if (a.energy > 0.9 && a.size >= 1 && now > a.rest) {
      a.rest = now + 70 + this.rng.next() * 60;
      if (this.agents.filter((o) => o.k === k && !o.dead).length < k.want * 1.35) { const p = this.seat(k); if (p) { const kid = this.make(k, p[0], p[1]); kid.size = 0.32; kid.fade = 1; kid.mother = a.id; a.kids++; a.energy -= 0.3; this.owe(k, 0.5); this.notes.push({ what: 'birth', a, b: kid }); } }
    }
  }

  // ---------------------------------------------------------------- minds
  private remember(a: Agent, what: Mem, o: Agent, feel: number, other = 0, from: 'self' | 'saw' | 'told' = 'self', by = 0): void {
    a.mind?.keep({ what, who: o.k.id, name: o.k.name, other, x: o.x, y: o.y, at: this.time, feel, from, by }, this.arena.w);
  }
  /** A line in the story of this life. */
  private mark(a: Agent, what: Deed, once: boolean, o?: Agent): void {
    if (!a.mind || (once && a.mind.life.some((c) => c.what === what))) return;
    a.mind.tell(what, Math.min(1, a.age / a.span), o?.k.name ?? '', o?.id ?? 0);
  }
  /** One voice, and everyone of its kind within hearing knows. */
  private warn(a: Agent, foe: Agent): void {
    const v = a.k.v('voice'); if (!v) return;
    for (const o of this.agents) {
      if (o === a || o.k !== a.k || o.dead || !o.mind || this.dist(a, o) > 70 + v * 60) continue;
      this.remember(o, 'danger', foe, -0.3, 0, 'told', a.id);
      if (this.time - o.alarm > 14 && (o.why === 'sleep' || o.haste < 1 && o.why !== 'heard' && o.why !== 'eat')) { o.alarm = this.time; const away = Math.sign(wrap(o.x - foe.x, this.arena.w)) || 1; this.go(o, 'heard', o.x + away * 70, o.y, 1.15, 'move', foe); o.until = this.time + 1.6; }
    }
  }
  /** Who saw it, and who loses someone. */
  private witness(a: Agent, by?: Agent): void {
    for (const o of this.agents) {
      if (o === a || o === by || !o.mind || o.dead || o.k !== a.k) continue;
      const d = this.dist(a, o), tie = o.mind.knows(a.id) ?? (o.id === a.mother && o.k.v('care') ? 'kin' : a.id === o.mother && o.size < 0.9 && o.k.v('care') ? 'kin' : undefined);
      if (d > o.k.sight * (tie ? 3 : 1.4)) continue;
      if (by) this.remember(o, 'danger', by, -0.7, 0, 'saw');
      if (tie) { this.remember(o, 'loss', a, -0.9, a.id); this.mark(o, 'loss', false, a); if (o.mind.level >= 2 && !by && o.haste < 1.2) { this.go(o, 'mourn', a.x + this.side(o, a) * a.k.L * 0.5, a.y, 0.55, 'move', a); o.until = this.time + 7; } }
    }
  }
  /** Nothing here, but it knows a place. */
  private remembered(a: Agent): boolean {
    if (!a.mind || a.k.body.fixed) return false;
    const W = this.arena.w, m = a.mind.recall(this.time, (q) => (q.what === 'food' ? 1 - 0.8 * a.mind!.dread(q.x, q.y, W) : 0))[0];
    if (!m) return false;
    if (Math.hypot(wrap(m.x - a.x, W), m.y - a.y) < 34) { a.mind.drop(m); return false; }
    this.go(a, 'recall', m.x, a.k.mode === 'walk' ? clamp(m.y, this.arena.floor(m.x) + 6, this.arena.bottom) : m.y, 0.6); a.about = m.who;
    return true;
  }
  /** The young try out everything they will need. */
  private playing(a: Agent, ma: Agent): boolean {
    if (!a.mind || a.mind.level < 2) return false;
    if (this.rng.chance(0.05) && ma.mind) { const m = ma.mind.mem.find((q) => q.what === 'food' || q.what === 'danger' || q.what === 'hurt'); if (m) a.mind.keep({ ...m, what: m.what === 'food' ? 'food' : 'danger', other: 0, at: this.time, from: 'told', by: ma.id, weight: 0.6 }, this.arena.w); }
    if (a.why === 'play' && this.time < a.until + 1) return true;
    const o = a.energy > 0.45 && this.rng.chance(0.3) ? this.nearest(a, (q) => q.k === a.k && q.size < 0.85, 90) ?? ma : undefined;
    if (!o) return false;
    this.go(a, 'play', o.x + (this.rng.chance(0.5) ? 1 : -1) * a.k.L * this.rng.range(0.6, 1.2), a.k.mode === 'walk' ? a.y : o.y + this.rng.range(-18, 18), 1.15, 'move', o); a.until = this.time + 0.8;
    return true;
  }
  /** Free time: an enemy to keep away from, a friend to sit with, something new to look at. */
  private minding(a: Agent): boolean {
    const m = a.mind, k = a.k, now = this.time, W = this.arena.w;
    if (!m || this.townsfolk.has(k.id)) return false;
    if (a.why === 'avoid' && now < a.until) return true;
    const foe = m.mem.find((q) => q.what === 'beaten'), big = foe && this.find(foe.other);
    if (big && !big.dead && this.dist(a, big) < k.L * 2.2 && a.why !== 'avoid') { this.go(a, 'avoid', a.x + (Math.sign(wrap(a.x - big.x, W)) || 1) * k.L * 2.5, a.y, 0.7, 'move', big); a.until = now + 2.4; return true; }
    if (m.level < 2 || a.energy < 0.6) return false;
    if ((a.why === 'pal' || a.why === 'look') && a.haste > 0) {
      const o = this.find(a.other);
      if (!o || o.dead || o.gone) return false;
      if (this.dist(a, o) < (k.L + o.k.L) * 0.55 + 10) { if (a.why === 'look') { m.seen.add(o.k.id); this.remember(a, 'odd', o, 0.25); this.mark(a, 'odd', false, o); } else this.remember(a, 'pal', o, 0.5, o.id); a.face = this.side(a, o) > 0 ? -1 : 1; this.stay(a, a.why, 'idle', 3 + this.rng.next() * 3, o); }
      else if (now > a.until + 9) { m.seen.add(o.k.id); return false; } else { a.tx = o.x; if (k.mode !== 'walk') a.ty = o.y; }
      return true;
    }
    // whoever rests side by side often enough is a friend
    if (this.rng.chance(0.05 + 0.05 * m.temper.warm)) { const o = this.nearest(a, (q) => q.k === k && q.size >= 1 && !!q.mind && q.haste < 1, k.L * 2.2); if (o && !m.mem.some((q) => q.what === 'beaten' && q.other === o.id)) { const met = m.mem.find((q) => q.what === 'pal' && q.other === o.id); this.remember(a, 'pal', o, 0.35, o.id); this.remember(o, 'pal', a, 0.35, a.id); if (met && met.times === 3) { this.mark(a, 'pal', false, o); this.mark(o, 'pal', false, a); } } }
    if (m.temper.warm > -0.2 && this.rng.chance(0.1)) { const q = m.recall(now, (z) => (z.what === 'pal' && z.times > 1 ? 1 : z.what === 'mate' ? 0.8 : 0))[0], o = q && this.find(q.other); if (o && !o.dead && !o.gone) { const d = this.dist(a, o); if (d > k.L * 1.6 && d < 420) { this.go(a, 'pal', o.x, o.y, 0.5, 'move', o); a.until = now; return true; } } }
    if (m.temper.curious > 0 && this.rng.chance(0.12)) { const o = this.nearest(a, (q) => q.k !== k && !m.seen.has(q.k.id) && !k.fearedBy.has(q.k.id) && q.k.L > 16, k.sight * 1.6); if (o) { this.go(a, 'look', o.x, k.mode === 'walk' ? a.y : o.y, 0.5, 'move', o); a.until = now; return true; } }
    return false;
  }
  /** What goes into the save with a followed animal. */
  mindOf(a: Agent): MindSave | undefined {
    return a.mind && { mem: a.mind.mem.map((m) => ({ ...m, x: Math.round(m.x), y: Math.round(m.y) })), life: a.mind.life.map((c) => ({ ...c })), seen: [...a.mind.seen], age: a.age / a.span, kids: a.kids, size: a.size, energy: a.energy, sex: a.sex, at: this.time };
  }

  // ---------------------------------------------------------------- moving
  /** Where a flier can put its feet: its own roof or branch when it is there, else the ground below. */
  private perch(a: Agent): number {
    const A = this.arena, foot = a.k.L * a.size * 0.3, q = a.roost;
    if (q && Math.abs(wrap(q[0] - a.x, A.w)) < 24) return q[1] - foot;
    const top = A.floor(a.x), deep = A.bottom - top;
    return Math.max(a.y, top + (0.1 + 0.7 * hash2(a.id, 3, 7)) * deep - foot);
  }
  /** Fliers sleep high: on a roof of their village, or in the crown of a tree. */
  private nest(a: Agent): void {
    if (a.k.mode !== 'fly' || this.arena.medium !== 'air') return;
    const fire = this.townsfolk.get(a.k.id), huts = fire ? this.built.filter((b) => b.what === 'hut' && b.style === fire.style) : [], h = huts[a.id % Math.max(1, huts.length)];
    if (h) { const dx = ((a.id % 3) - 1) * h.L * 0.15; a.roost = [(h.x + dx + this.arena.w) % this.arena.w, h.y - h.L * 0.74 + Math.abs(dx) * 0.55, h.y + 1]; }
    else { const trees = this.agents.filter((t) => t.k.plan === 'tree' && !t.dead && !t.gone && t.size > 0.8), t = trees[a.id % Math.max(1, trees.length)]; a.roost = t ? [(t.x + ((a.id % 5) - 2) * t.k.L * 0.07 + this.arena.w) % this.arena.w, t.y - t.k.L * t.size * (0.5 + 0.06 * (a.id % 4)), t.y + 1] : undefined; }
    if (a.roost) a.home = [a.roost[0], a.roost[1] - a.k.L * 0.3];
  }
  private move(a: Agent, dt: number): void {
    const k = a.k, A = this.arena;
    if (k.mode === 'fixed') return;
    if (k.mode === 'fly' && A.medium === 'air') { // whoever stops to rest comes down first
      const rest = a.haste <= 0 && a.act !== 'fight' && a.act !== 'fear' && a.why !== 'mate', to = rest ? this.perch(a) : a.y;
      a.air = !rest || Math.abs(to - a.y) > 3;
      if (rest && this.square) for (const f of this.built) if (f.what === 'hearth') { const d = wrap(a.x - f.x, A.w); if (Math.abs(d) < 34 && !a.roost) a.x = (a.x + (d < 0 ? -1 : 1) * 46 * dt + A.w) % A.w; } // nobody lands on a fire
      if (rest) { a.ty = to; if (a.air) { a.vy += (clamp((to - a.y) * 1.6, -40, 62) - a.vy) * (1 - Math.exp(-dt * 3)); a.y += a.vy * dt; a.x = (a.x + a.vx * dt + A.w) % A.w; a.vx *= Math.exp(-dt * 1.6); a.tilt += (clamp(a.vy / 90, -0.5, 0.5) - a.tilt) * (1 - Math.exp(-dt * 4)); } else { a.y = to; a.vx = a.vy = a.tilt = 0; } return; }
    }
    const dx = wrap(a.tx - a.x, A.w), dy = a.ty - a.y, far = Math.hypot(dx, dy), stop = a.why === 'chase' ? 0 : 6;
    const old = a.size < 0.8 ? 1.05 : 1, weak = a.energy < 0.2 ? 0.7 : 1;
    let want = a.haste <= 0 || far < stop ? 0 : k.pace * a.haste * old * weak * Math.min(1, 0.25 + far / 46);
    // every body has its own beat: a jet pulses, a walker steps, a swimmer bursts and glides
    const beat = k.plan === 'squid' ? 0.45 + 1.1 * Math.pow(Math.max(0, Math.sin(a.t * 6.283)), 1.5) : k.plan === 'jelly' ? 0.35 + 1.1 * Math.max(0, Math.sin(a.t * 6.283)) : k.plan === 'worm' || k.plan === 'snail' ? 0.75 + 0.35 * Math.sin(a.t * 6.283) : k.mode === 'swim' && a.haste < 1 ? 0.8 + 0.35 * Math.sin(this.time * 1.7 + a.id) : 1;
    want *= beat;
    let ux = far > 0.5 ? dx / far : 0, uy = far > 0.5 ? dy / far : 0;
    if (k.mode === 'walk') { const s = 0.5; uy *= s; const q = Math.hypot(ux, uy) || 1; ux /= q; uy /= q; }
    // room for the others
    let px = 0, py = 0;
    for (const o of this.agents) {
      if (o === a || o.dead || o.k.mode === 'fixed' || o.id === a.other || (o.k.mode === 'walk') !== (k.mode === 'walk')) continue;
      const ox = wrap(a.x - o.x, A.w), oy = a.y - o.y, need = (k.L * a.size + o.k.L * o.size) * (k.mode === 'walk' ? 0.34 : o.k === k && k.v('herd') ? (k.L > 70 ? 0.5 : 0.4) : 0.46), q = Math.abs(ox) < need && Math.abs(oy) < need ? Math.hypot(ox, oy) : 1e9;
      if (q < need && q > 0.01) { const f = (need - q) / need; px += (ox / q) * f; py += (oy / q) * f; }
    }
    const push = 26 * (a.haste > 1 ? 0.4 : 1);
    for (const q of A.rocks) { if (k.mode !== 'walk') break; const ox = wrap(a.x - q.x, A.w), oy = (a.y - q.y) * 1.7, d = Math.hypot(ox, oy), need = q.r * 1.15 + k.L * 0.2; if (d < need && d > 0.1) { const f = ((need - d) / need) * 2.4; px += (ox / d) * f; py += (oy / d) * f * 0.6 + (oy >= 0 ? 0.3 : -0.3) * f; } }
    let gx = ux * want + px * push, gy = uy * want + py * push * (k.mode === 'walk' ? 0.45 : 0.8);
    if (this.micro && want > 1) { // feel the way around grains and walls
      const h = Math.atan2(gy, gx), look = 20 + k.L * 0.2;
      for (const q of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) { const c = Math.cos(h + q), s = Math.sin(h + q); if (!A.solid(a.x + c * look, a.y + s * look) && !A.solid(a.x + c * look * 0.5, a.y + s * look * 0.5)) { const m = Math.hypot(gx, gy); gx = c * m; gy = s * m; break; } }
    }
    const grip = k.mode === 'walk' ? 7 : k.mode === 'drift' ? 1.3 : a.haste > 1.1 ? 5.5 : 2.3, f = 1 - Math.exp(-dt * grip);
    a.vx += (gx - a.vx) * f; a.vy += (gy - a.vy) * f;
    const carried = A.medium === 'air' || k.mode === 'walk' ? 0 : this.flow(a.x) * (k.mode === 'drift' ? 9 : 2.4) * (this.micro ? 0.6 : 1);
    let nx = a.x + (a.vx + carried) * dt, ny = a.y + a.vy * dt;
    nx = ((nx % A.w) + A.w) % A.w;
    if (k.mode === 'walk') ny = clamp(ny, A.floor(nx) + 5, A.bottom);
    else if (!this.micro) ny = clamp(ny, 26, k.mode === 'fly' ? A.bottom - k.L * 0.3 : A.floor(nx) + (A.medium === 'air' ? 30 : 22)); else ny = clamp(ny, 30, A.h - 30);
    if (this.micro && A.solid(nx, ny) && !A.solid(a.x, a.y)) { a.vx *= 0.3; a.vy *= 0.3; if (!A.solid(nx, a.y)) a.x = nx; else if (!A.solid(a.x, ny)) a.y = ny; } else { a.x = nx; a.y = ny; }
    const sp = Math.hypot(a.vx, a.vy);
    // turning round takes a moment: first slower, then the other way
    if (Math.abs(a.vx) > 2.5 && Math.sign(a.vx) !== a.face && a.why !== 'mate' && (a.haste > 0 || sp > 6)) a.face = a.vx > 0 ? 1 : -1;
    const lean = k.mode === 'walk' ? 0 : clamp(Math.atan2(a.vy, Math.abs(a.vx) + 7), -0.75, 0.75) * Math.min(1, sp / 9);
    a.tilt += (lean - a.tilt) * (1 - Math.exp(-dt * 4));
    if (sp > 1.5) { let d = Math.atan2(a.vy, a.vx) - a.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); a.heading += d * (1 - Math.exp(-dt * (a.haste > 1 ? 6 : 2.6))); }
    // the legs must match the ground
    if (a.act === 'move' && sp < 1.6 && a.haste < 0.3) this.play(a, 'idle');
    if (a.act === 'idle' && sp > 5 && k.mode !== 'drift') this.play(a, 'move');
  }
}
/** One round of the current movement. Steps follow the real speed, so feet never slide. */
export function seconds(a: Agent): number {
  if (a.air && a.haste <= 0) return 0.62; // flapping down to rest
  const sp = Math.hypot(a.vx, a.vy), L = a.k.L * a.size;
  switch (a.act) {
    case 'move': return a.k.mode === 'walk' ? clamp((L * 0.62) / Math.max(3, sp), 0.28, 2.4) : clamp((L * 0.9 + 14) / Math.max(6, sp), 0.3, 1.6);
    case 'idle': return 2.1; case 'eat': return 0.9; case 'sleep': return 3.2; case 'fight': return 0.55; case 'fear': return 0.42; case 'die': return 2; case 'birth': return 2.3; default: return 1.3;
  }
}
/** How long a life is, in world minutes, for the age on the card. */
export const lifeTicks = (k: Kind): number => 1440 * [2, 3, 5, 9, 20, 60, 160, 400, 1100, 3000, 7000, 12000][k.v('size')]! * (k.plan === 'tree' ? 14 : k.body.fixed ? 3 : 1);
