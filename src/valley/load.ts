import { GL, loadSheet, type Sheet } from '../gfx/gl';
import type { Life } from './life';
import { realmOf, type Realm } from './realms';
import { loadSkins, View, type Art } from './view';
/** The canvas at whole steps of the screen's own pixels. */
export function measure(canvas: HTMLCanvasElement): { W: number; H: number; S: number } { const dpr = devicePixelRatio || 1, S = Math.max(1, Math.round((Math.min(innerWidth, innerHeight) * dpr) / 360)), W = Math.ceil((innerWidth * dpr) / S), H = Math.ceil((innerHeight * dpr) / S); if (canvas.width !== W * S || canvas.height !== H * S) { canvas.width = W * S; canvas.height = H * S; canvas.style.width = `${(W * S) / dpr}px`; canvas.style.height = `${(H * S) / dpr}px`; } return { W, H, S }; }
/** The art of the places, each loaded once, when it is first needed. Whatever a view makes on the same GL is let go when the next view is made. */
export class Studio {
  private readonly all = new Map<string, Art>(); private readonly asked = new Map<string, Promise<void>>(); private base = -1;
  constructor(readonly canvas: HTMLCanvasElement, readonly gl: GL) {}
  need(realm: string): Promise<void> { let p = this.asked.get(realm); if (!p) { p = this.load(realmOf(realm)); p.catch(() => this.asked.delete(realm)); this.asked.set(realm, p); } return p; }
  has(realm: string): boolean { return this.all.has(realm); }
  private async load(r: Realm): Promise<void> {
    const { gl } = this, L = (n: string, again = false): Promise<Sheet> => loadSheet(gl, `art/${n}`, again), A = (n: string, again = false): Promise<Sheet> => L(r.art + n, again);
    const [skins, tr26, tr13, tr7, tr4, l13, l26, g13, g26, cl] = await Promise.all([loadSkins(gl, r.kinds), A('trees-26'), A('trees-13'), A('trees-7'), A('trees-4'), A('low-13'), A('low-26'), A('ground-13', true), A('ground-26', true), L('clouds')]);
    for (const s of [tr26, tr13, tr7, tr4, l13, l26, g13, g26, cl]) gl.keep(s.tex); // these outlive every view
    this.all.set(r.id, { skins, sets: { 13: { trees: tr13, low: l13, ground: g13, far: [tr7, tr4, tr4], clouds: cl }, 26: { trees: tr26, low: l26, ground: g26, far: [tr13, tr7, tr4], clouds: cl } } });
  }
  /** A view of a place whose art is here. */
  view(l: Life): View { const art = this.all.get(l.realm.id); if (!art) throw new Error('no art for ' + l.realm.id); if (this.base < 0) this.base = this.gl.made.length; this.gl.drop(this.base); const { W, H, S } = measure(this.canvas); return new View(this.gl, W, H, S, l, art); }
}
