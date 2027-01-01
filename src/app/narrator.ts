import type { CrewReport, SkipReport } from '../sim/sim.worker';
import type { Cell } from '../sim/crew';
import { Teller, type Moment, type StoryMemory, type Tale, type TaleStrain } from '../text/story/teller';
import type { MomentKind } from '../text/story/moments';
import type { Entry } from './save';

const KEEP = 300;
export interface Caption { text: string; cell?: number; warm?: boolean }

/** Chooses what is worth telling, and when. The words come from the teller, the facts from the simulation. */
export class Narrator {
  private readonly teller: Teller;
  private readonly news: Tale[] = [];
  private readonly urgent: Caption[] = [];
  private candidates: { m: Moment; rank: number; at: number }[] = [];
  private hungry = new Set<number>();
  private last?: CrewReport;
  private wait = 3;
  private clock = 0;
  private arrived = true;
  private lately: MomentKind[] = [];
  private quiet = 0;
  private told = new Map<number, { what: string; t: number }>(); // what we already said about a cell
  private latest?: { kind: MomentKind; t: number; cause?: string };
  constructor(mem: StoryMemory, readonly chronicle: Entry[], seed: number) {
    this.teller = new Teller(mem, seed);
  }
  private write(e: Entry): void {
    this.chronicle.push(e);
    if (this.chronicle.length > KEEP) this.chronicle.splice(0, this.chronicle.length - KEEP);
  }
  /** Things that happened to whole families of cells. */
  tales(list: Tale[]): void {
    for (const t of list) { this.teller.note(t); if (t.weight >= 0.5) this.news.push(t); }
    if (this.news.length > 24) this.news.splice(0, this.news.length - 24);
  }
  private tell(t: Tale): string {
    const text = this.teller.tell(t);
    if (text) this.write({ tick: t.tick, kind: t.kind, text, cell: t.place?.cell ?? -1, strain: t.strain?.id ?? 0, weight: t.weight });
    return text;
  }
  entered(): void {
    this.arrived = true;
    this.candidates = [];
    this.told.clear();
    delete this.latest;
    this.hungry.clear();
    this.wait = Math.min(this.wait, 1.5);
  }
  private moment(kind: MomentKind, c: Cell | undefined, rep: CrewReport, strain?: TaleStrain, age?: number): Moment {
    const f = rep.facts, food = f ? f.food[0] * 0.3 + f.food[1] + f.food[2] : 1;
    const m: Moment = { kind, id: c?.id ?? 0, place: rep.place ?? { cell: -1, band: 'mid', name: '' }, age: age ?? (c ? rep.tick - c.born : 0), kids: c?.kids ?? 0, gen: c?.gen ?? 0, total: f?.total ?? 0, kinds: f?.kinds ?? 0, rich: f && f.total > 0 ? (food * 6) / (f.total + 2) : 1 };
    if (strain) m.strain = strain;
    m.tick = rep.tick;
    return m;
  }
  /** Ties a moment to what we already told: about this very cell, or about the last thing that happened here. */
  private remember(m: Moment): void {
    const was = this.told.get(m.id), now = m.tick ?? 0, last = this.latest;
    const k = m.kind;
    if (was && was.what !== k && now - was.t >= 45) m.tie = { key: was.what === 'starving' ? 'faded' : was.what, gap: now - was.t };
    else if (last && now - last.t < 2880) {
      if (k === 'died' && last.kind === 'died' && last.cause === m.cause) m.tie = { key: 'two', gap: 0 };
      else if (last.kind === 'died' && (k === 'born' || k === 'changed' || k === 'quiet')) m.tie = { key: 'death', gap: 0 };
      else if (last.kind === 'born' && k === 'quiet') m.tie = { key: 'born', gap: 0 };
    }
    if (['starving', 'saved'].includes(k)) this.told.set(m.id, { what: k, t: now });
    if (k === 'born' && m.kid) this.told.set(m.kid, { what: 'born', t: now });
    if (k === 'quiet') delete this.latest; else this.latest = { kind: k, t: now, ...(m.cause ? { cause: m.cause } : {}) };
  }
  /** What the cells in front of us did since the last report. */
  crew(rep: CrewReport, seconds: number): void {
    this.last = rep;
    const who = new Map(rep.strains.map((s) => [s.id, s]));
    const list = new Map([...rep.list, ...rep.kept].map((c) => [c.id, c]));
    for (const n of rep.news) {
      if (n.what === 'died') {
        const age = n.at - n.cell.born;
        const st = who.get(n.cell.strain);
        const m = this.moment(n.cell.kept ? 'keptDied' : st && st.share < 1e-12 && n.cell.solo ? 'last' : 'died', n.cell, rep, st, age);
        m.cause = n.cause;
        if (n.cell.kept) this.keep(m, n.at); else this.candidates.push({ m, rank: m.kind === 'last' ? 5 : this.told.has(n.cell.id) ? 4.5 : 2, at: seconds });
      } else if (n.what === 'born') {
        const kid = list.get(n.id), mom = list.get(n.mother);
        if (mom?.kept) this.keep(this.moment('keptSplit', mom, rep, who.get(mom.strain)), rep.tick);
        if (kid && n.changed) this.candidates.push({ m: this.moment('changed', kid, rep, who.get(kid.strain)), rank: 6, at: seconds });
        else if (kid) this.candidates.push({ m: { ...this.moment('born', mom ?? kid, rep, who.get(kid.strain)), kid: kid.id }, rank: this.told.has(n.mother) ? 3.5 : 1.5, at: seconds });
      }
    }
    for (const c of rep.list) {
      if (c.energy < 0.43 && !this.hungry.has(c.id)) { this.hungry.add(c.id); this.candidates.push({ m: this.moment('starving', c, rep, who.get(c.strain)), rank: 2.5, at: seconds }); }
      else if (c.energy > 0.6 && this.hungry.delete(c.id)) this.candidates.push({ m: this.moment('saved', c, rep, who.get(c.strain)), rank: 4, at: seconds });
      else if (c.energy > 0.96) this.candidates.push({ m: this.moment('split', c, rep, who.get(c.strain)), rank: this.told.has(c.id) ? 3 : 1, at: seconds });
    }
    this.candidates = this.candidates.filter((q) => seconds - q.at < 7).slice(-30);
  }
  private keep(m: Moment, tick: number): void {
    const text = this.teller.moment(m);
    if (!text) return;
    this.write({ tick, kind: m.kind, text, cell: m.place.cell, strain: m.strain?.id ?? 0, weight: 0.8 });
    this.urgent.push({ text, cell: m.id, warm: true });
  }
  /** Something to say right now, or null. Called every frame. */
  next(dt: number, close: boolean): Caption | null {
    this.clock += dt;
    this.wait -= dt;
    if (this.urgent.length && this.wait < 9) return this.say(this.urgent.shift()!);
    if (this.wait > 0) return null;
    // the heaviest piece of world news goes first; lighter ones only enter the chronicle
    if (this.news.length && (!close || this.news.some((t) => t.weight >= 0.75))) {
      const best = this.news.reduce((a, b) => (b.weight > a.weight ? b : a));
      let shown = '';
      for (const t of this.news.splice(0)) { if (t !== best && t.weight < 0.62) continue; const x = this.tell(t); if (t === best) shown = x; }
      if (shown) return this.say({ text: shown });
    }
    if (!close || !this.last) return null;
    if (this.arrived) { this.arrived = false; return this.speak(this.moment('first', undefined, this.last, this.top())); }
    // what was told a moment ago is less interesting now, so sad and happy things take turns
    const worth = (q: { m: Moment; rank: number }): number => q.rank - 1.4 * this.lately.filter((k) => k === q.m.kind).length;
    const c = this.candidates.splice(0).sort((a, b) => worth(b) - worth(a))[0];
    return this.speak(c && worth(c) > 0.3 ? c.m : this.moment('quiet', undefined, this.last, this.top()));
  }
  private top(): TaleStrain | undefined {
    const id = this.last?.facts?.here[0]?.id;
    return this.last?.strains.find((s) => s.id === id);
  }
  private speak(m: Moment): Caption | null {
    // nobody home: then there is no one to tell about
    if (m.total <= 0 && (m.kind === 'first' || m.kind === 'quiet')) { m.kind = 'empty'; this.quiet++; if (this.quiet > 2) { this.wait = 20; return null; } } else this.quiet = 0;
    this.remember(m);
    const text = this.teller.moment(m);
    if (!text) { this.wait = 4; return null; }
    this.lately = [...this.lately.slice(-3), m.kind];
    return this.say(m.id ? { text, cell: m.id } : { text });
  }
  private say(c: Caption): Caption {
    this.wait = 9 + c.text.length * 0.07;
    return c;
  }
  /** "מה קרה בינתיים": everything between two moments becomes one chapter. */
  era(r: SkipReport): { title: string; paras: string[] } {
    this.news.length = this.urgent.length = this.candidates.length = 0;
    const e = this.teller.era(r);
    this.write({ tick: r.to, kind: 'era', title: e.title, text: e.paras.join('\n\n'), cell: -1, strain: 0, weight: 1 });
    this.wait = 6;
    return e;
  }
}
