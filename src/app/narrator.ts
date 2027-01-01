import type { Note } from '../life/stage';
import type { Happening, Kin } from '../sim/report';
import type { PeopleNews, PlaceReport, SkipReport } from '../sim/sim.worker';
import { span } from '../text/grammar';
import { hereOf, Teller, type Saga } from '../text/saga/teller';
import { atPlace } from '../text/saga/words';
import type { Entry } from './save';

const KEEP = 320;
export interface Caption { text: string; title?: string; agent?: number; species?: number; warm?: boolean }
export interface First { key: string; title: string; text: string; kin: Kin; cell: number; tick: number }
export interface Era { title: string; paras: string[]; faces: Kin[] }

/** Chooses what is worth telling, and when. The words come from the teller, the facts from the simulation. */
export class Narrator {
  readonly teller: Teller;
  private news: { e: Happening; at: number }[] = [];
  private folk: PeopleNews[] = [];
  private urgent: Caption[] = [];
  private moments: { n: Note; rank: number; at: number }[] = [];
  private lately: string[] = [];
  private wait = 3;
  private clock = 0;
  private arrived = false;
  private place?: PlaceReport;
  readonly firsts: First[] = [];
  constructor(mem: Saga, readonly chronicle: Entry[], private readonly seed: number) {
    this.teller = new Teller(mem, seed);
  }
  write(e: Entry): void {
    this.chronicle.push(e);
    if (this.chronicle.length > KEEP) { const i = this.chronicle.findIndex((q) => q.kind !== 'era' && q.kind !== 'first'); this.chronicle.splice(Math.max(0, i), 1); }
  }
  /** What happened on the planet. Great firsts are told at once, the rest waits for its turn. */
  events(list: Happening[], folk: PeopleNews[]): void {
    for (const e of list) { if (e.kind === 'first') this.first(e); else if (e.weight >= 0.45) this.news.push({ e, at: this.clock }); }
    if (this.news.length > 20) this.news = this.news.sort((a, b) => b.e.weight - a.e.weight).slice(0, 12);
    this.folk.push(...folk);
    if (this.folk.length > 40) this.folk = this.folk.sort((a, b) => b.deed.w - a.deed.w).slice(0, 20).sort((a, b) => a.deed.tick - b.deed.tick);
  }
  first(e: Happening): First | undefined {
    if (!e.who || !e.key) return undefined;
    const t = this.teller.news(e);
    if (!t) return undefined;
    const f: First = { key: e.key, title: t.title ?? '', text: t.text, kin: e.who, cell: e.at?.cell ?? -1, tick: e.tick };
    this.write({ tick: e.tick, kind: 'first', title: f.title, text: f.text, cell: f.cell, species: e.who.id, weight: 1 });
    this.firsts.push(f);
    return f;
  }
  entered(): void {
    this.arrived = true;
    this.moments = [];
    delete this.place;
    this.wait = Math.min(this.wait, 1.4);
  }
  private hush = 0;
  left(): void { delete this.place; this.moments = []; }
  setPlace(p: PlaceReport): void {
    this.place = p;
  }
  /** What the creatures around us just did. */
  notes(list: Note[], tick: number): void {
    const where = this.place ? atPlace(this.seed, this.place.spot) : '';
    for (const n of list) {
      if (n.a.kept || n.b?.kept) {
        const died = n.what === 'hunt' && n.b?.kept, text = died ? '' : n.a.kept ? this.teller.kept(n, span(Math.max(60, tick - n.a.born))) : '';
        if (text) { this.write({ tick, kind: n.what, text, cell: this.place?.spot.cell ?? -1, species: n.a.k.id, weight: 0.8 }); this.urgent.push({ text, warm: true, species: n.a.k.id, agent: n.a.id }); if (this.urgent.length > 3) this.urgent.shift(); }
        continue;
      }
      const rank = { hunt: 5, mate: 3.4, escape: 3.6, rival: 3, death: n.cause === 'eat' ? 0 : 2.4, birth: 2.2, come: 1 }[n.what];
      if (rank) this.moments.push({ n, rank: rank + (n.a.k.v('size') > 6 ? 0.8 : 0) - (n.a.k.body.fixed ? 1 : 0), at: this.clock });
    }
    this.moments = this.moments.filter((q) => this.clock - q.at < 6).slice(-24);
    void where;
  }
  /** Something to say right now, or null. Called every frame. */
  next(dt: number, close: boolean, sky: { night: boolean; rain: boolean; near?: boolean }, inner?: () => Caption | null): Caption | null {
    this.clock += dt;
    this.wait -= dt;
    if (this.urgent.length && this.wait < 8) return this.say(this.urgent.shift()!);
    if (this.wait > 0) return null;
    // people are the best story there is, but far from any village only their great days are heard
    const f = this.folk.splice(0).sort((a, b) => b.deed.w - a.deed.w);
    if (f.length) {
      let shown: Caption | null = null;
      for (const q of f.slice(0, 3).filter((w, i) => !i || w.deed.w >= 0.7)) { const t = this.teller.deed(q); if (!t) continue; this.write({ tick: q.deed.tick, kind: 'folk', text: t.text, cell: q.people.villages.find((v) => v.id === q.deed.village)?.cell ?? -1, species: q.species, weight: q.deed.w }); if (!close || q.deed.w >= 0.8 || this.place?.villages.some((v) => v.species === q.species)) shown ??= { text: t.text, species: q.species }; }
      if (shown) return this.say(shown);
    }
    this.news = this.news.filter((q) => this.clock - q.at < 60);
    if (this.news.length && (!close || this.news.some((q) => q.e.weight >= 0.75))) {
      const [best] = this.news.splice(this.news.reduce((a, q, i) => (q.e.weight > this.news[a]!.e.weight ? i : a), 0), 1);
      const t = this.teller.news(best!.e);
      if (t) { this.write({ tick: best!.e.tick, kind: best!.e.kind, text: t.text, cell: best!.e.at?.cell ?? -1, species: best!.e.who?.id ?? 0, weight: best!.e.weight }); return this.say({ text: t.text, ...(best!.e.who ? { species: best!.e.who.id } : {}) }); }
    }
    const p = this.place;
    if (!close || !p) { this.wait = 1; return null; }
    const worth = (q: { n: Note; rank: number }): number => q.rank - 1.5 * this.lately.filter((k) => k === q.n.what).length;
    const top = this.arrived ? undefined : this.moments.splice(0).sort((a, b) => worth(b) - worth(a))[0];
    if (top && worth(top) > 0.5) {
      const text = this.teller.moment(top.n, atPlace(this.seed, p.spot));
      if (text) { this.lately = [...this.lately.slice(-4), top.n.what]; const a = top.n.what === 'death' ? undefined : top.n.a.id; return this.say({ text, species: top.n.a.k.id, ...(a ? { agent: a } : {}) }); }
    }
    // between the events, a thought that someone near has just now
    if (!this.arrived && inner && ++this.hush % 2) { const c = inner(); if (c) return this.say(c); }
    this.arrived = false;
    const fl = new Set([sky.night ? 'night' : 'day', ...(sky.rain ? ['rain'] : []), ...(sky.near ? ['near'] : [])]);
    const text = this.teller.scene(p.spot, p.list.slice(0, 9).map((r) => hereOf({ one: r.name, many: r.many, genome: r.genome, main: r.main })), fl);
    if (!text) { this.wait = 7; return null; }
    return this.say({ text });
  }
  private say(c: Caption): Caption {
    this.wait = 8 + c.text.length * 0.07;
    return c;
  }
  /** "מה קרה בינתיים": everything between two moments becomes one chapter. */
  era(r: SkipReport): Era {
    this.news.length = this.urgent.length = this.moments.length = this.folk.length = 0;
    const e = this.teller.era(r);
    for (const q of r.events) if (q.kind === 'first' && q.who && q.key && !this.chronicle.some((w) => w.kind === 'first' && w.tick === q.tick && w.species === q.who!.id && w.title)) this.first(q);
    this.firsts.length = 0;
    this.write({ tick: r.to, kind: 'era', title: e.title, text: e.paras.join('\n\n'), cell: -1, species: e.hero?.id ?? 0, weight: 1 });
    this.wait = 6;
    return { title: e.title, paras: e.paras, faces: e.faces };
  }
}
