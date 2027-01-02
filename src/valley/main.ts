import { GL, loadSheet, type Sheet } from '../gfx/gl';
import { Herd } from './herd';
import { Dice, Land } from './land';
import { View, type Sheets } from './view';
/** A page that shows only the valley, for looking at the art. The app itself comes after the style is approved. */
const q = new URLSearchParams(location.search), dpr = devicePixelRatio || 1, S = Math.max(1, Math.round(Math.min(innerWidth, innerHeight) * dpr / 360)), W = Math.ceil(innerWidth * dpr / S), H = Math.ceil(innerHeight * dpr / S);
const canvas = document.querySelector('canvas')!; canvas.width = W * S; canvas.height = H * S; canvas.style.cssText = `width:${W * S / dpr}px;height:${H * S / dpr}px;image-rendering:pixelated;display:block`;
async function go(): Promise<void> {
  const gl = new GL(canvas, q.has('test')), L = (n: string, r = false): Promise<Sheet> => loadSheet(gl, `art/${n}`, r);
  const [t13, t26, tr26, tr13, tr7, tr4, l13, l26, g13, g26, cl] = await Promise.all([L('trike-13'), L('trike-26'), L('trees-26'), L('trees-13'), L('trees-7'), L('trees-4'), L('low-13'), L('low-26'), L('ground-13', true), L('ground-26', true), L('clouds')]);
  const sets: Record<13 | 26, Sheets> = { 13: { trike: t13, trees: tr13, low: l13, ground: g13, far: [tr7, tr4, tr4], clouds: cl }, 26: { trike: t26, trees: tr26, low: l26, ground: g26, far: [tr13, tr7, tr4], clouds: cl } };
  const d = new Dice(Number(q.get('seed') ?? 7)), land = new Land(Number(q.get('land') ?? 5)), herd = new Herd(land, d); for (const [x, z, h] of [[41, 12, 0.1], [53, 20, Math.PI - 0.2], [31, 22, -0.2]] as const) { land.clear(x, z); herd.add(x, z, h); }
  const view = new View(gl, W, H, S, land, herd, sets); let follow = true;
  const step = (dt: number): void => { herd.step(dt); view.time += dt; if (follow) { const a = herd.all[0]!, lead = Math.cos(a.head) * 2; view.camX += (a.x + lead - view.camX) * (1 - Math.exp(-dt * 0.8)); view.camZ += (a.z - view.camZ) * (1 - Math.exp(-dt)); } const half = W / 2 / view.zoom; view.camX = Math.max(half, Math.min(150 - half, view.camX)); };
  Object.assign(window, { valley: { view, herd, land, step, follow: (v: boolean) => { follow = v; }, draw: () => view.draw() } });
  if (q.has('test')) { view.draw(); document.title = 'ready'; return; }
  canvas.onclick = () => { view.zoom = view.zoom === 13 ? 26 : 13; }; let last = performance.now(); const frame = (n: number): void => { step(Math.min(0.05, (n - last) / 1000)); last = n; view.draw(); requestAnimationFrame(frame); }; requestAnimationFrame(frame);
}
go().catch((e) => { console.error(e); document.title = 'error ' + e.message; });
