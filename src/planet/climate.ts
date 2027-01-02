/** The air of every time. Sources and doubts: docs/facts/earth.md. All numbers are rounded, and before 540 million years ago they are guesses. */
const line = (p: [number, number][], ma: number): number => { let i = 0; while (i < p.length - 2 && p[i + 1]![0] <= ma) i++; const [a, u] = p[i]!, [b, v] = p[i + 1]!; return u + (v - u) * Math.max(0, Math.min(1, (ma - a) / (b - a))); };
/** Mean warmth of the whole Earth, in degrees. */
const WARM: [number, number][] = [[0, 14.5], [0.0117, 14], [0.019, 8.5], [0.026, 8.5], [0.06, 10], [0.12, 14.5], [1, 13], [3, 16.5], [14, 18], [17, 19.5], [28, 17.5], [34, 17.5], [39, 19.5], [50, 24], [54.5, 23], [55.6, 27], [57, 22], [65.9, 21], [66, 15], [66.1, 21], [70, 21.5], [84, 25], [93.5, 28], [100, 23], [111, 19], [118, 19], [123, 22], [128, 19], [145, 17.5], [165, 17.5], [183, 20], [190, 17.5], [201, 20], [225, 22], [242, 21.5], [249, 27], [252, 28], [252.5, 20], [265, 18.5], [285, 15], [300, 13.5], [325, 14], [345, 16.5], [359, 17.5], [372, 20], [383, 21.2], [397, 18.7], [420, 20], [432, 18], [443, 16], [444.5, 14], [446, 18], [460, 20], [480, 23], [500, 24], [540, 21], [570, 18], [579, 9], [582, 17], [634, 30], [635, -30], [650, -30], [651, 18], [659, 24], [660, -30], [717, -30], [719, 15], [800, 17], [1800, 18], [2200, 17], [2220, 0], [2300, 6], [2420, 10], [2500, 20], [3000, 22], [4000, 30], [4300, 60], [4400, 90], [4450, 400], [4600, 1200]];
/** Oxygen in the air, percent of it. */
const AIR: [number, number][] = [[0, 21], [50, 23], [100, 24], [150, 22], [200, 19], [245, 19], [255, 24], [280, 28], [300, 28], [330, 24], [360, 18], [385, 17], [410, 16], [430, 13], [450, 11], [480, 9], [510, 8], [540, 6], [580, 5], [700, 2], [800, 1], [1800, 0.6], [2100, 0.8], [2300, 0.4], [2400, 0.0005], [2450, 0], [4600, 0]];
export const warmth = (ma: number): number => line(WARM, ma), oxygen = (ma: number): number => line(AIR, ma);
/** How far plants have covered the land, 0 to 1. First small plants about 470 million years ago, first forests about 385. */
export const plants = (ma: number): number => line([[0, 1], [375, 1], [388, 0.82], [400, 0.5], [425, 0.22], [470, 0.05], [475, 0], [4600, 0]], ma);
/** How red the bare rock is: iron rusts only since there is oxygen. */
export const rust = (ma: number): number => line([[0, 1], [1900, 1], [2400, 0.1], [2500, 0], [4600, 0]], ma);
/** Melted rock: the first tens of millions of years. */
export const lava = (ma: number): number => line([[0, 0], [4380, 0], [4470, 1], [4600, 1]], ma);
/** The haze of a sky without oxygen. */
export const haze = (ma: number): number => line([[0, 0], [2200, 0], [2500, 0.8], [4300, 1], [4600, 1]], ma);
/** Mean warmth of a latitude at sea level: the warm belt changes little, the poles change much. */
export function belts(g: number): { hot: number; cold: number } { return { hot: 26 + (g < 0 ? g * 1.35 - 2 : (g - 14.5) * 0.55), cold: g < 0 ? -70 : -24 + (g - 14.5) * 3.1 }; }
