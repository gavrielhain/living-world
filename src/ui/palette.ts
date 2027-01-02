/**
 * Master palette. Every pixel in the game is one of these colours.
 * 12 ramps x 8 steps, dark -> light. Hue always shifts: shadows drift toward
 * violet/indigo, lights drift toward the warm haze of the young sky.
 */
export const RAMPS = {
  abyss: ['#0a0716', '#120e2c', '#1a1b45', '#1f2f61', '#264d7c', '#307396', '#4aa0a6', '#8fd0b4'],
  lagoon: ['#08101f', '#0c1f33', '#0f3546', '#145256', '#22755f', '#46a06c', '#8aca80', '#d6eda4'],
  ember: ['#1c0a20', '#3d0f30', '#701a35', '#ab3130', '#dc592c', '#f58f38', '#fdc660', '#fff2b4'],
  basalt: ['#0e0a1a', '#1a1329', '#2b1f3a', '#43304b', '#61485a', '#876665', '#b48d76', '#e2c094'],
  stone: ['#0f1020', '#1a1e36', '#28304c', '#3b4863', '#566779', '#7a8c90', '#aab7a6', '#e0e2c4'],
  ochre: ['#190f1f', '#31192c', '#542b32', '#7f4a34', '#ad7238', '#d69e48', '#f0ca6c', '#fdf0b6'],
  coral: ['#1c0a2a', '#3a1044', '#66195a', '#9b296b', '#cd4a74', '#ee7c82', '#fcb1a0', '#ffe5cd'],
  mint: ['#07182a', '#0a2f40', '#0e4e52', '#1a7663', '#38a377', '#74cd90', '#b8edb0', '#f2ffe2'],
  violet: ['#120a2c', '#251550', '#40227a', '#6338a4', '#8d58c6', '#b583dd', '#dab4ee', '#f7e4fb'],
  ice: ['#171c40', '#273767', '#3f5c8f', '#6289b4', '#90b5cf', '#bfdae0', '#e4f1ec', '#ffffff'],
  haze: ['#180b24', '#351432', '#61233a', '#944040', '#c56a48', '#e69b5e', '#f6c888', '#fdedc4'],
  leaf: ['#0b1420', '#11292c', '#1a4731', '#2e6b36', '#558f3a', '#8bb449', '#c4d566', '#f1f0a6'],
} as const;

export type RampName = keyof typeof RAMPS;
export const RAMP_NAMES = Object.keys(RAMPS) as RampName[];
export const STEPS = 8;

/** Ramp name -> numeric id used in index bitmaps (0 is reserved for "empty"). */
export const R = Object.fromEntries(RAMP_NAMES.map((n, i) => [n, i + 1])) as Record<RampName, number>;

const hex = (h: string): [number, number, number] => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

/** RGB table indexed by [(rampId - 1) * 8 + step] * 3. */
export const PALETTE_RGB = new Uint8Array(RAMP_NAMES.length * STEPS * 3);
RAMP_NAMES.forEach((n, i) =>
  RAMPS[n].forEach((c, s) => PALETTE_RGB.set(hex(c), (i * STEPS + s) * 3)),
);

/** RGBA pixels for the palette texture: 8 wide, 16 high (unused rows are black). */
export function paletteTexturePixels(): Uint8Array {
  const out = new Uint8Array(8 * 16 * 4);
  for (let i = 0; i < 8 * 16; i++) out[i * 4 + 3] = 255;
  for (let i = 0; i < PALETTE_RGB.length / 3; i++) out.set(PALETTE_RGB.subarray(i * 3, i * 3 + 3), i * 4);
  return out;
}

export const css = (ramp: RampName, step: number): string => RAMPS[ramp][step]!;
