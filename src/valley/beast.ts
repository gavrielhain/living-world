import type { Act } from '../beast/species';
import type { Spot } from './way';
export type Kind = 'trike' | 'rex' | 'edmo' | 'anky' | 'quetz';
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
export interface Nature { /** half the width of the body, metres */ r: number; /** tonnes */ mass: number; /** most it can turn: standing, and sideways pull when fast */ turn: number; grip: number; push: number; brake: number; /** how long it can run, seconds */ breath: number; /** meat, or plants */ meat: boolean; herd: boolean; title: [string, string]; young: [string, string] }
export const NATURE: Record<Kind, Nature> = {
  trike: { r: 1.05, mass: 8, turn: 0.42, grip: 2.6, push: 1.7, brake: 2.2, breath: 22, meat: false, herd: true, title: ['טריצרטופס', 'טריצרטופסית'], young: ['גור טריצרטופס', 'גורת טריצרטופס'] },
  rex: { r: 0.85, mass: 8.5, turn: 0.50, grip: 2.9, push: 2.4, brake: 2.6, breath: 15, meat: true, herd: false, title: ['טירנוזאורוס', 'טירנוזאורית'], young: ['טירנוזאורוס צעיר', 'טירנוזאורית צעירה'] },
  edmo: { r: 0.80, mass: 5.6, turn: 0.55, grip: 3.3, push: 2.6, brake: 2.6, breath: 30, meat: false, herd: true, title: ['אדמונטוזאורוס', 'אדמונטוזאורית'], young: ['גור אדמונטוזאורוס', 'גורת אדמונטוזאורוס'] },
  anky: { r: 1.10, mass: 6, turn: 0.45, grip: 1.6, push: 0.9, brake: 1.5, breath: 20, meat: false, herd: false, title: ['אנקילוזאורוס', 'אנקילוזאורית'], young: ['גור אנקילוזאורוס', 'גורת אנקילוזאורוס'] },
  quetz: { r: 0.45, mass: 0.22, turn: 0.9, grip: 3.5, push: 2.0, brake: 2.5, breath: 40, meat: true, herd: false, title: ['קצלקואטלוס', 'קצלקואטלית'], young: ['קצלקואטלוס צעיר', 'קצלקואטלית צעירה'] },
};
/** The word that fits: male or female. */
export const he = (b: { male: boolean }, m: string, f: string): string => (b.male ? m : f);
export const small = (b: Beast): boolean => b.size < 0.72;
export const titleOf = (b: Beast): string => (small(b) ? NATURE[b.kind].young : NATURE[b.kind].title)[b.male ? 0 : 1];
