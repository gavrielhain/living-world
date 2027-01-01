import type { Tale, TalePlace, TaleStrain } from '../text/story/teller';
import type { Cell, CrewNews } from './crew';
import type { Genome } from './genes';
import type { SeaFacts } from './life';
import { Reporter } from './report';
import type { Terrain } from './terrain';
import { World, type BareState, type WorldState } from './world';

export type ToSim =
  | { type: 'create'; seed: string }
  | { type: 'load'; state: BareState; terrain: Terrain }
  | { type: 'advance'; ticks: number }
  | { type: 'ages'; steps: number; years: number }
  | { type: 'skip'; years: number }
  | { type: 'cancel' }
  | { type: 'open'; cell: number }
  | { type: 'close' }
  | { type: 'keep'; id: number; on: boolean }
  | { type: 'state'; ask: number }
  | { type: 'place'; ask: number; lat: number; lon: number }
  | { type: 'strain'; ask: number; id: number }
  | { type: 'roster'; ask: number };
export interface Roster { total: number; kinds: number; list: { strain: TaleStrain; total: number; spread: number; born: number }[] }
export interface CrewReport { cell: number; tick: number; weight: number; list: Cell[]; kept: Cell[]; news: CrewNews[]; strains: TaleStrain[]; facts: SeaFacts | null; place: TalePlace | null; ice: number; temp: number }
export interface SkipReport { from: number; to: number; years: number; stopped: boolean; events: Tale[]; before?: TaleStrain; after?: TaleStrain; total: number; kinds: number; born: number; gone: number; kept?: { id: number; strain: string; alive: boolean } }
/** Where every map cell is, so the screen can tell what lies under a finger. */
export interface CellMap { lat: Float32Array; lon: Float32Array; elev: Float32Array }
export type FromSim =
  | { type: 'progress'; p: number }
  | { type: 'ready'; terrain: Terrain; state: WorldState; climate: Uint8Array; fresh: boolean; cells: CellMap }
  | { type: 'climate'; map: Uint8Array; air: WorldState['air'] }
  | { type: 'clock'; tick: number }
  | { type: 'events'; events: Tale[] }
  | { type: 'crew'; crew: CrewReport }
  | { type: 'skipping'; p: number; years: number }
  | { type: 'skipped'; report: SkipReport }
  | { type: 'answer'; ask: number; value: unknown }
  | { type: 'error'; message: string };

export interface PlaceNumbers { cell: number; temp: number; ice: number; wet: number; elev: number; sun: number; lat: number; sea: SeaFacts | null; names: TaleStrain[]; place: TalePlace }
export interface StrainCard { strain: TaleStrain; born: number; died: number; total: number; spread: number; peak: number; home: TalePlace; line: { id: number; name: string; born: number; changes: TaleStrain['changes']; genome: Genome }[]; heirs: TaleStrain[]; map: Uint8Array }
/** Size of the little world map on a strain's card. */
export const CARD_MAP: [number, number] = [96, 48];

let world: World | undefined;
let report: Reporter;
const post = (m: FromSim, move: Transferable[] = []): void => (self as unknown as Worker).postMessage(m, move);
let lastMap = -1;
let skipping: { cancel: boolean } | undefined;
const queue: ToSim[] = [];

function sendMap(): void {
  const map = world!.climateMap();
  post({ type: 'climate', map, air: { ...world!.state.air } }, [map.buffer as ArrayBuffer]);
}
function sendEvents(): void {
  const events = report.drain();
  if (events.length) post({ type: 'events', events });
}
function sendCrew(force = false): void {
  const w = world!, c = w.state.crew;
  if (c.cell < 0 && !c.kept.length && !w.crew.news.length && !force) return;
  const ids = new Set([...c.list, ...c.kept].map((q) => q.strain));
  for (const n of w.crew.news) if (n.what === 'died') ids.add(n.cell.strain);
  const facts = c.cell >= 0 ? w.life.placeFacts(c.cell) : null;
  facts?.here.forEach((h) => ids.add(h.id));
  const strains = [...ids].map((id) => report.strain(id)).filter((q): q is TaleStrain => !!q);
  post({ type: 'crew', crew: { cell: c.cell, tick: w.state.tick, weight: c.weight, list: c.list, kept: c.kept, news: w.crew.news, strains, facts, place: c.cell >= 0 ? report.place(c.cell) : null, ice: c.cell >= 0 ? w.state.ice[c.cell]! : 0, temp: c.cell >= 0 ? w.state.temp[c.cell]! : 0 } });
  w.crew.news = [];
}
const leader = (): TaleStrain | undefined => {
  const top = [...world!.life.s.strains].sort((a, b) => b.total - a.total)[0];
  return top && report.strain(top.id);
};

/** A long journey in small bites, so that "cancel" is heard. */
async function skip(years: number): Promise<void> {
  const w = world!;
  const me = (skipping = { cancel: false });
  const from = w.state.tick, before = leader(), ids = new Set(w.life.s.strains.map((s) => s.id)), kept = w.state.crew.list.concat(w.state.crew.kept).find((c) => c.kept);
  const keptName = kept && report.strain(kept.strain)?.name;
  const events: Tale[] = [];
  sendEvents();
  const days = years * 365;
  let done = 0;
  const rest = (): Promise<void> => new Promise((ok) => setTimeout(ok, 0));
  let breath = performance.now(), shown = breath;
  const bite = async (part: number, whole: number): Promise<void> => {
    if (performance.now() - breath < 70) return;
    if (performance.now() - shown > 420) { shown = performance.now(); sendMap(); } // the planet changes before our eyes
    post({ type: 'skipping', p: part / whole, years: (w.state.tick - from) / 525600 });
    await rest();
    breath = performance.now();
  };
  if (years < 4000) {
    // short hops are lived day by day at first, then in small steps
    const plain = Math.min(days, 150);
    w.crew.close();
    if (days > 60) w.crew.outlive();
    while (done < plain && !me.cancel) { const d = Math.min(5, plain - done); w.advance(Math.round(d * 1440)); done += d; events.push(...report.drain()); await bite(done, days); }
    if (days > plain && !me.cancel) { w.age((days - plain) / 365); events.push(...report.drain()); }
  } else {
    const step = years < 2_000_000 ? years / 20 : World.stride(years);
    for (let y = 0; y < years && !me.cancel; y += step) { w.age(Math.min(step, years - y)); events.push(...report.drain()); await bite(y, years); }
  }
  w.advance(1);
  events.push(...report.drain());
  const alive = w.life.s.strains, mine = kept && w.life.find(kept.strain);
  const after = leader();
  const big = w.life.s.total * 0.005;
  const rep: SkipReport = {
    from, to: w.state.tick, years: (w.state.tick - from) / 525600, stopped: me.cancel, events, total: w.life.s.total, kinds: alive.filter((s) => s.total > big).length,
    born: alive.filter((s) => !ids.has(s.id) && s.total > big).length, gone: [...ids].filter((id) => !alive.some((s) => s.id === id)).length,
  };
  if (before) rep.before = before;
  if (after) rep.after = after;
  if (kept && keptName && ![...w.state.crew.kept].some((c) => c.id === kept.id)) rep.kept = { id: kept.id, strain: keptName, alive: !!mine && mine.died < 0 };
  w.crew.news = [];
  skipping = undefined;
  sendMap();
  post({ type: 'clock', tick: w.state.tick });
  sendCrew(true);
  post({ type: 'skipped', report: rep });
  for (const m of queue.splice(0)) handle(m);
}

function card(id: number): StrainCard | null {
  const w = world!, st = w.life.find(id);
  if (!st) return null;
  const [mw, mh] = CARD_MAP;
  const map = new Uint8Array(mw * mh);
  const k = w.life.s.strains.indexOf(st);
  let c = 0;
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
    const X = y & 1 ? mw - 1 - x : x;
    c = w.cellAt((0.5 - (y + 0.5) / mh) * Math.PI, ((X + 0.5) / mw - 0.5) * Math.PI * 2, c);
    const j = w.life.at[c]!;
    const n = j >= 0 && k >= 0 ? w.life.s.pops[k]![j]! : 0;
    map[y * mw + X] = j < 0 ? 1 : n > 0.3 ? 5 : n > 1e-2 ? 4 : n > 1e-4 ? 3 : 2;
  }
  const line = w.life.line(id).map((q) => ({ id: q.id, name: report.name(q), born: q.born, changes: q.changes, genome: q.genome }));
  const heirs = w.life.s.strains.filter((q) => q.parent === id).sort((a, b) => b.total - a.total).slice(0, 4).map((q) => report.strain(q.id)!);
  return { strain: report.strain(id)!, born: st.born, died: st.died, total: st.total, spread: st.spread, peak: st.peak, home: report.place(w.life.home(st)), line, heirs, map };
}

function handle(m: ToSim): void {
  if (m.type === 'create' || m.type === 'load') {
    if (m.type === 'create') world = World.create(m.seed, (p) => post({ type: 'progress', p }));
    else world = new World(m.state, m.terrain);
    report = new Reporter(world);
    lastMap = -1;
    for (const s of world.life.s.strains) report.name(s);
    const again = world.state.crew;
    world.crew.news = [];
    post({ type: 'ready', terrain: world.terrain, state: world.state, climate: world.climateMap(), fresh: m.type === 'create', cells: { lat: world.lat, lon: world.lon, elev: world.elev } });
    sendEvents();
    if (again.cell >= 0 || again.kept.length) sendCrew(true);
    return;
  }
  if (!world) return;
  if (m.type === 'advance') {
    world.advance(m.ticks);
    const q = Math.floor(world.state.tick / 360);
    if (q !== lastMap) { lastMap = q; sendMap(); }
    sendEvents();
    sendCrew();
  } else if (m.type === 'ages') {
    for (let i = 0; i < m.steps; i++) world.age(m.years);
    sendEvents();
    sendCrew();
    sendMap();
    post({ type: 'clock', tick: world.state.tick });
  } else if (m.type === 'skip') void skip(m.years);
  else if (m.type === 'open') { world.crew.open(m.cell); sendCrew(true); }
  else if (m.type === 'close') { world.crew.close(); sendCrew(true); }
  else if (m.type === 'keep') { world.crew.keep(m.id, m.on); sendCrew(true); }
  else if (m.type === 'state') post({ type: 'answer', ask: m.ask, value: world.state });
  else if (m.type === 'strain') post({ type: 'answer', ask: m.ask, value: card(m.id) });
  else if (m.type === 'roster') {
    const list = [...world.life.s.strains].sort((a, b) => b.total - a.total);
    const value: Roster = { total: world.life.s.total, kinds: list.length, list: list.slice(0, 14).map((s) => ({ strain: report.strain(s.id)!, total: s.total, spread: s.spread, born: s.born })) };
    post({ type: 'answer', ask: m.ask, value });
  } else if (m.type === 'place') {
    const c = world.cellAt(m.lat, m.lon);
    const s = world.state;
    const sea = world.life.placeFacts(c);
    const value: PlaceNumbers = {
      cell: c, temp: s.temp[c]!, ice: s.ice[c]!, wet: s.wet[c]!, elev: world.elev[c]!, sun: World.sunlight(world.lat[c]!, world.day % 365), lat: world.lat[c]!,
      sea, names: (sea?.here ?? []).slice(0, 4).map((h) => report.strain(h.id)!), place: report.place(c),
    };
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
    post({ type: 'error', message: String(err) });
  }
};
