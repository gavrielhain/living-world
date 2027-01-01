import { Bitmap } from '../art/bitmap';
import { ACT_FRAMES, drawCreature, lookOf, type Act } from '../art/life/creature';
import { THING_FRAMES, type ThingJob } from '../art/life/village';
import { R } from '../art/palette';
import type { Perch } from '../art/vent-field';
import type { Extra } from '../render/region';
import type { Atlas, Slot } from '../render/sprites';
import { hash2 } from '../sim/rng';
import type { Genome } from '../sim/traits';
import type { Agent, Kind, Stage } from './stage';

/** Draws the individuals of a stage: picks the sprite for each moment and asks for the missing ones. */
export interface CreatureJob { genome: Genome; id: number; root: number; act: Act; t: number; dir: 1 | -1; tilt: number; L: number }
export const paintCreature = (j: CreatureJob): Bitmap => drawCreature(lookOf(j.genome, j.id, j.root), j.act, j.t, j.dir, j.tilt, j.L);
/** Where the feet are, under the middle of the picture, as a part of the length. */
const FOOT: Partial<Record<string, number>> = { bug: 0.28, snail: 0.22, worm: 0.1, beast: 0.42, folk: 0.42 };
const GROW = [0.45, 0.62, 0.8, 1];
/** Still pictures are enough for these; large bodies get fewer steps. */
const framesOf = (k: { L: number; mode: string }, act: Act): number => (k.mode === 'fixed' ? (act === 'die' ? 4 : k.L > 90 ? 6 : Math.min(6, ACT_FRAMES[act])) : ACT_FRAMES[act]);
/** Acts that look alike on a body that cannot move. */
const plain = (k: Kind, act: Act): Act => (k.mode === 'fixed' ? (act === 'eat' || act === 'fear' || act === 'die' ? (k.plan === 'polyp' || act === 'die' ? act : 'idle') : 'idle') : act === 'birth' ? 'sleep' : act);
const TILT = 0.34;

export class Cast {
  private readonly asked = new Set<string>();
  private busy = 0;
  constructor(readonly stage: Stage, private readonly atlas: Atlas, private readonly paint: (j: CreatureJob) => Bitmap | Promise<{ w: number; h: number; px: Uint8Array }>, private readonly limit = 6, private readonly build?: (j: ThingJob) => Promise<{ w: number; h: number; px: Uint8Array }>) {
    for (let r = 4; r <= 60; r += 4) if (!atlas.get(`shade/${r}`)) atlas.add(`shade/${r}`, shadow(r));
  }
  /** The first picture of every kind is ready, so nobody pops in late. */
  ready(): boolean {
    return this.stage.kinds.every((k) => !this.stage.agents.some((a) => a.k === k) || this.look(k, k.L, 'idle', 0, 0, 1) !== undefined);
  }
  private sized(a: Agent): number {
    let g = 0;
    while (g < GROW.length - 1 && a.size > GROW[g]! + 0.07) g++;
    return Math.max(8, Math.round(a.k.L * GROW[g]!));
  }
  private look(k: Kind, L: number, act: Act, f: number, tilt: number, dir: 1 | -1, n = framesOf(k, act)): { slot: Slot; flip: boolean } | undefined {
    const both = L >= 26 && k.mode !== 'fixed', d = both ? dir : 1;
    const key = `cr/${k.id}/${k.genome.join('')}/${L}/${act}/${f}/${tilt}/${d}`;
    const slot = this.atlas.get(key);
    if (slot) return { slot, flip: !both && dir < 0 && k.mode !== 'fixed' };
    if (this.asked.has(key) || this.busy >= this.limit) return undefined;
    const got = this.paint({ genome: k.genome, id: k.id, root: k.root, act, t: f / n, dir: d, tilt: tilt * TILT, L });
    if (got instanceof Bitmap) return { slot: this.atlas.add(key, got), flip: !both && dir < 0 && k.mode !== 'fixed' };
    this.asked.add(key);
    this.busy++;
    void got.then((b) => { this.busy--; this.asked.delete(key); this.atlas.addPacked(key, b.px, b.w, b.h); });
    return undefined;
  }
  private frame(a: Agent): { slot: Slot; flip: boolean } | undefined {
    const k = a.k, L = this.sized(a), act = a.air && !a.dead && a.haste <= 0 ? 'move' : plain(k, a.act), n = framesOf(k, act), f = Math.min(n - 1, Math.floor((((a.t % 1) + 1) % 1) * n));
    const tilt = k.mode === 'walk' || k.mode === 'fixed' || a.dead ? 0 : a.tilt > 0.2 ? 1 : a.tilt < -0.2 ? -1 : 0;
    const now = this.look(k, L, act, f, tilt, a.face, n);
    if (now) return now;
    // not painted yet: the nearest thing we have
    for (const [A, F, T] of [[act, f, 0], [act, 0, tilt], [act, 0, 0], ['move', f, 0], ['idle', 0, 0]] as [Act, number, number][]) {
      const q = this.have(k, L, A, F, T, a.face) ?? this.have(k, k.L, A, F, T, a.face);
      if (q) return q;
    }
    this.look(k, L, 'idle', 0, 0, a.face);
    return undefined;
  }
  private have(k: Kind, L: number, act: Act, f: number, tilt: number, dir: 1 | -1): { slot: Slot; flip: boolean } | undefined {
    const both = L >= 26 && k.mode !== 'fixed', g = k.genome.join('');
    const one = this.atlas.get(`cr/${k.id}/${g}/${L}/${act}/${f}/${tilt}/${both ? dir : 1}`);
    if (one) return { slot: one, flip: !both && dir < 0 && k.mode !== 'fixed' };
    const other = both ? this.atlas.get(`cr/${k.id}/${g}/${L}/${act}/${f}/${tilt}/${-dir}`) : undefined;
    return other && { slot: other, flip: true };
  }
  /** What the village people built. */
  private thing(j: ThingJob): Slot | undefined {
    const key = `built/${j.what}/${j.style}/${j.wet}/${j.what === 'hut' || j.what === 'mark' ? j.seed : 0}/${j.lit}/${Math.round(j.L)}/${j.f}`, slot = this.atlas.get(key);
    if (slot || this.asked.has(key) || !this.build) return slot;
    this.asked.add(key);
    void this.build({ ...j, L: Math.round(j.L) }).then((b) => { this.asked.delete(key); this.atlas.addPacked(key, b.px, b.w, b.h); });
    return undefined;
  }
  /** Everyone, far ones first. */
  draw(time: number): Extra[] {
    const out: { z: number; e: Extra }[] = [], { arena } = this.stage, air = arena.medium === 'air';
    for (const b of this.stage.built) {
      const n = THING_FRAMES[b.what], job = { ...b, f: 0 }, first = this.thing(job), slot = n > 1 ? this.thing({ ...job, f: Math.floor((time * (b.what === 'hearth' ? 1.1 : 0.4) + b.seed * 0.13) % 1 * n) }) ?? first : first;
      if (slot) out.push({ z: b.y, e: { batch: 2, slot, x: b.x, y: b.y - Math.round(b.L) * 0.42, lamp: b.what === 'hearth' && b.lit ? 120 + Math.sin(time * 7) * 5 : b.what === 'hut' && b.lit ? 40 : 0 } });
    }
    for (const a of this.stage.agents) {
      const s = this.frame(a), k = a.k;
      if (!s) continue;
      const L = this.sized(a), grounded = k.mode === 'fixed' || k.mode === 'walk', foot = k.mode === 'fixed' ? 0.42 : (FOOT[k.plan] ?? 0.3), lie = a.dead ? 0.16 : foot;
      const floor = arena.floor(a.x), lane = floor + (0.1 + 0.8 * hash2(a.id, 3, 7)) * (arena.bottom - floor), z = grounded ? a.y : a.roost && !a.air && a.y < floor - 4 ? a.roost[2] : lane;
      const y = grounded ? a.y - lie * L : a.y;
      if ((grounded && (a.y > floor + 2 || air) || (k.mode === 'fly' && air && a.air === false && a.y > floor - L * 0.25)) && k.plan !== 'film' && k.plan !== 'moss') { const r = Math.max(4, Math.min(60, Math.round((L * (k.plan === 'tree' ? 0.14 : k.mode === 'fixed' ? 0.2 : 0.3)) / 4) * 4)), q = this.atlas.get(`shade/${r}`); if (q) out.push({ z: z - 0.5, e: { batch: 2, slot: q, x: a.x + 2, y: a.y + (grounded ? 0 : L * 0.3), fade: Math.max(a.fade, 0.3) } }); }
      const shade = a.dead ? -0.8 : a.energy < 0.18 ? -0.5 : 0;
      out.push({ z, e: { batch: 2, slot: s.slot, flip: s.flip, x: a.x, y, fade: a.fade, shade, lamp: k.v('glow') ? 30 + k.v('glow') * 22 + L * 0.3 : Math.min(40, 12 + L * 0.3) } });
    }
    for (const c of this.stage.crumbs) { const q = this.atlas.get(c.kind === 'fruit' ? `crumb/5/${c.k}` : c.kind === 'meat' ? `crumb/2/${c.k}` : `flake/${c.k}`); if (q) out.push({ z: c.y, e: { batch: 2, slot: q, x: c.x, y: c.y, fade: c.left < 2 ? 1 - c.left / 2 : 0 } }); }
    out.sort((a, b) => a.z - b.z);
    return out.map((q) => q.e);
  }
  /** The same kinds, small in the haze behind: rooted ones on the far ledges, schools that pass. */
  behind(time: number, back: Perch[], w: number, detail: number): Extra[] {
    const out: Extra[] = [], fixed = this.stage.kinds.filter((k) => k.mode === 'fixed' && k.L < 90), swim = this.stage.kinds.filter((k) => k.mode === 'swim' || k.mode === 'drift');
    if (fixed.length) back.forEach((p, i) => {
      if (hash2(i, 1, 5) > 0.75 * detail) return;
      const k = fixed[Math.floor(hash2(i, 2, 5) * fixed.length)]!, L = Math.max(14, Math.round(k.L * 0.6)), n = 4, s = this.look(k, L, 'idle', Math.floor((time * 0.45 + i * 0.37) % 1 * n), 0, 1, n);
      if (s) out.push({ batch: 1, slot: s.slot, x: p.x, y: p.y - 0.42 * L + 2, depth: 0.42, shade: -0.2 });
    });
    swim.slice(0, 4).forEach((k, j) => {
      const many = k.v('herd') ? 9 : 2, L = Math.max(10, Math.round(k.L * 0.5)), dir: 1 | -1 = (j + k.id) % 2 ? 1 : -1, pace = 5 + k.pace * 0.18;
      for (let i = 0; i < many * detail; i++) {
        const n = ACT_FRAMES.move, s = this.look(k, L, 'move', Math.floor(((time * (0.5 + pace * 0.02) + hash2(i, j, 8)) % 1) * n), 0, dir, n);
        if (!s) continue;
        const x = (((k.id * 131 + dir * time * pace + (hash2(i, j, 6) - 0.5) * (30 + many * 7)) % w) + w) % w, y = 180 + ((k.id * 53) % 200) + Math.sin(time * 0.25 + k.id) * 16 + (hash2(i, j, 7) - 0.5) * (14 + many * 4);
        out.push({ batch: 1, slot: s.slot, flip: s.flip, x, y, depth: 0.5, shade: -0.3 });
      }
    });
    return out;
  }
}
function shadow(r: number): Bitmap {
  const h = Math.max(1, Math.round(r * 0.3)), b = new Bitmap(r * 2 + 2, h * 2 + 2);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const d = Math.hypot((x - r) / r, (y - h) / h); if (d < 1 && (d < 0.7 || (x + y) % 2)) b.set(x, y, R.violet, d < 0.7 ? 1.9 : 2.3, 0, 0); }
  return b;
}
