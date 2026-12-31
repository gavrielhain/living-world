import { ANIMS, ANIM_SECONDS, FRAMES, firstCell, varyCell, type CellAnim, type CellGenome } from '../art/cell';
import { PORE_H, PORE_W, poreSolid } from '../art/pore';
import type { Atlas, Slot } from '../render/sprites';
import { Rng } from '../sim/rng';
import type { Painter } from './painter';

const TAU = Math.PI * 2;
const HEADINGS = 16;

/**
 * Cells on stage. In this first version they are actors that show the art and
 * its animations; their real lives (food, birth, death, genes) begin in stage 1.
 */
export interface Actor { id: number; g: CellGenome; x: number; y: number; heading: number; turn: number; anim: CellAnim; t: number; hold: number; speed: number; last?: string }

export class Troupe {
  readonly actors: Actor[] = [];
  private readonly rng: Rng;
  private readonly asked = new Set<string>();
  constructor(private readonly seed: number, private readonly atlas: Atlas, private readonly painter: Painter, count = 22) {
    this.rng = Rng.from('troupe' + seed);
    const root = firstCell();
    const kinds = [root, varyCell(root, this.rng), varyCell(root, this.rng), varyCell(root, this.rng)];
    for (let i = 0; i < 400 && this.actors.length < count; i++) {
      const x = this.rng.range(0, PORE_W), y = this.rng.range(80, PORE_H - 80);
      if (this.blocked(x, y)) continue;
      this.actors.push({ id: i, g: this.rng.pick(kinds), x, y, heading: this.rng.range(0, TAU), turn: 0, anim: 'idle', t: this.rng.next(), hold: this.rng.range(1, 5), speed: 0 });
    }
  }
  private blocked(x: number, y: number): boolean {
    return y < 40 || y > PORE_H - 40 || poreSolid(this.seed, x, y);
  }

  /** While we watch one cell from up close it lingers around the spot where we found it. */
  tether?: { a: Actor; x: number; y: number };

  step(dt: number): void {
    const r = this.rng;
    for (const a of this.actors) {
      a.t += dt / ANIM_SECONDS[a.anim];
      a.hold -= dt;
      if (a.anim === 'move' || a.anim === 'fear') {
        const push = a.anim === 'fear' ? 34 : 17 * (0.55 + 0.45 * Math.sin(a.t * TAU));
        a.speed += (push - a.speed) * Math.min(1, dt * 4);
      } else a.speed *= Math.exp(-dt * 1.6);
      a.turn += r.gauss() * dt * 1.2;
      a.turn *= Math.exp(-dt * 1.1);
      const look = 26;
      if (this.blocked(a.x + Math.cos(a.heading) * look, a.y + Math.sin(a.heading) * look)) {
        const left = this.blocked(a.x + Math.cos(a.heading - 0.9) * look, a.y + Math.sin(a.heading - 0.9) * look);
        a.turn += (left ? 1 : -1) * dt * 7;
      }
      const home = this.tether?.a === a ? this.tether : undefined;
      if (home) {
        const hx = home.x - a.x, hy = home.y - a.y;
        if (Math.hypot(hx, hy) > 22) {
          const want = Math.atan2(hy, hx) - a.heading;
          a.turn += Math.atan2(Math.sin(want), Math.cos(want)) * dt * 2.6;
        }
      }
      // neighbours nudge each other apart
      for (const o of this.actors) {
        const ox = a.x - o.x, oy = a.y - o.y, q = Math.hypot(ox, oy);
        if (o !== a && q < 40 && q > 0.1) { a.x += (ox / q) * (40 - q) * dt * 0.8; a.y += (oy / q) * (40 - q) * dt * 0.8; }
      }
      a.heading += a.turn * dt * (a.speed > 3 ? 1 : 0.25);
      const sp = a.speed * dt * (home ? 0.5 : 1);
      const nx = a.x + Math.cos(a.heading) * sp, ny = a.y + Math.sin(a.heading) * sp - (home ? 0 : 0.6 * dt);
      if (!this.blocked(nx, ny)) { a.x = ((nx % PORE_W) + PORE_W) % PORE_W; a.y = ny; } else a.speed *= 0.5;
      const once = a.anim === 'eat' || a.anim === 'divide' || a.anim === 'die';
      if (once ? a.t >= 1 : a.hold <= 0) {
        a.t = 0;
        const roll = r.next();
        a.anim = roll < 0.46 ? 'move' : roll < 0.72 ? 'idle' : roll < 0.84 ? 'eat' : roll < 0.92 ? 'sleep' : roll < 0.97 ? 'fear' : 'fight';
        a.hold = a.anim === 'fear' || a.anim === 'fight' ? r.range(0.8, 1.6) : a.anim === 'sleep' ? r.range(5, 9) : r.range(2, 6);
      }
    }
  }

  /** The sprite for this moment. Missing frames are painted in the background; until then the last one stays. */
  sprite(a: Actor, radius: number): Slot | undefined {
    const n = FRAMES[a.anim];
    const f = Math.min(n - 1, Math.floor((a.t % 1) * n));
    const h = ((Math.round((a.heading / TAU) * HEADINGS) % HEADINGS) + HEADINGS) % HEADINGS;
    const key = `cell/${a.g.seed}/${radius}/${a.anim}/${f}/${h}`;
    const slot = this.atlas.get(key);
    if (slot) { a.last = key; return slot; }
    if (!this.asked.has(key) && this.painter.pendingCells < 10) {
      this.asked.add(key);
      void this.painter.ask<{ w: number; h: number; px: Uint8Array }>({ job: 'cell', genome: a.g, anim: a.anim, frame: f, heading: (h / HEADINGS) * TAU, radius }).then((b) => { this.asked.delete(key); this.atlas.addPacked(key, b.px, b.w, b.h); });
    }
    const old = a.last ? this.atlas.get(a.last) : undefined;
    return old && a.last!.startsWith(`cell/${a.g.seed}/${radius}/`) ? old : undefined;
  }
}
export { ANIMS };
