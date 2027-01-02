import type { Dice } from './land';
/** Names that we give them, so that a life can be followed. They do not know them. */
const HE = ['צור', 'ענבר', 'גליל', 'אורן', 'סלע', 'ברק', 'נחל', 'ארז', 'שחם', 'רותם', 'אלמוג', 'דקל', 'זוהר', 'חרוב', 'טל', 'יובל', 'כרמל', 'לוטם', 'מורן', 'נדב', 'עידן', 'פלג', 'קדם', 'רעם', 'שקד', 'תומר', 'אביב', 'בזלת', 'גפן', 'הדר', 'להב', 'תמיר'];
const SHE = ['תמר', 'אלה', 'שקמה', 'ערבה', 'נגה', 'דליה', 'יעלה', 'כלנית', 'לבונה', 'מרווה', 'סיוון', 'עדן', 'פנינה', 'צאלה', 'קשת', 'רימונה', 'שירה', 'תבור', 'אגם', 'ברקת', 'גאיה', 'דקלה', 'הילה', 'זיוה', 'חמה', 'יהלום', 'לילך', 'ענבל', 'נטע', 'סתיו', 'רקפת', 'אדווה'];
const NTH = { m: ['השני', 'השלישי', 'הרביעי', 'החמישי', 'השישי', 'השביעי'], f: ['השנייה', 'השלישית', 'הרביעית', 'החמישית', 'השישית', 'השביעית'] };
export function nameFor(d: Dice, male: boolean, used: Set<string>): string { const all = male ? HE : SHE; for (const more of ['', ...(male ? NTH.m : NTH.f)]) { const free = all.map((n) => (more ? `${n} ${more}` : n)).filter((n) => !used.has(n)); if (free.length) return d.pick(free); } return d.pick(all); }
