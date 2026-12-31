import { World, type WorldState } from './world';
import type { Terrain } from './terrain';

export type ToSim =
  | { type: 'create'; seed: string }
  | { type: 'load'; state: WorldState; terrain: Terrain }
  | { type: 'advance'; ticks: number }
  | { type: 'state'; ask: number }
  | { type: 'place'; ask: number; lat: number; lon: number };
export type FromSim =
  | { type: 'progress'; p: number }
  | { type: 'ready'; terrain: Terrain; state: WorldState; climate: Uint8Array; fresh: boolean }
  | { type: 'climate'; map: Uint8Array }
  | { type: 'answer'; ask: number; value: unknown }
  | { type: 'error'; message: string };

export interface PlaceNumbers { cell: number; temp: number; ice: number; wet: number; elev: number; sun: number; lat: number }

let world: World | undefined;
const post = (m: FromSim, move: Transferable[] = []): void => (self as unknown as Worker).postMessage(m, move);
let lastMap = -1;

self.onmessage = (e: MessageEvent<ToSim>) => {
  const m = e.data;
  try {
    if (m.type === 'create') {
      world = World.create(m.seed, (p) => post({ type: 'progress', p }));
      post({ type: 'ready', terrain: world.terrain, state: world.state, climate: world.climateMap(), fresh: true });
    } else if (m.type === 'load') {
      world = new World(m.state, m.terrain);
      post({ type: 'ready', terrain: world.terrain, state: world.state, climate: world.climateMap(), fresh: false });
    } else if (!world) return;
    else if (m.type === 'advance') {
      world.advance(m.ticks);
      const q = Math.floor(world.state.tick / 360);
      if (q !== lastMap) {
        lastMap = q;
        const map = world.climateMap();
        post({ type: 'climate', map }, [map.buffer as ArrayBuffer]);
      }
    } else if (m.type === 'state') post({ type: 'answer', ask: m.ask, value: world.state });
    else if (m.type === 'place') {
      const c = world.cellAt(m.lat, m.lon);
      const s = world.state;
      const value: PlaceNumbers = { cell: c, temp: s.temp[c]!, ice: s.ice[c]!, wet: s.wet[c]!, elev: world.elev[c]!, sun: World.sunlight(world.lat[c]!, world.day % 365), lat: world.lat[c]! };
      post({ type: 'answer', ask: m.ask, value });
    }
  } catch (err) {
    post({ type: 'error', message: String(err) });
  }
};
