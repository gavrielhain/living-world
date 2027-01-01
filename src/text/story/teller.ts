import { G, type Change, type Genome } from '../../sim/genes';
import { dietOf, type LifeEventKind } from '../../sim/life';
import { hash2 } from '../../sim/rng';
import { N, count, crowd, pre, share, span, word, years } from '../grammar';
import { nickname } from '../names';
import { ASIDE, FACT, LEAD, QUESTION, SCALE, SENSE, TURN } from './ages';
import { ERA_CLOSE, ERA_KEPT, ERA_KEPT_LINE, ERA_LINK, ERA_OPEN, ERA_QUIET, ERA_SAME, ERA_TALLY, ERA_TITLE, ERA_WAS } from './eras';
import { WHY } from './genes';
import { LINK, LINK_PAST, TIE, VACANT, VACANT_PAST, allLinkLines } from './links';
import { FACT_MORE, LEAD_MORE, PAST, QUESTION_MORE, SCALE_MORE, SENSE_MORE, TURN_MORE } from './more';
import { ENDINGS, MOMENT as M0, MOMENT_TURN as T0, type MomentKind } from './moments';
import { FACT_VOICES, LEAD_VOICES, MOMENT_MORE, MOMENT_TURN_MORE, SCALE_VOICES, SENSE_VOICES } from './voices';

/**
 * The storyteller. Layers: event -> what matters about it -> point of view and
 * tone (which slots) -> structure -> sentences -> polish. Every fact comes from
 * the simulation; the lines only choose how to say it.
 */
export type PlaceBand = 'vent' | 'shallow' | 'mid' | 'deep' | 'cold';
export interface TalePlace { cell: number; band: PlaceBand; name: string; night?: boolean }
export interface TaleStrain { id: number; name: string; genome: Genome; changes: Change[]; steps: number; share: number }
export interface Tale {
  kind: LifeEventKind;
  tick: number;
  since: number; // ticks since life began
  strain?: TaleStrain;
  other?: TaleStrain;
  place?: TalePlace;
  value: number;
  gene?: string;
  total: number; // billions alive
  weight: number;
  kid?: boolean; // the new leaders came out of the old ones
  heir?: string; // a living family that came out of the one that died
  nth?: number; // how many times this has happened by now
  led?: boolean; // they once led the whole sea
  vacant?: boolean; // the old leaders were already gone
  ties?: Tie[]; // older events that this one grew out of
}
/** A true connection to something that already happened. */
export interface Tie { key: string; gap: number; x?: string; tags?: string[] }
export interface Moment {
  kind: MomentKind;
  id: number;
  strain?: TaleStrain;
  place: TalePlace;
  age: number; // ticks
  kids: number;
  gen: number;
  cause?: string;
  total: number;
  kinds: number;
  rich: number; // food per head, about 1 is enough
  tick?: number; // now
  kid?: number; // the newborn, when this is about its mother
  tie?: { key: string; gap: number };
}
/** What the storyteller remembers about the sea, so that a new event can meet an old one. All ticks. */
export interface Past {
  last: Record<string, { t: number; x?: string; id?: number }>; // the last event of each kind
  rise: Record<string, number>; rule: Record<string, number>; // by strain
  fell: Record<string, { t: number; x: string; by: number }>; // who took the first place from whom
  top?: { id: number; x: string; t: number };
  seen: Record<string, { t: number; n: number; s: string }>; // places we stood in
}
const newPast = (): Past => ({ last: {}, rise: {}, rule: {}, fell: {}, seen: {} });
export interface StoryMemory { n: number; told: number[][]; shapes: string[]; used: Record<string, number>; past?: Past }
export const newStoryMemory = (): StoryMemory => ({ n: 0, told: [], shapes: [], used: {} });
/** No sentence returns within this many texts, and no structure within that many. */
export const SENTENCE_GAP = 200;
export const SHAPE_GAP = 15;

const hashText = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
type Fill = Record<string, string>;
const merge = <K extends string>(a: Record<K, string[]>, b: Partial<Record<K, string[]>>): Record<K, string[]> => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, [...(a[k as K] ?? []), ...(b[k as K] ?? [])]])) as Record<K, string[]>;
const MOMENT = merge(M0, MOMENT_MORE), MOMENT_TURN = merge(T0, MOMENT_TURN_MORE);
const facts = (k: LifeEventKind): string[] => [...FACT[k], ...(FACT_MORE[k] ?? []), ...(FACT_VOICES[k] ?? [])];
const LEADS = [...LEAD, ...LEAD_MORE, ...LEAD_VOICES], SENSES = [...SENSE, ...SENSE_MORE, ...SENSE_VOICES], SCALES = [...SCALE, ...SCALE_MORE, ...SCALE_VOICES], TURNS = [...TURN, ...TURN_MORE], QUESTIONS = [...QUESTION, ...QUESTION_MORE];
const byKind = (pool: string[], k: string): string[] => pool.filter((q) => q.startsWith(`#${k}|`) || q.startsWith(`#${k}1|`));
const AT: Record<PlaceBand, string[]> = {
  vent: ['ליד {name}', 'בסדקים של {name}', 'בין החדרים של {name}', 'על הקיר החם של {name}'],
  shallow: ['במים הרדודים', 'ליד החוף', 'מתחת לגלים', 'בין החול לאור'],
  mid: ['על המדרון', 'בקומת הדמדומים', 'במים הכחולים'],
  deep: ['על הקרקעית העמוקה', 'במישור הבוץ', 'בתחתית הים'],
  cold: ['מתחת לקרח', 'בים הקפוא', 'במים הלבנים'],
};
const THE: Record<PlaceBand, string> = { vent: '{name}', shallow: 'המים הרדודים', mid: 'המדרון הכחול', deep: 'הקרקעית העמוקה', cold: 'הים הקפוא' };
const since = (ticks: number): string => (ticks > 525600 * 0.9 ? years(Math.round(ticks / 525600)) : span(ticks));
const fraction = (p: number): string => {
  const list: [number, string][] = [[0.1, 'עשירית'], [0.125, 'שמינית'], [0.167, 'שישית'], [0.2, 'חמישית'], [0.25, 'רבע'], [0.333, 'שליש'], [0.4, 'שתי חמישיות'], [0.5, 'מחצית'], [0.6, 'שלוש חמישיות'], [0.667, 'שני שלישים'], [0.75, 'שלושה רבעים'], [0.8, 'ארבע חמישיות'], [0.9, 'תשע עשיריות']];
  if (p < 0.07) return 'חלק קטן';
  if (p > 0.95) return 'כמעט כל מה שהיה';
  return list.reduce((a, b) => (Math.abs(b[0] - p) < Math.abs(a[0] - p) ? b : a))[1];
};
/** A share of all living cells, as a phrase that can follow "הם". */
export const shareOf = (p: number): string => { const s = share(p); return s === 'כמעט כולם' ? 'כמעט כל התאים בעולם' : s === 'מחצית' ? 'מחצית מהתאים בעולם' : s === 'מעטים מאוד' ? 'מעטים מאוד' : `${s} תאים בעולם`; };
const ORDINAL = ['', 'ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שביעי', 'שמיני', 'תשיעי', 'עשירי'];
const cap = (s: string): string => s; // Hebrew has no capitals; kept so that lines stay readable

/** Tags that lines may ask for. */
function strainTags(t: Set<string>, s?: TaleStrain): void {
  if (!s) return;
  const g = s.genome, v = (k: keyof typeof G): number => g[G[k]]!;
  t.add(dietOf(g));
  t.add(v('tails') ? (v('tails') > 1 ? 'tails' : 'tail') : 'notail');
  if (v('hairs') >= 3) t.add('hairy');
  if (v('hairs') <= 1) t.add('bald');
  if (v('slime') >= 2) t.add('slimy');
  if (v('size') >= 4) t.add('big');
  if (v('size') <= 1) t.add('small');
  if (v('wall') >= 3) t.add('thick');
  if (v('store') >= 3) t.add('hoard');
  if (v('spore') >= 1) t.add('sleeper');
  if (v('heat') <= 3) t.add('coolish');
  if (v('heat') >= 7) t.add('hotlover');
  if (s.steps === 0) t.add('firstStrain');
  if (s.steps >= 6) t.add('far');
}

export class Teller {
  constructor(readonly mem: StoryMemory, private readonly seed: number) {}
  private slot = 0;
  private lastKey = '';
  private sofar = '';
  private roll(): number {
    return hash2(this.mem.n * 7 + 13, ++this.slot, this.seed);
  }

  /** The least recently told line that is true now and was not said lately. */
  private pick(id: string, pool: string[], tags: Set<string>, fill: Fill, said: number[], rest = 0): string | null {
    let best: { line: string; key: string; h: number }[] = [], age = -1;
    const recent = this.recent();
    pool.forEach((raw, i) => {
      const bar = raw.startsWith('#') ? raw.indexOf('|') : -1;
      if (bar > 0) for (const q of raw.slice(0, bar).split(' ')) { const t = q.replace('#', ''); if (t[0] === '!' ? tags.has(t.slice(1)) : !tags.has(t)) return; }
      const line = this.render(raw.slice(bar + 1), fill);
      if (!line) return;
      const h = hashText(line);
      if (recent.has(h) || said.includes(h)) return;
      const key = `${id}${i}`;
      // a number may not be told twice in one text, nor the same pattern too soon
      if (this.mem.n - (this.mem.used[key] ?? -999) < rest) return;
      if (said.length && ['crowd', 'since'].some((q) => raw.includes(`{${q}}`) && this.sofar.includes(fill[q] ?? '~'))) return;
      const a = Math.min(400, this.mem.n - (this.mem.used[key] ?? -400)) + (bar > 0 ? 6 : 0); // lines made for this very case come first
      if (a > age + 12) { best = [{ line, key, h }]; age = a; } else if (a >= age - 12) { best.push({ line, key, h }); age = Math.max(age, a); }
    });
    if (!best.length) return null;
    const got = best[Math.floor(this.roll() * best.length)]!;
    this.mem.used[got.key] = this.mem.n;
    this.lastKey = got.key;
    said.push(got.h);
    this.sofar = said.length > 1 ? `${this.sofar} ${got.line}` : got.line;
    return got.line;
  }
  private cache?: { n: number; set: Set<number> };
  private recent(): Set<number> {
    if (this.cache?.n !== this.mem.n) this.cache = { n: this.mem.n, set: new Set(this.mem.told.flat()) };
    return this.cache.set;
  }
  /** Fill tokens. A missing fact drops the whole line. */
  private render(t: string, f: Fill): string | null {
    let ok = true;
    const out = t.replace(/\{([^}]+)\}/g, (_, k: string) => {
      const [a, b] = k.split(':');
      const v = b && b !== 'cap' ? f[b] : f[a!];
      if (v === undefined || v === '') { ok = false; return ''; }
      return b === 'cap' ? cap(v) : b ? pre(a!, v) : v;
    });
    return ok ? out : null;
  }
  private finish(shape: string, said: number[], parts: string[]): string {
    const m = this.mem;
    m.n++;
    m.told.push(said);
    if (m.told.length > SENTENCE_GAP) m.told.splice(0, m.told.length - SENTENCE_GAP);
    m.shapes.push(shape);
    if (m.shapes.length > SHAPE_GAP) m.shapes.splice(0, m.shapes.length - SHAPE_GAP);
    this.slot = 0;
    return polish(parts.join(' '));
  }
  private order(shapes: string[], kind: string): string[] {
    const fresh = shapes.filter((s) => !this.mem.shapes.includes(`${kind}:${s}`));
    const used = (s: string): number => this.mem.shapes.filter((q) => q.endsWith(`:${s}`)).length;
    return fresh.map((s) => ({ s, k: used(s) * 2 + this.roll() })).sort((a, b) => a.k - b.k).map((q) => q.s);
  }

  private facts(e: Tale): { tags: Set<string>; fill: Fill } {
    const tags = new Set<string>([e.kind]);
    if (e.kind === 'spread') tags.add(`sp${Math.round(e.value * 100)}`);
    if (e.kind === 'shallow') tags.add('shallow1');
    if (e.kind === 'cold') tags.add('cold1');
    strainTags(tags, e.strain);
    const y = e.since / 525600;
    if (y < 3e7) tags.add('early');
    if (y > 3e8) tags.add('late');
    if (['rise', 'bloom', 'spread', 'rule'].includes(e.kind)) tags.add('grow');
    if (['crash', 'eruption', 'iceUp'].includes(e.kind)) tags.add('danger');
    if (e.total > 1500) tags.add('many');
    if (e.total < 60) tags.add('few');
    const fill: Fill = { since: since(e.since), crowd: crowd(e.total), n: fraction(e.value) };
    if (e.strain) { fill.s = e.strain.name; const p = ['rise', 'rule', 'extinct'].includes(e.kind) ? e.value : e.strain.share; fill.share = p > 0.07 && p < 0.85 && this.roll() < 0.55 ? `${fraction(p)} ${['מכל מה שחי', 'מהחיים בים', 'מתאי העולם'][Math.floor(this.roll() * 3)]!}` : shareOf(p); fill.steps = count(e.strain.steps, N.step); }
    if (e.kind === 'rise' && e.strain) fill.own = crowd(e.total * e.value);
    if (e.other) fill.o = e.other.name;
    if ((e.nth ?? 1) > 1) { tags.add('again'); if (e.nth! <= 10) { fill.nth = ORDINAL_F[e.nth!]!; fill.nthm = ORDINAL[e.nth!]!; } }
    if (e.kid) tags.add('kid');
    if (e.led) tags.add('led');
    if (e.heir) fill.h = e.heir;
    if (e.place) { tags.add(e.place.band); this.placeFill(fill, e.place); }
    return { tags, fill };
  }
  private placeFill(fill: Fill, p: TalePlace): void {
    const at = AT[p.band];
    const say = (t: string): string => t.replace('{name}', p.name);
    fill.at = say(at[Math.floor(this.roll() * at.length)]!);
    fill.p = say(THE[p.band]);
    fill.from = 'מ' + fill.p;
  }

  /** Count what happened, so that later texts can say "again". */
  note(e: Tale): void {
    if (e.nth !== undefined) return;
    const u = this.mem.used, id = e.strain?.id ?? 0;
    const key = e.kind === 'rule' ? `#rule/${id}` : `#${e.kind}`;
    e.nth = u[key] = (u[key] ?? 0) + 1;
    if (e.kind === 'extinct' && u[`#rule/${id}`]) { e.led = true; delete u[`#rule/${id}`]; }
    e.ties = this.tie(e);
  }
  /** Finds what this event really grew out of, then remembers it. The windows come from how long each thing acts in the simulation. */
  private tie(e: Tale): Tie[] {
    const P = (this.mem.past ??= newPast()), MY = 525600 * 1e6, out: Tie[] = [];
    const id = String(e.strain?.id ?? ''), o = String(e.other?.id ?? '');
    const add = (key: string, t: number | undefined, most: number, x?: string, tags: string[] = [], least = 0): void => {
      if (t === undefined) return;
      const gap = e.tick - t;
      if (gap >= least * MY && gap <= most * MY) out.push({ key, gap, ...(x ? { x } : {}), tags });
    };
    const L = P.last, k = e.kind;
    if (k === 'crash') { add('ash', L.eruption?.t, 3.5); add('ice', L.iceUp?.t, 5); }
    if (k === 'bloom') { add('ash', L.eruption?.t, 0.3); add('after', L.crash?.t, 12); add('thaw', L.iceDown?.t, 4); add('king', P.rule[id], 3); }
    if (k === 'rise') {
      add('room', L.extinct?.t, 1.5, L.extinct?.x); add('ash', L.eruption?.t, 2, undefined, [], 0.1); add('ice', L.iceUp?.t, 2);
      if (P.top && o === String(P.top.id)) add('king', P.top.t, 400, undefined, [], 0.3); else add('fallen', P.fell[o]?.t, 30);
    }
    if (k === 'rule') {
      e.vacant = !!this.mem.used[`#gone/${o}`];
      add('quick', P.rise[id], 400, undefined, e.vacant ? ['ogone'] : []);
      if (!e.vacant) add('reign', P.rule[o], 400);
      if (P.fell[id] && String(P.fell[id]!.by) === o) add('revenge', P.fell[id]!.t, 100);
      const began = P.rule[o] ?? 0;
      if (!e.vacant && L.eruption && began < L.eruption.t) add('ash', L.eruption.t, 3); if (!e.vacant && L.iceUp && began < L.iceUp.t) add('ice', L.iceUp.t, 4);
    }
    if (k === 'extinct') {
      const f = P.fell[id];
      add('life', P.rise[id], 900); add('two', L.extinct?.t, 1.5, L.extinct?.x); add('ash', L.eruption?.t, 2.5); add('ice', L.iceUp?.t, 3);
      if (f) add('fell', f.t, 400, f.x, this.mem.used[`#gone/${f.by}`] ? ['xgone'] : []);
    }
    if (k === 'eruption') { add('prev', L.eruption?.t, 400); add('king', P.top?.t, 400, P.top?.x, [], 3); }
    if (k === 'iceUp') { add('ash', L.eruption?.t, 3); if ((L.iceDown?.t ?? -1) > (L.iceUp?.t ?? -1)) add('back', L.iceDown?.t, 60); else add('more', L.iceUp?.t, 20); }
    if (k === 'iceDown') add('ice', L.iceUp?.t, 90);
    if (k === 'cold') add('ice', L.iceUp?.t, 8);
    if (k === 'shallow' && e.strain && e.strain.genome[G.repair]! > 0) { const g = L['gene/repair']; add('gene', g?.t, 200, g?.x, g?.id === e.strain.id ? ['self'] : []); }
    if (k === 'spread') add('prev', L.spread?.t, 900);
    if (k === 'firstGene') { if (L.firstGene?.x !== e.strain?.name) add('two', L.firstGene?.t, 2, L.firstGene?.x); add('long', L.firstGene?.t, 900, undefined, [], 10); }
    // remember
    L[k] = { t: e.tick, ...(e.strain ? { x: e.strain.name, id: e.strain.id } : {}) };
    if (k === 'firstGene' && e.gene) L[`gene/${e.gene}`] ??= L[k]!;
    if (k === 'rise') P.rise[id] = e.tick;
    if (k === 'rule' && e.strain) { P.rule[id] = e.tick; delete P.fell[id]; P.top = { id: e.strain.id, x: e.strain.name, t: e.tick }; if (e.other) { P.fell[o] = { t: e.tick, x: e.strain.name, by: e.strain.id }; delete P.rule[o]; } }
    if (k === 'extinct') { if (P.fell[id] || P.rule[id] !== undefined || e.value > 0.35) this.mem.used[`#gone/${id}`] = 1; if (P.top && String(P.top.id) === id) delete P.top; delete P.rise[id]; delete P.rule[id]; delete P.fell[id]; }
    return out;
  }
  /** One sentence that holds both events. */
  private joined(from: typeof LINK, e: Tale, tags: Set<string>, fill: Fill, said: number[]): { line: string; x: string } | null {
    const pools = from[e.kind] ?? {};
    const ties = (e.ties ?? []).filter((t) => pools[t.key]).map((t) => ({ t, r: (this.mem.used[`#tie/${e.kind}/${t.key}`] ?? -50) + this.roll() * 8 })).sort((a, b) => a.r - b.r);
    for (const { t } of ties) {
      const y = t.gap / 525600, own = new Set([...tags, ...(t.tags ?? [])]);
      own.add(y < 5e4 ? 'same' : y < 1.6e6 ? 'fast' : y > 8e6 ? 'slow' : 'some');
      const f: Fill = { ...fill, gap: y < 5e4 ? '' : years(y) };
      if (t.x) f.x = t.x;
      const line = this.pick(`${from === LINK ? 'j' : 'jp'}/${e.kind}/${t.key}`, pools[t.key]!, own, f, said, 45);
      if (line) { this.mem.used[`#tie/${e.kind}/${t.key}`] = this.mem.n; return { line, x: t.x ?? '' }; }
    }
    return null;
  }
  /** One event, told. */
  tell(e: Tale): string {
    this.note(e);
    const { tags, fill } = this.facts(e);
    const plain = fill.own ? { ...fill, crowd: fill.own } : fill; // in a fact about a family, the crowd is that family; elsewhere it is the whole world
    const why = this.whyPool(e);
    const k = e.kind;
    // when something older explains it, the two are usually told together
    const plans = this.order(SHAPES, k), both = e.ties?.length && this.roll() < 0.78 ? this.order(JOINED, k) : [];
    for (const shape of [...both, ...plans]) {
      const said: number[] = [];
      let old = '';
      const parts: string[] = [];
      let about = ''; // whom "הם" would mean now
      let ok = true;
      for (const s of shape) {
        let line: string | null = null;
        if (s === 'F') line = this.pick(e.vacant ? 'f/vacant' : `f/${k}`, e.vacant ? VACANT : facts(k), tags, plain, said, 24);
        else if (s === 'J') { const j = this.joined(LINK, e, tags, plain, said); if (j) { line = j.line; old = j.x; } }
        else if (s === 'W') line = why && e.strain ? this.pick(`w/${why.id}`, why.pool, tags, fill, said) : null;
        else if (s === 'L') line = this.pick('l', LEADS, tags, fill, said, 30);
        else if (s === 'S') line = this.pick('s', parts.length ? SCALES : SCALES.filter((q) => !/סך|סופרים|כל זה|זה לקח/.test(q)), tags, fill, said, 30);
        else if (s === 'N') line = this.pick('n', parts.length ? SENSES : SENSES.filter((q) => !q.includes('כל זה')), tags, fill, said, 30);
        else if (s === 'T') line = this.pick('t', byKind(TURNS, k), tags, fill, said);
        else if (s === 'Q') line = this.pick('q', byKind(QUESTIONS, k), tags, fill, said);
        else if (s === 'A') line = e.strain && about === 's' ? this.pick('a', ASIDE, tags, fill, said) : null;
        if (!line) { ok = false; break; }
        if (s === 'F' || s === 'J') { const a = e.strain ? line.lastIndexOf(e.strain.name) : -1, b = Math.max(e.other ? line.lastIndexOf(e.other.name) : -1, old ? line.lastIndexOf(old) : -1); about = a < 0 ? '' : a > b ? 's' : 'o'; }
        if (s === 'W' && about !== 's') line = `${['מה שעזר ל{s}:', 'היתרון של {s}:', 'מה יש ל{s}?', 'ובמה {s} שונים?'][Math.floor(this.roll() * 4)]!.replace('{s}', e.strain!.name)} ${line}`;
        if (s === 'W') about = 's';
        parts.push(line);
      }
      if (ok) return this.finish(`${k}:${shape}`, said, parts);
    }
    // everything was said lately: the bare fact, which always differs in its numbers
    // (a text of one sentence has that sentence's own pattern as its structure)
    const said: number[] = [];
    const line = this.pick(e.vacant ? 'f/vacant' : `f/${k}`, e.vacant ? VACANT : facts(k), tags, plain, said, 1);
    if (!line || this.mem.shapes.includes(`${k}:=${this.lastKey}`)) return ''; // better silent than repeating
    return this.finish(`${k}:=${this.lastKey}`, said, [line]);
  }
  private whyPool(e: Tale): { id: string; pool: string[] } | null {
    if (!e.strain || !['rise', 'rule', 'firstGene'].includes(e.kind)) return null;
    const c = e.strain.changes.find((q) => q.gene === e.gene) ?? e.strain.changes[0];
    return c ? { id: `${c.gene}${c.to > c.from ? 1 : 0}`, pool: WHY[c.gene][c.to > c.from ? 1 : 0] } : null;
  }

  /** What one visible cell just went through. */
  moment(m: Moment): string {
    const k = m.kind;
    const tags = new Set<string>([m.place.band, m.place.night ? 'night' : 'day', 'any']);
    strainTags(tags, m.strain);
    if (m.cause) tags.add(m.cause);
    if (m.total <= 0) tags.add('empty');
    else {
      tags.add(m.total > 20 ? 'crowded' : m.total < 0.4 ? 'sparse' : 'some');
      tags.add(m.rich < 0.55 ? 'hungryPlace' : m.rich > 1.25 ? 'rich' : 'enough');
      tags.add(m.kinds > 1 ? 'mixed' : 'pure');
    }
    tags.add(m.kids ? 'parent' : 'childless');
    if (m.gen > 1 && m.gen <= 10) tags.add('kin');
    const c = m.strain?.changes[0];
    const kidsN = m.kids === 1 ? 'צאצא אחד' : m.kids === 2 ? 'שני צאצאים' : `${word(m.kids, 'm')} צאצאים`;
    const kidsline = m.kids ? `הוא התחלק ${count(m.kids, N.time)}` : 'הוא לא הספיק להתחלק';
    const fill: Fill = {
      age: span(m.age), gen: ORDINAL[Math.min(10, m.gen + 1)] ?? '', kids: count(Math.max(1, m.kids), N.time), kidsN, kidsline,
      kidscount: m.kids <= 1 ? 'זו החלוקה הראשונה שלו.' : `זו כבר החלוקה ה${m.kids <= 10 ? ORDINAL_F[m.kids] : m.kids} שלו.`,
      here: crowd(m.total), kinds: m.kinds > 1 ? count(m.kinds, N.strain) : '', nick: nickname(m.id),
      why: c ? WHY_ONE[c.gene][c.to > c.from ? 1 : 0] : '',
    };
    if (m.cause) { const list = ENDINGS[m.cause] ?? ENDINGS.hunger!; fill.cause = list[Math.floor(this.roll() * list.length)]!; }
    if (m.strain) fill.s = m.strain.name;
    const short = m.strain?.name.split(/ (?:מן|של|מה)/)[0]; // the full name is for the card; here it would be a mouthful
    const calls = short ? [`אחד ${pre('מ', short)}`, 'תא אחד', 'אחד מהם'] : ['תא אחד', 'אחד מהם'];
    fill.whose = calls[Math.floor(this.roll() * calls.length)]!;
    fill.who = short && this.roll() < 0.3 ? `תא של ${short}` : fill.whose;
    this.placeFill(fill, m.place);
    const tie = m.tie ?? this.visit(m, tags, fill), pool = tie ? TIE[`${k}/${tie.key}`] : undefined;
    if (tie) fill.gap = tie.gap < 45 ? '' : since(tie.gap);
    for (const shape of this.order(pool && this.roll() < 0.9 ? ['J', 'JT'] : [], k)) {
      const said: number[] = [], line = this.pick(`k/${k}/${tie!.key}`, pool!, tags, fill, said, 30);
      if (!line) break;
      const turn = shape === 'JT' && line.length < 72 ? this.pick(`mt/${k}`, MOMENT_TURN[k] ?? [], tags, fill, said, 20) : null;
      return this.finish(`${k}:${shape}`, said, turn ? [line, turn] : [line]);
    }
    for (const shape of this.order(k === 'empty' ? ['F', 'FF'] : k === 'quiet' ? ['F', 'FT', 'FF', 'NF', 'FN', 'NFT', 'FFT', 'FNT'] : ['F', 'FT', 'LF', 'LFT', 'NF', 'FTT', 'FN', 'LFN'], k)) {
      const said: number[] = [];
      const parts: string[] = [];
      for (const [i, s] of [...shape].entries()) {
        // it is read over a living picture, so it stays short: once the point is made, stop
        if (shape.indexOf('F') < i && parts.join(' ').length > 72) return this.finish(`${k}:${shape}`, said, parts);
        const line = s === 'F' ? this.pick(`m/${k}`, MOMENT[k], tags, fill, said, 20) : s === 'T' ? this.pick(`mt/${k}`, MOMENT_TURN[k] ?? [], tags, fill, said, 20)
          : s === 'L' ? this.pick('l', LEADS.filter((q) => q.startsWith(`#${m.place.band}|`)), tags, fill, said, 25) : this.pick('n', SENSES.filter((q) => q.startsWith(`#${m.place.band}|`)), tags, fill, said, 25);
        if (!line) break;
        parts.push(line);
      }
      if (parts.length === shape.length) return this.finish(`${k}:${shape}`, said, parts);
    }
    return '';
  }

  /** Have we stood here before? Then arriving is a return. */
  private visit(m: Moment, tags: Set<string>, fill: Fill): { key: string; gap: number } | undefined {
    if (m.kind !== 'first' && m.kind !== 'empty' || m.place.cell < 0 || m.tick === undefined) return undefined;
    const P = (this.mem.past ??= newPast()), id = String(m.place.cell), was = P.seen[id];
    P.seen[id] = { t: m.tick, n: m.total, s: m.strain?.name ?? '' };
    const all = Object.entries(P.seen);
    if (all.length > 60) delete P.seen[all.sort((a, b) => a[1].t - b[1].t)[0]![0]];
    if (!was || m.tick - was.t < 600) return undefined;
    const gap = m.tick - was.t;
    fill.was = crowd(was.n);
    if (was.s && m.strain) { fill.x = was.s; tags.add(was.s === m.strain.name ? 'samemain' : 'othermain'); }
    if (gap > 525600) tags.add('long');
    if (m.kind === 'empty') return was.n > 0 ? { key: 'left', gap } : undefined;
    return was.n > 0 ? (fill.was === fill.here && !tags.has('long') ? undefined : { key: 'back', gap }) : { key: 'filled', gap };
  }

  /** "מה קרה בינתיים": a short chapter about everything between two moments. */
  era(e: EraFacts): { title: string; paras: string[] } {
    const said: number[] = [];
    e.events.forEach((q) => this.note(q));
    const top = pickEvents(e.events);
    const lead = [...top].sort((a, b) => b.weight - a.weight)[0];
    const fill: Fill = { span: years(e.years) };
    if (e.before) fill.was = this.pick('ew', ERA_WAS, new Set(), { s: e.before.name }, said) ?? '';
    const title = this.pick('et', ERA_TITLE[lead?.kind ?? 'quiet'] ?? ERA_TITLE.quiet!, new Set(), {}, said) ?? 'בינתיים';
    const paras: string[] = [this.pick('eo', ERA_OPEN, new Set(), fill, said) ?? `עברו ${fill.span}.`];
    if (!top.length) paras.push(this.pick('eq', ERA_QUIET, new Set(), {}, said) ?? 'הים המשיך.');
    let prev = e.from;
    top.forEach((ev, i) => {
      const { tags, fill: f } = this.facts(ev);
      const gap = (ev.tick - prev) / 525600, all = e.years;
      const where = i === 0 && (ev.tick - e.from) / 525600 < all * 0.15 ? 'early' : (e.to - ev.tick) / 525600 < all * 0.08 ? 'late' : gap < all * 0.03 && i ? 'soon' : 'mid';
      prev = ev.tick;
      const tied = i > 0 ? this.joined(LINK_PAST, ev, tags, f, said)?.line : undefined;
      const fact = tied ?? this.pick(ev.vacant ? 'p/vacant' : `p/${ev.kind}`, ev.vacant ? VACANT_PAST : PAST[ev.kind], tags, f, said);
      if (!fact) return;
      const link = tied ? null : this.pick(`el/${where}`, ERA_LINK[where], new Set(), { gap: years(Math.max(1000, gap)) }, said);
      const a = ev.strain ? fact.lastIndexOf(ev.strain.name) : -1, b = ev.other ? fact.lastIndexOf(ev.other.name) : -1;
      const why = a > b ? this.whyPool(ev) : null;
      const more = (why && this.pick(`w/${why.id}`, why.pool, tags, f, said)) ?? null;
      const turn = (!more || i % 2) ? this.pick('t', byKind(TURNS, ev.kind), tags, f, said) : null;
      paras.push([link ? (link.endsWith('.') || link.endsWith('ואז') ? link : `${link},`) : '', fact, more ?? '', turn ?? ''].filter(Boolean).join(' '));
    });
    const end: string[] = [];
    if (e.kept) { const line = this.pick(`ek${Number(e.kept.alive)}`, ERA_KEPT_LINE[e.kept.alive ? 0 : 1], new Set(), { s: e.kept.strain }, said); const k = line && this.pick('ek', ERA_KEPT, new Set(), { nick: nickname(e.kept.id), line }, said); if (k) end.push(k); }
    if (e.born > 1 && e.gone > 1) { const t = this.pick('ey', ERA_TALLY, new Set(), { gone: count(e.gone, N.strain), born: count(e.born, N.strain) }, said); if (t) end.push(t); }
    if (e.after) {
      const f: Fill = { s: e.after.name, share: shareOf(e.after.share), crowd: crowd(e.total), kinds: count(Math.max(2, e.kinds), N.strain), others: count(Math.max(1, e.kinds - 1), N.strain) };
      const c = e.before?.id === e.after.id ? this.pick('es', ERA_SAME, new Set(), f, said) : this.pick('ec', ERA_CLOSE, new Set(), f, said);
      if (c) end.push(c);
    }
    if (end.length) paras.push(end.join(' '));
    this.finish(`era:${top.map((t) => t.kind[0]).join('')}`, said, []);
    return { title, paras: paras.map(polish) };
  }
}
export interface EraFacts { from: number; to: number; years: number; events: Tale[]; before?: TaleStrain; after?: TaleStrain; total: number; kinds: number; born: number; gone: number; kept?: { id: number; strain: string; alive: boolean } }

/** Up to five events that carry the chapter: the heaviest, varied, in order of time. */
function pickEvents(all: Tale[]): Tale[] {
  const seen: Record<string, number> = {};
  const out: Tale[] = [];
  for (const e of [...all].sort((a, b) => b.weight - a.weight)) {
    if (out.length >= 5) break;
    const limit = e.kind === 'rule' ? 2 : 1;
    if ((seen[e.kind] ?? 0) >= limit) continue;
    if (e.strain && out.some((o) => o.strain?.id === e.strain!.id && ['rise', 'rule', 'firstGene'].includes(o.kind) && ['rise', 'rule', 'firstGene'].includes(e.kind))) continue;
    seen[e.kind] = (seen[e.kind] ?? 0) + 1;
    out.push(e);
  }
  return out.sort((a, b) => a.tick - b.tick);
}

/** J is one sentence that holds an old event and a new one. */
const JOINED = ['J', 'JT', 'LJ', 'JN', 'JW', 'QJ', 'JS', 'LJT', 'JWT', 'JA', 'NJ', 'QJT', 'LJN', 'JNT', 'LJW'];
const SHAPES = ['F', 'FT', 'LF', 'LFW', 'FW', 'FWT', 'FS', 'FST', 'LFS', 'LFT', 'QF', 'QFT', 'QFW', 'FNT', 'FN', 'NF', 'FA', 'LFA', 'FAT', 'LFN', 'SF', 'QFS', 'SFT', 'QFN', 'LFWT', 'SFW', 'FWA'];
const ORDINAL_F = ['', 'ראשונה', 'שנייה', 'שלישית', 'רביעית', 'חמישית', 'שישית', 'שביעית', 'שמינית', 'תשיעית', 'עשירית'];
/** The same reasons, said about one newborn. */
const WHY_ONE: Record<string, [string, string]> = {
  size: ['הוא קטן יותר.', 'הוא גדול יותר.'], shape: ['הוא עגול יותר.', 'הוא ארוך יותר.'], wall: ['הקרום שלו דק.', 'הקרום שלו עבה.'], heat: ['נוח לו במים קרירים יותר.', 'נוח לו במים חמים יותר.'], range: ['הוא בררן יותר לגבי חום.', 'חום וקור מפריעים לו פחות.'],
  gas: ['הוא מפיק פחות מהגז.', 'הוא מפיק יותר מהגז.'], soup: ['הוא אוכל פחות ממה שמומס במים.', 'הוא אוכל יותר ממה שמומס במים.'], scav: ['שיירים כמעט לא מזינים אותו.', 'הוא יודע לאכול שיירים.'], tails: ['חסר לו זנב.', 'יש לו זנב נוסף.'], reach: ['הזנב שלו קצר.', 'הזנב שלו ארוך.'],
  hairs: ['יש לו פחות שערות לאחוז בהן.', 'יש לו יותר שערות לאחוז בהן.'], slime: ['הריר שעליו דק.', 'עוטף אותו יותר ריר.'], store: ['הוא לא שומר כמעט כלום למחר.', 'הוא שומר בתוכו אוכל למחר.'], haste: ['הוא איטי יותר.', 'הוא אוכל מהר יותר.'], copy: ['הוא יעתיק את עצמו ברשלנות.', 'הוא יעתיק את עצמו בדיוק רב.'],
  repair: ['הוא כמעט לא מתקן נזקי אור.', 'הוא מתקן בעצמו נזקי אור.'], spore: ['זרע השינה שלו חלש.', 'הוא יודע להיסגר לזרע שינה.'], depth: ['נוח לו במים רדודים יותר.', 'נוח לו בעומק רב יותר.'],
};
function polish(s: string): string {
  return s.replace(/\s+/g, ' ').replace(/ ([,.:?!])/g, '$1').replace(/\.\./g, '.').trim();
}
/** Every stored line, for counting and for checking the typeface. */
export function allStoryLines(): string[] {
  return [...allLinkLines(), ...Object.values(FACT).flat(), ...Object.values(FACT_MORE).flat(), ...Object.values(FACT_VOICES).flat(), ...Object.values(PAST).flat(), ...LEADS, ...SENSES, ...SCALES, ...TURNS, ...QUESTIONS, ...ASIDE, ...Object.values(WHY).flat(2), ...Object.values(WHY_ONE).flat(), ...Object.values(MOMENT).flat(), ...Object.values(MOMENT_TURN).flat(), ...Object.values(ENDINGS).flat(),
    ...Object.values(ERA_TITLE).flat(), ...ERA_OPEN, ...ERA_WAS, ...Object.values(ERA_LINK).flat(), ...ERA_CLOSE, ...ERA_SAME, ...ERA_TALLY, ...ERA_QUIET, ...ERA_KEPT, ...ERA_KEPT_LINE.flat()];
}
