import type { V, M } from '../gfx/m34';
import { Gait, type Down } from './gait';
import { heavy, type Act, type Species } from './species';
import { KEYS, pose, REST, type Stance } from './rig';
/** One living body: its stance flows from what it did to what it does; its feet stay where they stand. */
export class Frame {
  readonly gait: Gait; now: Stance = { ...REST }; private speed: Stance = { ...REST }; act: Act = 'idle'; t = 0; /** in the air its own stance leads */ air: Partial<Stance> | undefined; wave = 0; /** added by whoever looks after this body: where the head turns */ gaze = 0; gazeUp = 0; /** the side it falls to */ fall = 1; male = true;
  constructor(readonly s: Species, x: number, z: number, head: number, public size = 1) { const g = { ...s.gait, stand: s.gait.stand.map(([a, b]) => [a * size, b * size] as [number, number]) }; this.gait = new Gait(g, x, z, head); this.now = { ...REST, ...s.acts.idle(0) }; }
  play(a: Act): void { if (a === this.act) return; this.act = a; this.t = 0; }
  step(dt: number, x: number, z: number, head: number, v: number, spin: number): Down[] {
    this.t += dt; const down = this.gait.step(dt, x, z, head, v, spin, this.size), e = this.air ? 0 : this.gait.effort, goal: Partial<Stance> = this.air ?? this.s.acts[this.act](this.t), go = (this.s.going ?? heavy)(this.gait.phase, e), quick = this.act === 'strike' ? 16 : this.act === 'hurt' ? 12 : this.act === 'dead' ? 3.2 : this.act === 'sleep' ? 1.6 : 4.6;
    this.wave += dt * (1.5 + 3 * Math.min(1.6, e) * 1.2);
    for (const k of KEYS) { if (k === 'wave') continue; let want = (goal[k] ?? 0); if (k === 'turn' || k === 'neckYaw') want += this.gaze * (k === 'turn' ? 0.5 : 0.5); if (k === 'nod') want += this.gazeUp; if ((k === 'roll' || k === 'tilt') && this.act === 'dead') want *= this.fall; if (k === 'tail') want -= spin * 0.5; if (k === 'neckYaw') want += spin * 0.35;
      // a spring without overshoot: no jump in place or in speed
      const a = quick * quick * (want - this.now[k]) - 2 * quick * this.speed[k]; this.speed[k] += a * dt; this.now[k] += this.speed[k] * dt; }
    this.now.wave = this.wave; this.walk = go; return down;
  }
  private walk: Partial<Stance> = {};
  /** The bones for a picture of it at this place and heading. */
  bones(j: Record<string, V>, x: number, z: number, head: number): M[] { const s: Stance = { ...this.now }; for (const k of KEYS) if (this.walk[k] !== undefined && k !== 'wave') s[k] += this.walk[k]! * (1 - s.limp); const m = pose(this.s.rig, j, s, this.gait.feet(x, z, head, this.size)), k = 1 - (this.size - this.s.size[0]) / (1 - this.s.size[0]); if (!this.male) this.s.she?.(m, (n) => j[n]!); if (k > 0.02) this.s.young?.(m, (n) => j[n]!, Math.min(1, k)); return m; }
}
