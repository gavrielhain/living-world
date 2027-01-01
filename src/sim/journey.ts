import type { Page } from './biota';
import type { People } from './folk';
import type { Resident } from '../life/stage';
import type { Happening, Kin, Reporter, Spot } from './report';
import { World, type WorldState } from './world';

export interface PeopleNews { species: number; kin?: Kin; people: People; deed: People['deeds'][number] }
export interface PlaceReport { spot: Spot; tick: number; list: Resident[]; weight: number; villages: { name: string; species: number; size: number; style: number; skills: string[]; persons: { id: number; name: string; child: boolean }[] }[] }
/** One planet at one moment: enough to draw it and to compare it with another. */
export interface Shot { tick: number; map: Uint8Array; air: WorldState['air']; page: Page; top: Kin[]; species: number }
export interface Life { kin: Kin; from?: Kin; root?: Kin; heirs: number; first: string[] }
export interface SkipReport { from: number; to: number; years: number; stopped: boolean; until?: string; found?: Happening; before: Shot; after: Shot; events: Happening[]; lives: Life[]; born: number; gone: number; pages: Page[]; track: { id: number; was?: Kin; now?: Kin; many: number; steps: number }[]; folk: PeopleNews[] }
const YEAR = 525600;

/** Does this event end a journey "until the next event"? */
const big = (e: Happening): boolean => e.kind === 'first' || e.kind === 'dying' || e.kind === 'meteor' || e.kind === 'landfall' || (e.kind === 'green' && e.weight > 0.8) || (e.kind === 'oxygen' && e.key === 'o1') || e.kind === 'iceUp';
const meets = (until: string, e: Happening, track: number[]): boolean => (until === 'event' ? big(e) : until === 'lost' ? e.kind === 'extinct' && !!e.who && track.includes(e.who.id) : until === 'dying' ? e.kind === 'dying' : e.kind === 'first' && e.key === until);
/** Only those a deed can speak about. */
export const slim = (p: People): People => ({ ...p, rumours: (p.rumours ?? []).map((u) => ({ ...u, path: [...u.path] })), talks: [...(p.talks ?? [])], deeds: p.deeds.slice(-30), villages: [...p.villages], legends: [...p.legends], persons: [...p.persons] });

/** Travels through time and brings back everything a story needs. The app, the tests and the writing samples all use this. */
export class Journey {
  constructor(private readonly w: World, private readonly report: Reporter) {}
  /** A people as the screen gets it: with the names of its hunters and the air at home. */
  folkOf(p: People): People {
    const foes: Record<number, string> = {}, ids = new Set([...p.deeds.slice(-60), ...(p.talks ?? [])].map((d) => d.hunter ?? 0));
    for (const id of ids) { const k = id ? this.report.kin(id) : undefined; if (k) foes[id] = k.one; }
    const v = p.gone < 0 && p.villages.length ? this.w.folk.main(p) : undefined;
    return { ...slim(p), deeds: [...p.deeds], foes, ...(v ? { temp: this.w.state.temp[v.cell]! } : {}) };
  }
  folkNews(): PeopleNews[] { return this.w.folk.drain().map(({ people, deed }) => { const kin = this.report.kin(people.species), foe = deed.hunter ? this.report.kin(deed.hunter) : undefined; return { species: people.species, people: { ...slim(people), ...(foe ? { foes: { [foe.id]: foe.one } } : {}) }, deed, ...(kin ? { kin } : {}) }; }); }
  villagesAt(c: number): PlaceReport['villages'] {
    const f = this.w.folk;
    return this.w.state.folk.list.flatMap((p) => (p.gone >= 0 ? [] : p.villages.filter((v) => v.cell === c && v.lost < 0).map((v) => ({ name: v.name, species: p.species, size: v.size, style: p.style, skills: Object.keys(p.skills), persons: f.main(p) === v ? p.persons.map((q) => ({ id: q.id, name: q.name, child: f.years(q) < 13 })) : [] }))));
  }
  page(): Page {
    const w = this.w, b = w.bio, s = b.s;
    let temp = 0, ice = 0;
    for (let c = 0; c < w.g.n; c++) { temp += w.state.temp[c]!; ice += w.state.ice[c]!; }
    const last = s.pages[s.pages.length - 1];
    return { tick: w.state.tick, kinds: b.kinds(), weight: s.total, rank: last?.rank ?? 1, oxygen: w.state.air.oxygen, temp: temp / w.g.n, ice: ice / w.g.n, lost: 0, land: last?.land ?? 0, top: last?.top ?? 1 };
  }
  leaders(n: number): Kin[] { return [...this.w.bio.s.species].sort((a, b) => b.total - a.total).slice(0, n).map((q) => this.report.of(q)); }
  shot(): Shot { const w = this.w; return { tick: w.state.tick, map: w.climateMap(), air: { ...w.state.air }, page: this.page(), top: this.leaders(6), species: w.bio.kinds() }; }
  life(id: number): Life | undefined {
    const r = this.report, b = this.w.bio, kin = r.kin(id);
    if (!kin) return undefined;
    const line = b.line(id), root = line[line.length - 1];
    return { kin, heirs: r.heirs(id).many, first: b.s.firsts.filter((q) => q.species === id).map((q) => q.key), ...(line[1] ? { from: r.of(line[1]) } : {}), ...(root ? { root: r.of(root) } : {}) };
  }
  /** One step at a time, so that whoever drives it can rest, draw and stop. */
  *travel(years: number, until: string | undefined, track: number[], stop: () => boolean = () => false): Generator<{ p: number; years: number; news: Happening[] }, SkipReport> {
    const w = this.w, { report } = this;
    w.bio.remember = track;
    const before = this.shot(), from = w.state.tick, ids = new Set(w.bio.s.species.map((q) => q.id));
    const events: Happening[] = [], folk: PeopleNews[] = [], lives = new Set<number>();
    let found: Happening | undefined;
    const settled = (): boolean => w.state.folk.list.some((p) => p.gone < 0);
    const latest = new Map<string, People>(), idOf = (p: People): string => `${p.species}/${p.since}`;
    const take = (): Happening[] => { const n = report.drain(); for (const e of n) { events.push(e); if (until && !found && meets(until, e, track)) found = e; } const talk = this.folkNews(); for (const q of talk) latest.set(idOf(q.people), q.people); folk.push(...talk); if (folk.length > 260) folk.splice(0, folk.length, ...folk.sort((a, b) => b.deed.w - a.deed.w).slice(0, 140).sort((a, b) => a.deed.tick - b.deed.tick)); return n; };
    if (until === 'village' && settled()) until = undefined;
    const now = (): number => (w.state.tick - from) / YEAR, on = (): boolean => !stop() && !found && !(until === 'village' && settled());
    const days = years * 365;
    if (years < 4000) { // short hops are lived day by day at first, then in small steps
      const plain = Math.min(days, 150);
      let done = 0;
      while (done < plain && on()) { const d = Math.min(5, plain - done); w.advance(Math.round(d * 1440)); done += d; yield { p: done / days, years: now(), news: take() }; }
      if (days > plain && on()) { w.age((days - plain) / 365); take(); }
    } else {
      const step = years < 2_000_000 ? years / 20 : until ? World.stride(1e9) : World.stride(years);
      for (let y = 0; y < years && on(); y += step) { w.age(Math.min(step, years - y)); yield { p: y / years, years: now(), news: take() }; }
    }
    w.advance(1);
    take();
    for (const e of [...events].sort((a, b) => b.weight - a.weight).slice(0, 60)) { if (e.who) lives.add(e.who.id); if (e.other) lives.add(e.other.id); }
    // stories speak about a people as it ended, not as it was on the day of the deed
    for (const p of w.state.folk.list) if (latest.has(idOf(p))) latest.set(idOf(p), slim(p));
    for (const q of folk) q.people = latest.get(idOf(q.people)) ?? q.people;
    const after = this.shot();
    for (const k of [...before.top.slice(0, 3), ...after.top.slice(0, 4)]) lives.add(k.id);
    const alive = new Set(w.bio.s.species.map((q) => q.id));
    return {
      from, to: w.state.tick, years: now(), stopped: stop(), before, after, events: events.length > 400 ? [...events].sort((a, b) => b.weight - a.weight).slice(0, 400).sort((a, b) => a.tick - b.tick) : events,
      lives: [...lives].map((q) => this.life(q)).filter((q): q is Life => !!q), born: w.bio.s.species.filter((q) => !ids.has(q.id) && q.total > 0.3).length, gone: [...ids].filter((id) => !alive.has(id)).length,
      pages: w.bio.s.pages.filter((p) => p.tick >= from).slice(-120), track: track.map((id) => { const was = report.kin(id); return { id, ...(was ? { was } : {}), ...report.heirs(id) }; }), folk,
      ...(until ? { until } : {}), ...(found ? { found } : {}),
    };
  }
}
