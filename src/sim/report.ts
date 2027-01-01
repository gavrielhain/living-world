import type { CrewReport } from './sim.worker';
import { strainName, ventName } from '../text/names';
import type { PlaceBand, Tale, TalePlace, TaleStrain } from '../text/story/teller';
import type { LifeEvent, Strain } from './life';
import type { World } from './world';

/** Turns raw simulation records into complete facts the storyteller and the cards can use. */
export const worldNumber = (seed: string): number => [...seed].reduce((s, c) => (s * 31 + c.codePointAt(0)!) >>> 0, 7);

export class Reporter {
  constructor(private readonly w: World) {}
  private origin(): number {
    let first = Infinity;
    for (const s of this.w.life.s.strains.concat(this.w.life.s.gone)) if (s.born < first) first = s.born;
    return Number.isFinite(first) ? first : 0;
  }
  band(cell: number): PlaceBand {
    const j = this.w.life.at[cell]!;
    if (j < 0) return 'mid';
    if (this.w.life.vent[j]! > 0.4) return 'vent';
    if (this.w.state.ice[cell]! > 0.5) return 'cold';
    const d = -this.w.elev[cell]!;
    return d < 260 ? 'shallow' : d < 3200 ? 'mid' : 'deep';
  }
  place(cell: number): TalePlace {
    const band = this.band(cell);
    let name = '';
    if (band === 'vent') {
      const { vents } = this.w.terrain;
      let best = -1, far = 9;
      vents.forEach((v, i) => {
        const c = Math.sin(v.lat) * Math.sin(this.w.lat[cell]!) + Math.cos(v.lat) * Math.cos(this.w.lat[cell]!) * Math.cos(v.lon - this.w.lon[cell]!);
        const a = Math.acos(Math.max(-1, Math.min(1, c)));
        if (a < far) { far = a; best = i; }
      });
      name = ventName(worldNumber(this.w.state.seed), best);
    }
    return { cell, band, name };
  }
  name(st: Strain): string {
    if (st.name) return st.name;
    const used = new Set<string>();
    for (const q of this.w.life.s.strains) if (q.name) used.add(q.name);
    for (const q of this.w.life.s.gone) if (q.name) used.add(q.name);
    return (st.name = strainName(st.genome, st.changes, st.id, this.band(st.cell), used));
  }
  strain(id: number): TaleStrain | undefined {
    const st = this.w.life.find(id);
    if (!st) return undefined;
    const all = this.w.life.s.total || 1;
    return { id: st.id, name: this.name(st), genome: st.genome, changes: st.changes, steps: this.w.life.line(id).length - 1, share: st.total / all };
  }
  tale(e: LifeEvent): Tale {
    const t: Tale = { kind: e.kind, tick: e.tick, since: e.tick - this.origin(), value: e.value, total: this.w.life.s.total, weight: e.weight };
    const s = e.strain >= 0 ? this.strain(e.strain) : undefined, o = e.other >= 0 ? this.strain(e.other) : undefined;
    if (s) t.strain = s;
    if (o) t.other = o;
    if (e.cell >= 0) t.place = this.place(e.cell);
    if (e.gene) t.gene = e.gene;
    return t;
  }
  /** Take all new events, as facts. Call soon after they happen. */
  /** Ties to the past: who came from whom, and who is left. */
  private remember(t: Tale, e: LifeEvent): Tale {
    const L = this.w.life;
    if (e.kind === 'rule' && L.find(e.strain)?.parent === e.other) t.kid = true;
    if (e.kind === 'extinct') {
      const heir = L.s.strains.filter((q) => q.parent === e.strain).sort((a, b) => b.total - a.total)[0];
      if (heir) t.heir = this.name(heir);
    }
    return t;
  }
  /** Everything about the watched place and the followed cells, right now. */
  crew(): CrewReport {
    const w = this.w, c = w.state.crew;
    const ids = new Set([...c.list, ...c.kept].map((q) => q.strain));
    for (const n of w.crew.news) if (n.what === 'died') ids.add(n.cell.strain);
    const facts = c.cell >= 0 ? w.life.placeFacts(c.cell) : null;
    facts?.here.forEach((h) => ids.add(h.id));
    const strains = [...ids].map((id) => this.strain(id)).filter((q): q is TaleStrain => !!q);
    return { cell: c.cell, tick: w.state.tick, weight: c.weight, list: c.list, kept: c.kept, news: w.crew.news, strains, facts, place: c.cell >= 0 ? this.place(c.cell) : null, ice: c.cell >= 0 ? w.state.ice[c.cell]! : 0, temp: c.cell >= 0 ? w.state.temp[c.cell]! : 0 };
  }
  drain(): Tale[] {
    return this.w.life.events.splice(0).map((e) => this.remember(this.tale(e), e));
  }
}
