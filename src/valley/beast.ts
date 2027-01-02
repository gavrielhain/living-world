import type { Act } from '../beast/species';
import type { Spot } from './way';
export type Kind = 'trike' | 'rex' | 'edmo' | 'anky' | 'quetz' | 'mammoth' | 'bison' | 'mega' | 'rhino' | 'lion';
export type What = 'rest' | 'graze' | 'drink' | 'join' | 'guard' | 'sleep' | 'follow' | 'play' | 'flee' | 'stand' | 'stalk' | 'chase' | 'feed' | 'roam' | 'retreat' | 'fly' | 'land' | 'peck' | 'mourn' | 'led';
export interface Goal { what: What; x: number; z: number; head?: number; who?: number; /** which plant */ thing?: number; /** a landing that was missed: once more around */ round?: boolean; /** since when it has been close to the place */ near?: number; /** how it hurries: 0 walking .. 1 running */ run: number; there: boolean; since: number; /** what anyone who touches the animal can read */ why: string }
export interface Wound { by: Kind | 'sky' | 'hand'; who?: number; evening: number; where: 'leg' | 'side' | 'neck' | 'tail'; /** 1 fresh .. 0 a scar */ fresh: number }
export interface Beast {
  id: number; kind: Kind; name: string; male: boolean; /** years */ age: number; size: number; mother?: number; father?: number;
  x: number; z: number; /** height above the ground */ y: number; head: number; v: number; spin: number;
  hunger: number; thirst: number; tired: number; wind: number; hp: number; fear: number; wounds: Wound[];
  goal?: Goal; act: Act; /** an act that must end by itself */ until: number; /** when it thinks again */ next: number; path: Spot[]; planned: number; waits: number;
  /** where it last saw danger */ danger?: { x: number; z: number; at: number; who: number }; /** a blow on its way */ blow?: { at: number; who: number };
  dead?: { at: number; evening: number; by?: number; how: 'hunt' | 'wounds' | 'lightning' | 'hand' | 'age' | 'alone' }; meat: number; fall: number;
  frozen: number; flap: number; beat: number; /** how long this hunt may go on */ tries: number; /** the evening it was born in the valley, or -1 when it came grown */ born: number; /** what it once did or saw, counted */ did: Record<string, number>;
}
export interface Nature {
  /** half the width of the body, in steps of its place */ r: number; /** tonnes */ mass: number; /** most it can turn: standing, and sideways pull when fast */ turn: number; grip: number; push: number; brake: number; /** how long it can run, seconds */ breath: number; /** meat, or plants */ meat: boolean; herd: boolean; title: [string, string]; young: [string, string];
  /** chases others */ hunts?: boolean; flies?: boolean; /** how the grown answer a hunter: a line before the young, or alone with the weapon to him; the rest run */ guards?: 'line' | 'alone'; /** the hunter goes for a grown one only when hungrier than this */ hard?: number; /** how much a hunter likes it, and how much its herd keeps him away */ prey?: number; shield?: number;
  /** a blow: how long it takes, how deep it cuts, how far behind the hips it lands when it is the tail's, what its button says */ blow: [number, number]; tail?: number; strike: string; /** how much of a blow gets through */ armour?: number;
  /** how others speak of it when they fear it */ feared?: string;
  /** most and fewest in one valley, the years it becomes a parent and grows old, how fast it grows, years between two young of one mother, most births in one evening, and how likely one is. Estimates, not measured facts. */ most: number; few: number; span: [number, number]; grow: number; apart: number; litter: number; births: number;
}
export const NATURE: Record<Kind, Nature> = {
  trike: { r: 1.05, mass: 8, turn: 0.42, grip: 2.6, push: 1.7, brake: 2.2, breath: 22, meat: false, herd: true, title: ['טריצרטופס', 'טריצרטופסית'], young: ['גור טריצרטופס', 'גורת טריצרטופס'], guards: 'line', shield: 0.5, blow: [0.9, 0.12], strike: 'לנגוח', most: 8, few: 4, span: [8, 33], grow: 4.5, apart: 1.5, litter: 1, births: 0.62 },
  rex: { r: 0.85, mass: 8.5, turn: 0.50, grip: 2.9, push: 2.4, brake: 2.6, breath: 15, meat: true, herd: false, title: ['טירנוזאורוס', 'טירנוזאורית'], young: ['טירנוזאורוס צעיר', 'טירנוזאורית צעירה'], hunts: true, blow: [1.0, 0.34], strike: 'לנשוך', feared: 'הטירנוזאורוס', most: 3, few: 1, span: [14, 29], grow: 7, apart: 4, litter: 1, births: 0.3 },
  edmo: { r: 0.80, mass: 5.6, turn: 0.55, grip: 3.3, push: 2.6, brake: 2.6, breath: 30, meat: false, herd: true, title: ['אדמונטוזאורוס', 'אדמונטוזאורית'], young: ['גור אדמונטוזאורוס', 'גורת אדמונטוזאורוס'], prey: 0.45, blow: [0.9, 0.07], tail: 4, strike: 'להכות', most: 9, few: 4, span: [6, 24], grow: 3.8, apart: 1.5, litter: 2, births: 0.62 },
  anky: { r: 1.10, mass: 6, turn: 0.45, grip: 1.6, push: 0.9, brake: 1.5, breath: 20, meat: false, herd: false, title: ['אנקילוזאורוס', 'אנקילוזאורית'], young: ['גור אנקילוזאורוס', 'גורת אנקילוזאורוס'], guards: 'alone', hard: 0.92, blow: [0.7, 0.17], tail: 3.3, strike: 'להכות', armour: 0.18, most: 2, few: 1, span: [9, 32], grow: 4.5, apart: 1.5, litter: 1, births: 0.62 },
  quetz: { r: 0.45, mass: 0.22, turn: 0.9, grip: 3.5, push: 2.0, brake: 2.5, breath: 40, meat: true, herd: false, title: ['קצלקואטלוס', 'קצלקואטלית'], young: ['קצלקואטלוס צעיר', 'קצלקואטלית צעירה'], flies: true, blow: [0.6, 0.1], strike: 'לנקר', most: 3, few: 2, span: [6, 26], grow: 3, apart: 1.5, litter: 1, births: 0.62 },
  mammoth: { r: 1.30, mass: 6, turn: 0.45, grip: 2.7, push: 1.7, brake: 2.2, breath: 26, meat: false, herd: true, title: ['זכר ממותה', 'ממותה'], young: ['גור ממותות', 'גורת ממותות'], guards: 'line', hard: 2, shield: 0.6, blow: [0.9, 0.12], strike: 'להכות בחטים', most: 7, few: 4, span: [13, 52], grow: 8, apart: 4, litter: 1, births: 0.45 },
  bison: { r: 0.66, mass: 0.9, turn: 0.75, grip: 4.6, push: 3.2, brake: 3.2, breath: 30, meat: false, herd: true, title: ['ביזון', 'נקבת ביזון'], young: ['עגל ביזון', 'עגלת ביזון'], prey: 0.35, shield: 0.16, blow: [0.75, 0.14], strike: 'לנגוח', most: 8, few: 5, span: [3, 19], grow: 2.2, apart: 1.1, litter: 2, births: 0.75 },
  mega: { r: 0.52, mass: 0.58, turn: 0.95, grip: 5.6, push: 4.0, brake: 4.0, breath: 32, meat: false, herd: true, title: ['אייל ענק', 'איילה ענקית'], young: ['עופר אייל ענק', 'עופרת אייל ענק'], prey: 0.45, shield: 0.08, blow: [0.8, 0.10], strike: 'לנגוח', most: 6, few: 3, span: [3, 16], grow: 1.9, apart: 1.1, litter: 2, births: 0.55 },
  rhino: { r: 0.82, mass: 2, turn: 0.55, grip: 3.2, push: 2.2, brake: 2.6, breath: 22, meat: false, herd: false, title: ['קרנף צמרי', 'קרנפה צמרית'], young: ['גור קרנף צמרי', 'גורת קרנף צמרי'], guards: 'alone', hard: 1.5, blow: [0.8, 0.17], strike: 'לנגוח', armour: 0.6, most: 2, few: 1, span: [7, 38], grow: 4, apart: 3, litter: 1, births: 0.4 },
  lion: { r: 0.40, mass: 0.25, turn: 1.1, grip: 6.4, push: 4.4, brake: 4.4, breath: 13, meat: true, herd: false, title: ['אריה מערות', 'לביאת מערות'], young: ['גור אריות', 'גורת אריות'], hunts: true, blow: [0.6, 0.55], strike: 'לנשוך', feared: 'האריה', most: 3, few: 1, span: [3.5, 14], grow: 2.1, apart: 2, litter: 1, births: 0.4 },
};
export const hunter = (k: Kind): boolean => !!NATURE[k].hunts;
/** The word that fits: male or female. */
export const he = (b: { male: boolean }, m: string, f: string): string => (b.male ? m : f);
export const small = (b: Beast): boolean => b.size < 0.72;
export const titleOf = (b: Beast): string => (small(b) ? NATURE[b.kind].young : NATURE[b.kind].title)[b.male ? 0 : 1];
