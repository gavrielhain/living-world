import { cellBox, drawCell, type CellAnim } from '../art/cell';
import { Bitmap, clamp } from '../art/bitmap';
import { lookOf } from '../art/look';
import { R } from '../art/palette';
import { G, INFO, type Gene, type Genome } from '../sim/genes';
import { CARD_MAP, type Roster, type StrainCard } from '../sim/sim.worker';
import { N, count, crowd, span } from '../text/grammar';
import { shareOf } from '../text/story/teller';
import { yearsAgo } from '../text/hebrew';
import { nickname } from '../text/names';
import { CHANGE_LINE, GENE_LABEL } from '../text/story/genes';
import { button, el, heading, text, toCanvas } from '../ui/kit';
import type { Actor } from './actors';
import type { Entry } from './save';

/** Cards about living things: a cell, its family, everyone alive, and the chronicle. */
export const TICKS_YEAR = 525600;

/** The water behind a face: light from above, a ray, and a few crumbs. */
function waterBack(size: number, id: number): Bitmap {
  const b = new Bitmap(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const ray = Math.abs(((x + y * 0.5 + (id % 7) * 5) % (size * 0.9)) - size * 0.45) < size * 0.1 ? 0.7 * (1 - y / size) : 0;
    b.set(x, y, R.abyss, 2.9 - (y / size) * 2 + ray);
  }
  for (let i = 0; i < size / 6; i++) { const n = (id * 7 + i * 131) * 2654435761 >>> 0; b.set(n % size, (n >>> 12) % size, i % 3 ? R.lagoon : R.ember, 4); }
  return b;
}
/** A framed face, drawn from the genes. It moves a little, because it is alive. */
export function portrait(genome: Genome, id: number, radius: number, size: number, anim: CellAnim = 'idle', dead = false): HTMLElement {
  const win = el('div', `portrait${dead ? ' gone' : ''}`);
  const box = cellBox(radius), inner = size - 10, off = Math.round((inner - box) / 2);
  win.style.width = win.style.height = `${size}px`;
  const back = toCanvas(waterBack(inner, id));
  back.style.position = 'absolute';
  back.style.left = back.style.top = '0';
  win.append(back);
  const g = lookOf(genome, id);
  const draw = (f: number): HTMLCanvasElement => { const c = toCanvas(drawCell(g, anim, f, -0.5, radius)); c.style.position = 'absolute'; c.style.left = c.style.top = `${off}px`; return c; };
  let face = draw(1);
  win.append(face);
  if (!dead && radius >= 14) {
    const frames: HTMLCanvasElement[] = [];
    let f = 1;
    const timer = setInterval(() => {
      if (!win.isConnected) { if (f > 3) clearInterval(timer); f++; return; }
      f = (f + 1) % 8;
      const next = (frames[f] ??= draw(f));
      face.replaceWith(next);
      face = next;
    }, 200);
  }
  return win;
}
/** A meter with clear steps. */
export function meter(value: number, ramp: 'mint' | 'ember' | 'coral', w = 84): HTMLCanvasElement {
  const b = new Bitmap(w, 9), r = R[ramp], fill = Math.round((w - 4) * Math.max(0, Math.min(1, value)));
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
const ORDER: [string, Gene[]][] = [['גוף', ['size', 'shape', 'wall', 'slime', 'hairs']], ['תנועה', ['tails', 'reach']], ['אוכל', ['gas', 'soup', 'scav', 'store', 'haste']], ['סביבה', ['heat', 'range', 'depth', 'repair', 'spore']], ['תורשה', ['copy']]];
/** All genes as steps; what changed from the mother strain is green or red. */
export function genomeTable(genome: Genome, before: Genome | undefined, width: number): HTMLElement {
  const box = el('div', 'genes');
  for (const [title, genes] of ORDER) {
    box.append(text(title, 'warm'));
    for (const g of genes) {
      const v = genome[G[g]]!, max = INFO[g].max, was = before?.[G[g]];
      const info = GENE_LABEL[g];
      box.append(el('div', 'row apart gene', text(info.title, 'body'), el('div', 'row', pips(v, max, was !== v ? was : undefined))));
    }
  }
  box.style.width = `${width}px`;
  return box;
}
export function dietText(genome: Genome): string {
  const v = [genome[G.gas]!, genome[G.soup]!, genome[G.scav]!], top = Math.max(...v);
  const words = ['גז שיוצא מהסלע', 'חומרים שמומסים במים', 'שיירים של תאים מתים'];
  const list = words.filter((_, i) => v[i]! >= Math.max(1, top - 1) && v[i]! > 0);
  return `אוכלים ${list.length === 1 ? list[0] : list.length === 2 ? `${list[0]}, וגם ${list[1]}` : `${list[0]}, ${list[1]} ו${list[2]}`}.`;
}
/** Whom it comes from, oldest first. */
export function family(card: StrainCard, width: number, open: (id: number) => void): HTMLElement {
  const line = [...card.line].reverse();
  const rows = line.length > 7 ? [line[0]!, ...line.slice(-6)] : line;
  const box = el('div', 'family');
  rows.forEach((q, i) => {
    const c = q.changes;
    const what = i === 0 && !c.length ? 'התחלת החיים' : c.map((k) => CHANGE_LINE[k.gene][k.to > k.from ? 1 : 0]).join(', ');
    const skipped = i === 1 && line.length > 7 ? line.length - 7 : 0;
    if (skipped) box.append(text(`· · · ועוד ${count(skipped, N.strain)} · · ·`, 'soft', width, true));
    const row = el('div', 'kin', portrait(q.genome, q.id, 8, 38, 'idle'), el('div', '', text(q.name, i === rows.length - 1 ? 'title' : 'body', width - 50), text(what, 'soft', width - 50)));
    row.addEventListener('click', () => open(q.id));
    box.append(row);
  });
  return box;
}
function spreadMap(card: StrainCard, at?: { lat: number; lon: number }): HTMLElement {
  const [mw, mh] = CARD_MAP, w = mw * 2, h = mh * 2, b = new Bitmap(w, h);
  const is = (x: number, y: number): number => card.map[clamp(Math.floor(y / 2), 0, mh - 1) * mw + clamp(Math.floor(x / 2), 0, mw - 1)]!;
  const edgeOf = (x: number, y: number): number => ((x - w / 2 + 0.5) / (w / 2)) ** 2 + ((y - h / 2 + 0.5) / (h / 2)) ** 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const q = edgeOf(x, y);
    if (q > 1) continue;
    if (q > 0.945) { b.set(x, y, R.ochre, y < h / 2 ? 4 : 2); continue; }
    const v = is(x, y), rim = q > 0.86 ? -0.7 : 0;
    if (v === 1) b.set(x, y, R.basalt, is(x, y - 1) !== 1 || is(x - 1, y) !== 1 ? 5 : is(x, y + 1) !== 1 ? 2 : 3.2 + rim + (((x * 73856093) ^ (y * 19349663)) % 9 === 0 ? 0.9 : 0));
    else if (v === 2) b.set(x, y, R.abyss, 2.1 + rim + (is(x, y - 2) === 1 || is(x + 2, y) === 1 || is(x - 2, y) === 1 || is(x, y + 2) === 1 ? 1 : 0) + ((x - w / 2) % 24 === 0 || (y - h / 2) % 16 === 0 ? 0.35 : 0));
    else b.set(x, y, v === 5 ? R.ember : R.mint, v === 3 ? 2.5 : v === 4 ? 4.3 : (x + y) % 3 ? 5 : 7);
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
/** "הם" card: one family of cells, wherever it lives. */
export function strainBody(card: StrainCard, width: number, startYearsAgo: number, open: (id: number) => void, visit?: () => void, at?: { lat: number; lon: number }): Node[] {
  const { strain } = card, dead = card.died >= 0;
  const since = yearsAgo(startYearsAgo - card.born / TICKS_YEAR);
  const now = dead ? `נעלמו ${yearsAgo(startYearsAgo - card.died / TICKS_YEAR)}. בשיאם היו ${shareOf(card.peak)}.` : `${crowd(card.total)}, ${shareOf(strain.share)}.`;
  const kids: Node[] = [
    el('div', 'row apart top', el('div', '', text(dietText(strain.genome), 'body', width - 84), text(now, dead ? 'bad' : 'good', width - 84), text(`התחילו ${since}.`, 'soft', width - 84)), portrait(strain.genome, strain.id, 22, 78, 'idle')),
  ];
  if (!dead) kids.push(heading('map', 'איפה הם חיים'), spreadMap(card, at), text('בטבעת: הבית. ירוק: מעטים. זהב: המונים.', 'soft', width, true));
  if (visit) kids.push(button({ icon: 'dive', label: 'לבקר אותם', hot: true, onTap: visit }));
  kids.push(el('div', 'rule'), heading('tree', `אילן היוחסין (${card.line.length === 1 ? 'הם הראשונים' : `${count(card.line.length - 1, N.step)} מהתא הראשון`})`, width - 22), family(card, width, open));
  if (card.heirs.length) { kids.push(text('יצאו מהם', 'warm')); for (const h of card.heirs) { const row = el('div', 'kin', portrait(h.genome, h.id, 8, 38), el('div', '', text(h.name, 'body', width - 50), text(h.changes.map((k) => CHANGE_LINE[k.gene][k.to > k.from ? 1 : 0]).join(', '), 'soft', width - 50))); row.addEventListener('click', () => open(h.id)); kids.push(row); } }
  kids.push(el('div', 'rule'), heading('genes', 'הגנים'), ...(card.line.length > 1 ? [text('בירוק מה שגדל ובאדום מה שקטן, לעומת השושלת שממנה יצאו.', 'soft', width)] : []), genomeTable(strain.genome, card.line[1]?.genome, width));
  return kids;
}
/** Everyone alive, largest first. */
export function rosterBody(r: Roster, width: number, open: (id: number) => void): Node[] {
  const kids: Node[] = [text(`${crowd(r.total)}, ${r.kinds === 1 ? 'כולם משושלת אחת' : `${count(r.kinds, N.strain)}`}.`, 'body', width)];
  for (const q of r.list) {
    const row = el('div', 'kin', portrait(q.strain.genome, q.strain.id, 8, 38), el('div', '', text(q.strain.name, 'body', width - 50), el('div', 'row', meter(Math.sqrt(q.total / (r.total || 1)), 'mint', 70), text(crowd(q.total), 'soft'))));
    row.addEventListener('click', () => open(q.strain.id));
    kids.push(row);
  }
  return kids;
}
/** Live part of a cell card; called again whenever its cell changes. */
export function cellLines(a: Actor, tick: number, width: number): Node[] {
  const c = a.cell, e = c.energy;
  const full = Math.max(0.03, Math.min(1, (e - 0.34) / 0.66));
  const mood = a.anim === 'die' ? 'מת' : e < 0.45 ? 'גווע ברעב' : e < 0.56 ? 'רעב' : e < 0.8 ? 'שבע' : e < 0.94 ? 'שבע מאוד' : 'עומד להתחלק';
  return [
    text(`גיל: ${span(Math.max(0, tick - c.born))}`, 'body', width),
    text(c.kids ? `התחלק ${count(c.kids, N.time)}` : 'עוד לא התחלק', 'body', width),
    text(`אנרגיה: ${mood}`, e < 0.45 ? 'bad' : 'body', width), meter(full, e < 0.45 ? 'coral' : e > 0.94 ? 'mint' : 'ember'),
  ];
}
export function chronicleBody(list: Entry[], width: number, startYearsAgo: number, open: (e: Entry) => void): Node[] {
  if (!list.length) return [text('עוד לא קרה דבר ששווה לכתוב. הים צעיר.', 'body', width)];
  let last = '';
  return [...list].reverse().slice(0, 60).flatMap((e) => {
    const when = yearsAgo(Math.round(startYearsAgo - e.tick / TICKS_YEAR));
    const kids: Node[] = when === last ? [] : [text(when, 'soft')];
    last = when;
    const row = el('div', `tale${e.kind === 'era' ? ' chapter' : ''}`, e.title ? text(e.title, 'title', width - 8) : null, text(e.kind === 'era' ? e.text.split('\n')[0]! : e.text, 'body', width - 8));
    row.addEventListener('click', () => open(e));
    return [...kids, row];
  });
}
export const callName = (a: Actor): string => (a.cell.kept ? nickname(a.id) : a.strain.name);
export const nickFor = nickname;
