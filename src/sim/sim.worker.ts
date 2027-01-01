import type { Ledger, Page } from './biota';
import type { People } from './folk';
import type { Resident } from '../life/stage';
import { Reporter, type Happening, type Kin, type Spot } from './report';
import type { Terrain } from './terrain';
import { World, type BareState, type WorldState } from './world';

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
  | { type: 'best'; ask: number; n: number };
export interface PeopleNews { species: number; kin?: Kin; people: People; deed: People['deeds'][number] }
export interface PlaceReport { spot: Spot; tick: number; list: Resident[]; weight: number; villages: { name: string; species: number; size: number; style: number; skills: string[]; persons: { id: number; name: string; child: boolean }[] }[] }
/** One planet at one moment: enough to draw it and to compare it with another. */
export interface Shot { tick: number; map: Uint8Array; air: WorldState['air']; page: Page; top: Kin[]; species: number }
export interface Life { kin: Kin; from?: Kin; root?: Kin; heirs: number; first: string[] }
export interface SkipReport { from: number; to: number; years: number; stopped: boolean; until?: string; found?: Happening; before: Shot; after: Shot; events: Happening[]; lives: Life[]; born: number; gone: number; pages: Page[]; track: { id: number; was?: Kin; now?: Kin; many: number; steps: number }[]; folk: PeopleNews[] }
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
const YEAR = 525600;

let world: World | undefined;
let report: Reporter;
const post = (m: FromSim, move: Transferable[] = []): void => (self as unknown as Worker).postMessage(m, move);
let lastMap = -1;
let open = -1;
let skipping: { cancel: boolean } | undefined;
const queue: ToSim[] = [];

const sendMap = (): void => {
  const map = world!.climateMap();
  post({ type: 'climate', map, air: { ...world!.state.air } }, [map.buffer as ArrayBuffer]);
};
const folkNews = (): PeopleNews[] => world!.folk.drain().map(({ people, deed }) => { const kin = report.kin(people.species); return { species: people.species, people: slim(people), deed, ...(kin ? { kin } : {}) }; });
/** Only those a deed can speak about. */
const slim = (p: People): People => ({ ...p, deeds: p.deeds.slice(-30) });
function sendEvents(): void {
  const events = report.drain(), folk = folkNews().slice(-40);
  if (events.length || folk.length) post({ type: 'events', events, folk });
}
const villagesAt = (c: number): PlaceReport['villages'] => world!.state.folk.list.flatMap((p) => (p.gone >= 0 ? [] : p.villages.filter((v) => v.cell === c && v.lost < 0).map((v) => ({ name: v.name, species: p.species, size: v.size, style: p.style, skills: Object.keys(p.skills), persons: world!.folk.main(p) === v ? p.persons.map((q) => ({ id: q.id, name: q.name, child: world!.folk.years(q) < 13 })) : [] }))));
function sendPlace(): void {
  if (open < 0) return;
  const list = report.residents(open);
  post({ type: 'place', place: { spot: report.spot(open), tick: world!.state.tick, list, weight: list.reduce((a, q) => a + q.mass, 0), villages: villagesAt(open) } });
}
function page(): Page {
  const w = world!, b = w.bio, s = b.s;
  let temp = 0, ice = 0;
  for (let c = 0; c < w.g.n; c++) { temp += w.state.temp[c]!; ice += w.state.ice[c]!; }
  const last = s.pages[s.pages.length - 1];
  return { tick: w.state.tick, kinds: b.kinds(), weight: s.total, rank: last?.rank ?? 1, oxygen: w.state.air.oxygen, temp: temp / w.g.n, ice: ice / w.g.n, lost: 0, land: last?.land ?? 0, top: last?.top ?? 1 };
}
const leaders = (n: number): Kin[] => [...world!.bio.s.species].sort((a, b) => b.total - a.total).slice(0, n).map((q) => report.of(q));
const shot = (): Shot => ({ tick: world!.state.tick, map: world!.climateMap(), air: { ...world!.state.air }, page: page(), top: leaders(6), species: world!.bio.kinds() });
function life(id: number): Life | undefined {
  const kin = report.kin(id);
  if (!kin) return undefined;
  const line = world!.bio.line(id), root = line[line.length - 1];
  return { kin, heirs: report.heirs(id).many, first: world!.bio.s.firsts.filter((q) => q.species === id).map((q) => q.key), ...(line[1] ? { from: report.of(line[1]) } : {}), ...(root ? { root: report.of(root) } : {}) };
}
/** Does this event end a journey "until the next event"? */
const big = (e: Happening): boolean => e.kind === 'first' || e.kind === 'dying' || e.kind === 'meteor' || e.kind === 'landfall' || (e.kind === 'green' && e.weight > 0.8) || (e.kind === 'oxygen' && e.key === 'o1') || e.kind === 'iceUp';
const meets = (until: string, e: Happening, track: number[]): boolean => (until === 'event' ? big(e) : until === 'lost' ? e.kind === 'extinct' && !!e.who && track.includes(e.who.id) : until === 'dying' ? e.kind === 'dying' : e.kind === 'first' && e.key === until);

/** A long journey in small bites, so that "stop here" is heard. */
async function skip(years: number, until: string | undefined, track: number[]): Promise<void> {
  const w = world!, me = (skipping = { cancel: false });
  sendEvents();
  w.bio.remember = track;
  const before = shot(), from = w.state.tick, ids = new Set(w.bio.s.species.map((q) => q.id));
  const events: Happening[] = [], folk: PeopleNews[] = [], lives = new Set<number>();
  let found: Happening | undefined, fresh: Happening[] = [];
  const take = (): void => { const n = report.drain(); for (const e of n) { events.push(e); fresh.push(e); if (until && !found && meets(until, e, track)) found = e; } folk.push(...folkNews()); if (folk.length > 260) folk.splice(0, folk.length, ...folk.sort((a, b) => b.deed.w - a.deed.w).slice(0, 140).sort((a, b) => a.deed.tick - b.deed.tick)); };
  if (until === 'village' && w.state.folk.list.some((p) => p.gone < 0)) until = undefined;
  const rest = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0));
  let breath = performance.now(), shown = breath;
  const bite = async (part: number, whole: number): Promise<void> => {
    if (performance.now() - breath < 70) return;
    if (performance.now() - shown > 420) { shown = performance.now(); sendMap(); } // the planet changes before our eyes
    post({ type: 'skipping', p: part / whole, years: (w.state.tick - from) / YEAR, kinds: w.bio.kinds(), news: fresh.filter((e) => e.weight >= 0.8).slice(-2) });
    fresh = [];
    await rest();
    breath = performance.now();
  };
  const on = (): boolean => !me.cancel && !found && !(until === 'village' && w.state.folk.list.some((p) => p.gone < 0));
  const days = years * 365;
  if (years < 4000) { // short hops are lived day by day at first, then in small steps
    const plain = Math.min(days, 150);
    let done = 0;
    while (done < plain && on()) { const d = Math.min(5, plain - done); w.advance(Math.round(d * 1440)); done += d; take(); await bite(done, days); }
    if (days > plain && on()) { w.age((days - plain) / 365); take(); }
  } else {
    const step = years < 2_000_000 ? years / 20 : until ? World.stride(1e9) : World.stride(years);
    for (let y = 0; y < years && on(); y += step) { w.age(Math.min(step, years - y)); take(); await bite(y, years); }
  }
  w.advance(1);
  take();
  for (const e of [...events].sort((a, b) => b.weight - a.weight).slice(0, 60)) { if (e.who) lives.add(e.who.id); if (e.other) lives.add(e.other.id); }
  const after = shot();
  for (const k of [...before.top.slice(0, 3), ...after.top.slice(0, 4)]) lives.add(k.id);
  const alive = new Set(w.bio.s.species.map((q) => q.id));
  const rep: SkipReport = {
    from, to: w.state.tick, years: (w.state.tick - from) / YEAR, stopped: me.cancel, before, after, events: events.length > 400 ? [...events].sort((a, b) => b.weight - a.weight).slice(0, 400).sort((a, b) => a.tick - b.tick) : events,
    lives: [...lives].map(life).filter((q): q is Life => !!q), born: w.bio.s.species.filter((q) => !ids.has(q.id) && q.total > 0.3).length, gone: [...ids].filter((id) => !alive.has(id)).length,
    pages: w.bio.s.pages.filter((p) => p.tick >= from).slice(-120), track: track.map((id) => { const was = report.kin(id); return { id, ...(was ? { was } : {}), ...report.heirs(id) }; }), folk,
    ...(until ? { until } : {}), ...(found ? { found } : {}),
  };
  skipping = undefined;
  sendMap();
  post({ type: 'clock', tick: w.state.tick });
  sendPlace();
  post({ type: 'skipped', report: rep });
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
  return { total: b.s.total, kinds: b.kinds(), list: big.slice(0, 40).map((q) => report.of(q)), page: page(), ...(top ? { top: report.of(top) } : {}), ...(newest ? { newest: report.of(newest) } : {}), ...(odd ? { oddest: report.of(odd) } : {}) };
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
  else if (m.type === 'ages?') { const value: Ages = { tick: w.state.tick, pages: [...w.bio.s.pages, page()], firsts: w.bio.s.firsts.map((f) => { const kin = report.kin(f.species); return { key: f.key, tick: f.tick, cell: f.cell, ...(kin ? { kin } : {}) }; }) }; post({ type: 'answer', ask: m.ask, value }); }
  else if (m.type === 'folk?') post({ type: 'answer', ask: m.ask, value: w.state.folk.list.find((p) => p.species === m.species) ?? null });
  else if (m.type === 'best') { const c = report.best(m.n); post({ type: 'answer', ask: m.ask, value: c < 0 ? null : { ...report.spot(c), small: report.small(c) } }); }
  else if (m.type === 'place') {
    const c = w.cellAt(m.lat, m.lon), list = report.residents(c);
    const value: PlaceNumbers = { spot: report.spot(c), kinds: list.length, weight: list.reduce((a, q) => a + q.mass, 0), list: list.slice(0, 5).map((r) => ({ kin: report.kin(r.id)!, share: r.share })), villages: villagesAt(c) };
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
