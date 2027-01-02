import type { People, Person } from '../sim/folk';
import type { Kin } from '../sim/report';
import { N, count, years } from '../text/grammar';
import { SKILL_NAME, SKILL_WET, TEMPER } from '../text/saga/folk-lines';
import type { Teller } from '../text/saga/teller';
import { LOVE_OF, SOUND } from '../text/saga/talk-lines';
import { claimText, common, secretLine, subject, trail, type Scene } from '../text/saga/talk';
import type { Rumour, Talk } from '../sim/society';
import type { Edition, Item } from '../text/saga/paper';
import { span } from '../text/grammar';
import { button, el, heading, text } from '../ui/kit';
import { TICKS_YEAR, portrait } from './life-ui';

/** Cards of the first peoples: who they are, whom they love, whom they cannot stand, and what happened lately. */
const age = (q: Person, tick: number): number => Math.max(0, Math.round(((q.died >= 0 ? q.died : tick) - q.born) / TICKS_YEAR));
const g = (q: Person, m: string, f: string): string => (q.sex === 'f' ? f : m);
/** Every one of them has a face of their own, drawn from the same genes. */
const face = (q: Person, kin: Kin, size: number): HTMLElement => portrait({ id: kin.id, genome: kin.genome, root: kin.root, self: q.id }, size, 'idle', q.died >= 0);
const title = (q: Person, p: People): string => (q.id === p.lead ? `${q.name}, ${g(q, 'ראש המדברים', 'ראש המדברות')}` : q.name);
const row = (q: Person, p: People, kin: Kin, note: string, width: number, open: (id: number) => void): HTMLElement => {
  const r = el('div', 'kin', face(q, kin, 40), el('div', '', text(title(q, p), 'body', width - 52), text(note, 'soft', width - 52)));
  r.addEventListener('click', () => open(q.id));
  return r;
};
const about = (q: Person, tick: number): string => (age(q, tick) < 13 ? `${g(q, 'ילד', 'ילדה')}, ${age(q, tick) < 2 ? g(q, 'תינוק', 'תינוקת') : `${g(q, 'בן', 'בת')} ${age(q, tick)}`}` : `${g(q, 'בן', 'בת')} ${age(q, tick)}, ${TEMPER[q.temper][q.sex === 'f' ? 1 : 0]}`);

export function folkBody(p: People, kin: Kin, teller: Teller, tick: number, width: number, open: (id: number) => void, visit?: () => void, press?: { paper: () => void; rumour: (id: number) => void; scene: (t: Talk) => void }): Node[] {
  const vs = p.villages.filter((v) => v.lost < 0).sort((a, b) => b.size - a.size), since = Math.max(1, (tick - p.since) / TICKS_YEAR);
  const kids: Node[] = [el('div', 'row apart top', el('div', '', text(`הם ${kin.many}, וקוראים לעצמם ${p.name}.`, 'body', width - 90), text(`מדברים כבר ${years(since)}.`, 'soft', width - 90), text(count(vs.length, N.village), 'good', width - 90)), portrait(kin, 84))];
  if (p.gone >= 0) kids.push(text('הם כבר לא כאן. מה שכתוב למטה הוא כל מה שנשאר.', 'bad', width));
  else if (visit) kids.push(button({ icon: 'dive', label: 'לבקר בכפר', hot: true, onTap: visit }));
  if (press && p.gone < 0 && p.persons.length) kids.push(button({ icon: 'news', label: p.skills.marks ? 'העיתון של היום' : 'מה צועקים היום', hot: true, onTap: press.paper }));
  const skills = Object.keys(p.skills) as (keyof typeof SKILL_NAME)[];
  kids.push(text(skills.length ? `מה הם יודעים: ${skills.map((k) => (p.wet ? SKILL_WET : SKILL_NAME)[k]).join(', ')}.` : 'עוד אין להם כלום, חוץ ממילים.', 'warm', width));
  if (vs.length) kids.push(heading('map', 'הכפרים'), ...vs.slice(0, 5).map((v) => text(`${v.name}: כ־${Math.max(12, v.size)} נפשות${v.from ? `, יצאו מ${p.villages.find((q) => q.id === v.from)?.name ?? 'כפר שכבר איננו'}` : ', הכפר הראשון'}`, 'body', width)));
  const news = [...p.deeds].reverse().filter((d) => d.w >= 0.3 && d.kind !== 'talk').slice(0, 7).map((d) => teller.deed({ species: p.species, kin, people: p, deed: { ...d, w: 1 } })?.text).filter((q): q is string => !!q);
  if (news.length) kids.push(el('div', 'rule'), heading('news', 'מה קורה ב' + (vs[0]?.name ?? 'כפר'), width - 22), ...news.map((t) => text(t, 'body', width)));
  if (press) {
    const now = (p.rumours ?? []).filter((u) => !u.over).slice(-4).reverse();
    if (now.length) kids.push(el('div', 'rule'), heading('eye', 'על מה מתלחשים', width - 22), ...now.map((u) => { const r = el('div', 'kin line', text(`${claimText(p, common(p, u))}.`, 'body', width - 6), text(`עבר ${u.path.length > 1 ? `${u.path.length} פיות` : 'עד עכשיו פה אחד'}. ${u.path.some((s) => s.twist) ? 'השתנה בדרך.' : 'עוד לא השתנה.'}`, 'soft', width - 6)); r.addEventListener('click', () => press.rumour(u.id)); return r; }));
    const said = [...(p.talks ?? [])].reverse().map((t) => [t, teller.dialogue(p, t)] as const).filter((q) => q[1]).slice(0, 3);
    if (said.length) kids.push(el('div', 'rule'), heading('cell', 'דיברו עכשיו', width - 22), ...said.map(([t, s]) => { const r = el('div', 'kin line', text(`${s!.lines[0]!.who.name}: "${s!.lines[0]!.text}"`, 'body', width - 6), text(`${s!.lines[1]!.who.name}: "${s!.lines[1]!.text}"`, 'soft', width - 6)); r.addEventListener('click', () => press.scene(t)); return r; }));
  }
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
export function personBody(p: People, q: Person, kin: Kin, teller: Teller, tick: number, width: number, open: (id: number) => void, hear?: (t: Talk) => void): Node[] {
  const find = (id: number): Person | undefined => p.persons.find((w) => w.id === id) ?? p.legends.find((w) => w.id === id);
  const home = p.villages.find((v) => v.id === q.home), ma = find(q.ma), pa = find(q.pa), mate = find(q.mate);
  const kids: Node[] = [el('div', 'row apart top', el('div', '', text(about(q, tick), 'body', width - 90), text(`${g(q, 'גר', 'גרה')} ב${home?.name ?? 'כפר'}`, 'soft', width - 90), ...(q.died >= 0 ? [text(g(q, 'כבר לא בחיים', 'כבר לא בחיים'), 'bad')] : [])), face(q, kin, 84))];
  if (ma || pa) kids.push(text(`${g(q, 'הבן', 'הבת')} של ${[ma?.name, pa?.name].filter(Boolean).join(' ושל ')}`, 'body', width));
  if (mate) kids.push(row(mate, p, kin, g(q, 'חיים יחד', 'חיים יחד'), width, open));
  if (q.died < 0 && age(q, tick) > 12) {
    kids.push(text(`${SOUND[q.temper][q.sex === 'f' ? 1 : 0]}. ${g(q, 'חוזר', 'חוזרת')} תמיד אל ${subject(q) === LOVE_OF[LOVE_OF.length - 1]!.name ? g(q, 'עצמו', 'עצמה') : subject(q)}.`, 'soft', width));
    const mine = p.secrets.filter((s) => s.a === q.id).map((s) => [secretLine(p, s), s] as const).filter((s) => s[0]);
    if (mine.length) kids.push(heading('eye', mine.length > 1 ? 'סודות' : 'סוד', width - 22), ...mine.flatMap(([t, s]) => [text(t, 'warm', width), text(s.told?.length ? `${s.told.map((id) => find(id)?.name).filter(Boolean).join(', ')} כבר ${s.told.length > 1 ? 'יודעים' : find(s.told[0]!)?.sex === 'f' ? 'יודעת' : 'יודע'}.` : 'רק אנחנו יודעים.', 'soft', width)]));
  }
  const kin2 = p.persons.filter((w) => w.ma === q.id || w.pa === q.id);
  if (kin2.length) kids.push(text('הילדים', 'warm'), ...kin2.map((w) => row(w, p, kin, about(w, tick), width, open)));
  const feels = Object.entries(q.feel).map(([id, v]) => [find(Number(id)), v] as const).filter((w): w is readonly [Person, number] => !!w[0] && w[0] !== mate && w[0].died < 0 && !kin2.includes(w[0])).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6);
  if (feels.length) kids.push(heading('eye', `מה ${q.name} ${g(q, 'חושב', 'חושבת')} עליהם`, width - 22), ...feels.map(([w, v]) => row(w, p, kin, FEEL(v, w.sex === 'f'), width, open)));
  const acts = p.deeds.filter((d) => d.kind !== 'talk' && (d.a === q.id || (d.b === q.id && d.kind !== 'trade' && d.kind !== 'village') || d.c === q.id)).slice(-6).reverse().map((d) => teller.deed({ species: p.species, kin, people: p, deed: { ...d, w: 1 } })?.text).filter((t): t is string => !!t);
  const last = hear ? [...(p.talks ?? [])].reverse().filter((t) => t.a === q.id || t.b === q.id).map((t) => [t, teller.dialogue(p, t)] as const).filter((s) => s[1]).slice(0, 3) : [];
  if (last.length) kids.push(el('div', 'rule'), heading('cell', 'שיחות', width - 22), ...last.map(([t, s]) => { const l = s!.lines.find((w) => w.who.id === q.id)!, o = s!.lines.find((w) => w.who.id !== q.id)!, r = el('div', 'kin line', text(`"${l.text}"`, 'body', width - 6), text(`אל ${o.who.name}, לפני ${span(Math.max(60, tick - t.tick))}`, 'soft', width - 6)); r.addEventListener('click', () => hear!(t)); return r; }));
  if (acts.length) kids.push(el('div', 'rule'), heading('news', 'מה קרה לאחרונה'), ...acts.map((t) => text(t, 'body', width)));
  return kids;
}

/** Who said what, face by face, and what it did to them. */
export function sceneBody(p: People, s: Scene, kin: Kin, width: number, open: (id: number) => void, rumour: (id: number) => void): Node[] {
  const kids: Node[] = s.lines.map((l, i) => { const r = el('div', `say${l.who === s.lines[0]!.who ? '' : ' other'}`, face(l.who, kin, 40), el('div', 'words', text(l.text, 'body', width - 64))); if (i < 2) r.firstChild!.addEventListener('click', () => open(l.who.id)); return r; });
  if (s.end) kids.push(text(s.end, 'soft', width));
  const u = s.talk.rumour ? p.rumours?.find((q) => q.id === s.talk.rumour) : undefined;
  if (u) kids.push(button({ icon: 'eye', label: 'מה קרה באמת?', onTap: () => rumour(u.id) }));
  return kids;
}
/** The true event on top, and below it every mouth it passed through. */
export function rumourBody(p: People, u: Rumour, kin: Kin, width: number, open: (id: number) => void): Node[] {
  const t = trail(p, u); if (!t) return [text('מי שהיה בסיפור הזה כבר לא כאן, ואיתו הלך גם הסיפור.', 'body', width)];
  return [
    heading('star', 'מה שקרה באמת', width - 22), text(`${t.truth}.`, 'good', width), text(t.open ? 'זה עוד עובר מאחד לשני.' : 'על זה כבר לא מדברים.', 'soft', width), el('div', 'rule'), heading('news', 'ומה שסיפרו', width - 22),
    ...t.steps.slice(0, 16).map((s) => { const r = el('div', 'kin', face(s.to!, kin, 40), el('div', '', text(s.from ? `${s.from.name} ${g(s.from, 'אמר', 'אמרה')} ל${s.to!.name}:` : `${s.to!.name} ${g(s.to!, 'ראה', 'ראתה')} בעצמ${g(s.to!, 'ו', 'ה')}:`, 'soft', width - 52), text(`${s.text}.`, s.twist ? 'warm' : 'body', width - 52), ...(s.twist ? [text(s.twist, 'bad', width - 52)] : []), ...(s.believed ? [] : [text(`${s.to!.name} לא ${g(s.to!, 'האמין', 'האמינה')}.`, 'soft', width - 52)]))); r.addEventListener('click', () => open(s.to!.id)); return r; }),
  ];
}
/** One page of the village paper. A tap on an item leads to the one it is about, or to the rumour behind it. */
export function paperBody(p: People, e: Edition, all: Edition[], kin: Kin, width: number, open: (id: number) => void, rumour: (id: number) => void, turn: (no: number) => void): Node[] {
  const find = (id: number): Person | undefined => p.persons.find((q) => q.id === id) ?? p.legends.find((q) => q.id === id);
  const item = (i: Item, lead: boolean): HTMLElement => {
    const who = i.who.map(find).filter((q): q is Person => !!q).slice(0, lead ? 3 : 1), r = el('div', `item print${lead ? ' lead' : ''}`, text(i.title, lead ? 'title' : 'warm', width - 18));
    if (lead && who.length) r.append(el('div', 'row faces', ...who.map((q) => face(q, kin, 62))));
    r.append(text(i.text, 'body', width - 18));
    r.addEventListener('click', () => { if (i.rumour && p.rumours?.some((u) => u.id === i.rumour)) rumour(i.rumour); else if (who[0]) open(who[0].id); });
    return r;
  };
  const at = all.findIndex((q) => q.no === e.no), older = all[at - 1], newer = all[at + 1];
  return [text(`גיליון ${e.no} · ${e.sub}`, 'soft', width), ...(e.lead ? [item(e.lead, true)] : []), ...e.items.map((i) => item(i, false)), el('div', 'row', ...(older ? [button({ label: 'הגיליון הקודם', onTap: () => turn(older.no) })] : []), ...(newer ? [button({ label: 'הבא', onTap: () => turn(newer.no) })] : []))];
}
