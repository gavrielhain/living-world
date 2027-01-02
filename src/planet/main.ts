import { GL } from '../gfx/gl';
import { Globe } from './globe';
import { Maps } from './maps';
/** A page that shows only the Earth, for looking at it: planet.html?w=361&h=801. */
const q = new URLSearchParams(location.search), c = document.querySelector('canvas')!, W = Number(q.get('w') ?? 361), H = Number(q.get('h') ?? 801); c.width = W; c.height = H; c.style.cssText = 'image-rendering:pixelated;display:block';
async function go(): Promise<void> { const maps = await Maps.open(), g = new Globe(new GL(c, true), W, H, 1, maps); Object.assign(window, { planet: { g, maps, show: async (o: Partial<Globe>) => { Object.assign(g, o); await g.load(); await new Promise((r) => setTimeout(r, 30)); g.draw(); } } }); document.title = 'ready'; }
go().catch((e) => { console.error(e); document.title = 'error ' + e.message; });
