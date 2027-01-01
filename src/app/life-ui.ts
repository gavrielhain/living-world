import { cellBox, drawCell, type CellAnim } from '../art/cell';
import { Bitmap, clamp } from '../art/bitmap';
import { boxOf, drawCreature, lookOf, type Act } from '../art/life/creature';
import { R } from '../art/palette';
import { cellLook } from '../life/micro';
import { lifeTicks, type Agent, type Stage } from '../life/stage';
import type { Ledger, Page } from '../sim/biota';
import type { Kin } from '../sim/report';
import { CARD_MAP, type Ages, type KinCard, type Roster, type TreeNode } from '../sim/sim.worker';
import { LENGTH, T, planOf, type Genome, type Trait } from '../sim/traits';
import { N, count, share, span } from '../text/grammar';
import { yearsAgo } from '../text/hebrew';
import { FIRST_TITLE } from '../text/saga/firsts';
import { PLAN_WORD } from '../text/saga/names';
import { GROUPS, TRAIT, changeText, maxOf, notable } from '../text/saga/traits';
import { moodText, whyText } from '../text/saga/why';
import { button, el, heading, text, toCanvas } from '../ui/kit';
import type { Entry } from './save';

/** Cards about living things: one creature, its species, everyone alive, the tree and the story of the planet. */
export const TICKS_YEAR = 525600;
type Face = Pick<Kin, 'genome' | 'id' | 'root'>;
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
export function portrait(k: Face, size: number, act: Act = 'idle', dead = false): HTMLElement {
  const win = el('div', `portrait${dead ? ' gone' : ''}`), inner = size - 10, cell = planOf(k.genome) === 'cell';
  win.style.width = win.style.height = `${size}px`;
  const bg = toCanvas(back(inner, k.id, dry(k.genome)));
  bg.style.position = 'absolute';
  bg.style.left = bg.style.top = '0';
  win.append(bg);
  const radius = Math.max(8, Math.round(inner * 0.3)), L = Math.round(inner * (planOf(k.genome) === 'tree' ? 0.86 : 0.8)), box = cell ? cellBox(radius) : boxOf(L), off = Math.round((inner - box) / 2);
  const look = cell ? undefined : lookOf(k.genome, k.id, k.root), cg = cell ? cellLook(k.genome, k.id) : undefined;
  const draw = (f: number): HTMLCanvasElement => {
    const c = toCanvas(cg ? drawCell(cg, CELL_ANIM[act], f, -0.5, radius) : drawCreature(look!, act, f / 8, -1, 0, L));
    c.style.position = 'absolute'; c.style.left = c.style.top = `${off}px`;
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
export const sizeText = (g: Genome): string => SIZES[Math.min(LENGTH.length - 1, v(g, 'size'))]!;
export function dietText(g: Genome): string {
  const ways: [number, string][] = [[v(g, 'light'), 'אור'], [v(g, 'hunt'), 'בשר של אחרים'], [v(g, 'graze'), 'צמחים ומרבדים'], [v(g, 'filter'), 'פירורים שהזרם מביא'], [v(g, 'gas'), 'גז שיוצא מהסלע'], [v(g, 'soup'), 'חומרים שמומסים במים'], [v(g, 'scav'), 'שיירים של מתים']];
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
/** Live part of a creature's card; called again and again while it is open. */
export function agentLines(a: Agent, stage: Stage, tick: number, width: number): Node[] {
  const mood = moodText(a), ticks = Math.max(a.born ? tick - a.born : 0, Math.round((a.age / a.span) * lifeTicks(a.k)));
  return [
    text(whyText(a, stage), a.why === 'flee' || a.why === 'chase' || a.dead ? 'warm' : 'title', width),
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
  const kids = new Map<number, TreeNode[]>(), byId = new Map(list.map((n) => [n.id, n]));
  for (const n of list) { const p = byId.has(n.parent) ? n.parent : 0; if (!kids.has(p)) kids.set(p, []); kids.get(p)!.push(n); }
  const lanes: number[] = [], lane = new Map<number, number>(), now = ages.tick || 1, H = 420, W = width, top = 10;
  const Y = (t: number): number => Math.round(H - 12 - (t / now) * (H - 24 - top));
  const alive = (n: TreeNode): number => (n.died < 0 ? now : n.died);
  // children take the nearest free lane beside their parent
  const weight = (n: TreeNode): number => 1 + (kids.get(n.id) ?? []).reduce((a, q) => a + weight(q), 0);
  const order: TreeNode[] = [];
  const walk = (n: TreeNode): void => { const c = (kids.get(n.id) ?? []).sort((a, b) => b.born - a.born), half = Math.floor(c.length / 2); c.slice(0, half).forEach(walk); order.push(n); c.slice(half).forEach(walk); };
  (kids.get(0) ?? []).forEach(walk);
  void weight; void lanes;
  order.forEach((n, i) => lane.set(n.id, 8 + Math.round((i / Math.max(1, order.length - 1)) * (W - 16))));
  const b = new Bitmap(W, H);
  const put = (x: number, y: number, r: number, s: number): void => { if (x >= 0 && y >= 0 && x < W && y < H) b.set(x, y, r, s); };
  // the years, as faint lines
  for (let g = 1e9 * TICKS_YEAR; g < now; g += 1e9 * TICKS_YEAR) for (let x = 0; x < W; x += 3) put(x, Y(g), R.basalt, 3);
  for (const n of [...order].sort((a, c) => a.share - c.share)) {
    const x = lane.get(n.id)!, r = R[PLAN_RAMP[n.kin.plan] ?? 'mint'], y0 = Y(n.born), y1 = Y(alive(n)), th = n.share > 0.15 ? 2 : n.share > 0.03 ? 1 : 0, lit = n.died < 0 ? 5 : 2.8;
    const p = byId.get(n.parent), px = p ? lane.get(p.id)! : x;
    const dir = Math.sign(px - x);
    for (let q = x; q !== px; q += dir) { const bend = Math.min(3, Math.abs(q - x)); put(q, y0 + (bend < 3 ? bend - 3 + 3 : 3), r, lit - 0.8); }
    for (let y = y0 + 3; y >= y1; y--) for (let t = 0; t <= th; t++) put(x + t, y, r, lit + (t === 0 ? 0.8 : -0.5));
    if (n.died < 0) for (let t = -1; t <= 2; t++) for (let u = -3; u <= 0; u++) put(x + t, y1 + u, r, t === -1 || u === -3 ? 7 : 5);
    else for (const [dx, dy] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) put(x + dx!, y1 + dy!, r, 2);
  }
  const c = toCanvas(b), box = el('div', 'treebox', c), tip = el('div', 'tip');
  const first = new Map(ages.firsts.map((f) => [f.kin?.id ?? -1, f.key]));
  const show = (n: TreeNode): void => tip.replaceChildren(kinRow(n.kin, `${kindText(n.kin)}${n.died >= 0 ? ' · נכחד' : ''}${first.has(n.id) ? ` · ${FIRST_TITLE[first.get(n.id)!]}` : ''}`, width, open));
  c.addEventListener('click', (e) => {
    const q = c.getBoundingClientRect(), x = ((e.clientX - q.left) / q.width) * W, y = ((e.clientY - q.top) / q.height) * H;
    let best: TreeNode | undefined, d = 1e9;
    for (const n of order) { const y1 = Y(alive(n)), y0 = Y(n.born), dy = y < y1 ? y1 - y : y > y0 ? y - y0 : 0, k = Math.abs(lane.get(n.id)! - x) + dy * 0.7; if (k < d) { d = k; best = n; } }
    if (best) show(best);
  });
  const best = [...order].filter((n) => n.died < 0).sort((a, q) => q.kin.rank - a.kin.rank)[0];
  if (best) show(best);
  return [text('למטה התא הראשון, למעלה מי שחי היום. ענף בהיר חי, ענף כהה נכחד. נגיעה בענף מראה מי זה.', 'soft', width), tip, box];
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
