import { hash2 } from '../sim/rng';
import type { Kind } from './stage';

/**
 * A mind: what one animal keeps of its own life, and how that changes what it
 * does next. Without nerves there is none. Nerves keep a fright for a moment,
 * a brain keeps places and faces, a large one keeps a whole life.
 */
export type Mem = 'danger' | 'hurt' | 'escape' | 'food' | 'pal' | 'mate' | 'kid' | 'loss' | 'win' | 'beaten' | 'odd';
export interface Memory {
  what: Mem; /** species and its name then */ who: number; name: string; /** the very one, if it was known */ other: number;
  x: number; y: number; at: number; /** -1 terrible .. 1 wonderful */ feel: number; /** how clear it still is */ weight: number; times: number;
  from: 'self' | 'saw' | 'told'; by: number;
}
export type Deed = 'born' | 'come' | 'meal' | 'grown' | 'hurt' | 'escape' | 'pal' | 'mate' | 'kid' | 'loss' | 'win' | 'beaten' | 'odd' | 'saved' | 'fed' | 'old' | 'end';
export interface Chapter { what: Deed; /** part of its life that had passed, 0..1 */ q: number; name: string; other: number; n: number }
export interface Temper { bold: number; curious: number; warm: number; calm: number; proud: number }
export interface MindSave { mem: Memory[]; life: Chapter[]; seen: number[]; age: number; kids: number; size: number; energy: number; sex: 0 | 1; at: number }

/** 0 no one is home, 1 feelings, 2 pictures, 3 thoughts. */
export const mindLevel = (k: Kind): 0 | 1 | 2 | 3 => (k.mode === 'fixed' || !k.v('nerves') ? 0 : k.v('brain') >= 3 ? 3 : k.v('brain') ? 2 : 1);
const limit = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

export class Mind {
  readonly mem: Memory[] = [];
  readonly life: Chapter[] = [];
  readonly seen = new Set<number>();
  readonly temper: Temper;
  /** thoughts already thought, so that none comes back at once */ readonly said: number[] = [];
  /** the thought of this moment */ now?: { text: string; why: string; at: number };
  turn = 0;
  private last = 0;
  constructor(id: number, readonly kind: Kind, readonly level: 1 | 2 | 3) {
    const v = kind.v, r = (i: number, lean = 0): number => limit((hash2(id, i, kind.id) * 2 - 1) * (level === 1 ? 0.5 : 1) + lean, -1, 1);
    this.temper = { bold: r(61, (v('hunt') - 1.5) * 0.12 + v('spikes') * 0.06 - v('hide') * 0.08), curious: r(62, v('brain') * 0.06 - 0.12), warm: r(63, (v('herd') + v('care')) * 0.1 - 0.15), calm: r(64, v('shell') * 0.08 - v('muscle') * 0.03), proud: r(65, v('display') * 0.14 - 0.1) };
  }
  private get room(): number { const v = this.kind.v; return this.level === 1 ? 2 : this.level === 2 ? 4 + v('memory') * 3 + v('brain') : 8 + v('memory') * 4 + v('brain') * 2; }
  /** Things fade: small ones soon, and what hurt or was loved much later. */
  private fade(now: number): void {
    const dt = now - this.last;
    if (dt < 1) return;
    this.last = now;
    const half = [0, 30, 75, 150][this.level]! * (1 + 0.7 * this.kind.v('memory'));
    for (let i = this.mem.length - 1; i >= 0; i--) { const m = this.mem[i]!; m.weight *= Math.pow(0.5, dt / (half * (0.5 + 1.6 * Math.abs(m.feel)) * Math.min(4, 0.7 + m.times * 0.3))); if (m.weight < 0.1) this.mem.splice(i, 1); }
  }
  /** Something happened. What resembles an older memory joins it, and becomes an opinion. */
  keep(m: Omit<Memory, 'weight' | 'times'> & { weight?: number }, w: number): void {
    this.fade(m.at);
    const same = this.mem.find((q) => q.what === m.what && q.who === m.who && q.other === m.other && (m.other || (Math.abs(q.x - m.x - Math.round((q.x - m.x) / w) * w) < 130 && Math.abs(q.y - m.y) < 130)));
    if (same) { if (m.at - same.at > 12) same.times++; same.weight = Math.min(1, same.weight + 0.35); same.feel = limit(same.feel * 0.6 + m.feel * 0.5, -1, 1); same.at = m.at; same.x = m.x; same.y = m.y; if (m.from === 'self') same.from = 'self'; return; }
    this.mem.push({ ...m, weight: m.weight ?? (m.from === 'self' ? 1 : m.from === 'saw' ? 0.75 : 0.55), times: 1 });
    if (this.mem.length > this.room) { let worst = 0, low = 9; this.mem.forEach((q, i) => { const s = q.weight * (0.4 + Math.abs(q.feel)); if (s < low && i < this.mem.length - 1) { low = s; worst = i; } }); this.mem.splice(worst, 1); }
  }
  drop(m: Memory): void { const i = this.mem.indexOf(m); if (i >= 0) this.mem.splice(i, 1); }
  /** The five that matter now: how clear, how strong, how fitting. */
  recall(now: number, fit: (m: Memory) => number): Memory[] {
    this.fade(now);
    return this.mem.map((m) => [m, m.weight * (0.3 + Math.abs(m.feel)) * fit(m)] as const).filter((q) => q[1] > 0.03).sort((a, b) => b[1] - a[1]).slice(0, 5).map((q) => q[0]);
  }
  /** Fear of one kind, learned: 0 none .. 1 terror. */
  fear(species: number): number {
    let s = 0; for (const m of this.mem) if (m.who === species && (m.what === 'danger' || m.what === 'hurt' || m.what === 'escape' || m.what === 'loss')) s += m.weight * -m.feel * 0.6;
    return limit(s, 0, 1);
  }
  /** How bad this spot feels. */
  dread(x: number, y: number, w: number): number {
    let s = 0; for (const m of this.mem) if (m.feel < 0 && (m.what === 'danger' || m.what === 'hurt' || m.what === 'escape' || m.what === 'loss')) { const d = Math.hypot(m.x - x - Math.round((m.x - x) / w) * w, m.y - y); if (d < 110) s += m.weight * -m.feel * (1 - d / 110); }
    return limit(s, 0, 1);
  }
  /** From how far a danger is taken seriously. */
  wary(species: number): number { return limit(1 - 0.26 * this.temper.bold + 0.55 * this.fear(species), 0.7, 1.7); }
  knows(id: number): Memory | undefined { return this.mem.find((m) => m.other === id && (m.what === 'pal' || m.what === 'mate' || m.what === 'kid')); }
  tell(what: Deed, q: number, name = '', other = 0): void {
    const old = this.life.find((c) => c.what === what && (what === 'meal' || what === 'grown' || what === 'old' || c.name === name && (c.other === other || what === 'escape' || what === 'odd' || what === 'saved') || what === 'kid'));
    if (old && what !== 'hurt' && what !== 'loss') { old.n++; return; }
    this.life.push({ what, q, name, other, n: 1 });
    if (this.life.length > 30) this.life.splice(1 + Math.floor(this.life.length / 2), 1);
  }
  restore(s: MindSave): void { this.mem.push(...s.mem); this.life.length = 0; this.life.push(...s.life); for (const q of s.seen) this.seen.add(q); this.last = s.at; }
}
/** A followed animal keeps its memory in the save. Anything damaged is simply forgotten. */
export function soundMind(v: unknown): MindSave | undefined {
  const s = v as MindSave, num = (...q: unknown[]): boolean => q.every((x) => typeof x === 'number' && Number.isFinite(x));
  if (!s || typeof s !== 'object' || !Array.isArray(s.mem) || !Array.isArray(s.life) || !Array.isArray(s.seen) || !num(s.age, s.kids, s.size, s.energy, s.sex, s.at)) return undefined;
  const mem = s.mem.filter((m) => m && num(m.who, m.other, m.x, m.y, m.at, m.feel, m.weight, m.times, m.by) && typeof m.name === 'string' && typeof m.what === 'string').slice(0, 40);
  const life = s.life.filter((c) => c && num(c.q, c.other, c.n) && typeof c.name === 'string' && typeof c.what === 'string').slice(0, 30);
  return { ...s, mem, life, seen: s.seen.filter((x) => num(x)).slice(0, 60) };
}
