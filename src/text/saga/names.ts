import { T, planOf, type Genome, type Plan, type Trait } from '../../sim/traits';
import { hash2 } from '../../sim/rng';
import { R } from '../../art/palette';
import { mainHue } from '../../art/life/hue';

/**
 * Names of species. Every name is masculine, stored as one and many, so verbs
 * and adjectives around it are always right. Relatives share the noun of their
 * family; the second word tells them apart, and it always says something true.
 */
export interface SpeciesName { one: string; many: string }
type Pair = [one: string, many: string];
const p = (s: string): Pair[] => s.split(' ').map((q) => q.split('/') as Pair);

const CELLS: Record<string, Pair[]> = {
  light: p('ירקרק/ירקרקים בוהקן/בוהקנים זהרור/זהרורים זהרון/זהרונים עלעלון/עלעלונים ברקתן/ברקתנים קרינן/קרינים קרנון/קרנונים'),
  hunt: p('בלען/בלענים טרפון/טרפונים ארבן/ארבנים חטפן/חטפנים זללן/זללנים נשכן/נשכנים לפתן/לפתנים'),
  gas: p('גחלון/גחלונים גפרון/גפרונים עשנן/עשננים אדמון/אדמונים רתחן/רתחנים געשון/געשונים ארובן/ארובנים'),
  soup: p('לוגמן/לוגמנים גמען/גמענים מרקון/מרקונים לקקן/לקקנים שתיין/שתיינים טפטפן/טפטפנים'),
  dead: p('פירורן/פירורנים לקטן/לקטנים נברן/נברנים קברון/קברונים יורשן/יורשנים'),
};
const NOUNS: Record<Exclude<Plan, 'cell'>, Pair[]> = {
  film: p('מרבדון/מרבדונים רירן/רירנים קטיפן/קטיפנים כסיין/כסיינים שטיחון/שטיחונים קרומן/קרומנים'),
  ball: p('צרורון/צרורונים כדרור/כדרורים חרוזן/חרוזנים אשכולון/אשכולונים פקעון/פקעונים מחרוזן/מחרוזנים'),
  sponge: p('ספוגן/ספוגנים גביעון/גביעונים נקבובן/נקבובנים ארובון/ארובונים צינורן/צינורנים'),
  polyp: p('אלמוגן/אלמוגנים כתרון/כתרונים שושנן/שושננים זרועלה/זרועלים מניפן/מניפנים פרחון/פרחונים'),
  jelly: p('פעמונן/פעמוננים מטריון/מטריונים צעיפן/צעיפנים סהרון/סהרונים שוליין/שוליינים כיפון/כיפונים'),
  weed: p('אצתן/אצתנים סרגלן/סרגלנים נופף/נופפים ירוקון/ירוקונים שרעפון/שרעפונים עלוון/עלוונים'),
  worm: p('תולען/תולענים זחלן/זחלנים פתילן/פתילנים לולאן/לולאנים סרטון/סרטונים מנהרן/מנהרנים'),
  snail: p('שבלולן/שבלולנים קונכן/קונכנים צדפון/צדפונים ביתן/ביתנים סלילון/סלילונים קשקשון/קשקשונים'),
  squid: p('זרועון/זרועונים דיונן/דיוננים סילונן/סילוננים קשרן/קשרנים מחבקן/מחבקנים חובקן/חובקנים'),
  bug: p('שריונן/שריוננים פרקן/פרקנים רגלן/רגלנים צבתן/צבתנים מחושן/מחושנים קשקשן/קשקשנים נקשן/נקשנים'),
  fish: p('סנפירן/סנפירנים דגון/דגונים שייטן/שייטנים חדקון/חדקונים כספון/כספונים גלשן/גלשנים דקרון/דקרונים'),
  moss: p('טחבן/טחבנים לחלחן/לחלחנים כריתן/כריתנים רפדן/רפדנים סלעון/סלעונים'),
  fern: p('שרכן/שרכנים נוצנן/נוצננים כפותן/כפותנים נבטן/נבטנים גבעולן/גבעולנים'),
  tree: p('צמרן/צמרנים גזען/גזענים אילנון/אילנונים ענפן/ענפנים סוככן/סוככנים'),
  beast: p('צעדן/צעדנים דהרן/דהרנים נוברן/נוברנים טפרן/טפרנים גביון/גביונים משוטטן/משוטטנים צווארן/צווארנים פרסתן/פרסתנים'),
  flyer: p('כנפן/כנפנים דאון/דאונים מרחפן/מרחפנים רוחן/רוחנים נוסקן/נוסקנים'),
  folk: p('דברן/דברנים מספרן/מספרנים קולן/קולנים לחשן/לחשנים'),
};

type Adj = Pair;
const HUE: Adj[][] = [
  p('כחול/כחולים תכול/תכולים כחלחל/כחלחלים'), p('טורקיז/טורקיזים ימי/ימיים'), p('אדום/אדומים לוהט/לוהטים אדמוני/אדמוניים'), p('כהה/כהים שחום/שחומים קודר/קודרים'), p('אפור/אפורים אפרורי/אפרוריים אבני/אבניים'), p('זהוב/זהובים צהוב/צהובים חולי/חוליים'),
  p('ורוד/ורודים ורדרד/ורדרדים אלמוגי/אלמוגיים'), p('ירוק/ירוקים בהיר/בהירים'), p('סגול/סגולים סגלגל/סגלגלים'), p('לבן/לבנים חיוור/חיוורים כסוף/כסופים'), p('כתום/כתומים נחושתי/נחושתיים'), p('עלוותי/עלוותיים ירוק־זית/ירוקי־זית'),
];
/** True words for a body, strongest first. */
const SAYS: [Trait, number, Adj[]][] = [
  ['speech', 1, p('דברן/דברנים')], ['tools', 1, p('חרוץ/חרוצים')], ['glow', 1, p('זוהר/זוהרים נוצץ/נוצצים')], ['poison', 2, p('ארסי/ארסיים מר/מרים')], ['spikes', 2, p('דוקרני/דוקרניים קוצני/קוצניים')], ['shell', 3, p('מבוצר/מבוצרים')], ['plates', 3, p('משוריין/משוריינים')],
  ['wings', 2, p('מכונף/מכונפים')], ['flower', 1, p('פורח/פורחים')], ['fur', 1, p('פרוותי/פרוותיים שעיר/שעירים')], ['jaws', 3, p('משונן/משוננים גדול־לסת/גדולי־לסת')], ['eyes', 4, p('חד־עין/חדי־עין גדול־עיניים/גדולי־עיניים')], ['brain', 3, p('פיקח/פיקחים ערמומי/ערמומיים')], ['herd', 3, p('להקתי/להקתיים עדרי/עדריים')], ['care', 2, p('מסור/מסורים')],
  ['burrow', 1, p('חפרן/חפרנים')], ['hide', 2, p('חמקמק/חמקמקים נסתר/נסתרים')], ['voice', 1, p('קולני/קולניים')], ['legs', 4, p('רב־רגליים/רבי־רגליים')], ['arms', 3, p('רב־זרועות/רבי־זרועות')], ['fins', 3, p('ארוך־סנפיר/ארוכי־סנפיר')], ['muscle', 4, p('חסון/חסונים')], ['stem', 3, p('גבוה/גבוהים תמיר/תמירים')], ['leaf', 3, p('רחב־עלה/רחבי־עלה')], ['hunt', 4, p('רעבתן/רעבתנים אכזר/אכזרים')], ['graze', 3, p('לועס/לועסים')],
  ['filter', 3, p('מסנן/מסננים')], ['tail', 3, p('זריז/זריזים ארוך־זנב/ארוכי־זנב')], ['wall', 3, p('עב־קרום/עבי־קרום')], ['store', 3, p('חסכן/חסכנים שמנמן/שמנמנים')], ['spore', 2, p('נרדם/נרדמים')], ['range', 3, p('עמיד/עמידים')], ['haste', 3, p('חפוז/חפוזים')], ['repair', 3, p('שזוף/שזופים')], ['skin', 2, p('עורי/עוריים')], ['float', 2, p('צף/צפים')],
];
/** What is left in the genes of a plant from its swimming forefathers, and nobody can see. */
const ANIMAL = new Set<Trait>(['speech', 'tools', 'wings', 'jaws', 'eyes', 'brain', 'herd', 'burrow', 'hide', 'voice', 'legs', 'arms', 'fins', 'muscle', 'tail', 'fur', 'haste', 'filter']);
const SIZE: [number, Adj[]][] = [[10, p('ענק/ענקים אדיר/אדירים')], [0, p('זעיר/זעירים גמדי/גמדיים')]];
const PATTERN: Adj[][] = [[], p('מפוספס/מפוספסים'), p('מנומר/מנומרים מנוקד/מנוקדים'), p('משובץ/משובצים'), p('מעוטר/מעוטרים'), p('מוכתם/מוכתמים')];
const PLACE: Record<string, string[]> = {
  vent: ['של הארובות', 'של המים החמים', 'של העשן'], shallow: ['של הרדודים', 'של הלגונה', 'של הגאות', 'של המפרץ'], mid: ['של המדרון', 'של הכחול', 'של הזרם'], deep: ['של המצולות', 'של החושך', 'של התהום'], cold: ['של הקרח', 'של הצפון', 'של החורף'],
  shore: ['של החוף', 'של הסלעים הרטובים'], forest: ['של היער', 'של הצל'], plain: ['של הערבה', 'של הרוח'], desert: ['של המדבר', 'של החולות'], tundra: ['של השלגים', 'של הכפור'],
};

const join = (n: Pair, a: Pair): SpeciesName => ({ one: `${n[0]} ${a[0]}`, many: `${n[1]} ${a[1]}` });
export const FIRST_NAME: SpeciesName = { one: 'התא הראשון', many: 'בני התא הראשון' };

export function nameSpecies(g: Genome, id: number, root: number, home: string, used: ReadonlySet<string>): SpeciesName {
  const v = (k: Trait): number => g[T[k]]!, plan = planOf(g);
  let pool: Pair[];
  if (plan === 'cell') { const ways: [string, number][] = [['light', v('light') * 1.2], ['hunt', v('hunt') * 1.1], ['gas', v('gas')], ['soup', v('soup')], ['dead', v('scav')]]; pool = CELLS[ways.sort((a, b) => b[1] - a[1])[0]![0]]!; } else pool = NOUNS[plan];
  const noun = pool[Math.floor(hash2(root, 7, 3) * pool.length)]!;
  const adj: Adj[] = [];
  for (const [k, n, list] of SAYS) if (v(k) >= n && !(v('root') > 0 && ANIMAL.has(k))) adj.push(...list);
  adj.push(...HUE[R[mainHue(g, id, root)] - 1]!, ...PATTERN[v('pattern')]!);
  for (const [n, list] of SIZE) if (n ? v('size') >= n : v('size') === 0) adj.push(...list);
  const at = Math.floor(hash2(id, 3, 9) * adj.length);
  for (let i = 0; i < adj.length; i++) { const q = join(noun, adj[(at + i) % adj.length]!); if (!used.has(q.many)) return q; }
  const places = PLACE[home] ?? PLACE.mid!;
  for (let i = 0; i < adj.length * places.length; i++) { const q = join(noun, adj[(at + i) % adj.length]!), w = places[(id + Math.floor(i / adj.length)) % places.length]!; const r = { one: `${q.one} ${w}`, many: `${q.many} ${w}` }; if (!used.has(r.many)) return r; }
  const other = pool[(id * 7) % pool.length]!, q = join(other, adj[at]!);
  const nth = ['השני', 'השלישי', 'הרביעי', 'החמישי', 'השישי', 'השביעי', 'השמיני'];
  for (const [i, w] of nth.entries()) { const r = { one: `${q.one} מהדור ${w}`, many: `${q.many} מהדור ${w}` }; if (!used.has(r.many) || i === nth.length - 1) return r; }
  return q;
}
/** What to call this kind of body in a few plain words. */
export const PLAN_WORD: Record<Plan, [one: string, many: string]> = {
  cell: ['תא בודד', 'תאים בודדים'], film: ['מרבד של תאים', 'מרבדים של תאים'], ball: ['מושבת תאים', 'מושבות תאים'], sponge: ['ספוג', 'ספוגים'], polyp: ['אלמוג', 'אלמוגים'], jelly: ['מדוזה', 'מדוזות'], weed: ['אצה', 'אצות'], worm: ['תולעת', 'תולעים'], snail: ['שוכן קונכייה', 'שוכני קונכייה'], squid: ['בעל זרועות', 'בעלי זרועות'],
  bug: ['בעל פרקים', 'בעלי פרקים'], fish: ['דג', 'דגים'], moss: ['טחב', 'טחבים'], fern: ['צמח', 'צמחים'], tree: ['עץ', 'עצים'], beast: ['חיית יבשה', 'חיות יבשה'], flyer: ['בעל כנף', 'בעלי כנף'], folk: ['עם מדבר', 'עמים מדברים'],
};
export const encodeName = (n: SpeciesName): string => `${n.one}|${n.many}`;
export const decodeName = (s: string): SpeciesName => { const [one, many] = s.split('|'); return { one: one!, many: many ?? one! }; };
export const allNamePieces = (): string[] => [...Object.values(CELLS), ...Object.values(NOUNS), ...HUE, ...PATTERN, ...SAYS.map((q) => q[2]), ...SIZE.map((q) => q[1])].flat(2).concat(Object.values(PLACE).flat());
