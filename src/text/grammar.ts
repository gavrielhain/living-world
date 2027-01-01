import { groupDigits } from './hebrew';

/**
 * A small Hebrew grammar. Nouns and verbs are stored with their correct forms;
 * nothing is guessed from spelling.
 */
export type Gender = 'm' | 'f';
export interface Noun { one: string; many: string; g: Gender; /** 11 and up keeps the singular: שנה, יום */ flat?: boolean; two?: string }
export const N = {
  cell: { one: 'תא', many: 'תאים', g: 'm' },
  year: { one: 'שנה', many: 'שנים', g: 'f', flat: true, two: 'שנתיים' },
  day: { one: 'יום', many: 'ימים', g: 'm', flat: true, two: 'יומיים' },
  hour: { one: 'שעה', many: 'שעות', g: 'f', two: 'שעתיים' },
  hair: { one: 'שערה', many: 'שערות', g: 'f' },
  tail: { one: 'זנב', many: 'זנבות', g: 'm' },
  daughter: { one: 'בת', many: 'בנות', g: 'f' },
  gen: { one: 'דור', many: 'דורות', g: 'm' },
  gen2: { one: 'מין', many: 'מינים', g: 'm' },
  kid: { one: 'צאצא', many: 'צאצאים', g: 'm' },
  village: { one: 'כפר', many: 'כפרים', g: 'm' },
  strain: { one: 'שושלת', many: 'שושלות', g: 'f' },
  time: { one: 'פעם', many: 'פעמים', g: 'f', two: 'פעמיים' },
  step: { one: 'שינוי', many: 'שינויים', g: 'm' },
} satisfies Record<string, Noun>;

const ONES_F = ['אפס', 'אחת', 'שתיים', 'שלוש', 'ארבע', 'חמש', 'שש', 'שבע', 'שמונה', 'תשע', 'עשר'];
const ONES_M = ['אפס', 'אחד', 'שניים', 'שלושה', 'ארבעה', 'חמישה', 'שישה', 'שבעה', 'שמונה', 'תשעה', 'עשרה'];
const TENS = ['', '', 'עשרים', 'שלושים', 'ארבעים', 'חמישים', 'שישים', 'שבעים', 'שמונים', 'תשעים'];
/** Number word that stands before a noun: שלושה, אחת עשרה, עשרים וחמש. Up to 99. */
export function word(n: number, g: Gender): string {
  n = Math.round(n);
  if (n <= 10) return (g === 'm' ? ONES_M : ONES_F)[n]!;
  if (n < 20) return g === 'm' ? `${n === 12 ? 'שנים' : ONES_M[n - 10]} עשר` : `${n === 12 ? 'שתים' : ONES_F[n - 10]} עשרה`;
  if (n > 99) return groupDigits(n);
  const o = n % 10;
  return TENS[Math.floor(n / 10)]! + (o ? ` ו${(g === 'm' ? ONES_M : ONES_F)[o]}` : '');
}
/** "תא אחד", "שני תאים", "שלוש שערות", "עשרים יום" */
export function count(n: number, noun: Noun): string {
  n = Math.round(n);
  if (n === 0) return `אף ${noun.one}`;
  if (n === 1) return `${noun.one} ${noun.g === 'm' ? 'אחד' : 'אחת'}`;
  if (n === 2) return noun.two ?? `${noun.g === 'm' ? 'שני' : 'שתי'} ${noun.many}`;
  return `${word(n, noun.g)} ${n > 10 && noun.flat ? noun.one : noun.many}`;
}
/** Long spans in words: "שלושה מיליון שנה", "אלפיים שנה". */
export function years(n: number): string {
  if (n >= 1e9) {
    const b = Math.round(n / 1e8) / 10;
    return b === 1 ? 'מיליארד שנה' : b === 2 ? 'שני מיליארד שנה' : Number.isInteger(b) ? `${word(b, 'm')} מיליארד שנה` : `${b} מיליארד שנה`;
  }
  if (n >= 9.5e5) {
    const m = Math.round(n / 1e6);
    return m === 1 ? 'מיליון שנה' : m === 2 ? 'שני מיליון שנה' : `${m < 100 ? word(m, 'm') : m} מיליון שנה`;
  }
  if (n >= 4.5e5 && n <= 5.5e5) return 'חצי מיליון שנה';
  if (n >= 950) {
    const t = Math.round(n / 1000);
    if (t === 1) return 'אלף שנה';
    if (t === 2) return 'אלפיים שנה';
    if (t <= 10) return `${['', '', '', 'שלושת', 'ארבעת', 'חמשת', 'ששת', 'שבעת', 'שמונת', 'תשעת', 'עשרת'][t]} אלפים שנה`;
    return `${t < 100 ? word(t, 'm') : t} אלף שנה`;
  }
  return count(Math.max(1, n), N.year);
}
/** A span of world minutes: "שלוש שעות", "יום וחצי". */
export function span(ticks: number): string {
  const h = ticks / 60;
  if (h < 1) return 'פחות משעה';
  if (h < 1.75) return 'שעה';
  if (h < 22) return count(Math.round(h), N.hour);
  const d = h / 24;
  if (d < 1.25) return 'יום';
  if (d < 1.75) return 'יום וחצי';
  if (d < 2.25) return 'יומיים';
  if (d < 2.75) return 'יומיים וחצי';
  if (d < 364) return count(Math.round(d), N.day);
  return years(d / 365);
}
/** How many, said the way people say it. Input in billions. */
export function crowd(billions: number): string {
  const n = billions * 1e9;
  if (n < 1.5) return 'תא אחד';
  if (n < 100) return count(Math.round(n), N.cell);
  const say = (v: number, unit: string): string => (v < 1.5 ? unit : v < 2.5 ? `שני ${unit}` : v < 10.5 ? `${word(Math.round(v), 'm')} ${unit}` : `${v < 100 ? Math.round(v) : Math.round(v / 10) * 10} ${unit}`);
  if (n < 950) return `כמה מאות תאים`;
  if (n < 9500) return 'כמה אלפי תאים';
  if (n < 9.5e5) return `${Math.max(10, Math.round(n / 1e4) * 10)} אלף תאים`;
  if (n < 9.5e8) return `${say(n / 1e6, 'מיליון')} תאים`;
  if (n < 9.5e11) return `${say(n / 1e9, 'מיליארד')} תאים`;
  return `${say(n / 1e12, 'טריליון')} תאים`;
}
/** A share of a whole, 0..1: "אחד מכל שלושה". For cells, so masculine. */
export function share(p: number): string {
  if (p > 0.97) return 'כמעט כולם';
  if (p > 0.85) return 'תשעה מכל עשרה';
  if (p > 0.71) return 'שלושה מכל ארבעה';
  if (p > 0.58) return 'שניים מכל שלושה';
  if (p > 0.45) return 'מחצית';
  if (p > 0.29) return 'אחד מכל שלושה';
  if (p > 0.225) return 'אחד מכל ארבעה';
  if (p > 0.17) return 'אחד מכל חמישה';
  if (p > 0.12) return 'אחד מכל שבעה';
  if (p > 0.07) return 'אחד מכל עשרה';
  if (p > 0.035) return 'אחד מכל עשרים';
  if (p > 0.007) return 'אחד מכל מאה';
  return 'מעטים מאוד';
}
/** ב, כ, ל swallow the article: ב + הים = בים. Other prefixes simply attach. */
export function pre(p: string, phrase: string): string {
  const last = p.at(-1)!;
  if (/^\d/.test(phrase)) return `${p}-${phrase}`;
  if ('בכל'.includes(last) && phrase.startsWith('ה') && !KEEP_H.test(phrase)) return p + phrase.slice(1);
  return p + phrase;
}
/** Words whose first ה belongs to the root, so it never drops. */
const KEEP_H = /^(הר |הר$|הרים|הד |הד$|היסטור|הבל|הגה|הדף|הזיה)/;
/** "א, ב ו־ג" without a hyphen. */
export function list(items: string[]): string {
  if (items.length < 2) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} ו${items.at(-1)}`;
}
