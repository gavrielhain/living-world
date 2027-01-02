import type { PAINTS } from '../gfx/palette';
import type { Beast, Kind } from './beast';
import type { Dice, Land } from './land';
/** Puts one of them into a new place, on the nearest free ground. */
export type Put = (kind: Kind, x: number, z: number, male: boolean, age: number, more?: Partial<Beast>) => Beast;
/** One kind of place: who lives there, what grows there, and how it is drawn. The river, the paths and the minds are the same everywhere.
 *  Lengths are in steps of the place, not in metres: a place of small animals has shorter steps (UNIT in src/beast/species.ts). */
export interface Realm {
  id: string; paint: keyof typeof PAINTS; /** folder of its plants and ground */ art: string; kinds: Kind[]; /** how high its trees are, in steps */ tall: Record<string, number>;
  /** What falls from a heavy cloud. */ snow: boolean;
  say: { where: string; /** how low the sun is, from high to gone */ light: [string, string, string, string]; fall: { name: string; now: string; done: string } };
  /** Names of low plants: the belt on the other bank, and the leaves close to us. */ belt: string[]; sets: { trees: string; low: string };
  plant: (land: Land, d: Dice, put: (set: 'trees' | 'low', name: string, x: number, z: number, r: number, food?: number) => void) => void;
  /** The first evening. Gives back whose life is told first. */ begin: (put: Put, d: Dice) => number;
  /** Where each kind is on a new evening. */ homes: (d: Dice) => Partial<Record<Kind, number>>;
}
const W = 240;
const HELL: Realm = {
  say: { where: 'עמק הל קריק, לפני כ־67 מיליון שנה, בסוף תור הקרטיקון. היום זו מונטנה שבארצות הברית.', light: ['השמש עוד גבוהה', 'השמש יורדת', 'השמש נוגעת ביער', 'עוד רגע חושך'], fall: { name: 'גשם', now: 'יורד גשם', done: 'עננים נאספים מעל הנהר.' } },
  id: 'hell', paint: 'valley', art: '', kinds: ['trike', 'rex', 'edmo', 'anky', 'quetz'], snow: false, belt: ['bush0', 'herb3', 'bush1', 'herb2', 'bush0', 'fern3'], sets: { trees: 'trees', low: 'low' },
  tall: { broad0: 17, broad1: 13, broad2: 20, broad3: 15, con0: 27, con1: 22, con2: 31, palm0: 9, palm1: 6 },
  plant(land, d, put) {
    const { things, bank } = { things: land.things, bank: land.bank };
    // trees stand in groves, with open ground between them
    for (const g of [8, 30, 76, 104, 138, 171, 205, 231]) { const n = 2 + Math.floor(d.next() * 2); for (let i = 0; i < n; i++) { const x = g + d.in(-9, 9), name = d.pick(['broad0', 'broad1', 'broad2', 'broad3', 'con0', 'con1', 'palm0', 'palm1']), z = Math.min(bank(x) - 2, d.in(24, 32)), by = (r: number): boolean => things.some((t) => t.set === 'trees' && Math.hypot(t.x - x, t.z - z) < r); if (by(7.5) && !by(2.4)) continue; put('trees', name, x, z, 1.1); } }
    for (const t of things.slice()) for (let i = 0; i < 4; i++) put('low', d.pick(['fern0', 'fern1', 'fern2', 'herb0', 'herb1', 'bush0']), t.x + d.in(-3.5, 3.5), t.z + d.in(-1.6, 1.2), 0.3);
    for (let i = 0; i < 24; i++) { const x = (i + d.next()) * W / 24, z = d.in(3, 27); put('low', d.pick(['herb2', 'herb3', 'bush1', 'herb3', 'bush2']), x, z, 0.8, 1); for (let k = 0; k < 3; k++) put('low', d.pick(['herb0', 'herb1', 'fern0', 'fern1']), x + d.in(-3, 3), z + d.in(-2, 2), 0.2); }
    for (let i = 0; i < 112; i++) { const x = d.in(0, W); put('low', d.pick(['reed0', 'reed1', 'reed2', 'reed3', 'herb0']), x, bank(x) + d.in(-0.9, 0.7), 0.2); }
    stones(land, d, put); put('low', 'log0', 52, 29.5, 2.2); put('low', 'log1', 93, 9, 1.6); put('low', 'log0', 184, 12, 2.2);
    for (let i = 0; i < 205; i++) land.front.push({ x: d.in(-20, W * 1.35), z: -d.in(0, 9), set: 'low', name: d.pick(['fern2', 'fern3', 'bush0', 'bush1', 'bush2', 'herb3', 'fern3']), r: 0, phase: d.in(0, 6) });
    land.front.sort((a, b) => b.z - a.z);
    for (let i = 0; i < 144; i++) { const x = d.in(0, W), z = d.in(1, 31); put('low', d.pick(['herb0', 'fern0', 'herb1', 'fern1', 'herb0', 'rock0']), x, z, 0.1); }
    const ROWS: [number, number, string[]][] = [[2.9, 300, ['broad0', 'broad1', 'broad2', 'broad3', 'con0', 'con1', 'broad2', 'palm0']], [2.1, 300, ['broad0', 'broad2', 'broad3', 'con0', 'con2', 'con1']], [1.4, 300, ['con0', 'con1', 'con2', 'broad0', 'broad2']]];
    ROWS.forEach(([gap, wide, kinds], i) => { for (let x = -60; x < wide; x += gap * d.in(0.5, 1.9) * (i ? 1 : 1.6)) { const gap = [[49, 69], [57, 79], [60, 95]][i]!; if (i < 2 && ((x > gap[0]! && x < gap[1]!) || Math.sin(x * 0.055 + 3.4 + i) + 0.4 * Math.sin(x * 0.13) > 0.95)) continue; const name = i === 2 && x > gap[0]! && x < gap[1]! ? d.pick(['broad1', 'broad3', 'palm1']) : d.pick(kinds); land.far[i]!.push({ x, z: 0, set: 'trees', name, r: 0, phase: d.in(0, 6), tall: land.tall(name) }); } });
  },
  begin(put, d) {
    const t1 = put('trike', 58, 13, false, 19), t2 = put('trike', 68, 20, true, 24); put('trike', 48, 20, false, 15); const hero = put('trike', 62, 6, false, 1.1, { mother: t1.id, father: t2.id }); put('trike', 75, 11, true, 6.5, { mother: t1.id, father: t2.id });
    const e1 = put('edmo', 118, 15, false, 17); put('edmo', 128, 22, false, 13); const e2 = put('edmo', 132, 9, true, 21); put('edmo', 108, 23, true, 9); put('edmo', 121, 8, false, 1.3, { mother: e1.id, father: e2.id });
    put('anky', 92, 21, true, 22); const r = put('rex', 205, 18, false, 20, { hunger: 0.42 }); put('rex', 214, 12, true, 8, { mother: r.id, hunger: 0.4 }); put('quetz', 88, 29, false, 11); const q = put('quetz', 30, 24, true, 14); q.y = 13; q.v = 10; q.hunger = 0.2; q.goal = { what: 'fly', x: 90, z: 30, run: 1, there: false, since: 0, why: 'דואה על האוויר החם ומחפש מזון מלמעלה' }; void d;
    return hero.id;
  },
  homes(d) { const a = d.in(38, 80), b = a + d.in(48, 66), flip = d.next() < 0.5; return { trike: flip ? a : b, edmo: flip ? b : a, anky: (a + b) / 2, rex: d.next() < 0.5 && a > 60 ? 12 : W - 18, quetz: d.in(40, 180) }; },
};
function stones(land: Land, d: Dice, put: (set: 'trees' | 'low', name: string, x: number, z: number, r: number, food?: number) => void): void { for (let i = 0; i < 25; i++) { const k = Math.floor(d.next() * 4), x = d.in(0, W); const z = d.next() < 0.5 ? land.bank(x) + d.in(-1, 1.5) : d.in(2, 30); if (land.things.some((t) => t.r > 0.45 && Math.hypot(t.x - x, t.z - z) < t.r + 6)) continue; put('low', 'rock' + k, x, z, 0.5 + 0.35 * k); } }
/** The valley of the upper Rhine, some 35 thousand years ago: a dry cold plain of grass, with few trees. Facts: docs/facts/ice-age.md */
const ICE: Realm = {
  say: { where: 'עמק הריין העליון, לפני כ־35 אלף שנה, בעידן הקרח האחרון. היום זה הגבול בין גרמניה לצרפת.', light: ['שמש נמוכה וקרה', 'האור נעשה זהוב', 'השמש נוגעת בהרים', 'עוד רגע חושך, והקור איתו'], fall: { name: 'שלג', now: 'יורד שלג', done: 'ענני שלג נאספים מעל הנהר.' } },
  id: 'ice', paint: 'steppe', art: 'steppe/', kinds: ['mammoth', 'bison', 'mega', 'rhino', 'lion'], snow: true, belt: ['grass2', 'sage1', 'grass3', 'willow1', 'grass2', 'grass3'], sets: { trees: 'trees', low: 'low' },
  tall: { pine0: 14, pine1: 17, pine2: 11, birch0: 9, birch1: 7 },
  plant(land, d, put) {
    const { things, bank } = { things: land.things, bank: land.bank };
    for (const g of [26, 101, 166, 226]) { const n = 1 + Math.floor(d.next() * 2.4); for (let i = 0; i < n; i++) { const x = g + d.in(-8, 8), z = Math.min(bank(x) - 2.4, d.in(24, 31)); if (things.some((t) => t.set === 'trees' && Math.hypot(t.x - x, t.z - z) < 5)) continue; put('trees', d.pick(['pine0', 'pine1', 'pine2', 'birch0', 'birch1']), x, z, 0.9); } }
    for (const t of things.slice()) for (let i = 0; i < 4; i++) put('low', d.pick(['grass1', 'grass2', 'willow0', 'sage0']), t.x + d.in(-3.5, 3.5), t.z + d.in(-1.6, 1.2), 0.3);
    for (let i = 0; i < 30; i++) { const x = (i + d.next()) * W / 30, z = d.in(3, 27); put('low', d.pick(['grass3', 'willow1', 'grass3', 'sage1', 'grass2', 'willow0']), x, z, 0.8, 1); for (let k = 0; k < 4; k++) put('low', d.pick(['grass0', 'grass1', 'grass2', 'sage0']), x + d.in(-3, 3), z + d.in(-2, 2), 0.2); }
    for (let i = 0; i < 90; i++) { const x = d.in(0, W); put('low', d.pick(['grass0', 'grass1', 'sedge0', 'sedge1', 'sedge0']), x, bank(x) + d.in(-1.2, 0.5), 0.2); }
    stones(land, d, put); put('low', 'log0', 72, 30.5, 2.0);
    for (let i = 0; i < 205; i++) land.front.push({ x: d.in(-20, W * 1.35), z: -d.in(0, 9), set: 'low', name: d.pick(['grass2', 'grass3', 'sage1', 'grass3', 'grass2', 'willow1']), r: 0, phase: d.in(0, 6) });
    land.front.sort((a, b) => b.z - a.z);
    for (let i = 0; i < 240; i++) put('low', d.pick(['grass0', 'grass1', 'grass0', 'grass2', 'sage0', 'rock0']), d.in(0, W), d.in(1, 32), 0.1);
    ([[17, ['pine0', 'pine2', 'birch0', 'birch1']], [11, ['pine0', 'pine1', 'pine2', 'birch0']], [4.5, ['pine0', 'pine1', 'pine2']]] as [number, string[]][]).forEach(([gap, kinds], i) => { for (let x = -60; x < 300; x += gap * d.in(0.25, 1.9)) { if (Math.sin(x * 0.047 + 1.7 * i) < [0.1, -0.1, -0.35][i]!) continue; const name = d.pick(kinds); land.far[i]!.push({ x, z: 0, set: 'trees', name, r: 0, phase: d.in(0, 6), tall: land.tall(name) }); } });
  },
  begin(put, d) {
    const m1 = put('mammoth', 58, 13, false, 27), m2 = put('mammoth', 74, 21, true, 33); put('mammoth', 46, 20, false, 21); const hero = put('mammoth', 62, 6, false, 1.4, { mother: m1.id, father: m2.id }); put('mammoth', 69, 9, true, 7.5, { mother: m1.id, father: m2.id });
    const b1 = put('bison', 120, 15, false, 8); put('bison', 129, 22, false, 6); const b2 = put('bison', 133, 9, true, 9); put('bison', 111, 23, true, 3.2); put('bison', 123, 8, true, 0.7, { mother: b1.id, father: b2.id });
    const e1 = put('mega', 163, 13, false, 7), e2 = put('mega', 171, 20, true, 9); put('mega', 155, 21, false, 5); put('mega', 166, 8, false, 0.7, { mother: e1.id, father: e2.id });
    put('rhino', 93, 20, false, 16); const l = put('lion', 216, 18, false, 7, { hunger: 0.42 }); put('lion', 222, 12, true, 1.3, { mother: l.id, hunger: 0.4 }); void d; return hero.id;
  },
  homes(d) { const a = d.in(46, 76), b = a + d.in(44, 58), flip = d.next() < 0.5, left = d.next() < 0.5; return { mammoth: flip ? a : b, bison: flip ? b : a, rhino: (a + b) / 2, lion: left ? 12 : W - 16, mega: left ? W - 30 : 20 }; },
};
export const REALMS: Record<string, Realm> = { hell: HELL, ice: ICE };
export const realmOf = (id: string | undefined): Realm => REALMS[id ?? 'hell'] ?? HELL;
