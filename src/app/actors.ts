import { ANIM_SECONDS, FRAMES, type CellAnim, type CellGenome } from '../art/cell';
import { lookOf } from '../art/look';
import { placeSolid, type Env } from '../art/envs';
import { PORE_H, PORE_W } from '../art/pore';
import type { Atlas, Slot } from '../render/sprites';
import { Rng, hash2 } from '../sim/rng';
import type { Cell } from '../sim/crew';
import { G } from '../sim/genes';
import type { CrewReport } from '../sim/sim.worker';
import type { TaleStrain } from '../text/story/teller';
import type { Painter } from './painter';

const TAU = Math.PI * 2;
const HEADINGS = 16;

/** One visible cell. Who lives, eats, divides and dies is decided by the simulation; this only acts it out. */
export interface Actor {
  id: number; cell: Cell; strain: TaleStrain; g: CellGenome;
  x: number; y: number; heading: number; turn: number; speed: number;
  anim: CellAnim; t: number; hold: number;
  fade: number; // 1 gone .. 0 fully here
  going: boolean; // swims out of sight
  wait: number; // seconds until a newborn is let go by its mother
  swim: number; // how well its genes let it move
  last?: string;
}
/** Growth is drawn in three sizes. */
const STAGE = [0.84, 1, 1.14];

export class Troupe {
  readonly actors: Actor[] = [];
  readonly crowd: { strain: TaleStrain; g: CellGenome; share: number }[] = [];
  /** How much faster than real life the cells act, so births at high speed still fit. */
  rush = 1;
  private readonly rng: Rng;
  private readonly asked = new Set<string>();
  private readonly looks = new Map<number, CellGenome>();
  onDied: (a: Actor) => void = () => {};
  constructor(private readonly env: Env, private readonly seed: number, private readonly atlas: Atlas, private readonly painter: Painter) {
    this.rng = Rng.from('troupe' + seed);
  }
  private blocked(x: number, y: number): boolean {
    return y < 40 || y > PORE_H - 40 || placeSolid(this.env, this.seed, x, y);
  }
  private look(s: TaleStrain): CellGenome {
    let g = this.looks.get(s.id);
    if (!g) this.looks.set(s.id, (g = lookOf(s.genome, s.id)));
    return g;
  }
  private add(cell: Cell, strain: TaleStrain, x: number, y: number, fade: number): Actor {
    const r = this.rng;
    const a: Actor = { id: cell.id, cell, strain, g: this.look(strain), x, y, heading: r.range(0, TAU), turn: 0, speed: 0, anim: 'idle', t: r.next(), hold: r.range(0.5, 4), fade, going: false, wait: 0, swim: 0.35 + Math.min(1.1, strain.genome[G.tails]! * 0.32 + strain.genome[G.reach]! * 0.12) };
    this.actors.push(a);
    return a;
  }
  /** A free spot for a cell. Those that hold on to rock stay near it, swimmers keep to open water. */
  private spot(cell: Cell, hold: number): [number, number] {
    const r = Rng.from(`${this.seed}/${cell.id}`);
    let best: [number, number] = [PORE_W / 2, PORE_H / 2], score = -1;
    for (let i = 0; i < 60; i++) {
      const x = r.range(0, PORE_W), y = r.range(70, PORE_H - 70);
      if (this.blocked(x, y)) continue;
      const near = [[26, 0], [-26, 0], [0, 26], [0, -26]].some(([dx, dy]) => placeSolid(this.env, this.seed, x + dx!, y + dy!));
      const s = (near ? hold : 1 - hold) + r.next() * 0.5;
      if (s > score) { score = s; best = [x, y]; }
      if (score > 1) break;
    }
    return best;
  }

  /** Bring the stage in line with what really happened since the last report. */
  sync(rep: CrewReport, quiet: boolean): void {
    const strains = new Map(rep.strains.map((s) => [s.id, s]));
    const here = new Map(this.actors.map((a) => [a.id, a]));
    const alive = new Set(rep.list.map((c) => c.id));
    const mothers = new Map<number, number>();
    for (const n of rep.news) if (n.what === 'born') mothers.set(n.id, n.mother);
    for (const n of rep.news) {
      if (n.what !== 'died') continue;
      const a = here.get(n.id);
      if (a && a.anim !== 'die') { a.cell = n.cell; a.anim = 'die'; a.t = 0; a.wait = 0; }
    }
    for (const a of this.actors) if (!alive.has(a.id) && a.anim !== 'die') a.going = true;
    for (const c of rep.list) {
      const s = strains.get(c.strain);
      if (!s) continue;
      const a = here.get(c.id);
      if (a) { a.cell = c; a.strain = s; continue; }
      const m = mothers.get(c.id), ma = m === undefined ? undefined : here.get(m);
      if (ma && ma.anim !== 'die' && !quiet) {
        const kid = this.add(c, s, ma.x, ma.y, 1);
        if (ma.anim !== 'divide') { ma.anim = 'divide'; ma.t = 0; }
        kid.wait = ((1 - ma.t) * ANIM_SECONDS.divide) / this.rush;
        kid.cell = { ...c, mother: ma.id };
      } else {
        const [x, y] = this.spot(c, s.genome[G.hairs]! / 4);
        this.add(c, s, x, y, quiet ? 0 : 1);
      }
    }
    this.crowd.length = 0;
    const total = rep.facts?.total ?? 0;
    for (const h of rep.facts?.here ?? []) { const s = strains.get(h.id); if (s && h.n / total > 0.02) this.crowd.push({ strain: s, g: this.look(s), share: h.n / total }); }
  }

  /** While we watch one cell from up close it lingers around the spot where we found it. */
  tether?: { a: Actor; x: number; y: number };

  step(dt: number): void {
    const r = this.rng;
    const quick = dt * Math.sqrt(this.rush);
    for (const a of [...this.actors]) {
      if (a.wait > 0) {
        a.wait -= dt;
        const m = this.actors.find((q) => q.id === a.cell.mother);
        if (m) { a.x = m.x; a.y = m.y; a.heading = m.heading; }
        if (a.wait <= 0) {
          // two halves of one body: each takes its own side
          const away = m ? m.g.size * 15 : 10;
          a.x += Math.cos(a.heading) * away; a.y += Math.sin(a.heading) * away;
          if (m) { m.x -= Math.cos(a.heading) * away; m.y -= Math.sin(a.heading) * away; m.heading += Math.PI; m.anim = 'idle'; m.t = 0; m.hold = 1.2; }
          a.fade = 0; a.anim = 'idle'; a.t = 0; a.hold = 1; a.speed = 9;
          if (this.blocked(a.x, a.y)) { a.x -= Math.cos(a.heading) * away; a.y -= Math.sin(a.heading) * away; }
        }
        continue;
      }
      a.t += (quick / ANIM_SECONDS[a.anim]) * (a.anim === 'divide' || a.anim === 'die' ? this.rush / Math.sqrt(this.rush) : 1);
      if (a.anim === 'die') {
        a.y += dt * 2;
        if (a.t > 0.9) a.fade = Math.min(1, a.fade + dt * 1.4 * this.rush);
        if (a.t >= 1) { a.t = 0.999; if (a.fade >= 1) { this.drop(a); this.onDied(a); } }
        continue;
      }
      a.fade = a.going ? a.fade + quick * 0.5 : Math.max(0, a.fade - quick * 0.7);
      if (a.going && a.fade >= 1) { this.drop(a); continue; }
      a.hold -= quick;
      const weak = a.cell.energy < 0.45;
      if (a.anim === 'move' || a.anim === 'fear') {
        const push = (a.anim === 'fear' ? 34 : 17 * (0.55 + 0.45 * Math.sin(a.t * TAU))) * a.swim * (weak ? 0.5 : 1);
        a.speed += (push - a.speed) * Math.min(1, quick * 4);
      } else a.speed *= Math.exp(-quick * 1.6);
      a.turn += r.gauss() * quick * 1.2;
      a.turn *= Math.exp(-quick * 1.1);
      const look = 26;
      if (this.blocked(a.x + Math.cos(a.heading) * look, a.y + Math.sin(a.heading) * look)) {
        const left = this.blocked(a.x + Math.cos(a.heading - 0.9) * look, a.y + Math.sin(a.heading - 0.9) * look);
        a.turn += (left ? 1 : -1) * quick * 7;
      }
      const home = this.tether?.a === a ? this.tether : undefined;
      if (home) {
        const hx = home.x - a.x, hy = home.y - a.y;
        if (Math.hypot(hx, hy) > 22) {
          const want = Math.atan2(hy, hx) - a.heading;
          a.turn += Math.atan2(Math.sin(want), Math.cos(want)) * quick * 2.6;
        }
      }
      // neighbours nudge each other apart
      for (const o of this.actors) {
        const ox = a.x - o.x, oy = a.y - o.y, q = Math.hypot(ox, oy);
        if (o !== a && o.wait <= 0 && q < 38 && q > 0.1) { a.x += (ox / q) * (38 - q) * quick * 0.8; a.y += (oy / q) * (38 - q) * quick * 0.8; }
      }
      a.heading += a.turn * quick * (a.speed > 3 ? 1 : 0.25);
      const sp = a.speed * quick * (home ? 0.5 : 1);
      const nx = a.x + Math.cos(a.heading) * sp, ny = a.y + Math.sin(a.heading) * sp - (home ? 0 : 0.6 * quick);
      if (!this.blocked(nx, ny)) { a.x = ((nx % PORE_W) + PORE_W) % PORE_W; a.y = ny; } else a.speed *= 0.5;
      const once = a.anim === 'eat' || a.anim === 'divide';
      if (once ? a.t >= 1 : a.hold <= 0) this.choose(a, weak);
    }
  }
  /** What a cell looks busy with follows its body and its hunger. */
  private choose(a: Actor, weak: boolean): void {
    const r = this.rng, roll = r.next();
    a.t = 0;
    const move = weak ? 0.2 : 0.18 + a.swim * 0.3;
    if (roll < move) { a.anim = 'move'; a.hold = r.range(2, 6); }
    else if (roll < move + (weak ? 0.06 : 0.17)) a.anim = 'eat';
    else if (roll < (weak ? 0.72 : 0.82)) { a.anim = 'idle'; a.hold = r.range(2, 5); }
    else if (roll < 0.96) { a.anim = 'sleep'; a.hold = r.range(4, 9); }
    else if (roll < 0.985) { a.anim = 'fear'; a.hold = r.range(0.7, 1.4); }
    else { a.anim = 'fight'; a.hold = r.range(0.8, 1.6); }
  }
  private drop(a: Actor): void {
    this.actors.splice(this.actors.indexOf(a), 1);
    if (this.tether?.a === a) this.tether = undefined;
  }
  /** Shade change that shows how well fed it is. */
  static mood(a: Actor): number {
    return a.anim === 'die' ? 0 : a.cell.energy < 0.45 ? -0.95 : a.cell.energy < 0.52 ? -0.35 : 0;
  }

  /** The sprite for this moment. Missing frames are painted in the background; until then the last one stays. */
  sprite(a: Actor, radius: number): Slot | undefined {
    const e = a.cell.energy;
    const size = Math.round(radius * STAGE[e < 0.62 ? 0 : e < 0.84 ? 1 : 2]!);
    const slot = this.frame(a.g, size, a.anim, a.t, a.heading);
    if (slot) { a.last = slot.key; return slot.slot; }
    const old = a.last ? this.atlas.get(a.last) : undefined;
    return old && Math.abs(Number(a.last!.split('/')[2]) - size) < size * 0.5 ? old : undefined;
  }
  private frame(g: CellGenome, radius: number, anim: CellAnim, t: number, heading: number, headings = HEADINGS): { key: string; slot: Slot } | undefined {
    const n = FRAMES[anim];
    const f = Math.min(n - 1, Math.floor((t % 1) * n));
    const h = ((Math.round((heading / TAU) * headings) % headings) + headings) % headings;
    const key = `cell/${g.seed}/${radius}/${anim}/${f}/${h}`;
    const slot = this.atlas.get(key);
    if (slot) return { key, slot };
    if (!this.asked.has(key) && this.painter.pendingCells < 10) {
      this.asked.add(key);
      void this.painter.ask<{ w: number; h: number; px: Uint8Array }>({ job: 'cell', genome: g, anim, frame: f, heading: (h / headings) * TAU, radius }).then((b) => { this.asked.delete(key); this.atlas.addPacked(key, b.px, b.w, b.h); });
    }
    return undefined;
  }
  /** Far away in the haze the same kinds crowd on, too small to be someone. */
  far(time: number, layer: number, w: number, h: number, detail: number, all: number): { slot: Slot; x: number; y: number }[] {
    const out: { slot: Slot; x: number; y: number }[] = [];
    if (!this.crowd.length) return out;
    const n = Math.round(Math.min(70, all * 1.1) * detail * (layer ? 0.55 : 1));
    for (let i = 0; i < n; i++) {
      let pick = hash2(i, layer, 41), k = 0;
      while (k < this.crowd.length - 1 && pick > this.crowd[k]!.share) pick -= this.crowd[k++]!.share;
      const q = this.crowd[k]!;
      const sp = 2 + hash2(i, layer, 43) * 5, dir = hash2(i, layer, 44) * TAU + Math.sin(time * 0.11 + i) * 0.7;
      const s = this.frame(q.g, layer ? 7 : 5, 'move', hash2(i, 9, 45) + time * 0.9, dir, 8);
      if (!s) continue;
      out.push({ slot: s.slot, x: (((hash2(i, layer, 46) * w + Math.cos(dir) * 14 + time * sp * (i & 1 ? 1 : -1)) % w) + w) % w, y: hash2(i, layer, 47) * h + Math.sin(time * 0.23 + i * 2) * 16 });
    }
    return out;
  }
}
