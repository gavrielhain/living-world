import { clamp, smooth } from '../gfx/m34';
import type { Foot } from './rig';
/** How a body walks. Feet: left hind, left fore, right hind, right fore; or left, right. Everything in metres and seconds. */
export interface Step { /** where each foot stands: ahead of the hips, to its left */ stand: [number, number][]; /** order of the feet in a round: walking, and at full speed */ walk: number[]; run?: number[]; /** part of a round on the ground: walking, at full speed */ duty: [number, number]; /** metres in a round at the usual pace, and at full speed */ stride: [number, number]; /** m/s */ pace: number; fast: number; lift: number; fold: number[]; /** how far a foot may be from its place before it is put right */ loose: number }
interface Sole { x: number; z: number; yaw: number; y: number; curl: number; /** 0..1 while in the air, -1 on the ground */ u: number; fx: number; fz: number; fy: number; round: number; rate: number }
export interface Down { x: number; z: number; yaw: number; foot: number }
const TAU = Math.PI * 2, turn = (a: number, b: number): number => { const d = (((b - a) % TAU) + TAU) % TAU; return d > Math.PI ? d - TAU : d; };
/** Feet that stay where they stand. Each one lifts, swings to where the body will be, and stays again. z is depth, away from us. */
export class Gait {
  phase = 0; speed = 0; readonly soles: Sole[];
  constructor(readonly s: Step, x: number, z: number, head: number) { this.soles = s.stand.map(() => ({ x: 0, z: 0, yaw: head, y: 0, curl: 0, u: -1, fx: 0, fz: 0, fy: 0, round: 0, rate: 2 })); this.place(x, z, head); }
  /** Put down at once, without steps. */
  place(x: number, z: number, head: number): void { this.soles.forEach((o, i) => { const [X, Z] = this.home(i, x, z, head); o.x = X; o.z = Z; o.yaw = head; o.y = 0; o.curl = 0; o.u = -1; }); }
  private home(i: number, x: number, z: number, head: number, ahead = 0): [number, number] { const [f, l] = this.s.stand[i]!, c = Math.cos(head), n = Math.sin(head), F = f + ahead; return [x + c * F - n * l, z - n * F - c * l]; }
  /** 0 standing, 1 usual pace, 2 full speed. */
  get effort(): number { const { pace, fast } = this.s, v = this.speed; return v < pace ? v / pace : 1 + clamp((v - pace) / Math.max(0.01, fast - pace), 0, 1); }
  step(dt: number, x: number, z: number, head: number, v: number, spin: number, size = 1): Down[] {
    this.speed = v; const s = this.s, e = this.effort, r = clamp(e - 1, 0, 1), duty = s.duty[0] + (s.duty[1] - s.duty[0]) * r, L = (v < s.pace ? s.stride[0] * (0.55 + 0.45 * Math.sqrt(Math.max(0, v) / s.pace)) : s.stride[0] + (s.stride[1] - s.stride[0]) * Math.sqrt(r)) * size, hz = v / L, down: Down[] = [];
    this.phase += hz * dt; const walking = v > 0.12 * s.pace;
    this.soles.forEach((o, i) => {
      const off = s.walk[i]! + ((s.run ?? s.walk)[i]! - s.walk[i]!) * smooth(0.15, 0.6, r), round = Math.floor(this.phase - off + 1 - duty);
      const [hx, hz0] = this.home(i, x, z, head), err = Math.hypot(hx - o.x, hz0 - o.z), twist = Math.abs(turn(o.yaw, head));
      if (o.u < 0) {
        const due = walking ? round > o.round : false, busy = this.soles.some((q, k) => k !== i && q.u >= 0 && q.u < 0.8), lost = !busy && (walking ? err > L * duty * 0.5 + s.loose * 2.2 * size : err > s.loose * size || twist > 0.45);
        o.round = Math.max(o.round, round); if (due || lost) { o.u = 0; o.fx = o.x; o.fz = o.z; o.fy = o.yaw; o.rate = walking ? Math.max(hz / (1 - duty), 0.9) : Math.min(2.2, 1.5 / Math.sqrt(Math.max(0.3, size))); } else { const back = -((o.x - hx) * Math.cos(head) - (o.z - hz0) * Math.sin(head)), R = L * duty * 0.5; o.curl = walking ? 0.55 * s.fold[i]! * smooth(0.62 * R, R * 1.02, back) : Math.max(0, o.curl - dt * 2); o.y = 0; }
      }
      if (o.u >= 0) {
        o.round = Math.max(o.round, round); o.u += Math.max(o.rate, walking ? hz / (1 - duty) : 0) * dt; const u = Math.min(1, o.u), left = (1 - u) / Math.max(o.rate, 0.5), H = head + clamp(spin * (left + 0.25 / Math.max(0.3, hz)), -0.6, 0.6), ahead = walking ? v * left + L * duty * 0.5 : 0, [tx, tz] = this.home(i, x, z, H, ahead), w = u * u * (3 - 2 * u);
        o.x = o.fx + (tx - o.fx) * w; o.z = o.fz + (tz - o.fz) * w; o.yaw = o.fy + turn(o.fy, H) * w; const far = clamp(Math.hypot(tx - o.fx, tz - o.fz) / (L * 0.5), 0.25, 1); o.y = s.lift * size * far * (1 + 0.9 * r) * Math.sin(Math.PI * u ** 0.8); const f = s.fold[i]! * far; o.curl = f * (0.55 * (1 - u) + 1.1 * Math.sin(Math.PI * u) * (1 - u * 0.5)) * (1 - smooth(0.8, 1, u));
        if (u >= 1) { o.u = -1; o.y = 0; o.curl = 0; down.push({ x: o.x, z: o.z, yaw: o.yaw, foot: i }); }
      }
    });
    return down;
  }
  /** The feet as the body sees them, for a body drawn at this place, heading and size. */
  feet(x: number, z: number, head: number, size = 1): Foot[] { const c = Math.cos(head), n = Math.sin(head); return this.soles.map((o, i) => { const dx = o.x - x, dz = o.z - z, f = dx * c - dz * n, l = -dx * n - dz * c, [F, S] = this.s.stand[i]!; return { x: f / size - F, y: o.y / size, z: l / size - S, yaw: clamp(turn(head, o.yaw), -0.7, 0.7), curl: o.curl }; }); }
}
