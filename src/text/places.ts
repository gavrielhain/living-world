/** What the storyteller says about a place on the young planet. Facts come from the simulation; nothing is invented. */
export type PlaceKind = 'deep' | 'open' | 'shallow' | 'seaIce' | 'vent' | 'coast' | 'dry' | 'wet' | 'mountain' | 'landIce' | 'volcano';

export interface PlaceFacts {
  kind: PlaceKind;
  temp: number; // Celsius
  metres: number; // depth below or height above the sea, positive
  night: boolean;
  polar: boolean;
  tropic: boolean;
  windy: boolean;
}

export const KIND_TITLE: Record<PlaceKind, string> = {
  deep: 'מצולות', open: 'ים פתוח', shallow: 'מים רדודים', seaIce: 'ים קפוא', vent: 'ארובות חמות', coast: 'קו החוף',
  dry: 'אדמה צחיחה', wet: 'סלע רטוב', mountain: 'הרים', landIce: 'מדבר קרח', volcano: 'הר געש',
};

const OPEN: Record<PlaceKind, string[]> = {
  deep: [
    'האור מוותר כאן הרבה לפני הקרקעית.',
    'מתחת לגלים האלה יש חושך שלא נגעו בו מאז שנוצר הים.',
    'אבן שתיפול כאן תשקע שעות, ואף אחד לא ישמע אותה מגיעה.',
    'המים כאן כבדים ושקטים, כמו מי שיודע משהו ולא ממהר לספר.',
    'הקרקעית רחוקה כל כך, שגשם של אבק נוחת עליה באיחור של שנים.',
    'כאן הים מפסיק להיות נוף ומתחיל להיות מקום.',
  ],
  open: [
    'מים עד קצה העין, וירוקים מברזל.',
    'גל נולד כאן, חוצה חצי עולם, ונשבר על חוף שאין עליו איש.',
    'הים הזה עוד לא יודע שהוא ים. אין מי שיקרא לו בשם.',
    'פני המים מנומרים בשמש כתומה, ומתחתם הכול ירוק.',
    'שום דבר לא קורה כאן, וזה קורה כבר מיליוני שנים.',
    'הרוח כותבת על המים ומוחקת, כותבת ומוחקת.',
  ],
  shallow: [
    'השמש מגיעה כאן עד הקרקעית ומציירת עליה רשת של אור.',
    'מים רדודים וחמימים, מהסוג שבו דברים קטנים אוהבים להתחיל.',
    'הגלים מרימים חול, מניחים אותו, ומתחרטים.',
    'אפשר לראות מכאן את הקרקעית, ועליה צללים של עננים.',
    'הגאות נכנסת, הגאות יוצאת, וכל פעם נשאר בשלוליות משהו קצת אחר.',
    'הים כאן דק כמו שמיכת קיץ.',
  ],
  seaIce: [
    'הים סגר את הדלת. מתחת לקרח המים עוד זזים.',
    'לוחות קרח נשענים זה על זה וחורקים, שיחה של זקנים.',
    'מלמעלה הכול לבן. מלמטה, האור כחול ורך.',
    'סדק נפתח בקרח, נושם עננה של אדים, ונסגר.',
    'הקור כאן סבלני. הוא בונה את הקרח שכבה על שכבה, לילה אחרי לילה.',
  ],
  vent: [
    'סדק בקרקעית, וממנו עולים מים חמים כמו נשימה.',
    'הסלע כאן חי יותר מהים שמעליו: הוא מבעבע, צומח, מתפורר וצומח שוב.',
    'מגדלים של מינרלים עומדים בחושך, ולכל אחד מהם פה זוהר.',
    'חום, מלח, ברזל וזמן. אם יש בעולם מקום לניסיון ראשון, הוא כאן.',
    'בתוך הארובות יש אלפי חדרים זעירים. כולם חמים, וכמעט כולם ריקים.',
  ],
  coast: [
    'כאן הים והאדמה מתווכחים, והאדמה מפסידה לאט.',
    'קו של קצף לבן, ומעבר לו סלע שאף רגל לא דרכה עליו.',
    'הגלים מביאים לחוף הזה רק חול ועוד חול. אין צדף, אין אצה, אין עצם.',
    'החוף משנה את צורתו כל לילה, ואיש לא שם לב.',
    'מים שחזרו הביתה מההרים פוגשים כאן את הים בלי טקס.',
  ],
  dry: [
    'אדמה אדומה, חשופה ושותקת. החלודה היא הצבע היחיד שיש לה.',
    'הגשם שוכח את המקום הזה לשנים ארוכות.',
    'אין כאן צל, כי אין כאן מי שיטיל אותו.',
    'אבק נודד בין אבנים שלא זזו מיליון שנה.',
    'האדמה כאן סדוקה כמו כף יד זקנה.',
    'מדבר שלם, ועוד לא נולד מי שיהיה צמא בו.',
  ],
  wet: [
    'הגשם שוטף כאן סלע שחור עד שהוא מבריק.',
    'נחלים בלי שם חורצים את הבזלת ורצים אל הים.',
    'ריח של ברזל רטוב. כלומר, היה ריח, אם היה מי שיריח.',
    'העננים נתקעים כאן בסלעים ונשארים לבכות.',
    'השלוליות כאן אדומות מברזל, וכל אחת מחזיקה פיסת שמיים.',
  ],
  mountain: [
    'שני לוחות של עולם התנגשו, ואף אחד מהם לא הסכים לזוז הצידה.',
    'ההרים האלה עוד גדלים, מילימטר אחרי מילימטר, בלי למהר.',
    'הרוח משחיזה כאן את הפסגות כמו סכינים.',
    'מהפסגה רואים שני ימים ואפס סימני חיים.',
    'הסלע כאן התקמט פעם כמו בד, והתקשה לפני שמישהו הספיק ליישר.',
  ],
  landIce: [
    'שלג ישן מתחת לשלג חדש, עד למטה.',
    'הקרח זז כאן לאט כל כך, שהוא נראה כמו החלטה.',
    'הכול לבן, והשקט כאן מחזיר הד.',
    'קרחון שוכב על האדמה בכל כובדו ומגלף אותה בלי לראות.',
    'כאן הקיץ הוא רק שמועה.',
  ],
  volcano: [
    'ההר הזה לא ישן. הוא רק מחליט מתי.',
    'אבן נוזלית יורדת במדרון, זוהרת, ומתחרטת באמצע הדרך.',
    'הלבה כותבת כאן אדמה חדשה על גבי הישנה.',
    'עמוד של אפר עולה מההר ומחשיך את הצהריים.',
    'האדמה פתוחה כאן, ורואים שבפנים היא עדיין אש.',
  ],
};

interface Detail { when: (f: PlaceFacts) => boolean; text: string }
const isSea = (f: PlaceFacts): boolean => f.kind === 'deep' || f.kind === 'open' || f.kind === 'shallow';
const isLand = (f: PlaceFacts): boolean => f.kind === 'dry' || f.kind === 'wet' || f.kind === 'mountain' || f.kind === 'coast';
const DETAIL: Detail[] = [
  { when: (f) => f.night && isSea(f), text: 'עכשיו לילה, והכוכבים נשקפים במים. אין מי שיספור אותם.' },
  { when: (f) => f.night && isSea(f), text: 'בלילה כזה קשה לדעת איפה נגמרים המים ומתחילים השמיים.' },
  { when: (f) => f.night && isLand(f), text: 'עכשיו לילה, והסלעים מחזירים לאט את חום היום.' },
  { when: (f) => f.night && isLand(f), text: 'חשוך כאן כמו שרק בעולם בלי חלונות יכול להיות חשוך.' },
  { when: (f) => f.night && f.kind === 'volcano', text: 'בלילה הוא המנורה היחידה בסביבה.' },
  { when: (f) => f.night && (f.kind === 'landIce' || f.kind === 'seaIce'), text: 'בלילה הקרח נסדק, והקול נוסע למרחקים.' },
  { when: (f) => !f.night && isSea(f), text: 'שמש חיוורת, מאחורי אובך כתום, מחממת רק את השכבה העליונה.' },
  { when: (f) => !f.night && isSea(f), text: 'ביום הזה, כמו בכל יום, השמיים כתומים והמים לא מתרגשים.' },
  { when: (f) => !f.night && isLand(f), text: 'האור כאן כתום, והצללים סגולים.' },
  { when: (f) => !f.night && isLand(f), text: 'אם היה מי שיעמוד כאן, הוא היה מצמצם עיניים.' },
  { when: (f) => !f.night && (f.kind === 'landIce' || f.kind === 'seaIce'), text: 'השמש נוגעת בקרח, והוא מחזיר לה את האור כמעט בלי לגעת בו.' },
  { when: (f) => !f.night && f.kind === 'volcano', text: 'העשן צובע את השמש באדום.' },
  { when: (f) => f.temp > 42 && f.kind !== 'vent', text: 'חם. חם מאוד. האוויר רועד כמו מעל תנור.' },
  { when: (f) => f.temp > 30 && f.temp <= 42 && isSea(f), text: 'המים פושרים כמו אמבטיה שמישהו שכח.' },
  { when: (f) => f.temp > 30 && f.temp <= 42 && isLand(f), text: 'האבנים כאן חמות עד הערב, ולפעמים גם אחריו.' },
  { when: (f) => f.temp > 12 && f.temp <= 30 && isSea(f), text: 'לא חם ולא קר: ים שעוד לא החליט על אופי.' },
  { when: (f) => f.temp > 12 && f.temp <= 30 && isLand(f), text: 'מזג אוויר נעים, ואין מי שייהנה ממנו.' },
  { when: (f) => f.temp <= 12 && f.temp > 0 && !f.night, text: 'קריר כאן, גם כשהשמש בחוץ.' },
  { when: (f) => f.temp <= 0 && isSea(f), text: 'המים על סף הקיפאון. עוד לילה קר, והם יוותרו.' },
  { when: (f) => f.temp <= 0 && isLand(f), text: 'בבוקר יש כפור על האבנים, ובצהריים הוא איננו.' },
  { when: (f) => f.temp < -25, text: 'קור כזה לא כואב. הוא פשוט עוצר הכול.' },
  { when: (f) => f.metres > 4500 && f.kind === 'deep', text: 'הלחץ למטה היה מועך סלע רך.' },
  { when: (f) => f.metres > 3500 && (f.kind === 'mountain' || f.kind === 'landIce'), text: 'בגובה כזה העננים עוברים למטה, לא למעלה.' },
  { when: (f) => f.polar && !f.night, text: 'השמש כאן אף פעם לא מטפסת גבוה. היא מתגלגלת לאורך האופק.' },
  { when: (f) => f.tropic && isSea(f), text: 'סופות נולדות ממים כאלה, ומתחילות תמיד ברוח קטנה.' },
  { when: (f) => f.tropic && f.kind === 'wet', text: 'אחר הצהריים יירד כאן גשם, כמו אתמול, כמו מחר.' },
  { when: (f) => f.windy && isLand(f), text: 'הרוח לא נחה כאן אף פעם, ואין עץ אחד שיגיד לה כמה היא חזקה.' },
  { when: (f) => f.windy && isSea(f), text: 'הרוח קורעת מהגלים את הכתרים ומפזרת אותם.' },
  { when: (f) => f.kind === 'vent' && f.metres < 200, text: 'מעט אור יום עוד מגיע לכאן, ירוק ועייף, ונפגש עם האור החם שמלמטה.' },
  { when: (f) => f.kind === 'vent' && f.metres >= 200, text: 'רק שארית של אור מגיעה לכאן. את השאר עושות הארובות.' },
  { when: (f) => f.kind === 'vent', text: 'סביב הסדקים הסלע מתכסה בקרום צבעוני, כל פעם קצת יותר רחוק.' },
];

/** Remembers what was already said, so neighbouring places do not repeat each other. */
export interface PlaceMemory { said: Record<string, [number, number]>; recent: string[] }
export const newPlaceMemory = (): PlaceMemory => ({ said: {}, recent: [] });

/** The same place in the same conditions keeps its words; new places get the words used longest ago. */
export function describePlace(cell: number, f: PlaceFacts, mem: PlaceMemory): string {
  const fits = DETAIL.map((d, i) => ({ d, i })).filter(({ d }) => d.when(f));
  const key = `${cell}${f.night ? 'n' : 'd'}${f.kind}`;
  const known = mem.said[key];
  const age = (id: string): number => { const i = mem.recent.lastIndexOf(id); return i < 0 ? 1e6 : mem.recent.length - i; };
  const best = <T>(list: T[], id: (t: T) => string): T => list.reduce((a, b) => (age(id(b)) > age(id(a)) ? b : a));
  const opens = OPEN[f.kind].map((_, i) => i);
  const rotate = (n: number): number[] => opens.map((_, i) => opens[(i + n) % opens.length]!);
  const o = known ? known[0] : best(rotate(cell % opens.length), (i) => `${f.kind}${i}`);
  const stillTrue = known && fits.some(({ i }) => i === known[1]);
  const turn = fits.length ? cell % fits.length : 0;
  const d = stillTrue ? known[1] : fits.length ? best([...fits.slice(turn), ...fits.slice(0, turn)], ({ i }) => `d${i}`).i : -1;
  if (!known || !stillTrue) {
    mem.said[key] = [o, d];
    mem.recent.push(`${f.kind}${o}`, `d${d}`);
    if (mem.recent.length > 240) mem.recent.splice(0, mem.recent.length - 240);
    const keys = Object.keys(mem.said);
    if (keys.length > 400) delete mem.said[keys[0]!];
  }
  return OPEN[f.kind][o]! + (d >= 0 ? ' ' + DETAIL[d]!.text : '');
}
export const PLACE_PIECES = Object.values(OPEN).reduce((s, l) => s + l.length, 0) + DETAIL.length;
/** Every string, for checking that the typeface can draw all of them. */
export const allPlaceText = (): string[] => [...Object.values(OPEN).flat(), ...DETAIL.map((d) => d.text), ...Object.values(KIND_TITLE)];
