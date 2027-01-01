import { placeSolid } from '../art/envs';
import { PORE_H, PORE_W } from '../art/pore';
import type { Env, PaintedScene } from '../art/vent-field';
import type { Arena } from './stage';

const LAND: Env[] = ['shore', 'forest', 'plain', 'desert', 'tundra'];
export const isLand = (e: Env): boolean => LAND.includes(e);
/** What a painted place means for those who live in it. */
export function arenaOf(s: PaintedScene): Arena {
  const f = s.floor, top = f ? 0 : s.h - 130;
  return {
    w: s.w, h: s.h, medium: isLand(s.env) ? 'air' : 'water', bottom: s.h - 12,
    floor: f ? (x) => f[((Math.floor(x) % s.w) + s.w) % s.w]! : () => top,
    solid: () => false, rocks: s.rocks ?? [], perches: s.perches ?? [], vents: s.layers[2]!.vents.filter((v) => v.r > 4).map((v) => ({ x: v.x, y: v.y, r: v.r })),
  };
}
/** Between the grains: cells swim around what is solid. */
export function poreArena(env: Env, seed: number, vents: { x: number; y: number; r: number }[]): Arena {
  return { w: PORE_W, h: PORE_H, medium: 'pore', bottom: PORE_H - 30, floor: () => PORE_H - 30, solid: (x, y) => y < 30 || y > PORE_H - 30 || placeSolid(env, seed, x, y), rocks: [], perches: [], vents };
}
