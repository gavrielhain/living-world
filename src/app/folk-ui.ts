import type { People, Person } from '../sim/folk';
import type { Kin } from '../sim/report';
import { N, count, years } from '../text/grammar';
import { SKILL_NAME, SKILL_WET, TEMPER } from '../text/saga/folk-lines';
import type { Teller } from '../text/saga/teller';
import { button, el, heading, text } from '../ui/kit';
import { TICKS_YEAR, portrait } from './life-ui';

/** Cards of the first peoples: who they are, whom they love, whom they cannot stand, and what happened lately. */
const age = (q: Person, tick: number): number => Math.max(0, Math.round(((q.died >= 0 ? q.died : tick) - q.born) / TICKS_YEAR));
const g = (q: Person, m: string, f: string): string => (q.sex === 'f' ? f : m);
/** Every one of them has a face of their own, drawn from the same genes. */
const face = (q: Person, kin: Kin, size: number): HTMLElement => portrait({ id: kin.id * 64 + q.id, genome: kin.genome, root: kin.root }, size, 'idle', q.died >= 0);
const title = (q: Person, p: People): string => (q.id === p.lead ? `${q.name}, ${g(q, 'ראש המדברים', 'ראש המדברות')}` : q.name);
const row = (q: Person, p: People, kin: Kin, note: string, width: number, open: (id: number) => void): HTMLElement => {
  const r = el('div', 'kin', face(q, kin, 40), el('div', '', text(title(q, p), 'body', width - 52), text(note, 'soft', width - 52)));
  r.addEventListener('click', () => open(q.id));
  return r;
};
const about = (q: Person, tick: number): string => (age(q, tick) < 13 ? `${g(q, 'ילד', 'ילדה')}, ${age(q, tick) < 2 ? g(q, 'תינוק', 'תינוקת') : `${g(q, 'בן', 'בת')} ${age(q, tick)}`}` : `${g(q, 'בן', 'בת')} ${age(q, tick)}, ${TEMPER[q.temper][q.sex === 'f' ? 1 : 0]}`);

export function folkBody(p: People, kin: Kin, teller: Teller, tick: number, width: number, open: (id: number) => void, visit?: () => void): Node[] {
  const vs = p.villages.filter((v) => v.lost < 0).sort((a, b) => b.size - a.size), since = Math.max(1, (tick - p.since) / TICKS_YEAR);
  const kids: Node[] = [el('div', 'row apart top', el('div', '', text(`הם ${kin.many}, וקוראים לעצמם ${p.name}.`, 'body', width - 90), text(`מדברים כבר ${years(since)}.`, 'soft', width - 90), text(count(vs.length, N.village), 'good', width - 90)), portrait(kin, 84))];
  if (p.gone >= 0) kids.push(text('הם כבר לא כאן. מה שכתוב למטה הוא כל מה שנשאר.', 'bad', width));
  else if (visit) kids.push(button({ icon: 'dive', label: 'לבקר בכפר', hot: true, onTap: visit }));
  const skills = Object.keys(p.skills) as (keyof typeof SKILL_NAME)[];
  kids.push(text(skills.length ? `מה הם יודעים: ${skills.map((k) => (p.wet ? SKILL_WET : SKILL_NAME)[k]).join(', ')}.` : 'עוד אין להם כלום, חוץ ממילים.', 'warm', width));
  if (vs.length) kids.push(heading('map', 'הכפרים'), ...vs.slice(0, 5).map((v) => text(`${v.name}: כ־${Math.max(12, v.size)} נפשות${v.from ? `, יצאו מ${p.villages.find((q) => q.id === v.from)?.name ?? 'כפר שכבר איננו'}` : ', הכפר הראשון'}`, 'body', width)));
  const news = [...p.deeds].reverse().filter((d) => d.w >= 0.3).slice(0, 7).map((d) => teller.deed({ species: p.species, kin, people: p, deed: { ...d, w: 1 } })?.text).filter((q): q is string => !!q);
  if (news.length) kids.push(el('div', 'rule'), heading('news', 'מה קורה ב' + (vs[0]?.name ?? 'כפר'), width - 22), ...news.map((t) => text(t, 'body', width)));
  const grown = [...p.persons].sort((a, b) => Number(b.id === p.lead) - Number(a.id === p.lead) || b.fame - a.fame);
  if (grown.length) kids.push(el('div', 'rule'), heading('cell', 'מי גר כאן'), ...grown.slice(0, 20).map((q) => row(q, p, kin, about(q, tick), width, open)));
  if (p.legends.length) kids.push(el('div', 'rule'), heading('star', 'מי שזוכרים'), ...[...p.legends].sort((a, b) => b.fame - a.fame).slice(0, 6).map((q) => row(q, p, kin, legend(p, q), width, open)));
  return kids;
}
const legend = (p: People, q: Person): string => {
  const d = p.deeds.find((w) => w.a === q.id && (w.kind === 'skill' || w.kind === 'lead'));
  return d?.kind === 'skill' ? `${g(q, 'הביא', 'הביאה')} ל${p.name}: ${(p.wet ? SKILL_WET : SKILL_NAME)[d.skill!]}` : q.fame >= 2 ? g(q, 'אמר מילים שעוד חוזרים עליהן', 'אמרה מילים שעוד חוזרים עליהן') : g(q, 'היה כאן', 'הייתה כאן');
};
const FEEL = (v: number, f: boolean): string => (v > 0.7 ? 'קרובים מאוד' : v > 0.35 ? (f ? 'חברה' : 'חבר') : v > 0.1 ? 'ביחסים טובים' : v > -0.15 ? 'מכירים' : v > -0.5 ? 'לא מסתדרים' : v > -0.75 ? 'בקושי מדברים' : 'לא סולחים');
export function personBody(p: People, q: Person, kin: Kin, teller: Teller, tick: number, width: number, open: (id: number) => void): Node[] {
  const find = (id: number): Person | undefined => p.persons.find((w) => w.id === id) ?? p.legends.find((w) => w.id === id);
  const home = p.villages.find((v) => v.id === q.home), ma = find(q.ma), pa = find(q.pa), mate = find(q.mate);
  const kids: Node[] = [el('div', 'row apart top', el('div', '', text(about(q, tick), 'body', width - 90), text(`${g(q, 'גר', 'גרה')} ב${home?.name ?? 'כפר'}`, 'soft', width - 90), ...(q.died >= 0 ? [text(g(q, 'כבר לא בחיים', 'כבר לא בחיים'), 'bad')] : [])), face(q, kin, 84))];
  if (ma || pa) kids.push(text(`${g(q, 'הבן', 'הבת')} של ${[ma?.name, pa?.name].filter(Boolean).join(' ושל ')}`, 'body', width));
  if (mate) kids.push(row(mate, p, kin, g(q, 'חיים יחד', 'חיים יחד'), width, open));
  const kin2 = p.persons.filter((w) => w.ma === q.id || w.pa === q.id);
  if (kin2.length) kids.push(text('הילדים', 'warm'), ...kin2.map((w) => row(w, p, kin, about(w, tick), width, open)));
  const feels = Object.entries(q.feel).map(([id, v]) => [find(Number(id)), v] as const).filter((w): w is readonly [Person, number] => !!w[0] && w[0] !== mate && w[0].died < 0 && !kin2.includes(w[0])).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6);
  if (feels.length) kids.push(heading('eye', `מה ${q.name} ${g(q, 'חושב', 'חושבת')} עליהם`, width - 22), ...feels.map(([w, v]) => row(w, p, kin, FEEL(v, w.sex === 'f'), width, open)));
  const acts = p.deeds.filter((d) => d.a === q.id || d.b === q.id || d.c === q.id).slice(-6).reverse().map((d) => teller.deed({ species: p.species, kin, people: p, deed: { ...d, w: 1 } })?.text).filter((t): t is string => !!t);
  if (acts.length) kids.push(el('div', 'rule'), heading('news', 'מה קרה לאחרונה'), ...acts.map((t) => text(t, 'body', width)));
  return kids;
}
