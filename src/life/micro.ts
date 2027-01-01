import { clamp } from '../art/bitmap';
import { ANIM_SECONDS, FRAMES, type CellAnim, type CellForm, type CellGenome } from '../art/cell';
import { ACT_FRAMES, type Act } from '../art/life/creature';
import { mainHue } from '../art/life/hue';
import type { RampName } from '../art/palette';
import type { Extra } from '../render/region';
import type { Atlas, Slot } from '../render/sprites';
import { hash2 } from '../sim/rng';
import { T, type Genome, type Trait } from '../sim/traits';
import type { CreatureJob } from './cast';
import type { Agent, Stage } from './stage';

/** One cell, drawn from its genes: what it eats fills it, what it does grows out of it. */
export function cellLook(g: Genome, id: number): CellGenome {
  const v = (k: Trait): number => g[T[k]]!, q = (k: number): number => hash2(id, k, 77) - 0.5;
  const ways: [number, RampName, RampName][] = [[v('light') * 1.3, 'leaf', 'mint'], [v('hunt') * 1.25, 'coral', 'violet'], [v('gas'), 'ember', 'coral'], [v('soup'), 'ochre', 'ember'], [v('scav'), 'violet', 'ice']];
  ways.sort((a, b) => b[0] - a[0]);
  const body = mainHue(g, id);
  let [, core, accent] = ways[0]!;
  if (core === body) core = body === 'ember' ? 'ochre' : 'ember';
  if (accent === body) accent = 'ochre';
  // the walls follow the way of living: hunters reach, drifters with armour are little stars, sievers open a mouth
  const forms: CellForm[] = ['drop'];
  if (v('filter')) forms.push('bell', 'bell');
  if (v('hunt') >= 2 && v('wall') < 2) forms.push('amoeba', 'amoeba', 'bean');
  if (v('light') >= 2) forms.push('spindle', v('wall') ? 'star' : 'rod', 'star');
  if (v('gas') >= 2) forms.push('rod', 'rod', 'spindle');
  if (v('tail') >= 2) forms.push('spiral', 'spindle');
  if (v('soup') >= 2) forms.push('bean', 'spiral', 'rod');
  if (v('scav') >= 2) forms.push('amoeba', 'bean');
  if (v('wall') >= 2) forms.push('star', 'rod');
  const form = id === 0 ? 'drop' : forms[Math.floor(hash2(id, 31, 77) * forms.length)]!, LONG: Partial<Record<CellForm, number>> = { rod: 2, spiral: 3, spindle: 2.1, bean: 1.5, bell: 1.25, star: 1.05, amoeba: 1.1 };
  const long = LONG[form];
  return {
    form, seed: id, size: 0.74 + v('size') * 0.13 + v('core') * 0.06, elong: long ? long * (1 + q(1) * 0.3) : clamp(1.02 + v('tail') * 0.13 + v('hunt') * 0.07 + q(1) * 0.16, 1, 1.75), pear: clamp(0.18 + v('tail') * 0.1 + q(2) * 0.5, -0.25, 0.6), wobble: clamp(0.85 - v('wall') * 0.22 + v('hunt') * 0.06, 0.08, 1),
    body, core, accent, flagella: form === 'bell' ? 0 : Math.min(3, v('tail')), flagLen: (1.3 + v('tail') * 0.25 + hash2(id, 5, 7) * 0.5) * ((long ?? 1) > 1.8 ? 0.7 : 1), pili: clamp(v('hunt') * 4 + v('smell') * 5 + (v('root') ? 8 : 0) + v('filter') * 4, 0, 22), vesicles: 1 + Math.min(4, v('haste') + v('light')), granules: clamp(2 + v('store') * 2 + v('core'), 2, 9), thick: clamp(v('wall') / 3, 0, 1), slime: v('hide') / 4 + v('poison') / 5, spore: v('spore') / 3,
  };
}
const ANIM: Record<Act, CellAnim> = { idle: 'idle', move: 'move', eat: 'eat', sleep: 'sleep', fight: 'fight', fear: 'fear', die: 'die', birth: 'divide', court: 'idle' };
const TAU = Math.PI * 2, HEADINGS = 16, GROW = [0.84, 1, 1.12];
export type CellJob = { genome: CellGenome; anim: CellAnim; frame: number; heading: number; radius: number };
type Pixels = { w: number; h: number; px: Uint8Array };

/** Draws the microscopic stage: single cells that turn to every side, and small clusters of them. */
export class MicroCast {
  private readonly asked = new Set<string>();
  private readonly looks = new Map<string, CellGenome>();
  private readonly last = new Map<number, string>();
  private busy = 0;
  constructor(readonly stage: Stage, private readonly atlas: Atlas, private readonly cell: (j: CellJob) => Promise<Pixels>, private readonly body: (j: CreatureJob) => Promise<Pixels>) {}
  private ask(key: string, go: () => Promise<Pixels>): void {
    if (this.asked.has(key) || this.busy >= 9) return;
    this.asked.add(key); this.busy++;
    void go().then((b) => { this.busy--; this.asked.delete(key); this.atlas.addPacked(key, b.px, b.w, b.h); });
  }
  private look(a: Agent): CellGenome {
    const k = `${a.k.id}/${a.k.genome.join('')}`;
    let g = this.looks.get(k);
    if (!g) this.looks.set(k, (g = cellLook(a.k.genome, a.k.id)));
    return g;
  }
  private round(a: Agent, radius: number, heading: number, anim: CellAnim, t: number, ways = HEADINGS): { key: string; slot?: Slot } {
    const g = this.look(a), n = FRAMES[anim], f = Math.min(n - 1, Math.floor((((t % 1) + 1) % 1) * n)), h = ((Math.round((heading / TAU) * ways) % ways) + ways) % ways;
    const key = `cell/${a.k.id}/${a.k.genome.join('')}/${radius}/${anim}/${f}/${h}/${ways}`, slot = this.atlas.get(key);
    if (!slot) this.ask(key, () => this.cell({ genome: g, anim, frame: f, heading: (h / ways) * TAU, radius }));
    return { key, ...(slot ? { slot } : {}) };
  }
  sprite(a: Agent, zoom: number): { slot: Slot; flip: boolean } | undefined {
    const k = a.k, step = a.energy > 0.84 ? 2 : a.size > 0.9 ? 1 : 0;
    if (k.plan === 'cell') {
      const r = Math.round((zoom > 1 ? 40 : 15) * GROW[step]!), q = this.round(a, r, a.heading, ANIM[a.act], a.t);
      if (q.slot) { this.last.set(a.id * 2 + (zoom > 1 ? 1 : 0), q.key); return { slot: q.slot, flip: false }; }
      const old = this.last.get(a.id * 2 + (zoom > 1 ? 1 : 0)), s = old ? this.atlas.get(old) : undefined;
      return s && { slot: s, flip: false };
    }
    const L = Math.round(k.L * (zoom > 1 ? 2.3 : 1) * (a.size < 0.85 ? 0.8 : 1)), act = a.act === 'court' ? 'idle' : a.act, n = Math.min(ACT_FRAMES[act], zoom > 1 ? 8 : 6);
    for (const [A, f] of [[act, Math.min(n - 1, Math.floor((((a.t % 1) + 1) % 1) * n))], [act, 0], ['idle', 0]] as [Act, number][]) {
      const key = `cr/${k.id}/${k.genome.join('')}/${L}/${A}/${f}/0/1`, slot = this.atlas.get(key);
      if (slot) return { slot, flip: a.face < 0 };
      this.ask(key, () => this.body({ genome: k.genome, id: k.id, root: k.root, act: A, t: f / n, dir: 1, tilt: 0, L }));
    }
    return undefined;
  }
  /** Everyone near the camera; `put` turns a place on the stage into a place in the picture. */
  draw(zoom: number, put: (a: Agent) => [number, number] | null): Extra[] {
    const out: Extra[] = [];
    for (const a of this.stage.agents) {
      const at = put(a), s = at && this.sprite(a, zoom);
      if (!at || !s) continue;
      out.push({ batch: 2, slot: s.slot, flip: s.flip, x: at[0], y: at[1], fade: a.fade, shade: a.dead ? -0.4 : a.energy < 0.2 ? -0.95 : a.energy < 0.3 ? -0.35 : 0, lamp: a.dead ? 0 : (k => 46 + k.v('glow') * 30)(a.k) * (a.energy < 0.2 ? 0.6 : 1) });
    }
    return out;
  }
  /** Food that drifts between them. */
  crumbs(put: (c: { x: number; y: number }) => [number, number] | null): Extra[] {
    return this.stage.crumbs.flatMap((c) => { const at = put(c), q = this.atlas.get(c.kind === 'meat' ? `crumb/2/${c.k}` : `flake/${c.k}`); return at && q ? [{ batch: 2, slot: q, x: at[0], y: at[1], fade: c.left < 2 ? 1 - c.left / 2 : 0 } as Extra] : []; });
  }
  /** Far away in the haze the same kinds crowd on, too small to be someone. */
  far(time: number, layer: number, w: number, h: number, detail: number): { slot: Slot; x: number; y: number }[] {
    const kinds = this.stage.kinds.filter((k) => k.plan === 'cell'), out: { slot: Slot; x: number; y: number }[] = [];
    if (!kinds.length) return out;
    const n = Math.round(Math.min(60, this.stage.agents.length * 1.6) * detail * (layer ? 0.55 : 1)), drift = time * 3.2; // the far water carries them, all one way
    for (let i = 0; i < n; i++) {
      const k = kinds[Math.floor(hash2(i, layer, 41) * kinds.length)]!, who = this.stage.agents.find((a) => a.k === k);
      if (!who) continue;
      const own = k.body.speed * 3 * (i & 1 ? 1 : -1), dir = own > 0 ? 0.15 : Math.PI - 0.15;
      const s = this.round(who, layer ? 7 : 5, dir, 'move', hash2(i, 9, 45) + time * 0.9, 8);
      if (s.slot) out.push({ slot: s.slot, x: (((hash2(i, layer, 46) * w + drift + time * own) % w) + w) % w, y: hash2(i, layer, 47) * h + Math.sin(time * 0.23 + i * 2) * 16 });
    }
    return out;
  }
  ready(a: Agent, zoom: number): boolean { return !!this.sprite(a, zoom); }
}
void ANIM_SECONDS;
