import { hash2 } from '../sim/rng';
import { cellBox, drawCell, type CellAnim } from '../art/cell';
import { Bitmap, clamp } from '../art/bitmap';
import { boxOf, drawCreature, lookOf, type Act } from '../art/life/creature';
import { R } from '../art/palette';
import { cellLook } from '../life/micro';
import { lifeTicks, type Agent, type Stage } from '../life/stage';
import type { Ledger, Page } from '../sim/biota';
import type { Kin } from '../sim/report';
import { CARD_MAP, type Ages, type KinCard, type Roster, type TreeNode } from '../sim/sim.worker';
import { T, planOf, type Genome, type Trait } from '../sim/traits';
import { N, count, share, span } from '../text/grammar';
import { yearsAgo } from '../text/hebrew';
import { FIRST_TITLE } from '../text/saga/firsts';
import { PLAN_WORD } from '../text/saga/names';
import { GROUPS, TRAIT, changeText, maxOf, notable } from '../text/saga/traits';
import { becauseText, lifeStory, memories, musing, temperText, type Sky } from '../text/saga/mind';
import { moodText, whyText } from '../text/saga/why';
import { button, el, heading, text, toCanvas } from '../ui/kit';
import type { Entry } from './save';

/** Cards about living things: one creature, its species, everyone alive, the tree and the story of the planet. */
export const TICKS_YEAR = 525600;
type Face = Pick<Kin, 'genome' | 'id' | 'root'> & { self?: number };
const v = (g: Genome, k: Trait): number => g[T[k]]!;
const dry = (g: Genome): boolean => { const p = planOf(g); return p === 'moss' || p === 'fern' || p === 'tree' || p === 'beast' || p === 'folk' || p === 'flyer' || v(g, 'lungs') > 0; };

/** What stands behind a face: light water with a ray in it, or sky and ground. */
function back(size: number, id: number, land: boolean): Bitmap {
  const b = new Bitmap(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (land) { const hill = size * (0.7 + 0.05 * Math.sin(x * 0.11 + id) + 0.03 * Math.sin(x * 0.31)); if (y > hill) b.set(x, y, R.ochre, 2.6 - ((y - hill) / size) * 3); else b.set(x, y, R.haze, 2.4 + (y / size) * 3.2); continue; }
    const ray = Math.abs(((x + y * 0.5 + (id % 7) * 5) % (size * 0.9)) - size * 0.45) < size * 0.1 ? 0.7 * (1 - y / size) : 0;
    b.set(x, y, R.abyss, 2.9 - (y / size) * 2 + ray);
  }
  if (!land) for (let i = 0; i < size / 6; i++) { const n = (id * 7 + i * 131) * 2654435761 >>> 0; b.set(n % size, (n >>> 12) % size, i % 3 ? R.lagoon : R.ember, 4); }
  return b;
}
const CELL_ANIM: Record<Act, CellAnim> = { idle: 'idle', move: 'move', eat: 'eat', sleep: 'sleep', fight: 'fight', fear: 'fear', die: 'die', birth: 'divide', court: 'idle' };
/** A framed face, drawn from the genes. Large ones move, because they are alive. */
/** Where to put the picture so that the head fills the window: the front of a swimmer, the top of one who stands. */
function headAt(b: Bitmap, inner: number, upright: boolean): [number, number] {
  let x0 = b.w, x1 = 0, y0 = b.h, y1 = 0;
  const on = (x: number, y: number): boolean => b.ramp[y * b.w + x]! > 0, all: [number, number][] = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (on(x, y)) { all.push([x, y]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const part = all.filter(([x, y]) => (upright ? y < y0 + (y1 - y0) * 0.34 : x < x0 + (x1 - x0) * 0.3)), mean = (i: 0 | 1): number => part.reduce((s, q) => s + q[i], 0) / Math.max(1, part.length);
  return upright ? [Math.round(inner / 2 - mean(0)), Math.round(inner * 0.12 - y0)] : [Math.round(inner * 0.14 - x0), Math.round(inner / 2 - mean(1))];
}
export function portrait(k: Face, size: number, act: Act = 'idle', dead = false): HTMLElement {
  const win = el('div', `portrait${dead ? ' gone' : ''}`), inner = size - 10, cell = planOf(k.genome) === 'cell';
  win.style.width = win.style.height = `${size}px`;
  const bg = toCanvas(back(inner, k.id, dry(k.genome)));
  bg.style.position = 'absolute';
  bg.style.left = bg.style.top = '0';
  win.append(bg);
  const radius = Math.max(8, Math.round(inner * 0.3)), L = Math.round(inner * (planOf(k.genome) === 'tree' ? 0.86 : 0.8)), box = cell ? cellBox(radius) : boxOf(L), off = Math.round((inner - box) / 2);
  const look = cell ? undefined : lookOf(k.genome, k.id, k.root, k.self), cg = cell ? cellLook(k.genome, k.id) : undefined;
  // somebody with a name is drawn twice as close, with the head in the middle
  const near = !!k.self && !cell, N = near ? Math.round(L * 1.9) : L; let at: [number, number] | undefined = near ? undefined : [off, off];
  const draw = (f: number): HTMLCanvasElement => {
    const b = cg ? drawCell(cg, CELL_ANIM[act], f, -0.5, radius) : drawCreature(look!, act, f / 8, -1, 0, N), c = toCanvas(b);
    at ??= headAt(b, inner, planOf(k.genome) === 'folk');
    c.style.position = 'absolute'; c.style.left = `${at[0]}px`; c.style.top = `${at[1]}px`;
    return c;
  };
  let face = draw(1);
  win.append(face);
  if (!dead && size >= 60) {
    const frames: HTMLCanvasElement[] = [];
    let f = 1;
    const timer = setInterval(() => {
      if (!win.isConnected) { if (f > 3) clearInterval(timer); f++; return; }
      f = (f + 1) % 8;
      const next = (frames[f] ??= draw(f));
      face.replaceWith(next);
      face = next;
    }, act === 'sleep' ? 380 : 190);
  }
  return win;
}
/** A meter with clear steps. */
export function meter(value: number, ramp: 'mint' | 'ember' | 'coral', w = 84): HTMLCanvasElement {
  const b = new Bitmap(w, 9), r = R[ramp], fill = Math.round((w - 4) * clamp(value, 0, 1));
  for (let y = 0; y < 9; y++) for (let x = 0; x < w; x++) {
    const edge = x === 0 || y === 0 || x === w - 1 || y === 8;
    if (edge) { if ((x === 0 || x === w - 1) && (y === 0 || y === 8)) continue; b.set(x, y, R.ochre, y === 0 || x === w - 1 ? 3 : 2); continue; }
    const at = w - 1 - x; // fills from the right, like the text
    if (at - 1 <= fill && at > 1 && y > 1 && y < 7) b.set(x, y, r, y === 2 ? 7 : y === 6 ? 3 : (at % 8 === 0 ? 4 : 5));
    else b.set(x, y, R.basalt, y === 1 ? 0 : 1);
  }
  return toCanvas(b);
}
const pips = (level: number, max: number, was?: number): HTMLCanvasElement => {
  const b = new Bitmap(max * 7 + 1, 7);
  for (let i = 0; i < max; i++) for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
    const X = max * 7 - 7 - i * 7 + x + 1, on = i < level, fresh = was !== undefined && ((i < level && i >= was) || (i >= level && i < was));
    if ((x === 0 || x === 5) && (y === 0 || y === 5)) continue;
    b.set(X, y, fresh ? (on ? R.mint : R.coral) : on ? R.ember : R.basalt, on ? (x + y < 4 ? 7 : x + y > 7 ? 4 : 5) : fresh ? 3 : 2);
  }
  return toCanvas(b);
};
/** The genes this body really has, as steps; what changed from the parent species is green or red. */
export function genomeTable(genome: Genome, before: Genome | undefined, width: number): HTMLElement {
  const box = el('div', 'genes');
  for (const [title, genes] of GROUPS) {
    const rows = genes.filter((g) => v(genome, g) || (before && v(before, g)));
    if (!rows.length) continue;
    box.append(text(title, 'warm'));
    for (const g of rows) { const now = v(genome, g), was = before && v(before, g); box.append(el('div', 'row apart gene', el('div', '', text(TRAIT[g][0], 'body'), text(TRAIT[g][1], 'soft', width - maxOf(g) * 7 - 12)), pips(now, maxOf(g), was !== now ? was : undefined))); }
  }
  box.style.width = `${width}px`;
  return box;
}
const SIZES = ['אלפית המילימטר', 'שלוש אלפיות המילימטר', 'מאית המילימטר', 'פחות מעשירית המילימטר', 'חצי מילימטר', 'שלושה מילימטרים', 'סנטימטר וחצי', 'שישה סנטימטרים', 'עשרים וחמישה סנטימטרים', 'מטר', 'חמישה מטרים', 'עשרים מטרים'];
/** Wings and thin legs carry less, so the same step on the ladder of sizes is shorter there. */
const SIZES_OF: Partial<Record<string, string[]>> = {
  // a cluster is as long as the cells in it, side by side
  ball: ['מאית המילימטר', 'שלוש מאיות המילימטר', 'עשירית המילימטר', 'שליש מילימטר', 'שני מילימטרים', 'סנטימטר'],
  bug: ['שלושה מילימטרים', 'סנטימטר', 'שלושה סנטימטרים', 'שישה סנטימטרים', 'עשרה סנטימטרים', 'עשרים סנטימטרים', 'ארבעים סנטימטרים', 'מטר'],
  flyer: ['סנטימטר', 'שלושה סנטימטרים', 'שבעה סנטימטרים', 'חמישה עשר סנטימטרים', 'שלושים סנטימטרים', 'חצי מטר', 'מטר', 'שני מטרים'],
  beast: ['סנטימטר', 'ארבעה סנטימטרים', 'שמונה סנטימטרים', 'עשרים סנטימטרים', 'ארבעים סנטימטרים', 'מטר', 'שלושה מטרים', 'שישה מטרים'],
  folk: ['סנטימטר', 'ארבעה סנטימטרים', 'עשרה סנטימטרים', 'שלושים סנטימטרים', 'שבעים סנטימטרים', 'מטר', 'מטר וחצי', 'שני מטרים'],
};
export const sizeText = (g: Genome): string => { const n = g[T.size]!; const p = planOf(g); return (p === 'ball' ? SIZES_OF.ball![n] : n >= 4 ? SIZES_OF[p]?.[n - 4] : undefined) ?? SIZES[n]!; };
export function dietText(g: Genome): string {
  const plant = v(g, 'root') > 0 && v(g, 'light') > 0;
  const ways: [number, string][] = [[v(g, 'light'), 'אור'], [plant ? 0 : v(g, 'hunt'), 'בשר של אחרים'], [plant ? 0 : v(g, 'graze'), 'צמחים ומרבדים'], [v(g, 'filter'), 'פירורים שהזרם מביא'], [v(g, 'gas'), 'גז שיוצא מהסלע'], [v(g, 'soup'), 'חומרים שמומסים במים'], [v(g, 'scav'), plant ? 'מה שנרקב באדמה' : 'שיירים של מתים']];
  const top = Math.max(...ways.map((q) => q[0])), list = ways.filter((q) => q[0] > 0 && q[0] >= top - 1).sort((a, b) => b[0] - a[0]).slice(0, 3).map((q) => q[1]);
  return list.length ? `אוכל ${list.length === 1 ? list[0] : `${list.slice(0, -1).join(', ')} ו${list.at(-1)}`}.` : 'אוכל מה שיש.';
}
export const kindText = (k: Kin): string => PLAN_WORD[k.plan][0];
const since = (tick: number, start: number): string => yearsAgo(Math.max(0, Math.round(start - tick / TICKS_YEAR)));
const kinRow = (k: Kin, note: string, width: number, open: (id: number) => void, tone: 'body' | 'title' = 'body'): HTMLElement => {
  const row = el('div', 'kin', portrait(k, 42, 'idle', k.died >= 0), el('div', '', text(k.many, tone, width - 54), text(note, 'soft', width - 54)));
  row.addEventListener('click', () => open(k.id));
  return row;
};
/** What helps it and what hurts it, where most of it lives, from the same arithmetic that decides who survives. */
function fateLines(L: Ledger): { text: string; good: boolean }[] {
  const good: [number, string][] = [[L.light, 'אור'], [L.prey, 'טרף ורעייה'], [L.gas, 'גז'], [L.soup, 'מזון מומס'], [L.dead, 'שיירים']];
  const bad: [number, string][] = [[L.hunted, 'טורפים'], [L.cold, 'קור'], [L.uv, 'קרינת השמש'], [L.dry, 'יובש'], [L.air, 'מחסור באוויר'], [L.crowd, 'צפיפות'], [L.wash, 'הזרם'], [L.lean, 'עונות רזות'], [L.cost, 'מחיר הגוף']];
  const sum = good.reduce((a, q) => a + q[0], 0) || 1;
  return [...good.sort((a, b) => b[0] - a[0]).slice(0, 2).filter((q) => q[0] > sum * 0.08).map((q) => ({ text: `${q[1]}: ${Math.round((q[0] / sum) * 100)}% מהאוכל`, good: true })), ...bad.sort((a, b) => b[0] - a[0]).slice(0, 3).filter((q) => q[0] > 0.01).map((q) => ({ text: q[1], good: false }))];
}
function spreadMap(card: KinCard, at?: { lat: number; lon: number }): HTMLElement {
  const [mw, mh] = CARD_MAP, w = mw * 2, h = mh * 2, b = new Bitmap(w, h);
  const is = (x: number, y: number): number => card.map[clamp(Math.floor(y / 2), 0, mh - 1) * mw + clamp(Math.floor(x / 2), 0, mw - 1)]!;
  const edgeOf = (x: number, y: number): number => ((x - w / 2 + 0.5) / (w / 2)) ** 2 + ((y - h / 2 + 0.5) / (h / 2)) ** 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const q = edgeOf(x, y);
    if (q > 1) continue;
    if (q > 0.945) { b.set(x, y, R.ochre, y < h / 2 ? 4 : 2); continue; }
    const m = is(x, y), rim = q > 0.86 ? -0.7 : 0;
    if (m === 1) b.set(x, y, R.basalt, is(x, y - 1) === 2 || is(x - 1, y) === 2 ? 5 : is(x, y + 1) === 2 ? 2 : 3.2 + rim + (((x * 73856093) ^ (y * 19349663)) % 9 === 0 ? 0.9 : 0));
    else if (m === 2) b.set(x, y, R.abyss, 2.1 + rim + (is(x, y - 2) === 1 || is(x + 2, y) === 1 || is(x - 2, y) === 1 || is(x, y + 2) === 1 ? 1 : 0) + ((x - w / 2) % 24 === 0 || (y - h / 2) % 16 === 0 ? 0.35 : 0));
    else b.set(x, y, m === 5 ? R.ember : R.mint, m === 3 ? 2.5 : m === 4 ? 4.3 : (x + y) % 3 ? 5 : 7);
  }
  if (at) { // a small pin where most of them live
    const X = Math.round((at.lon / (Math.PI * 2) + 0.5) * w), Y = Math.round((0.5 - at.lat / Math.PI) * h);
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
      const d = Math.hypot(x, y);
      if (d > 3.4 && d < 4.5) b.set(X + x, Y + y, R.ember, x + y < 0 ? 7 : 5); else if ((d > 4.5 && d < 5.5) || (d > 2.4 && d <= 3.4)) b.set(X + x, Y + y, R.basalt, 0);
    }
  }
  return el('div', 'mapbox', toCanvas(b));
}
/** Whom it comes from, oldest first. Only the great turns when the line is long. */
export function family(card: KinCard, width: number, open: (id: number) => void, start: number): HTMLElement {
  const line = [...card.line].reverse(), box = el('div', 'family');
  let rows = line;
  if (line.length > 9) { // the ends, and every place where the body became another body
    const turns = line.filter((k, i) => i > 0 && i < line.length - 3 && k.plan !== line[i - 1]!.plan);
    rows = [line[0]!, ...turns.slice(-6), ...line.slice(-3)];
  }
  let last = -1;
  for (const k of rows) {
    const i = line.indexOf(k), c = notable(k.changes).slice(0, 3);
    if (last >= 0 && i - last > 1) box.append(text(`· · · ${i - last === 2 ? 'ועוד מין אחד' : `ועוד ${i - last - 1} מינים`} · · ·`, 'soft', width, true));
    box.append(kinRow(k, `${since(k.born, start)} · ${!i ? 'התחלת החיים' : c.map(changeText).join(', ')}`, width, open, i === line.length - 1 ? 'title' : 'body'));
    last = i;
  }
  return box;
}
/** The card of a species. */
export function kinBody(card: KinCard, width: number, start: number, open: (id: number) => void, acts: { visit?: () => void; folk?: () => void; track?: { on: boolean; act: () => void } }): Node[] {
  const { kin } = card, dead = kin.died >= 0;
  const kids: Node[] = [
    el('div', 'row apart top', el('div', '', text(`${kindText(kin)}, באורך ${sizeText(kin.genome)}.`, 'body', width - 104), text(dietText(kin.genome), 'body', width - 104), text(dead ? `נכחדו ${since(kin.died, start)}.` : `${Math.max(0.1, kin.share * 100).toFixed(kin.share > 0.1 ? 0 : 1)}% מכל החיים`, dead ? 'bad' : 'good', width - 104), text(`הופיעו ${since(kin.born, start)}`, 'soft', width - 104)), portrait(kin, 98)),
  ];
  if (card.first.length) kids.push(...card.first.slice(0, 3).map((f) => el('div', 'fact', text(`★ ${FIRST_TITLE[f] ?? ''}`, 'warm', width))));
  if (kin.changes.length) kids.push(text(`מה הבדיל אותם: ${notable(kin.changes).slice(0, 4).map(changeText).join(', ')}.`, 'body', width));
  const row: HTMLElement[] = [];
  if (acts.visit) row.push(button({ icon: 'dive', label: 'לבקר אותם', hot: true, onTap: acts.visit }));
  if (acts.folk) row.push(button({ icon: 'news', label: 'הכפר שלהם', hot: true, onTap: acts.folk }));
  if (acts.track) row.push(button({ icon: 'star', label: acts.track.on ? 'להפסיק לעקוב' : 'לעקוב אחרי המשפחה', onTap: acts.track.act }));
  if (row.length) kids.push(el('div', 'row', ...row));
  if (!dead) {
    kids.push(heading('map', 'איפה הם חיים'), spreadMap(card, card.home));
    if (card.ledger) { const f = fateLines(card.ledger); kids.push(heading('star', 'ממה הם חיים, ומה הורג אותם', width - 22), ...f.filter((q) => q.good).map((q) => text(`+ ${q.text}`, 'good', width)), ...(f.some((q) => !q.good) ? [text(`− ${f.filter((q) => !q.good).map((q) => q.text).join(', ')}`, 'bad', width)] : [])); }
    for (const [t, l] of [['מי צד אותם', card.hunters], ['את מי הם אוכלים', card.prey]] as [string, Kin[]][]) if (l.length) kids.push(text(t, 'warm'), ...l.map((k) => kinRow(k, kindText(k), width, open)));
  }
  kids.push(el('div', 'rule'), heading('tree', card.line.length === 1 ? 'הם הראשונים' : `${count(card.line.length - 1, N.gen2)} מהתא הראשון`, width - 22), family(card, width, open, start));
  if (card.heirs.length) kids.push(text('יצאו מהם', 'warm'), ...card.heirs.map((h) => kinRow(h, notable(h.changes).slice(0, 3).map(changeText).join(', '), width, open)));
  kids.push(el('div', 'rule'), heading('genes', 'הגנים'), ...(card.line.length > 1 ? [text('בירוק מה שגדל ובאדום מה שקטן, לעומת המין שממנו יצאו.', 'soft', width)] : []), genomeTable(kin.genome, card.line[1]?.genome, width));
  return kids;
}
/** Everyone alive: the newest, the strangest, the most advanced, and then the largest. */
export function rosterBody(r: Roster, width: number, open: (id: number) => void, all = false, more?: () => void): Node[] {
  const pct = (k: Kin): string => `${kindText(k)} · ${k.share > 0.0995 ? Math.round(k.share * 100) : Math.max(0.1, k.share * 100).toFixed(1)}%`;
  const kids: Node[] = [text(`${r.kinds === 1 ? 'מין אחד חי' : `${r.kinds} מינים חיים`} עכשיו בעולם.`, 'body', width)];
  const star = (t: string, k?: Kin): void => { if (k) kids.push(el('div', 'item', text(t, 'title', width - 14), kinRow(k, pct(k), width - 14, open))); };
  star('החדש ביותר', r.newest); star('המוזר ביותר', r.oddest); star('המפותח ביותר', r.top);
  kids.push(el('div', 'rule'), heading('cell', 'הנפוצים ביותר'), ...r.list.slice(0, all ? 40 : 10).map((k) => kinRow(k, pct(k), width, open)));
  if (!all && r.list.length > 10 && more) kids.push(button({ label: 'עוד מינים', onTap: more }));
  return kids;
}
const thoughtLine = (t: string, width: number): HTMLElement => el('div', 'thought', text(t || '...', 'warm', width - 12));
/** Inside the head: who it is, what it remembers, and the life behind it. Called again and again while the card is open. */
export function mindLines(a: Agent, stage: Stage, width: number): Node[] {
  if (!a.mind) return a.k.body.fixed ? [] : [text('אין לו עצבים, ולכן אין לו מה לזכור. הוא מגיב, וזה הכול.', 'soft', width)];
  const who = temperText(a), mem = memories(a, stage.time), kids: Node[] = [];
  if (who) kids.push(heading('cell', 'מי הוא', width - 22), text(`${who}.`, 'body', width));
  kids.push(heading('star', 'מה הוא זוכר', width - 22));
  if (!mem.length) kids.push(text(a.mind.level === 1 ? 'יש לו עצבים ואין לו מוח: מה שעבר, כמעט עבר.' : 'עוד אין לו מה לזכור.', 'soft', width));
  for (const m of mem) { const bar = el('div', `clear${m.good ? ' good' : ''}`, el('div')); (bar.firstChild as HTMLElement).style.height = `${Math.round(m.clear * 100)}%`; kids.push(el('div', 'memory', bar, text(m.text, m.clear < 0.3 ? 'soft' : 'body', width - 14))); }
  kids.push(heading('news', 'חייו עד עכשיו', width - 22), text(lifeStory(a), 'body', width));
  return kids;
}
/** Its own people on this stage: parent, mate, children, friends. */
export function kinOf(a: Agent, stage: Stage): { a: Agent; tie: string }[] {
  const out: { a: Agent; tie: string }[] = [], put = (id: number, tie: string): void => { const o = id ? stage.find(id) : undefined; if (o && !o.dead && !o.gone && o !== a && !out.some((q) => q.a === o)) out.push({ a: o, tie }); };
  put(a.mother, 'ההורה');
  for (const m of a.mind?.mem ?? []) if (m.what === 'mate') put(m.other, a.sex ? 'בן הזוג' : 'בת הזוג');
  for (const o of stage.agents) if (o.mother === a.id) put(o.id, o.size < 0.8 ? 'צאצא קטן' : 'צאצא');
  for (const m of a.mind?.mem ?? []) if (m.what === 'pal' && m.times > 1) put(m.other, 'חבר'); else if (m.what === 'beaten') put(m.other, 'יריב');
  return out.slice(0, 4);
}
/** Live part of a creature's card; called again and again while it is open. */
export function agentLines(a: Agent, stage: Stage, tick: number, width: number, sky: Sky): Node[] {
  const cause = becauseText(a, stage), mood = moodText(a), ticks = Math.max(a.born ? tick - a.born : 0, Math.round((a.age / a.span) * lifeTicks(a.k)));
  return [
    text(whyText(a, stage), a.why === 'flee' || a.why === 'chase' || a.dead ? 'warm' : 'title', width),
    ...(cause ? [text(cause, 'body', width)] : []),
    ...(a.mind && !a.dead ? [thoughtLine(musing(a, stage, sky), width)] : []),
    text(mood.text, mood.tone, width), meter(a.dead ? 0 : a.energy, a.energy < 0.3 ? 'coral' : a.energy > 0.7 ? 'mint' : 'ember'),
    text(`${a.size < 0.85 ? 'צעיר' : a.age > a.span * 0.8 ? 'זקן' : 'בוגר'}, בן ${span(ticks)}`, 'body', width),
    text(a.kids ? `צאצאים: ${a.kids}` : 'עוד אין לו צאצאים', 'soft', width),
  ];
}
export function chronicleBody(list: Entry[], width: number, start: number, open: (e: Entry) => void): Node[] {
  if (!list.length) return [text('עוד לא קרה דבר ששווה לכתוב. העולם צעיר.', 'body', width)];
  let last = '';
  return [...list].reverse().slice(0, 60).flatMap((e) => {
    const when = since(e.tick, start), kids: Node[] = when === last ? [] : [text(when, 'soft')];
    last = when;
    const row = el('div', `tale${e.kind === 'era' ? ' chapter' : ''}`, e.title ? text(e.title, 'title', width - 8) : null, text(e.kind === 'era' ? e.text.split('\n')[0]! : e.text, 'body', width - 8));
    row.addEventListener('click', () => open(e));
    return [...kids, row];
  });
}

// ---- the tree of life
const PLAN_RAMP: Record<string, keyof typeof R> = { cell: 'lagoon', film: 'mint', ball: 'mint', sponge: 'haze', polyp: 'coral', jelly: 'violet', weed: 'leaf', worm: 'ochre', snail: 'haze', squid: 'violet', bug: 'ember', fish: 'ice', moss: 'leaf', fern: 'leaf', tree: 'leaf', beast: 'ember', flyer: 'ice', folk: 'coral' };
/** Time runs upwards: the first cell is the root, those alive today are the crown. Thickness follows success. */
export function treeBody(list: TreeNode[], ages: Ages, width: number, open: (id: number) => void): Node[] {
  const kids = new Map<number, TreeNode[]>(), byId = new Map(list.map((n) => [n.id, n])), now = ages.tick || 1;
  const end = (n: TreeNode): number => (n.died < 0 ? now : n.died);
  for (const n of list) { const p = byId.has(n.parent) ? n.parent : 0; if (!kids.has(p)) kids.set(p, []); kids.get(p)!.push(n); }
  // a branch is as thick as everything that ever grew out of it
  const load = new Map<number, number>(), weigh = (n: TreeNode): number => { const q = 1 + (kids.get(n.id) ?? []).reduce((a, c) => a + weigh(c), 0); load.set(n.id, q); return q; };
  (kids.get(0) ?? []).forEach(weigh);
  const W = width, FACE = 30, crown = FACE * 2 + 14, H = crown + 330, ground = H - 16;
  const Y = (t: number): number => ground - Math.pow(t / now, 0.9) * (ground - crown);
  // heavy children stay near the middle of their parent, light ones go to its sides
  const order: TreeNode[] = [], walk = (n: TreeNode): void => {
    const c = [...(kids.get(n.id) ?? [])].sort((a, b) => load.get(b.id)! - load.get(a.id)!), left: TreeNode[] = [], right: TreeNode[] = [];
    let a = 0, b = 0; for (const q of c) if (a <= b) { left.unshift(q); a += load.get(q.id)!; } else { right.push(q); b += load.get(q.id)!; }
    left.forEach(walk); order.push(n); right.forEach(walk);
  };
  (kids.get(0) ?? []).forEach(walk);
  // every branch keeps its own place in the crown; where it starts, it is still inside its parent
  const spot = new Map<number, number>(), tips = order.filter((n) => n.died < 0 || !(kids.get(n.id) ?? []).length);
  tips.forEach((n, i) => spot.set(n.id, 10 + (i / Math.max(1, tips.length - 1)) * (W - 20)));
  const settle = (n: TreeNode): number => { const c = kids.get(n.id) ?? [], own = spot.get(n.id), m = c.map((q) => settle(q)); let x = own ?? 0; if (own === undefined) { let a = 0, b = 0; c.forEach((q, i) => { const g = load.get(q.id)!; a += m[i]! * g; b += g; }); x = a / (b || 1); } spot.set(n.id, x); return x; };
  (kids.get(0) ?? []).forEach(settle);
  const path = new Map<number, { x0: number; y0: number; x1: number; y1: number; rise: number }>(), at = (id: number, y: number): number => { const q = path.get(id)!, u = Math.max(0, Math.min(1, (q.y0 - y) / q.rise)), e = Math.pow(u, 0.8) * 0.55 + u * u * (3 - 2 * u) * 0.45; return q.x0 + (q.x1 - q.x0) * e; };
  const place = (n: TreeNode): void => { const up = byId.get(n.parent), y0 = Y(n.born), y1 = Math.min(y0 - 4, Y(end(n)) + (n.died < 0 ? 4 + hash2(n.id, 2, 3) * 26 : 0)), x0 = up ? at(up.id, y0) : W / 2, x1 = spot.get(n.id)!; path.set(n.id, { x0, y0, x1, y1, rise: Math.max(20, (y0 - y1) * (0.72 + hash2(n.id, 1, 3) * 0.28)) }); (kids.get(n.id) ?? []).forEach(place); };
  (kids.get(0) ?? []).forEach(place);
  const b = new Bitmap(W, H), put = (x: number, y: number, r: number, k: number): void => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H) b.set(x, y, r, k); };
  for (let g = 0.5e9 * TICKS_YEAR; g < now; g += 0.5e9 * TICKS_YEAR) for (let x = 2; x < W; x += 4) put(x, Y(g), R.basalt, 2.4);
  for (let x = 0; x < W; x++) for (let y = Math.round(ground - 1 + Math.sin(x * 0.13) * 1.2 + Math.sin(x * 0.041) * 2); y < H; y++) put(x, y, y < ground + 3 ? R.leaf : R.haze, y < ground + 3 ? 4 : 1.6 + ((x * 7 + y * 3) % 5 === 0 ? 0.9 : 0));
  const wide = (n: TreeNode): number => Math.min(7, 0.7 + Math.sqrt(load.get(n.id)!) * 0.62);
  for (const n of [...order].sort((a, c) => (a.died < 0 ? 1 : 0) - (c.died < 0 ? 1 : 0) || load.get(a.id)! - load.get(c.id)!)) {
    const q = path.get(n.id)!, r = R[PLAN_RAMP[n.kin.plan] ?? 'mint'], dead = n.died >= 0, w0 = wide(n), lit = dead ? 2.2 : 4.3;
    for (let y = q.y0; y >= q.y1; y -= 0.5) { const u = (q.y0 - y) / Math.max(1, q.y0 - q.y1), w = Math.max(0.6, w0 * (1 - u * 0.72)), x = at(n.id, y); for (let k = -w / 2; k <= w / 2; k += 0.5) put(x + k, y, w0 > 3 ? (Math.abs(Math.sin(y * 0.6 + k * 2)) > 0.86 ? R.haze : R.haze) : r, (w0 > 3 ? (dead ? 2.6 : 3.4) : lit) - (k / Math.max(1, w)) * 2.6 + (w0 > 3 && Math.round(y * 2 + k * 3) % 7 === 0 ? -0.8 : 0)); }
    const x = at(n.id, q.y1);
    if (dead) { put(x, q.y1 - 1, R.stone, 3.4); put(x - 1, q.y1, R.stone, 2.6); put(x + 1, q.y1, R.stone, 2.6); }
    else for (let k = 0; k < 5 + n.share * 30 && k < 13; k++) { const a = k * 2.4, d = 1 + Math.sqrt(k) * 1.15, lx = x + Math.cos(a) * d, ly = q.y1 - 1 + Math.sin(a) * d * 0.8; put(lx, ly, r, 5.4 - Math.sin(a) * 1.3); put(lx + 1, ly, r, 4.4 - Math.sin(a) * 1.3); }
  }
  // the faces of those who live today: one of every kind, then the most common
  const live = order.filter((n) => n.died < 0).sort((a, c) => c.kin.rank - a.kin.rank || c.share - a.share), picked: TreeNode[] = [], plans = new Set<string>(), per = Math.max(3, Math.floor(W / (FACE + 3))) * 2;
  for (const n of live) if (!plans.has(n.kin.plan) && picked.length < per) { plans.add(n.kin.plan); picked.push(n); }
  for (const n of [...live].sort((a, c) => c.share - a.share)) if (picked.length < per && !picked.includes(n)) picked.push(n);
  picked.sort((a, c) => spot.get(a.id)! - spot.get(c.id)!);
  const layer = el('div', 'treetop'), first = new Map(ages.firsts.map((f) => [f.kin?.id ?? -1, f.key])), tip = el('div', 'tip');
  const show = (n: TreeNode): void => tip.replaceChildren(kinRow(n.kin, `${kindText(n.kin)}${n.died >= 0 ? ' · נכחד' : ''}${first.has(n.id) ? ` · ${FIRST_TITLE[first.get(n.id)!]}` : ''}`, width, open));
  const half = Math.ceil(picked.length / 2);
  picked.forEach((n, i) => {
    const row = i % 2, col = Math.floor(i / 2), fx = Math.round(((col + (row ? 0.95 : 0.45)) / (half + 0.4)) * (W - FACE)), fy = row ? FACE + 5 : 0, q = path.get(n.id)!, face = portrait(n.kin, FACE);
    face.style.position = 'absolute'; face.style.left = `${Math.max(0, Math.min(W - FACE, fx))}px`; face.style.top = `${fy}px`; face.addEventListener('click', (e) => { e.stopPropagation(); show(n); });
    layer.append(face);
    const sx = fx + FACE / 2, sy = fy + FACE, ex = at(n.id, q.y1), ey = q.y1 - 4; for (let t = 0; t <= 1; t += 0.5 / Math.max(6, Math.hypot(ex - sx, ey - sy))) { const e = t * t * (3 - 2 * t); if (Math.round(t * 40) % 2) put(sx + (ex - sx) * e, sy + (ey - sy) * t, R.ochre, 3.6); }
  });
  const c = toCanvas(b), box = el('div', 'treebox', el('div', 'treein', c, layer));
  c.addEventListener('click', (e) => {
    const q = c.getBoundingClientRect(), x = ((e.clientX - q.left) / q.width) * W, y = ((e.clientY - q.top) / q.height) * H;
    let best: TreeNode | undefined, d = 1e9;
    for (const n of order) { const k = path.get(n.id)!, yy = Math.max(k.y1, Math.min(k.y0, y)), m = Math.abs(at(n.id, yy) - x) + Math.abs(yy - y); if (m < d) { d = m; best = n; } }
    if (best) show(best);
  });
  if (live[0]) show(live[0]);
  return [text('למטה התא הראשון, למעלה מי שחי היום. ענפים כהים נכחדו. נגיעה בענף או בפרצוף מראה מי זה.', 'soft', width), tip, box];
}
// ---- the time line
export function agesBody(a: Ages, width: number, start: number, open: (id: number) => void): Node[] {
  const W = width, H = 92, b = new Bitmap(W, H), P = a.pages, now = Math.max(1, a.tick), X = (t: number): number => Math.round(W - 3 - (t / now) * (W - 6));
  const most = Math.max(10, ...P.map((p) => p.kinds)), ox = Math.max(0.05, ...P.map((p) => p.oxygen));
  const at = (t: number): Page | undefined => { let q = P[0]; for (const p of P) { if (p.tick > t) break; q = p; } return q; };
  for (let x = 0; x < W; x++) {
    const p = at(((W - 3 - x) / (W - 6)) * now);
    if (!p) continue;
    const k = Math.round((p.kinds / most) * (H - 14)), o = Math.round((p.oxygen / ox) * (H - 14));
    for (let y = 0; y < H; y++) { const up = H - 1 - y; b.set(x, y, up < k ? R.leaf : R.basalt, up < k ? (up === k - 1 ? 6 : 2.2 + (up / Math.max(1, k)) * 2) : p.ice > 0.3 ? 2 : 0.6); if (up === o) b.set(x, y, R.ice, 6); if (up < 2) b.set(x, y, p.ice > 0.3 ? R.ice : R.ember, 3 + (p.temp > 20 ? 1 : 0)); }
  }
  for (const f of a.firsts) { const x = X(f.tick); for (let y = 0; y < 5; y++) b.set(Math.max(0, Math.min(W - 1, x)), y, R.ember, 7); }
  const kids: Node[] = [el('div', 'treebox', toCanvas(b)), text(`ירוק: כמה מינים חיים (עד ${Math.round(most)}). תכלת: חמצן. הסימנים למעלה: הפעמים הראשונות.`, 'soft', width), el('div', 'rule'), heading('star', 'הפעמים הראשונות')];
  if (!a.firsts.length) kids.push(text('עוד אין. העולם צעיר, והכול עוד לפניו.', 'body', width));
  for (const f of [...a.firsts].reverse()) if (f.kin) kids.push(el('div', '', text(`${FIRST_TITLE[f.key]} · ${since(f.tick, start)}`, 'warm', width), kinRow(f.kin, f.kin.died >= 0 ? `${kindText(f.kin)} · נכחד` : `${kindText(f.kin)} · חי עד היום`, width, open)));
  return kids;
}
export const shareText = share;
