import { GL, loadSheet, type Sheet } from '../gfx/gl';
import type { Life } from './life';
import { loadSkins, View, type Sheets } from './view';
/** The canvas at whole steps of the screen's own pixels. */
export function measure(canvas: HTMLCanvasElement): { W: number; H: number; S: number } { const dpr = devicePixelRatio || 1, S = Math.max(1, Math.round((Math.min(innerWidth, innerHeight) * dpr) / 360)), W = Math.ceil((innerWidth * dpr) / S), H = Math.ceil((innerHeight * dpr) / S); if (canvas.width !== W * S || canvas.height !== H * S) { canvas.width = W * S; canvas.height = H * S; canvas.style.width = `${(W * S) / dpr}px`; canvas.style.height = `${(H * S) / dpr}px`; } return { W, H, S }; }
/** Everything the valley needs to be drawn. Whatever was made after this on the same GL is let go when a view is made. */
export async function openView(canvas: HTMLCanvasElement, life: Life, keep = false, gl = new GL(canvas, keep)): Promise<(l: Life) => View> {
  const L = (n: string, r = false): Promise<Sheet> => loadSheet(gl, `art/${n}`, r);
  const [skins, tr26, tr13, tr7, tr4, l13, l26, g13, g26, cl] = await Promise.all([loadSkins(gl), L('trees-26'), L('trees-13'), L('trees-7'), L('trees-4'), L('low-13'), L('low-26'), L('ground-13', true), L('ground-26', true), L('clouds')]);
  const sets: Record<13 | 26, Sheets> = { 13: { trees: tr13, low: l13, ground: g13, far: [tr7, tr4, tr4], clouds: cl }, 26: { trees: tr26, low: l26, ground: g26, far: [tr13, tr7, tr4], clouds: cl } }; void life; const base = gl.made.length;
  return (l) => { gl.drop(base); const { W, H, S } = measure(canvas); return new View(gl, W, H, S, l, sets, skins); };
}
