import { smooth } from '../art/bitmap';

/** Planet scale for zoom 0 (whole ball) .. 2 (a close map). */
export function planetZoom(z: number, w: number, h: number): { r: number; morph: number; cx: number; cy: number } {
  const base = Math.min(w * 0.415, h * 0.36);
  const r = z < 1 ? base * Math.pow(2.6, z) : base * 2.6 * Math.pow(3.6, z - 1);
  return { r, morph: smooth(0.3, 1, z), cx: Math.floor(w / 2), cy: Math.floor(h / 2) };
}
