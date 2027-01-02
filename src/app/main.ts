import '../ui/style.css';
import { RELEASES, VERSION } from '../changelog';
import { Gpu } from '../render/gpu';
import { sunDirection } from '../render/planet';
import type { Ages, CellMap, FromSim, KinCard, PlaceNumbers, Roster, Shot, SkipReport, ToSim, TreeNode } from '../sim/sim.worker';
import type { People } from '../sim/folk';
import { worldNumber, type Kin, type Spot as SimSpot } from '../sim/report';
import { DAYS_PER_YEAR, TICKS_PER_DAY, TICKS_PER_SECOND_X1, TILT, type WorldState } from '../sim/world';
import { heightAt, type Terrain } from '../sim/terrain';
import { groupDigits, partOfDay, sinceText, yearsAgo } from '../text/hebrew';
import { N, count, years } from '../text/grammar';
import { FIRST_TITLE } from '../text/saga/firsts';
import { hereOf, newSaga, type Saga } from '../text/saga/teller';
import { placeTitle } from '../text/saga/words';
import { nickname } from '../text/names';
import { lifeStory, musing } from '../text/saga/mind';
import { KIND_TITLE, describePlace, newPlaceMemory, type PlaceFacts, type PlaceKind, type PlaceMemory } from '../text/places';
import { fact, heading, toggle, button, el, icon, installFrames, text, Text } from '../ui/kit';
import type { IconName } from '../ui/icons';
import type { Agent } from '../life/stage';
import { ALONE } from '../text/saga/why';
import { PLAN_WORD } from '../text/saga/names';
import { agentLines, agesBody, chronicleBody, dietText, genomeTable, kindText, kinBody, portrait, rosterBody, sizeText, treeBody, TICKS_YEAR, kinOf, mindLines } from './life-ui';
import { folkBody, paperBody, personBody, rumourBody, sceneBody } from './folk-ui';
import { Bubbles } from './bubbles';
import type { Talk } from '../sim/society';
import type { Edition } from '../text/saga/paper';
import { Narrator, type Caption, type First } from './narrator';
import { Director, LEVELS, SUN_SIDE } from './director';
import { attachInput } from './input';
import { Painter } from './painter';
import { FORMAT, newView, packWorld, unpackWorld, upgradeSave, type Entry, type Friend, type SaveData, type StoredTerrain, type WorldMeta } from './save';
import { Store } from './store';
import { allowInstall, BUILD, failed, findUpdates, repair, started, updateApp, updateWorld, type Updates } from './updates';
import { ask, haptic, hello, inApp, on, say, type Insets } from './native';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const prefs = {
  get: (k: string): string | null => { try { return localStorage.getItem('lw.' + k); } catch { return null; } },
  set: (k: string, v: string): void => { try { localStorage.setItem('lw.' + k, v); } catch { /* private mode */ } },
};

// ---- the pixel grid: one art pixel is always a whole number of screen pixels
const dpr = window.devicePixelRatio || 1;
const devW = Math.round(innerWidth * dpr), devH = Math.round(innerHeight * dpr);
const S = Math.max(1, Math.round(Math.min(devW / 270, devH / 480)));
const W = Math.ceil(devW / S), H = Math.ceil(devH / S);

const canvas = $<HTMLCanvasElement>('view');
const ui = $('ui');
canvas.style.width = `${(W * S) / dpr}px`;
canvas.style.height = `${(H * S) / dpr}px`;
ui.style.width = `${Math.floor(devW / S)}px`;
ui.style.height = `${Math.floor(devH / S)}px`;
ui.style.transform = `scale(${S / dpr})`;
ui.style.setProperty('--u', String(dpr / S));
const TEXT_W = Math.min(300, Math.floor(devW / S)) - 34;
const sizeKey = `${innerWidth}x${innerHeight}`;
addEventListener('resize', () => {
  // the on-screen keyboard also resizes; only a real change of shape restarts the picture
  if (document.activeElement instanceof HTMLInputElement) return;
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(() => { if (`${innerWidth}x${innerHeight}` !== sizeKey && !(document.activeElement instanceof HTMLInputElement)) void saveNow().finally(() => location.reload()); }, 500);
});
let resizeTimer = 0;

const gpu = new Gpu();
const sim = new Worker(new URL('../sim/sim.worker.ts', import.meta.url), { type: 'module' });
const tell = (m: ToSim, move: Transferable[] = []): void => sim.postMessage(m, move);
let asks = 0;
const waiting = new Map<number, (v: unknown) => void>();
const askSim = <T>(m: { type: 'state' } | { type: 'roster' } | { type: 'tree' } | { type: 'ages?' } | { type: 'best'; n: number } | { type: 'folk?'; species: number } | { type: 'meet'; species: number; a: number; b: number } | { type: 'kin'; id: number } | { type: 'place'; lat: number; lon: number }): Promise<T> => new Promise((ok) => { const ask = ++asks; waiting.set(ask, ok as never); tell({ ...m, ask } as ToSim); });

let director: Director;
let store: Store | undefined;
let meta: WorldMeta | undefined;
let state: WorldState | undefined;
let places: PlaceMemory = newPlaceMemory();
let tick = 0; // smooth clock shown on screen
let sent = 0; // whole ticks already given to the simulation
let paused = false;
let saga: Saga = newSaga();
let chronicle: Entry[] = [];
let narrator: Narrator | undefined;
/** Life speeds count ticks per second; evolution speeds count years per second. */
interface Speed { label: string; short: string; ticks?: number; years?: number }
const SPEEDS: Speed[] = [
  { label: 'x1', short: 'x1', ticks: TICKS_PER_SECOND_X1 }, { label: 'x10', short: 'x10', ticks: TICKS_PER_SECOND_X1 * 10 }, { label: 'x100', short: 'x100', ticks: TICKS_PER_SECOND_X1 * 100 },
  { label: 'אלף שנה', short: 'אלף', years: 1e3 }, { label: '100 אלף', short: '100 אלף', years: 1e5 }, { label: 'מיליון', short: 'מיליון', years: 1e6 }, { label: '10 מיליון', short: '10 מיליון', years: 1e7 },
];
let speed = 0;
let owed = 0; // years of evolution still to run
let aging = false; // the simulation is busy with a long step
let skipping: { set: (p: number, y: number, kinds: number, news: { kind: string; key?: string; who?: Kin; tick: number }[]) => void } | undefined;
let onSkipped: ((r: SkipReport) => void) | undefined;
let clock = 0; // seconds since start, for pacing
let saving: Promise<void> = Promise.resolve();
let onReady: ((r: Extract<FromSim, { type: 'ready' }>) => void) | undefined;
let onProgress: (p: number) => void = () => {};
let onSimError: (m: string) => void = () => {};

sim.onmessage = (e: MessageEvent<FromSim>) => {
  const m = e.data;
  if (m.type === 'progress') onProgress(m.p);
  else if (m.type === 'ready') onReady?.(m);
  else if (m.type === 'climate') { director.setClimate(m.map); if (state) state.air = m.air; }
  else if (m.type === 'clock') { tick = sent = m.tick; aging = false; }
  else if (m.type === 'events') { narrator?.events(m.events, m.folk); popFirsts(); }
  else if (m.type === 'place') { narrator?.setPlace(m.place); director.setPlace(m.place);  }
  else if (m.type === 'skipping') skipping?.set(m.p, m.years, m.kinds, m.news);
  else if (m.type === 'skipped') onSkipped?.(m.report);
  else if (m.type === 'answer') { waiting.get(m.ask)?.(m.value); waiting.delete(m.ask); }
  else if (m.type === 'error') { console.error(m.message); onSimError(m.message); }
};

// ---- saving
const flushTicks = (): void => { if (skipping) return; const n = Math.floor(tick) - sent; if (n > 0) { tell({ type: 'advance', ticks: n }); sent += n; } };
async function snapshot(): Promise<SaveData> {
  flushTicks();
  const world = await askSim<WorldState>({ type: 'state' });
  keepMinds();
  return { format: FORMAT, app: VERSION, savedAt: Date.now(), world, view: { ...director.view, z: director.goal }, paused, places, saga, chronicle, speed, friends: [...kept.values()] };
}
let lastSaved = 0;
function saveNow(): Promise<void> {
  if (!store || !meta || !state) return saving;
  const id = meta.id;
  saving = saving.catch(() => {}).then(async () => { await store!.save(id, await snapshot()); lastSaved = Date.now(); });
  saving.catch((e) => { console.error('save failed', e); toast('השמירה נכשלה. ייתכן שאין מקום פנוי בטלפון.'); });
  return saving;
}

// ---- worlds
const NAMES = ['ערפל', 'גחלת', 'אדווה', 'בזלת', 'שחק', 'תהום', 'ענבר', 'צדף', 'רעם', 'אגם', 'כוכבית', 'סהר', 'להבה', 'מעיין', 'קטיפה', 'אופק', 'נחשול', 'גביש', 'שחר', 'דמדומים', 'אלמוג', 'סערה', 'טל', 'נוגה'];
const randomSeed = (): string => `${NAMES[Math.floor(Math.random() * NAMES.length)]} ${Math.floor(Math.random() * 900) + 100}`;
const STEPS_TEXT: [number, string][] = [[0, 'הלוחות נודדים…'], [0.25, 'ההרים מתקמטים…'], [0.5, 'המים מוצאים את המקומות הנמוכים…'], [0.78, 'השמיים נסגרים…'], [0.88, 'חמש שנות חורף וקיץ עוברות…']];

function veil(title: string): { set: (p: number) => void; done: () => void } {
  const line = new Text(title, 'body', TEXT_W, true);
  const fill = el('div');
  const v = el('div', 'veil', text('עולם חי', 'title'), line.el, el('div', 'meter', fill));
  ui.append(v);
  return {
    set: (p) => { fill.style.width = `${Math.round(p * 148)}px`; const s = STEPS_TEXT.filter(([q]) => p >= q).pop(); if (s && title !== s[1]) line.set(s[1]); },
    done: () => v.remove(),
  };
}
function begin(m: WorldMeta, r: Extract<FromSim, { type: 'ready' }>, save?: SaveData): void {
  const { state: s, terrain, climate } = r;
  meta = m;
  state = s;
  tick = sent = s.tick;
  paused = save?.paused ?? false;
  places = save?.places ?? newPlaceMemory();
  saga = save?.saga ?? newSaga();
  chronicle = save?.chronicle ?? [];
  narrator = new Narrator(saga, chronicle, worldNumber(s.seed));
  speed = Math.max(0, Math.min(SPEEDS.length - 1, save?.speed ?? 0));
  owed = 0;
  aging = false;
  kept.clear();
  for (const f of director.friends = save?.friends ?? []) kept.set(f.id, f);
  popQueue.length = 0;
  popBox?.remove();
  tell({ type: 'pace', v: PACES[pace]![1] });
  hush();
  const view = save?.view ?? { ...newView(), lat: -0.12, lon: sunDirection(s.tick, 0, TILT).lon + SUN_SIDE };
  director.setWorld(s.seed, terrain, climate, view, r.cells);
  prefs.set('world', m.id);
  drawPause();
}
async function createWorld(seed: string): Promise<void> {
  await saveNow().catch(() => {});
  const v = veil('');
  onProgress = v.set;
  try {
    const r = await new Promise<Extract<FromSim, { type: 'ready' }>>((ok, no) => { onReady = ok; onSimError = no; tell({ type: 'create', seed }); });
    const m: WorldMeta = { id: `w${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, name: seed, seed, created: Date.now(), played: Date.now() };
    begin(m, r);
    if (store) await store.addWorld(m, { id: m.id, ...r.terrain }, await snapshot());
    const c = await askSim<KinCard>({ type: 'kin', id: (await askSim<Roster>({ type: 'roster' })).list[0]!.id });
    setTimeout(() => { if (!skipping && tick < 9000 && !sheet) toast('התא הראשון נולד. הוא לבד בכל העולם.', { label: 'קחו אותי אליו', onTap: () => director.flyTo(r.cells.lat[c.home.cell]!, r.cells.lon[c.home.cell]!, 4) }, 14000); }, 900);
  } catch (e) { console.error(e); toast('לא הצלחתי ליצור את העולם. אפשר לנסות שוב.'); } finally { v.done(); }
}
async function openWorld(m: WorldMeta): Promise<void> {
  if (!store) return;
  const { terrain, save, skipped } = await store.load(m.id);
  const r = await new Promise<Extract<FromSim, { type: 'ready' }>>((ok, no) => {
    onReady = ok;
    onSimError = no;
    const { id: _id, ...t } = terrain;
    tell({ type: 'load', state: save.world as WorldState, terrain: t });
  });
  begin(m, r, save);
  const from = Date.now();
  while (director.restoring && Date.now() - from < 20000) await new Promise((ok) => setTimeout(ok, 40));
  if (skipped) toast('השמירה האחרונה לא נקראה, אז חזרתי לזו שלפניה. הישנה נשמרה בצד.');
}

// ---- on-screen controls
const when = new Text('', 'title');
const sub = new Text('', 'soft');
const levelName = new Text('', 'body');
const quick = el('div', 'quick', button({ icon: 'skip', label: 'לאירוע הבא', aria: 'דלג לאירוע הבא', onTap: () => void skip(1e9, 'event') }), button({ icon: 'star', label: 'למקום הכי מעניין', aria: 'קח אותי למקום הכי מעניין', onTap: () => void toBest() }));
const pips = LEVELS.map(() => el('div', 'pip'));
const pauseBox = el('div', 'row');
pauseBox.style.flexWrap = 'nowrap';
function drawPause(): void {
  pauseBox.replaceChildren(button({ label: SPEEDS[speed]!.short, aria: 'מהירות ודילוג', onTap: timeSheet }), button({ icon: paused ? 'play' : 'pause', aria: paused ? 'המשך' : 'עצור', onTap: () => { paused = !paused; drawPause(); } }));
}
function setSpeed(i: number): void {
  flushTicks();
  const s = SPEEDS[i]!;
  if (s.years && !SPEEDS[speed]!.years && director.goal > 2) { director.goal = 1; }
  speed = i;
  owed = 0;
  paused = false;
  director.rush = s.ticks ? Math.max(1, Math.min(5, Math.sqrt(s.ticks / TICKS_PER_SECOND_X1))) : 1;
  drawPause();
}
let amount = 1, unit = 3;
const UNITS: [string, number][] = [['ימים', 1 / 365], ['שנים', 1], ['אלפי שנים', 1e3], ['מיליוני שנים', 1e6], ['מיליארדי שנים', 1e9]];
const skipYears = (): number => Math.min(amount * UNITS[unit]![1], 4e9);
const skipName = (): string => (unit === 0 ? count(amount, N.day) : years(skipYears()));
function timeSheet(): void {
  const chip = (label: string, on: boolean, onTap: () => void): HTMLElement => { const b = button({ label, tone: on ? 'title' : 'soft', onTap }); b.classList.toggle('on', on); return b; };
  const wide = (b: HTMLElement, on: boolean): HTMLElement => { b.classList.toggle('w3', on); return b; };
  const pick = (from: number, to: number): HTMLElement => el('div', 'grid', ...SPEEDS.slice(from, to).map((s, i) => wide(chip(s.label, speed === from + i, () => { setSpeed(from + i); closeSheet(); }), to - from === 4)));
  const field = el('input', 'field');
  field.inputMode = 'numeric';
  field.value = String(amount);
  field.maxLength = 4;
  field.setAttribute('aria-label', 'כמה');
  const go = el('div', 'row');
  const show = (): void => go.replaceChildren(button({ icon: 'skip', label: `דלג ${skipName()}`, hot: true, onTap: () => { closeSheet(); void skip(skipYears()); } }));
  field.oninput = () => { amount = Math.max(1, Math.min(9999, Math.round(Number(field.value.replace(/\D/g, '')) || 1))); show(); };
  show();
  openSheet('time', 'זמן',
    el('div', 'row', button({ icon: 'skip', label: 'דלג לאירוע הבא', hot: true, onTap: () => { closeSheet(); void skip(1e9, 'event'); } }), button({ icon: 'star', label: 'דלג עד ש…', onTap: () => void untilSheet() })),
    el('div', 'rule'), heading('cell', 'לראות את החיים מקרוב'), pick(0, 3),
    heading('genes', 'לראות אבולוציה: שנים בכל שנייה', TEXT_W - 22), pick(3, SPEEDS.length), el('div', 'rule'),
    heading('skip', 'לדלג קדימה'), el('div', 'chips', ...[1, 10, 100, 500].map((n) => chip(String(n), amount === n, () => { amount = n; timeSheet(); })), field),
    el('div', 'grid', ...UNITS.map(([u], i) => wide(chip(u, unit === i, () => { unit = i; timeSheet(); }), i > 2))), go);
}
/** Things worth waiting for. Only what has not happened yet is offered. */
const UNTIL: [string, string, string][] = [['body', 'יופיע גוף של הרבה תאים', 'גוף של הרבה תאים'], ['eye', 'מישהו יראה', 'עין'], ['landfilm', 'החיים יעלו ליבשה', 'חיים על היבשה'], ['tree', 'יצמח עץ', 'עץ'], ['beast', 'חיה תלך על היבשה', 'חיית יבשה'], ['wings', 'מישהו יעוף', 'כנף'], ['speech', 'מישהו ידבר', 'דיבור'], ['village', 'יקום כפר', 'כפר'], ['dying', 'תבוא הכחדה גדולה', 'הכחדה גדולה'], ['lost', 'המשפחה שאני אוהב תיעלם', 'סוף למשפחה']];
async function untilSheet(): Promise<void> {
  const a = await askSim<Ages>({ type: 'ages?' }), done = new Set(a.firsts.map((f) => f.key)), mine = saga.lines.some((l) => l.mine);
  const list = UNTIL.filter(([k]) => !done.has(k) && (k !== 'lost' || mine));
  openSheet('until', 'לדלג עד ש…', ...list.map(([k, label]) => button({ label: k === 'lost' ? 'תיעלם משפחה שאני בעקבותיה' : label, onTap: () => { closeSheet(); void skip(1e9, k); } })),
    text('נחפש לאורך מיליארד שנה. אפשר לעצור באמצע, ואם זה לא יקרה נגיד את זה.', 'soft', TEXT_W));
}
/** Jump ahead. The simulation really lives through all of it. */
async function skip(ys: number, until?: string): Promise<void> {
  if (skipping || !narrator) return;
  flushTicks();
  hush();
  if (ys >= 1000 && director.goal > 2) director.goal = 1;
  toastBox?.remove();
  popQueue.length = 0;
  popBox?.remove();
  const line = new Text('', 'body', TEXT_W, true), when = new Text('', 'title', TEXT_W, true), fill = el('div'), stage = el('div', 'flash');
  const from = tick, want = UNTIL.find((u) => u[0] === until);
  const draw = (p: number, y: number, kinds: number, news: { kind: string; key?: string; who?: Kin; tick: number }[]): void => {
    fill.style.width = `${Math.round(p * 148)}px`;
    when.set(yearsAgo(Math.round(state!.startYearsAgo - from / TICKS_YEAR - y)));
    line.set(y < 1 ? 'הימים עוברים' : `עברו ${years(Math.max(1, Math.round(y)))} · ${kinds === 1 ? 'מין אחד חי' : `${kinds} מינים חיים`}`);
    const f = [...news].reverse().find((e) => e.kind === 'first' && e.who && e.key);
    if (f) { stage.replaceChildren(portrait(f.who!, 66), text(FIRST_TITLE[f.key!] ?? '', 'title', TEXT_W - 90)); stage.classList.remove('in'); void stage.offsetWidth; stage.classList.add('in'); }
  };
  if (director.goal < 2.1 && ys >= 1000) director.goal = Math.min(director.goal, 1);
  const v = el('div', 'veil thin', stage, ...(until ? [text(until === 'event' ? 'מחכים למשהו גדול' : `מחכים: ${want![2]}`, 'warm', TEXT_W, true)] : []), when.el, line.el, el('div', 'meter', fill), button({ icon: 'close', label: 'לעצור כאן', onTap: () => tell({ type: 'cancel' }) }));
  ui.append(v);
  skipping = { set: draw };
  draw(0, 0, 0, []);
  const r = await new Promise<SkipReport>((ok) => { onSkipped = ok; tell({ type: 'skip', years: ys, ...(until ? { until } : {}), track: narrator!.teller.track }); });
  skipping = undefined;
  v.remove();
  tick = sent = r.to;
  if (director.spot) tell({ type: 'open', cell: director.spot.cell });
  if (r.years > 3) kept.clear();
  director.friends = [...kept.values()];
  if (r.years < 0.02) return;
  const e = narrator.era(r);
  eraSheet(e.title, e.paras, e.faces, r);
  void saveNow();
}
/** The side of the planet where most has changed. Maps are 256 x 128: temperature, rain, ice, life and its colour. */
function changedSide(a: Uint8Array, b: Uint8Array): number {
  const by = new Float32Array(32);
  for (let y = 24; y < 104; y++) for (let x = 0; x < 256; x++) {
    const i = (y * 256 + x) * 4, p = a[i + 3]!, q = b[i + 3]!, land = terrainNow && heightAt(terrainNow, (0.5 - (y + 0.5) / 128) * Math.PI, ((x + 0.5) / 256 - 0.5) * Math.PI * 2) > 0;
    // ice coming or going is what an eye sees first; on land the colour of the forests; the open sea hardly changes
    by[x >> 3]! += (Math.abs(a[i + 2]! - b[i + 2]!) / 255) * 2 + (land ? 0.35 : 0) + (Math.abs((p >> 3) - (q >> 3)) / 31 + ((p & 7) !== (q & 7) ? 0.4 : 0)) * (land ? 1 : 0.3);
  }
  let best = 0, top = -1;
  for (let k = 0; k < 32; k++) { let s = 0; for (let d = -7; d <= 7; d++) s += by[(k + d + 32) % 32]! * Math.cos((d / 8) * 1.57); if (s > top) { top = s; best = k; } }
  return ((best + 0.5) / 32 - 0.5) * Math.PI * 2;
}
/** The planet then and now, side by side. */
const planets = (r: SkipReport): HTMLElement => {
  const lon = changedSide(r.before.map, r.after.map);
  const one = (s: Shot, label: string): HTMLElement => el('div', 'then', director.picture(s.map, s.air, 112, lon), text(label, 'soft'), text(`${s.species === 1 ? 'מין אחד' : `${s.species} מינים`}`, 'body'));
  return el('div', 'row apart planets', one(r.before, 'לפני'), one(r.after, 'אחרי'));
};
const tally = (born: number, gone: number): string => { const a = born === 1 ? 'נולד מין אחד' : born ? `נולדו ${count(born, N.gen2)}` : 'לא נולד אף מין', b = gone === 1 ? 'נעלם מין אחד' : gone ? `נעלמו ${count(gone, N.gen2)}` : 'לא נעלם אף מין'; return `${a}, ו${b}.`; };
function eraSheet(title: string, paras: string[], faces: Kin[] = [], r?: SkipReport): void {
  const look = (id: number): void => void kinSheet(id), kids: Node[] = [];
  if (r) {
    const f = r.found, want = UNTIL.find((u) => u[0] === r.until), age = r.years < 1 ? count(Math.round(r.years * 365), N.day) : years(Math.round(r.years));
    if (f?.kind === 'first' && f.who && f.key) { const p = portrait(f.who, 98); p.addEventListener('click', () => look(f.who!.id)); kids.push(el('div', 'great', text(FIRST_TITLE[f.key] ?? '', 'title', TEXT_W, true), p, text(f.who.many, 'warm', TEXT_W, true)), el('div', 'rule')); }
    else if (want && !f && r.until !== 'village') kids.push(text(r.stopped ? 'עצרנו לפני שזה קרה.' : `חיכינו ${age}, וזה לא קרה. העולם הזה הלך בדרך אחרת.`, 'warm', TEXT_W));
    kids.push(text(r.stopped ? `עצרנו אחרי ${age}` : `מה קרה בינתיים: ${age}`, 'warm', TEXT_W));
    if (r.years >= 4e7) kids.push(planets(r));
  }
  if (r?.found?.kind === 'first') faces = faces.filter((k) => k.id !== r.found!.who?.id);
  if (faces.length) kids.push(el('div', 'faces', ...faces.map((k) => { const p = portrait(k, 54, 'idle', k.died >= 0); p.addEventListener('click', () => look(k.id)); return p; })));
  kids.push(...paras.map((p) => text(p, 'body', TEXT_W)));
  if (r) {
    const firsts = r.events.filter((e) => e.kind === 'first' && e.who && e.key && e !== r.found && !(r.found && e.key === r.found.key)).slice(-8);
    if (firsts.length) kids.push(el('div', 'rule'), heading('star', 'בפעם הראשונה'), ...firsts.map((e) => { const row = el('div', 'kin', portrait(e.who!, 42), el('div', '', text(FIRST_TITLE[e.key!] ?? '', 'title', TEXT_W - 54), text(e.who!.many, 'soft', TEXT_W - 54))); row.addEventListener('click', () => look(e.who!.id)); return row; }));
    if (r.years >= 5e5) kids.push(text(tally(r.born, r.gone), 'soft', TEXT_W));
    kids.push(el('div', 'row', button({ icon: 'star', label: 'למקום הכי מעניין', hot: true, onTap: () => { closeSheet(); void toBest(); } }), button({ icon: 'skip', label: 'לאירוע הבא', onTap: () => { closeSheet(); void skip(1e9, 'event'); } })), el('div', 'row', button({ icon: 'cell', label: 'מי חי עכשיו', onTap: () => void rosterSheet() }), button({ icon: 'tree', label: 'עץ החיים', onTap: () => void treeSheet() })));
  }
  openSheet('era', title, ...kids);
}
let visits = 0;
/** "קח אותי למקום הכי מעניין": where the most different, most advanced creatures live together. */
async function toBest(): Promise<void> {
  const s = await askSim<(SimSpot & { small: boolean }) | null>({ type: 'best', n: visits++ });
  if (!s) { toast('אין עדיין מקום שיש בו חיים.'); return; }
  closeSheet();
  director.flyTo(s.lat, s.lon, s.small ? 4 : 3);
}

// ---- a great "first": its face and its story, right when it happens
const popQueue: First[] = [];
let popBox: HTMLElement | undefined, popTimer = 0;
function popFirsts(): void {
  if (!narrator) return;
  popQueue.push(...narrator.firsts.splice(0));
  if (popQueue.length > 4) popQueue.splice(0, popQueue.length - 4); // the rest is in the chronicle
  if (!popBox?.isConnected) popNext();
}
function popNext(): void {
  clearTimeout(popTimer);
  popBox?.remove();
  popBox = undefined;
  const f = popQueue.shift();
  if (!f || skipping) return;
  const box = el('div', 'pop', portrait(f.kin, 74), el('div', '', text(f.title, 'title', TEXT_W - 90), text(f.text.split('\n')[0]!, 'body', TEXT_W - 90)));
  box.addEventListener('click', () => { popQueue.length = 0; popNext(); openSheet('first', f.title, el('div', 'great', portrait(f.kin, 98), text(f.kin.many, 'warm', TEXT_W, true)), text(f.text, 'body', TEXT_W), el('div', 'row', ...(f.cell >= 0 && cellMap ? [button({ icon: 'dive', label: 'לראות אותם', hot: true, onTap: () => { closeSheet(); director.flyTo(cellMap!.lat[f.cell]!, cellMap!.lon[f.cell]!, 3); } })] : []), button({ icon: 'cell', label: 'מי הם', onTap: () => void kinSheet(f.kin.id) }))); });
  ui.append(box);
  haptic('good');
  popBox = box;
  popTimer = window.setTimeout(popNext, 5200 + f.text.length * 30);
}

// ---- the narrator's voice at the bottom of the screen
let voice: HTMLElement | undefined, voiceTimer = 0;
function hush(): void { voice?.remove(); voice = undefined; clearTimeout(voiceTimer); }
function speak(c: Caption): void {
  hush();
  const width = Math.min(TEXT_W, Math.floor(devW / S) - 110);
  const box = el('div', 'caption', el('div', '', text(c.text, c.warm ? 'warm' : 'body', width)));
  box.addEventListener('click', () => { const a = c.agent ? director.find(c.agent) : undefined; hush(); if (a && !a.dead) agentSheet(a); else if (c.species) void kinSheet(c.species); else chronicleSheet(); });
  ui.append(box);
  voice = box;
  voiceTimer = window.setTimeout(() => { box.classList.add('bye'); voiceTimer = window.setTimeout(hush, 500); }, 4200 + c.text.length * 68);
}
function chronicleSheet(): void {
  openSheet('chronicle', 'דברי הימים', ...chronicleBody(chronicle, TEXT_W, state!.startYearsAgo, (e) => { if (e.kind === 'life') lifeSheet(e); else if (e.kind === 'era') eraSheet(e.title ?? '', e.text.split('\n\n')); else if (e.species) void (e.kind === 'folk' ? folkSheet(e.species) : kinSheet(e.species)); }));
}
async function rosterSheet(all = false): Promise<void> {
  const r = await askSim<Roster>({ type: 'roster' });
  openSheet('roster', 'מי חי בעולם', ...rosterBody(r, TEXT_W, (id) => void kinSheet(id), all, () => void rosterSheet(true)));
}
/** The tree of life, and the line of time: two views of the same story. */
async function treeSheet(page: 'tree' | 'ages' = 'tree'): Promise<void> {
  const ages = await askSim<Ages>({ type: 'ages?' }), tab = (k: 'tree' | 'ages', label: string): HTMLElement => { const b = button({ label, tone: page === k ? 'title' : 'soft', onTap: () => void treeSheet(k) }); b.classList.toggle('on', page === k); return b; };
  const open = (id: number): void => void kinSheet(id);
  const body = page === 'tree' ? treeBody(await askSim<TreeNode[]>({ type: 'tree' }), ages, TEXT_W, open) : agesBody(ages, TEXT_W, state!.startYearsAgo, open);
  openSheet('tree', page === 'tree' ? 'עץ החיים' : 'ציר הזמן', el('div', 'row', tab('tree', 'עץ החיים'), tab('ages', 'ציר הזמן')), ...body);
}
async function kinSheet(id: number): Promise<void> {
  const card = await askSim<KinCard | null>({ type: 'kin', id });
  if (!card) { toast('המין הזה נעלם מזמן, ולא נשאר ממנו רישום.'); return; }
  const { kin, home } = card, live = kin.died < 0, mine = saga.lines.some((l) => l.id === id && l.mine);
  const acts = {
    ...(live ? { visit: () => { closeSheet(); director.flyTo(home.lat, home.lon, kin.genome[0]! >= 0 && big(kin) ? 3 : 4); } } : {}),
    ...(card.people ? { folk: () => void folkSheet(id) } : {}),
    track: { on: mine, act: () => { if (mine) narrator!.teller.forget(id); else { narrator!.teller.meet(kin, home, tick, false, true); toast(`מעכשיו המספר יזכיר את ${kin.many} ואת הצאצאים שלהם בכל דילוג.`); } void kinSheet(id); } },
  };
  openSheet('strain', kin.many, ...kinBody(card, TEXT_W, state!.startYearsAgo, (q) => void kinSheet(q), acts));
}
const big = (k: Kin): boolean => k.plan !== 'cell' && k.plan !== 'ball';
(window as unknown as { __folk: unknown }).__folk = { folk: (s: number, p?: number) => folkSheet(s, p), press: (s: number, w?: object) => pressSheet(s, w) }; // for the automatic pictures
async function folkSheet(species: number, person = 0): Promise<void> {
  const [p, card] = await Promise.all([askSim<People | null>({ type: 'folk?', species }), askSim<KinCard | null>({ type: 'kin', id: species })]);
  if (!p || !card) { toast('מהכפר הזה לא נשאר סיפור.'); return; }
  const open = (id: number): void => void folkSheet(species, id), q = person ? p.persons.find((w) => w.id === person) ?? p.legends.find((w) => w.id === person) : undefined, t = narrator!.teller;
  const main = p.villages.filter((v) => v.lost < 0).sort((a, b) => b.size - a.size)[0];
  if (q) openSheet('folk', q.name, ...personBody(p, q, card.kin, t, tick, TEXT_W, open, (k) => void pressSheet(species, { scene: k })), button({ icon: 'news', label: 'כל הכפר', onTap: () => void folkSheet(species) }));
  else openSheet('folk', p.name, ...folkBody(p, card.kin, t, tick, TEXT_W, open, main && cellMap ? () => { closeSheet(); director.flyTo(cellMap!.lat[main.cell]!, cellMap!.lon[main.cell]!, 3); } : undefined, { paper: () => void pressSheet(species), rumour: (id) => void pressSheet(species, { rumour: id }), scene: (k) => void pressSheet(species, { scene: k }) }));
}
/** The paper, a rumour or a conversation of a people: pages of the same card. */
async function pressSheet(species: number, what: { rumour?: number; scene?: Talk; no?: number } = {}): Promise<void> {
  const [p, card] = await Promise.all([askSim<People | null>({ type: 'folk?', species }), askSim<KinCard | null>({ type: 'kin', id: species })]);
  if (!p || !card) { toast('מהכפר הזה לא נשאר סיפור.'); return; }
  const t = narrator!.teller, open = (id: number): void => void folkSheet(species, id), rumour = (id: number): void => void pressSheet(species, { rumour: id }), back = button({ icon: 'news', label: 'כל הכפר', onTap: () => void folkSheet(species) });
  if (what.rumour !== undefined) { const u = p.rumours?.find((q) => q.id === what.rumour); if (!u) { toast('על זה כבר לא מדברים.'); return; } openSheet('folk', 'הדרך של השמועה', ...rumourBody(p, u, card.kin, TEXT_W, open), back); return; }
  if (what.scene) { const s = t.dialogue(p, what.scene); if (s) openSheet('folk', `${s.lines[0]!.who.name} ו${s.lines[1]!.who.name}`, ...sceneBody(p, s, card.kin, TEXT_W, open, rumour), back); return; }
  const fresh = t.paper(p, tick), all = t.papers(species), e: Edition | null = all.find((q) => q.no === what.no) ?? fresh;
  if (!e) { toast('עוד לא קרה מספיק בשביל עיתון. אפשר לחזור מחר.'); return; }
  openSheet('paper', e.name, ...paperBody(p, e, all, card.kin, TEXT_W, open, rumour, (no) => void pressSheet(species, { no })), back);
}
let cellMap: CellMap | undefined;

// ---- talk we can hear: bubbles over the heads of those who stand in front of us
const bubbles = new Bubbles(ui, W, (a) => director.headOf(a), (a) => void folkSheet(a.k.id, a.person));
let listening = false;
function listen(dt: number, still: boolean): void {
  const s = director.stages[0], list = s?.chats.splice(0) ?? [], close = director.view.z > 2.7 && director.view.z <= 3.5;
  bubbles.update(still ? 0 : dt, close && !sheet && !skipping);
  if (!s || !close || still || sheet || skipping || listening || bubbles.busy || SPEEDS[speed]!.years || SPEEDS[speed]!.ticks! > 200) return;
  const seen = list.find(([a, b]) => director.headOf(a) && director.headOf(b)); if (!seen) return;
  const [a, b] = seen; listening = true; s.hold(a, b, 4);
  void askSim<{ people: People; talk: Talk } | null>({ type: 'meet', species: a.k.id, a: a.person!, b: b.person! }).then((r) => {
    const q = r && narrator?.teller.dialogue(r.people, r.talk); if (!q || !director.headOf(a) || !director.headOf(b)) return;
    const of = (id: number): Agent => (id === a.person ? a : b);
    s.hold(a, b, bubbles.play(q.lines.map((l) => ({ a: of(l.who.id), text: l.text })), q.end));
  }).finally(() => { listening = false; });
}

// ---- creatures we follow
const kept = new Map<number, Friend>();
const MAX_KEPT = 3;
function follow(a: Agent, on: boolean): void {
  if (on && kept.size >= MAX_KEPT) { toast('אפשר ללוות עד שלושה ביחד. צריך להיפרד מאחד קודם.'); return; }
  a.kept = on;
  if (on) { const s = director.stages.find((q) => q.agents.includes(a)), mind = s?.mindOf(a); kept.set(a.id, { species: a.k.id, id: a.id, cell: director.spot!.cell, ...(mind ? { mind } : {}) }); } else kept.delete(a.id);
  director.friends = [...kept.values()];
  director.walkWith(on ? a : undefined);
}
/** What our friends remember goes into the save with them. */
function keepMinds(): void { for (const f of kept.values()) for (const s of director.stages) { const a = s.find(f.id); if (a?.kept && !a.dead) { const mind = s.mindOf(a); if (mind) f.mind = mind; } } }
const sky = (): { night: boolean; rain: boolean; sea: boolean } => ({ ...director.sky, sea: director.shown?.arena.medium !== 'air' });
/** Something that goes on in a head near us: first a friend's, then whoever is in the middle of the picture. */
function overheard(): Caption | null {
  const s = director.shown; if (!s) return null;
  const a = s.agents.find((q) => q.kept && q.mind && !q.dead) ?? director.nearest((q) => !!q.mind && !q.dead && !q.person && q.act !== 'sleep');
  const t = a && musing(a, s, sky());
  return a && t ? { text: `${a.kept ? a.name ?? nickname(a.id) : a.k.name}: "${t}"`, warm: a.kept, species: a.k.id, agent: a.id } : null;
}
let cardOf: { a: Agent; live: HTMLElement; mind: HTMLElement; at: number } | undefined;
function refreshCard(): void {
  if (sheetName !== 'cell' || !cardOf) return;
  const { a, live, mind } = cardOf, s = director.stages.find((q) => q.agents.includes(a));
  if (!s) return;
  live.replaceChildren(...agentLines(a, s, tick, TEXT_W - 88, sky()));
  if (clock - cardOf.at > 4) { cardOf.at = clock; mind.replaceChildren(...mindLines(a, s, TEXT_W)); }
}

let sheet: HTMLElement | undefined;
let sheetName = '';
function closeSheet(fromBack = false): void {
  if (!sheet) return;
  sheet.remove();
  sheet = undefined;
  director.covered = 0;
  sheetName = '';
  if (!fromBack && history.state?.sheet) history.back();
}
addEventListener('popstate', () => closeSheet(true));
const SEALS: Record<string, IconName> = { time: 'clock', roster: 'cell', chronicle: 'news', worlds: 'worlds', settings: 'gear', notes: 'star', era: 'news', update: 'refresh', allow: 'phone', place: 'map', strain: 'tree', cell: 'cell', tree: 'tree', until: 'skip', first: 'star', folk: 'news', paper: 'news' };
function openSheet(name: string, title: string, ...kids: Node[]): HTMLElement {
  const body = el('div', 'body', ...kids);
  const face = SEALS[name];
  const next = el('div', 'sheet', el('div', 'head', face ? el('div', 'seal', icon(face)) : null, text(title, 'title', TEXT_W - (face ? 74 : 40)), button({ icon: 'close', aria: 'סגור', onTap: () => closeSheet() })), body);
  cardOf = undefined;
  if (sheet) sheet.replaceWith(next); else { ui.append(next); history.pushState({ sheet: true }, ''); }
  sheet = next;
  sheetName = name;
  director.covered = name === 'cell' ? next.offsetHeight : 0;
  return body;
}
let toastBox: HTMLElement | undefined;
let toastTimer = 0;
function toast(t: string, action?: { label: string; onTap: () => void }, ms = 5200): void {
  toastBox?.remove();
  clearTimeout(toastTimer);
  const box = el('div', 'toast', text(t, 'body', TEXT_W - 14, true));
  if (action) box.append(button({ label: action.label, hot: true, onTap: () => { box.remove(); action.onTap(); } }));
  box.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('button')) box.remove(); });
  ui.append(box);
  toastBox = box;
  toastTimer = window.setTimeout(() => box.remove(), action ? ms + 4000 : ms);
}
function confirmSheet(title: string, body: string, yes: string, act: () => void): void {
  openSheet('confirm', title, text(body, 'body', TEXT_W), el('div', 'row', button({ label: yes, hot: true, onTap: () => { closeSheet(); act(); } }), button({ label: 'לא, חזרה', onTap: () => closeSheet() })));
}

async function worldsSheet(): Promise<void> {
  const list = store ? await store.worlds() : [];
  const input = el('input', 'field');
  input.placeholder = 'שם לעולם (אותו שם = אותו כוכב)';
  input.maxLength = 24;
  input.setAttribute('aria-label', 'שם העולם');
  const file = el('input');
  file.type = 'file';
  file.hidden = true;
  file.onchange = () => { const f = file.files?.[0]; if (f) void importWorld(f); };
  const items = list.map((m) => {
    const here = m.id === meta?.id;
    const row = el('div', 'row');
    if (!here) row.append(button({ label: 'פתח', hot: true, onTap: () => { closeSheet(); { const v = veil('נכנסים לעולם…'); void saveNow().then(() => openWorld(m)).finally(v.done).catch((e) => { console.error(e); toast('לא הצלחתי לפתוח את העולם. הוא לא נמחק.'); }); } } }));
    row.append(button({ icon: 'out', label: 'גיבוי', aria: 'ייצוא לקובץ', onTap: () => void exportWorld(m) }));
    row.append(button({ icon: 'trash', ramp: 'coral', aria: 'מחיקה', onTap: () => confirmSheet('למחוק את העולם?', `"${m.name}" יימחק לתמיד, עם כל מה שקרה בו. אי אפשר לבטל.`, 'כן, למחוק', () => void removeWorld(m)) }));
    return el('div', `item${here ? ' now' : ''}`, text(m.name, here ? 'title' : 'body', TEXT_W - 14), text(here ? 'העולם הפתוח עכשיו' : `ביקור אחרון: ${sinceText(Date.now() - m.played)}`, 'soft', TEXT_W - 14), row);
  });
  openSheet('worlds', 'העולמות שלי',
    ...items, el('div', 'rule'), heading('star', 'עולם חדש'), input,
    el('div', 'row', button({ label: 'צור עולם', hot: true, onTap: () => { const s = input.value.trim() || randomSeed(); input.blur(); closeSheet(); void createWorld(s); } }), button({ icon: 'dice', aria: 'שם אקראי', onTap: () => { input.value = randomSeed(); } }), button({ icon: 'in', label: 'ייבוא', onTap: () => file.click() })), file,
    el('div', 'rule'), heading('news', 'עולם מוכן', TEXT_W - 22), text('כפר שכבר מדבר, עם שמועות, סודות ועיתון. אין צורך לחכות מיליארדי שנים.', 'soft', TEXT_W), button({ icon: 'dive', label: 'לפתוח את הכפר', onTap: () => void readyWorld() }));
}
const base64 = (b: Blob): Promise<string> => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok((r.result as string).split(',')[1]!); r.onerror = () => no(r.error); r.readAsDataURL(b); });
async function exportWorld(m: WorldMeta): Promise<void> {
  try {
    if (m.id === meta?.id) await saveNow();
    const { terrain, save } = await store!.load(m.id);
    const blob = await packWorld(m, terrain, save);
    const name = `olam-hai-${m.name.replace(/[^\wא-ת]+/g, '-')}.world`;
    if (inApp) {
      const r = await ask<{ saved: boolean; cancelled: boolean }>('export', { name, data: await base64(blob) });
      if (!r.cancelled) toast(r.saved ? `הגיבוי של "${m.name}" נשמר.` : 'הגיבוי לא הצליח. העולם עצמו לא נפגע.');
      return;
    }
    const a = el('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast('קובץ הגיבוי ירד לתיקיית ההורדות.');
  } catch (e) { console.error(e); toast('הגיבוי לא הצליח. העולם עצמו לא נפגע.'); }
}
/** A world that is ready to be met: a people that already speaks. It is copied like any backup, so nothing of it is special afterwards. */
async function readyWorld(): Promise<void> {
  closeSheet();
  const v = veil('פותחים את הכפר…');
  try { const r = await fetch('./worlds/village.world'); if (!r.ok) throw new Error(String(r.status)); await importWorld(await r.blob(), true); } catch (e) { console.error(e); toast('הכפר לא נפתח. שום עולם לא נפגע.'); } finally { v.done(); }
}
async function importWorld(f: Blob, ready = false): Promise<void> {
  try {
    const o = await unpackWorld(f);
    const save = upgradeSave(o.save);
    const m: WorldMeta = { ...o.meta, id: `w${Date.now().toString(36)}i`, played: Date.now() };
    await store!.addWorld(m, { ...o.terrain, id: m.id } as StoredTerrain, { ...save, savedAt: Date.now() });
    closeSheet();
    await saveNow();
    await openWorld(m);
    toast(ready ? 'זה כפר שכבר יודע לדבר. אפשר להקשיב, לגעת במי שרוצים, ולפתוח את העיתון.' : `"${m.name}" חזר הביתה.`);
  } catch (e) { console.error(e); toast('הקובץ הזה לא נראה כמו גיבוי של עולם.'); }
}
async function removeWorld(m: WorldMeta): Promise<void> {
  const here = m.id === meta?.id;
  if (here) { meta = undefined; await saving.catch(() => {}); }
  await store!.remove(m.id);
  if (here) { const next = (await store!.worlds())[0]; if (next) await openWorld(next); else await createWorld(randomSeed()); }
  void worldsSheet();
}

// ---- settings
const setting = { full: prefs.get('quality') !== 'low', battery: prefs.get('battery') === '1' };
/** How often nature tries something new. Survival itself stays exactly as hard. */
const PACES: [string, number][] = [['רגיל', 1], ['מהיר', 3], ['פראי', 10]];
const PACE_INFO = ['מינים חדשים מופיעים בקצב טבעי.', 'יותר ניסיונות, יותר הפתעות, יותר הכחדות.', 'כל יום המצאה. רובן לא שורדות.'];
let pace = Math.max(0, Math.min(2, Number(prefs.get('pace') ?? 0) || 0));
const named = (face: IconName, t: string): HTMLElement => el('div', 'heading', icon(face), text(t));
function settingsSheet(): void {
  const flip = (face: IconName, label: string, info: string, on: boolean, act: () => void): HTMLElement =>
    el('div', 'row apart', el('div', '', named(face, label), text(info, 'soft', TEXT_W - 50)), toggle(label, on, () => { act(); settingsSheet(); }));
  const paces = el('div', 'grid', ...PACES.map(([label, v], i) => { const b = button({ label, tone: pace === i ? 'title' : 'soft', onTap: () => { pace = i; prefs.set('pace', String(i)); tell({ type: 'pace', v }); settingsSheet(); } }); b.classList.toggle('on', pace === i); return b; }));
  openSheet('settings', 'הגדרות',
    named('genes', 'קצב אבולוציה'), paces, text(PACE_INFO[pace]!, 'soft', TEXT_W), el('div', 'rule'),
    flip('brush', 'גרפיקה מלאה', 'כל העננים, העשן והצמחייה', setting.full, () => { setting.full = !setting.full; prefs.set('quality', setting.full ? 'full' : 'low'); }),
    flip('battery', 'חיסכון בסוללה', 'פחות תמונות בשנייה', setting.battery, () => { setting.battery = !setting.battery; prefs.set('battery', setting.battery ? '1' : '0'); }),
    el('div', 'rule'),
    el('div', 'row', button({ icon: 'refresh', label: 'בדוק עדכונים', onTap: () => void checkUpdate(true) }), button({ icon: 'wrench', label: 'תיקון', onTap: () => confirmSheet('תיקון', 'התיקון מנקה קבצים ישנים של האפליקציה וטוען אותם מחדש. העולמות לא נמחקים.', 'לתקן עכשיו', () => void saveNow().catch(() => {}).then(repair)) })),
    el('div', 'row', button({ icon: 'news', label: 'מה חדש', onTap: () => notesSheet() })),
    text(`גרסת העולם: ${VERSION}`, 'soft'), ...(shell ? [text(`גרסת האפליקציה: ${shell}`, 'soft')] : []), text(lastSaved ? `נשמר ${sinceText(Date.now() - lastSaved)}` : 'עוד לא נשמר בביקור הזה', 'soft'));
}
function notesSheet(): void {
  openSheet('notes', 'מה חדש', ...RELEASES.slice(0, 6).flatMap((r) => [text(`גרסה ${r.version}`, 'warm'), ...r.notes.map((n) => text(`· ${n}`, 'body', TEXT_W))]));
}

// ---- updates
let shell = ''; // version of the Android part
let found: Updates = {};
let checking: Promise<void> | null = null;
let asked = ''; // what was already offered in this visit
const mega = (n: number): string => `${Math.max(0.1, n / 1048576).toFixed(1)} מגה`;
async function checkUpdate(loud: boolean): Promise<void> {
  if (!inApp) { if (loud) toast('זו תצוגה מקדימה. עדכונים יש באפליקציה.'); return; }
  if (updating || (checking && !loud)) return;
  await checking; // a press during the quiet check still gets its own answer
  checking = lookForUpdate(loud).finally(() => { checking = null; });
  await checking;
}
async function lookForUpdate(loud: boolean): Promise<void> {
  try {
    found = await findUpdates();
    const w = found.world, a = found.app;
    if (w?.bad && !a) { if (loud) toast('יש גרסה חדשה, אבל היא לא עלתה בטלפון הזה. נחכה לגרסה הבאה.'); return; }
    const key = w && !w.bad ? w.build : a ? a.version : '';
    if (!key) { if (loud) toast('זו הגרסה החדשה ביותר.'); return; }
    // never in the middle of something, and only once a visit
    if (!loud && (asked === key || (sheet && sheetName !== 'update') || skipping || document.querySelector('.veil'))) return;
    asked = key;
    const keep = text('העולם יישמר ויגובה לפני העדכון, ונמשיך בדיוק מאותו רגע.', 'soft', TEXT_W);
    const row = (go: () => void): HTMLElement => el('div', 'row', button({ label: 'עדכן עכשיו', hot: true, onTap: go }), button({ label: 'אחר כך', onTap: () => closeSheet() }));
    if (w && !w.bad) {
      const known = new Set(RELEASES.map((r) => r.version));
      const fresh = w.releases.filter((r) => !known.has(r.version));
      const notes = fresh.length ? fresh.flatMap((r) => r.notes) : ['שיפורים ותיקונים קטנים'];
      openSheet('update', 'יש עדכון', text(`גרסת עולם ${w.version} · ${mega(w.size)}`, 'warm', TEXT_W), ...notes.map((n) => text(`· ${n}`, 'body', TEXT_W)), keep, row(() => void updateNow('world')));
    } else openSheet('update', 'יש עדכון לאפליקציה', text(`גרסת אפליקציה ${a!.version} · ${mega(a!.size)}`, 'warm', TEXT_W), text('הפעם השתנה גם החלק של אנדרואיד. ההורדה כאן בפנים, ובסופה אנדרואיד יבקש אישור להתקין.', 'body', TEXT_W), keep, row(() => void updateNow('app')));
    haptic('good');
  } catch (e) { console.warn(e); if (loud) toast('לא הצלחתי לבדוק. אולי אין אינטרנט כרגע.'); }
}
/** Save, copy every open world aside, and only then touch the files of the app. */
async function updateNow(kind: 'world' | 'app'): Promise<void> {
  closeSheet();
  const line = new Text('שומר ומגבה את העולם…', 'body', TEXT_W, true);
  const fill = el('div');
  const v = el('div', 'veil', text('עולם חי', 'title'), line.el, el('div', 'meter', fill));
  ui.append(v);
  on('progress', ({ p }) => { fill.style.width = `${Math.round(p * 148)}px`; if (p >= 1) line.set('בודק ומחליף…'); });
  try {
    await saveNow();
    if (store && meta) await store.backup(meta.id, await snapshot(), VERSION);
    line.set('מוריד את הגרסה החדשה…');
    if (kind === 'world') { updating = true; await updateWorld(); return; } // the shell reloads us into the new version
    let r = await updateApp();
    if (r.permission === false) {
      v.remove();
      openSheet('allow', 'צריך אישור אחד', text('אנדרואיד שואל פעם אחת אם מותר לעולם חי להתקין את העדכונים של עצמו.\n\nבמסך שייפתח מדליקים את המתג, וחוזרים לכאן.', 'body', TEXT_W),
        button({ label: 'לפתוח את ההגדרה', hot: true, onTap: () => { closeSheet(); void allowInstall().then((q) => { if (q.allowed) void updateNow('app'); else toast('בלי האישור אי אפשר להתקין. העולם ממשיך כרגיל.'); }); } }));
      return;
    }
    v.remove();
  } catch (e) {
    console.error(e);
    updating = false;
    v.remove();
    haptic('bad');
    toast(String(e).includes('space') ? 'אין מספיק מקום פנוי בטלפון לעדכון. העולם שמור.' : 'העדכון לא הושלם. העולם שמור, ואפשר לנסות שוב.');
  }
}
let updating = false;

// ---- living inside Android
function setInsets(i: Insets): void {
  ui.style.setProperty('--inT', `${i.top}px`);
  ui.style.setProperty('--inB', `${i.bottom}px`);
  ui.style.setProperty('--keys', `${i.keys}px`);
}
/** The back button climbs out the way we came in: close the card, zoom out, and only then leave. */
function goBack(): void {
  if (sheet) { closeSheet(); return; }
  if (updating || document.querySelector('.veil')) return;
  if (director.goal > 0.5) { director.zoomTo(Math.ceil(director.goal - 1.001)); return; }
  void saveNow().catch(() => {}).then(() => say('leave'));
}
let wentBack = false; // a new version failed and the shell took it back
async function meetShell(): Promise<void> {
  if (!inApp) return;
  on('insets', (m) => setInsets(m.insets));
  on('back', goBack);
  on('pause', () => { void (updating ? Promise.resolve() : saveNow()).catch(() => {}).then(() => say('saved')); });
  on('resume', () => void checkUpdate(false));
  const h = await hello();
  shell = h.app;
  setInsets(h.insets);
  wentBack = !!h.reverted;
}

// ---- tapping the world
async function placeSheet(lat: number, lon: number): Promise<void> {
  const p = await askSim<PlaceNumbers>({ type: 'place', lat, lon }), sp = p.spot;
  const t = terrainNow!;
  const near = (list: { lat: number; lon: number }[], rad: number): number => list.findIndex((v) => Math.acos(Math.min(1, Math.sin(v.lat) * Math.sin(lat) + Math.cos(v.lat) * Math.cos(lat) * Math.cos(v.lon - lon))) < rad);
  const reach = Math.max(0.03, 9 / director.cam.r), sea = sp.elev <= 0, vent = sp.env === 'vent' ? sp.vent : near(t.vents, reach), W2 = TEXT_W;
  const kind: PlaceKind = sea && vent >= 0 ? 'vent' : !sea && near(t.volcanoes, reach) >= 0 ? 'volcano' : sea ? (sp.ice > 0.45 ? 'seaIce' : sp.elev < -3200 ? 'deep' : sp.elev < -220 ? 'open' : 'shallow') : sp.ice > 0.45 ? 'landIce' : sp.elev > 2300 ? 'mountain' : sp.elev < 90 ? 'coast' : sp.wet > 0.42 ? 'wet' : 'dry';
  const s = sunDirection(tick, (tick / TICKS_PER_DAY) % DAYS_PER_YEAR, TILT);
  const up = Math.sin(lat) * s.dir[1] + Math.cos(lat) * Math.cos(Math.asin(s.dir[1])) * Math.cos(lon - s.lon);
  const f: PlaceFacts = { kind, temp: sp.temp, metres: Math.abs(sp.elev), night: up < -0.02, polar: Math.abs(lat) > 1.1, tropic: Math.abs(lat) < 0.4, windy: Math.abs(lat) > 0.7 && Math.abs(lat) < 1.05 };
  const kids: Node[] = [];
  // an empty place is described as a landscape, a living one through those who live in it
  if (!p.kinds) kids.push(text(describePlace(sp.cell, f, places), 'body', W2));
  else { const line = narrator?.teller.scene(sp, p.list.map((q) => hereOf({ ...q.kin, main: '' })), new Set([f.night ? 'night' : 'day'])); if (line) kids.push(text(line, 'body', W2)); }
  kids.push(el('div', 'facts', fact('thermo', `${sea ? 'המים' : 'טמפרטורה'}: ${Math.round(sp.temp)}°`), fact(sea ? 'depth' : 'peak', `${sea ? 'עומק' : 'גובה'}: ${groupDigits(Math.round(Math.abs(sp.elev) / 10) * 10)} מטר`), sp.ice > 0.02 ? fact('snow', `קרח: ${Math.round(sp.ice * 100)}%`) : null), el('div', 'rule'));
  for (const v of p.villages) kids.push(button({ icon: 'news', label: `הכפר ${v.name}`, hot: true, onTap: () => void folkSheet(v.species) }));
  if (!p.kinds) kids.push(text('כאן עוד אין איש.', 'body', W2));
  else {
    kids.push(text(p.kinds === 1 ? 'מין אחד חי כאן' : `${p.kinds} מינים חיים כאן`, 'good', W2));
    for (const { kin, share } of p.list.slice(0, 4)) { const row = el('div', 'kin', portrait(kin, 40), el('div', '', text(kin.many, 'body', W2 - 52), text(`${kindText(kin)} · ${Math.max(1, Math.round(share * 100))}% מהחיים כאן`, 'soft', W2 - 52))); row.addEventListener('click', () => void kinSheet(kin.id)); kids.push(row); }
  }
  kids.push(button({ icon: 'dive', label: sea ? 'לצלול לכאן' : 'לרדת לכאן', hot: true, onTap: () => { closeSheet(); director.flyTo(sp.lat, sp.lon, 3); } }));
  openSheet('place', placeTitle(worldNumber(state!.seed), sp), text(KIND_TITLE[kind], 'soft'), ...kids);
}
let terrainNow: Terrain | undefined;

function agentSheet(a: Agent): void {
  if (a.person) { void folkSheet(a.k.id, a.person); return; }
  const stage = director.stages.find((q) => q.agents.includes(a));
  if (!stage) return;
  const live = el('div', 'live', ...agentLines(a, stage, tick, TEXT_W - 88, sky())), mind = el('div', 'live', ...mindLines(a, stage, TEXT_W)), near = kinOf(a, stage), g = a.k.genome, mine = kept.has(a.id);
  const kids: Node[] = [
    el('div', 'row apart top', live, portrait(a.k, 78, a.dead ? 'die' : a.act === 'birth' || a.act === 'die' ? 'idle' : a.act, !!a.dead)),
    el('div', 'row', button({ icon: 'star', label: mine ? 'להיפרד' : 'ללוות', hot: !mine, onTap: () => { follow(a, !mine); if (mine || kept.has(a.id)) agentSheet(a); } }), ...(a.k.micro && director.view.z < 4.5 ? [button({ icon: 'eye', label: 'להתקרב', onTap: () => { closeSheet(); director.focusCell(a); } })] : []), button({ icon: 'cell', label: 'המין שלו', onTap: () => void kinSheet(a.k.id) })),
    text(`${kindOne(a)}, באורך ${sizeText(g)}. ${dietText(g)}`, 'body', TEXT_W),
    el('div', 'rule'), mind,
    ...(near.length ? [el('div', 'rule'), heading('tree', 'הקרובים לו', TEXT_W - 22), el('div', 'row faces', ...near.map((q) => { const b = el('div', 'face', portrait(q.a.k, 52), text(q.tie, 'soft')); b.addEventListener('click', () => agentSheet(q.a)); return b; }))] : []),
    el('div', 'rule'), heading('genes', 'הגנים'), genomeTable(g, undefined, TEXT_W),
  ];
  openSheet('cell', mine ? `${a.name ?? nickname(a.id)}, ${a.k.name}` : a.k.name || ALONE, ...kids);
  cardOf = { a, live, mind, at: clock };
}
/** The end of someone we followed: the whole life, kept in the chronicle. */
function farewell(a: Agent): void {
  const story = lifeStory(a); if (!story) return;
  const nick = a.name ?? nickname(a.id), title = `חייו של ${nick}`, e: Entry = { tick: Math.floor(tick), kind: 'life', title, text: story, cell: director.spot?.cell ?? -1, species: a.k.id, weight: 0.9 };
  narrator?.write(e);
  toast(`${nick} מת. כל חייו נשמרו בדברי הימים.`, { label: 'לקרוא', onTap: () => lifeSheet(e) }, 9000);
}
function lifeSheet(e: Entry): void { openSheet('folk', e.title ?? '', text(e.text, 'body', TEXT_W), button({ icon: 'cell', label: 'המין שלו', onTap: () => void kinSheet(e.species) })); }
const kindOne = (a: Agent): string => PLAN_WORD[a.k.plan][0];

// ---- main loop
let last = 0, carry = 0, hud = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  if (document.hidden) { last = now; return; }
  const gap = now - last;
  if (setting.battery && gap < 31) return;
  last = now;
  const dt = Math.min(0.1, gap / 1000);
  if (!state) return;
  clock += dt;
  const now2 = SPEEDS[speed]!;
  const still = paused || !!skipping;
  const move = still || !now2.ticks ? 0 : dt * now2.ticks;
  tick += move;
  carry += dt;
  if (now2.years && !still) {
    owed = Math.min(owed + dt * now2.years, now2.years * 0.6);
    if (!aging && owed >= now2.years * 0.18) {
      const steps = Math.max(1, Math.ceil(owed / 1e5));
      aging = true;
      tell({ type: 'ages', steps, years: owed / steps });
      owed = 0;
    }
  } else if (carry > 0.5) { carry = 0; flushTicks(); }
  if (narrator && !skipping && !sheet && !toastBox?.isConnected && !document.querySelector('.veil')) { const c = narrator.next(still ? 0 : dt, director.view.z > 2.7, { ...director.sky, near: director.view.z > 3.6 }, overheard); if (c) speak(c); }
  listen(dt, still);
  director.halted = still;
  const sunLon = sunDirection(tick, 0, TILT).lon;
  director.update(dt, now2.years && !still ? dt * 0.12 : Math.min(dt * 0.9, (move / TICKS_PER_DAY) * Math.PI * 2), sunLon);
  director.draw(tick, state.air, { clouds: true, detail: setting.full ? 1 : 0.45 });
  stats.push(gap);
  if (stats.length > 120) stats.shift();
  hud -= dt;
  if (hud <= 0) {
    hud = 0.25;
    refreshCard();
    quick.style.display = director.view.z < 2.3 && !skipping && !sheet ? '' : 'none';
    const day = Math.floor(tick / TICKS_PER_DAY);
    const year = Math.floor(day / DAYS_PER_YEAR);
    when.set(yearsAgo(state.startYearsAgo - year));
    if (now2.years || skipping) { sub.set(`אחרי ${years(Math.max(1, year))}`); } else {
    const z = director.view.z;
    const local = z > 0.8 ? ` · ${partOfDay(director.hour(tick))}` : '';
    sub.set(`${year < 9999 ? `שנה ${groupDigits(year + 1)} · ` : ''}יום ${(day % DAYS_PER_YEAR) + 1}${local}`); }
    const lv = Math.round(director.goal);
    levelName.set(director.busy ? 'מצייר את המקום…' : director.levelName(lv));
    if (!pips[lv]?.classList.contains('on')) haptic('tick');
    pips.forEach((p, i) => p.classList.toggle('on', i === lv));
  }
}
const stats: number[] = [];

async function main(): Promise<void> {
  installFrames(document.documentElement);
  await meetShell();
  await gpu.init(canvas, W, H, new URLSearchParams(location.search).has('test'));
  director = new Director(gpu, new Painter(), W, H, newView());
  director.onNoVent = () => toast('על היבשה רואים הכול בעין. אין לאן להתקרב יותר.');
  director.onOwe = (cell, list) => tell({ type: 'owe', cell, list });
  director.onNotes = (n) => { for (const q of n) if (q.what === 'death' && kept.delete(q.a.id)) { director.friends = [...kept.values()]; farewell(q.a); } narrator?.notes(n, Math.floor(tick)); };
  director.onSpot = (cell) => {
    tell(cell < 0 ? { type: 'close' } : { type: 'open', cell });
    if (cell >= 0) narrator?.entered(); else narrator?.left();
    hush();
    if (cell >= 0 && SPEEDS[speed]!.years) { setSpeed(0); toast('כאן הזמן זורם לאט, כדי שאפשר יהיה לראות. אפשר להאיץ עד פי מאה.'); }
  };
  const wrapped = director.setWorld.bind(director);
  director.setWorld = (s, t, c, v, m) => { terrainNow = t; cellMap = m; wrapped(s, t, c, v, m); };
  ui.append(
    el('div', 'bar', el('div', 'grow', when.el, sub.el), pauseBox),
    el('div', 'col right', button({ icon: 'plus', aria: 'התקרבות', onTap: () => { director.zoomTo(Math.floor(director.goal + 1.001)); } }), button({ icon: 'minus', aria: 'התרחקות', onTap: () => director.zoomTo(Math.ceil(director.goal - 1.001)) })),
    el('div', 'col left', button({ icon: 'cell', aria: 'מי חי בעולם', onTap: () => void rosterSheet() }), button({ icon: 'tree', aria: 'עץ החיים וציר הזמן', onTap: () => void treeSheet() }), button({ icon: 'news', aria: 'דברי הימים', onTap: chronicleSheet }), button({ icon: 'worlds', aria: 'העולמות שלי', onTap: () => void worldsSheet() }), button({ icon: 'gear', aria: 'הגדרות', onTap: settingsSheet })),
    quick,
    el('div', 'level', levelName.el, el('div', 'pips', ...pips)),
  );
  drawPause();
  attachInput(canvas, S / dpr, director, (x, y) => {
    if (sheet) { closeSheet(); return; }
    if (voice) hush();
    const hit = director.tap(x, y);
    if (hit?.kind === 'place') void placeSheet(hit.lat, hit.lon);
    else if (hit?.kind === 'agent') agentSheet(hit.agent);
  });
  try { store = await Store.open(); } catch (e) { console.error(e); toast('הטלפון לא מאפשר שמירה כרגע. אפשר לשחק, אבל העולם לא יישמר.'); }
  void navigator.storage?.persist?.();
  requestAnimationFrame((t) => { last = t; frame(t); });
  const list = store ? await store.worlds() : [];
  const lastId = prefs.get('world');
  const order = [...list].sort((a, b) => Number(b.id === lastId) - Number(a.id === lastId));
  let open = false;
  for (const m of order) {
    try { await openWorld(m); open = true; break; } catch (e) {
      console.error(e);
      if (m.id === lastId) failed('the last world did not open'); // a new version on trial is taken back; otherwise nothing happens
      toast(`לא הצלחתי לפתוח את "${m.name}". הוא לא נמחק.`); }
  }
  (window as unknown as { __booted: boolean }).__booted = true;
  $('boot').remove();
  if (!open) await createWorld(randomSeed());
  const seen = prefs.get('version');
  if (seen && seen !== BUILD) toast(`עודכן לגרסה ${VERSION}. העולם ממשיך מאותו רגע.`);
  prefs.set('version', BUILD);
  setInterval(() => void saveNow(), 30000);
  if (!inApp) { // in the app the shell tells us when to save
    document.addEventListener('visibilitychange', () => { if (document.hidden) void saveNow(); });
    addEventListener('pagehide', () => void saveNow());
  }
  // only now, with the world on the screen: loading can take longer than a notice lives
  if (wentBack) setTimeout(() => toast('הגרסה החדשה לא הצליחה לעלות, אז חזרנו לקודמת. העולם לא נפגע.', undefined, 12000), 800);
  started();
  setTimeout(() => void checkUpdate(false), 2500);
}

// a small handle for the automatic tests
Object.assign(window, { lw: { get director() { return director; }, get tick() { return tick; }, get state() { return state; }, get chronicle() { return chronicle; }, get saga() { return saga; }, stats, saveNow, icon, skip, toBest, importWorld, askSim, get cells() { return cellMap; }, agentSheet, kinSheet, folkSheet, treeSheet, rosterSheet, setSpeed, life: () => ({ kept: [...kept.keys()], chronicle: chronicle.length, speed }), home: async () => { const r = await askSim<Roster>({ type: 'roster' }); const c = (await askSim<KinCard>({ type: 'kin', id: r.list[0]!.id })).home; return { lat: c.lat, lon: c.lon }; } } });
main().catch((e) => { console.error(e); window.dispatchEvent(new Event('error')); });
