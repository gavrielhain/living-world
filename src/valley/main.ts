import { Life } from './life';
import { GL } from '../gfx/gl';
import { Studio } from './load';
/** A page that shows only the valley, for looking at the art and at what they do. */
const q = new URLSearchParams(location.search), canvas = document.querySelector('canvas')!; canvas.style.cssText = 'image-rendering:pixelated;display:block';
async function go(): Promise<void> {
  const life = Life.begin(Number(q.get('seed') ?? 7), q.get('realm') ?? 'hell'), studio = new Studio(canvas, new GL(canvas, true)); await studio.need(life.realm.id); const view = studio.view(life); let who = Number(q.get('who') ?? 1);
  const step = (dt: number): void => { life.step(dt); view.time += dt; const a = life.get(who); if (a) { const lead = Math.cos(a.head) * 2; view.camX += (a.x + lead - view.camX) * (1 - Math.exp(-dt * 1.2)); view.camZ += (a.z - view.camZ) * (1 - Math.exp(-dt)); } view.bound(); };
  Object.assign(window, { valley: { view, life, step, follow: (id: number) => { who = id; }, draw: () => view.draw() } });
  view.draw(); document.title = 'ready'; if (q.has('test')) return;
  canvas.onclick = () => { view.zoom = view.zoom === 13 ? 26 : 13; }; let last = performance.now(); const frame = (n: number): void => { step(Math.min(0.05, (n - last) / 1000)); last = n; view.draw(); requestAnimationFrame(frame); }; requestAnimationFrame(frame);
}
go().catch((e) => { console.error(e); document.title = 'error ' + e.message; });
