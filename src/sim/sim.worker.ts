import type { Ledger, Page } from './biota';
import type { People } from './folk';
import type { Resident } from '../life/stage';
import { Journey, type PeopleNews, type PlaceReport, type SkipReport } from './journey';
import { Reporter, type Happening, type Kin, type Spot } from './report';

import type { Terrain } from './terrain';
import { World, type BareState, type WorldState } from './world';

export type { Life, PeopleNews, PlaceReport, Shot, SkipReport } from './journey';
export type ToSim =
  | { type: 'create'; seed: string }
  | { type: 'load'; state: BareState; terrain: Terrain }
  | { type: 'advance'; ticks: number }
  | { type: 'ages'; steps: number; years: number }
  | { type: 'skip'; years: number; until?: string; track: number[] }
  | { type: 'cancel' }
  | { type: 'pace'; v: number }
  | { type: 'open'; cell: number }
  | { type: 'close' }
  | { type: 'owe'; cell: number; list: [number, number][] }
  | { type: 'state'; ask: number }
  | { type: 'place'; ask: number; lat: number; lon: number }
  | { type: 'kin'; ask: number; id: number }
  | { type: 'roster'; ask: number }
  | { type: 'tree'; ask: number }
  | { type: 'ages?'; ask: number }
  | { type: 'folk?'; ask: number; species: number }
  | { type: 'meet'; ask: number; species: number; a: number; b: number }
  | { type: 'best'; ask: number; n: number };
export interface CellMap { lat: Float32Array; lon: Float32Array; elev: Float32Array }
export type FromSim =
  | { type: 'progress'; p: number }
  | { type: 'ready'; terrain: Terrain; state: WorldState; climate: Uint8Array; fresh: boolean; cells: CellMap }
  | { type: 'climate'; map: Uint8Array; air: WorldState['air'] }
  | { type: 'clock'; tick: number }
  | { type: 'events'; events: Happening[]; folk: PeopleNews[] }
  | { type: 'place'; place: PlaceReport }
  | { type: 'skipping'; p: number; years: number; kinds: number; news: Happening[] }
  | { type: 'skipped'; report: SkipReport }
  | { type: 'answer'; ask: number; value: unknown }
  | { type: 'error'; message: string };

export interface PlaceNumbers { spot: Spot; list: { kin: Kin; share: number }[]; kinds: number; weight: number; villages: PlaceReport['villages'] }
export interface KinCard { kin: Kin; line: Kin[]; heirs: Kin[]; home: Spot; map: Uint8Array; ledger?: Ledger; hunters: Kin[]; prey: Kin[]; first: string[]; people?: People }
export interface Roster { total: number; kinds: number; list: Kin[]; newest?: Kin; oddest?: Kin; top?: Kin; page: Page }
export interface TreeNode { id: number; parent: number; born: number; died: number; kin: Kin; share: number }
export interface Ages { pages: Page[]; firsts: { key: string; tick: number; cell: number; kin?: Kin }[]; tick: number }
/** Size of the little world map on a card. */
export const CARD_MAP: [number, number] = [96, 48];

let world: World | undefined;
let report: Reporter;
let trip: Journey;
const post = (m: FromSim, move: Transferable[] = []): void => (self as unknown as Worker).postMessage(m, move);
let lastMap = -1;
let open = -1;
let skipping: { cancel: boolean } | undefined;
const queue: ToSim[] = [];

const sendMap = (): void => {
  const map = world!.climateMap();
  post({ type: 'climate', map, air: { ...world!.state.air } }, [map.buffer as ArrayBuffer]);
};
function sendEvents(): void {
  const events = report.drain(), folk = trip.folkNews().slice(-40);
  if (events.length || folk.length) post({ type: 'events', events, folk });
}
function sendPlace(): void {
  if (open < 0) return;
  const list = report.residents(open);
  post({ type: 'place', place: { spot: report.spot(open), tick: world!.state.tick, list, weight: list.reduce((a, q) => a + q.mass, 0), villages: trip.villagesAt(open) } });
}
/** A long journey in small bites, so that "stop here" is heard. */
async function skip(years: number, until: string | undefined, track: number[]): Promise<void> {
  const w = world!, me = (skipping = { cancel: false });
  sendEvents();
  const go = trip.travel(years, until, track, () => me.cancel);
  let breath = performance.now(), shown = breath, fresh: Happening[] = [];
  for (;;) {
    const q = go.next();
    if (q.done) {
      skipping = undefined;
      sendMap();
      post({ type: 'clock', tick: w.state.tick });
      sendPlace();
      post({ type: 'skipped', report: q.value });
      break;
    }
    fresh.push(...q.value.news);
    if (performance.now() - breath < 70) continue;
    if (performance.now() - shown > 420) { shown = performance.now(); sendMap(); } // the planet changes before our eyes
    post({ type: 'skipping', p: q.value.p, years: q.value.years, kinds: w.bio.kinds(), news: fresh.filter((e) => e.weight >= 0.8).slice(-2) });
    fresh = [];
    await new Promise((ok) => setTimeout(ok, 0));
    breath = performance.now();
  }
  for (const m of queue.splice(0)) handle(m);
}

function card(id: number): KinCard | null {
  const w = world!, sp = w.bio.find(id);
  if (!sp) return null;
  const [mw, mh] = CARD_MAP, map = new Uint8Array(mw * mh), here = new Float32Array(w.g.n);
  if (sp.died < 0) for (let c = 0; c < w.g.n; c++) here[c] = w.bio.amount(c, sp.slot);
  let c = 0;
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
    const X = y & 1 ? mw - 1 - x : x;
    c = w.cellAt((0.5 - (y + 0.5) / mh) * Math.PI, ((X + 0.5) / mw - 0.5) * Math.PI * 2, c);
    const n = here[c]!;
    map[y * mw + X] = n > 0.3 ? 5 : n > 0.03 ? 4 : n > 0.002 ? 3 : w.elev[c]! > 0 ? 1 : 2;
  }
  const home = sp.died < 0 ? w.bio.home(sp) : sp.cell, L = report.fate(id);
  const near = sp.died < 0 ? report.residents(home) : [], ids = (f: (r: Resident) => boolean): Kin[] => near.filter(f).map((r) => report.kin(r.id)!).slice(0, 3);
  const prey = near.find((r) => r.id === id)?.prey;
  return {
    kin: report.of(sp), line: w.bio.line(id).map((q) => report.of(q)), heirs: w.bio.s.species.filter((q) => q.parent === id).sort((a, b) => b.total - a.total).slice(0, 4).map((q) => report.of(q)), home: report.spot(home), map, ...(L ? { ledger: L } : {}),
    hunters: ids((r) => r.prey === id), prey: prey ? [report.kin(prey)!] : [], first: w.bio.s.firsts.filter((q) => q.species === id).map((q) => q.key),
    ...(() => { const p = w.state.folk.list.find((q) => q.species === id); return p ? { people: p } : {}; })(),
  };
}
function roster(): Roster {
  const b = world!.bio, live = b.s.species.filter((q) => q.total > 0.1), big = [...live].sort((a, c) => c.total - a.total);
  const top = [...live].sort((a, c) => report.of(c).rank - report.of(a).rank)[0], newest = [...live].sort((a, c) => c.born - a.born)[0], odd = report.oddest();
  return { total: b.s.total, kinds: b.kinds(), list: big.slice(0, 40).map((q) => report.of(q)), page: trip.page(), ...(top ? { top: report.of(top) } : {}), ...(newest ? { newest: report.of(newest) } : {}), ...(odd ? { oddest: report.of(odd) } : {}) };
}
/** The tree of everyone who mattered, small enough to draw. */
function tree(): TreeNode[] {
  const b = world!.bio, all = new Map([...b.s.gone, ...b.s.species].map((q) => [q.id, q])), keep = new Set<number>();
  const save = (id: number): void => { for (let q = all.get(id); q && !keep.has(q.id); q = all.get(q.parent)) keep.add(q.id); };
  const live = [...b.s.species].sort((a, c) => c.total - a.total).slice(0, 12), plans = new Map<string, number>();
  for (const q of b.s.species) { const k = report.of(q); if ((plans.get(k.plan) ?? 0) < 2 && q.total > 0.05) { plans.set(k.plan, (plans.get(k.plan) ?? 0) + 1); save(q.id); } }
  for (const q of live) save(q.id);
  for (const f of b.s.firsts) save(f.species);
  for (const q of [...b.s.gone].sort((a, c) => c.peak - a.peak).slice(0, 18)) save(q.id);
  return [...keep].map((id) => { const q = all.get(id)!; const kin = report.of(q); return { id, parent: q.parent, born: q.born, died: q.died, kin, share: q.died < 0 ? kin.share : q.peak }; });
}

function handle(m: ToSim): void {
  if (m.type === 'create' || m.type === 'load') {
    world = m.type === 'create' ? World.create(m.seed, (p) => post({ type: 'progress', p })) : new World(m.state, m.terrain);
    report = new Reporter(world);
    trip = new Journey(world, report);
    lastMap = open = -1;
    post({ type: 'ready', terrain: world.terrain, state: world.state, climate: world.climateMap(), fresh: m.type === 'create', cells: { lat: world.lat, lon: world.lon, elev: world.elev } });
    sendEvents();
    return;
  }
  if (!world) return;
  const w = world;
  if (m.type === 'advance') {
    w.advance(m.ticks);
    const q = Math.floor(w.state.tick / 360);
    if (q !== lastMap) { lastMap = q; sendMap(); sendPlace(); }
    sendEvents();
  } else if (m.type === 'ages') {
    for (let i = 0; i < m.steps; i++) w.age(m.years);
    sendEvents();
    sendMap();
    post({ type: 'clock', tick: w.state.tick });
  } else if (m.type === 'skip') void skip(m.years, m.until, m.track).catch((e) => { skipping = undefined; post({ type: 'error', message: String(e?.stack ?? e) }); });
  else if (m.type === 'pace') w.bio.s.pace = m.v;
  else if (m.type === 'open') { open = m.cell; w.state.folk.watch = open; sendPlace(); }
  else if (m.type === 'close') { open = -1; w.state.folk.watch = -1; }
  else if (m.type === 'owe') {
    // births and deaths we watched are real: the numbers of the place move with them
    for (const [id, d] of m.list) { const sp = w.bio.find(id); if (!sp || sp.died >= 0) continue; const has = w.bio.amount(m.cell, sp.slot); if (has > 0) w.bio.put(m.cell, sp.slot, Math.max(-has * 0.5, Math.min(has * 0.5, d))); }
    w.bio.tally();
  } else if (m.type === 'state') post({ type: 'answer', ask: m.ask, value: w.state });
  else if (m.type === 'kin') post({ type: 'answer', ask: m.ask, value: card(m.id) });
  else if (m.type === 'roster') post({ type: 'answer', ask: m.ask, value: roster() });
  else if (m.type === 'tree') post({ type: 'answer', ask: m.ask, value: tree() });
  else if (m.type === 'ages?') { const value: Ages = { tick: w.state.tick, pages: [...w.bio.s.pages, trip.page()], firsts: w.bio.s.firsts.map((f) => { const kin = report.kin(f.species); return { key: f.key, tick: f.tick, cell: f.cell, ...(kin ? { kin } : {}) }; }) }; post({ type: 'answer', ask: m.ask, value }); }
  else if (m.type === 'folk?') post({ type: 'answer', ask: m.ask, value: (() => { const p = [...w.state.folk.list].reverse().find((q) => q.species === m.species); return p ? trip.folkOf(p) : null; })() });
  else if (m.type === 'meet') { const p = [...w.state.folk.list].reverse().find((q) => q.species === m.species), talk = p && w.folk.encounter(p, m.a, m.b); post({ type: 'answer', ask: m.ask, value: p && talk ? { people: trip.folkOf(p), talk } : null }); }
  else if (m.type === 'best') { const c = report.best(m.n); post({ type: 'answer', ask: m.ask, value: c < 0 ? null : { ...report.spot(c), small: report.small(c) } }); }
  else if (m.type === 'place') {
    const c = w.cellAt(m.lat, m.lon), list = report.residents(c);
    const value: PlaceNumbers = { spot: report.spot(c), kinds: list.length, weight: list.reduce((a, q) => a + q.mass, 0), list: list.slice(0, 5).map((r) => ({ kin: report.kin(r.id)!, share: r.share })), villages: trip.villagesAt(c) };
    post({ type: 'answer', ask: m.ask, value });
  }
}

self.onmessage = (e: MessageEvent<ToSim>) => {
  const m = e.data;
  try {
    if (skipping) {
      if (m.type === 'cancel') skipping.cancel = true;
      else if (m.type !== 'advance' && m.type !== 'ages') queue.push(m);
      return;
    }
    handle(m);
  } catch (err) {
    post({ type: 'error', message: String((err as Error)?.stack ?? err) });
  }
};
