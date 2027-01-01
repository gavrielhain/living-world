import { buildGrid, latOf, lonOf, type Grid } from './grid';
import { adopt, type OldLife } from './adopt';
import { AGE_YEARS, Biota, type BiotaState } from './biota';
import { Folks, type FolkState } from './folk';
import { Rng } from './rng';
import { buildTerrain, heightAt, type Terrain } from './terrain';

/** One tick = one world minute. At x1 a planet day lasts two real minutes. */
export const TICKS_PER_DAY = 1440;
export const DAYS_PER_YEAR = 365;
export const TICKS_PER_SECOND_X1 = 12;
const CLIMATE_TICKS = 360;
export const START_YEARS_AGO = 3_800_000_000;
export const TILT = 0.38;

export interface Air { haze: number; oxygen: number; iron: number; warmth: number }

/** Everything that must survive a reload. Terrain is stored separately because it never changes. */
export interface WorldState {
  seed: string;
  tick: number;
  startYearsAgo: number;
  rng: [number, number, number, number];
  air: Air;
  temp: Float32Array;
  ice: Float32Array;
  wet: Float32Array;
  bio: BiotaState;
  folk: FolkState;
  coarse: boolean; // long steps ran; seasons must settle before days continue
}
/** A world as it is before life is added (also what version 0.1 saved). */
export type BareState = Omit<WorldState, 'bio' | 'coarse' | 'folk'> & Partial<Pick<WorldState, 'bio' | 'coarse' | 'folk'>> & { old?: OldLife };

let sharedGrid: Grid | undefined;
export const grid = (): Grid => (sharedGrid ??= buildGrid());

/** The planet as numbers: ~4,000 cells with climate, advanced in fixed steps so results never depend on frame rate. */
export class World {
  readonly g = grid();
  readonly lat: Float32Array;
  readonly lon: Float32Array;
  readonly elev: Float32Array;
  private readonly upwind: Int32Array;
  private readonly next: Float32Array;

  readonly state: WorldState;
  readonly bio: Biota;
  readonly folk: Folks;

  constructor(state: BareState, readonly terrain: Terrain, progress?: (p: number) => void) {
    this.state = state as WorldState;
    const { n, pos, near } = this.g;
    this.lat = new Float32Array(n);
    this.lon = new Float32Array(n);
    this.elev = new Float32Array(n);
    this.upwind = new Int32Array(n);
    this.next = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3]!, y = pos[i * 3 + 1]!, z = pos[i * 3 + 2]!;
      this.lat[i] = latOf(y);
      this.lon[i] = lonOf(x, z);
      this.elev[i] = heightAt(terrain, this.lat[i]!, this.lon[i]!);
    }
    for (let i = 0; i < n; i++) {
      // three wind belts per hemisphere, each bending toward the equator or the pole
      const a = Math.abs(this.lat[i]!);
      const east = a < 0.52 || a > 1.05 ? -1 : 1;
      const north = Math.sign(this.lat[i]!) * (a < 0.52 || a > 1.05 ? -0.35 : 0.35);
      let best = -9, pick = i;
      for (let k = 0; k < 6; k++) {
        const q = near[i * 6 + k]!;
        if (q < 0) continue;
        let dl = this.lon[q]! - this.lon[i]!;
        if (dl > Math.PI) dl -= Math.PI * 2;
        if (dl < -Math.PI) dl += Math.PI * 2;
        const s = -(dl * Math.cos(this.lat[i]!) * east + (this.lat[q]! - this.lat[i]!) * north);
        if (s > best) { best = s; pick = q; }
      }
      this.upwind[i] = pick;
    }
    state.coarse ??= false;
    if (!state.bio && state.old) {
      this.bio = adopt(this, state.old);
      state.bio = this.bio.s;
      delete state.old;
    } else if (!state.bio) {
      // let the climate settle before the first cell wakes up
      const settle = 5 * DAYS_PER_YEAR;
      if (!state.tick) for (let d = 0; d < settle; d++) {
        this.climate(d % DAYS_PER_YEAR, 1);
        if (d % 100 === 0) progress?.(d / settle);
      }
      this.bio = Biota.begin(this);
      state.bio = this.bio.s;
    } else this.bio = new Biota(this, state.bio);
    this.folk = new Folks(this, (state.folk ??= Folks.empty()));
  }

  static create(seed: string, progress?: (p: number) => void): World {
    const terrain = buildTerrain(seed, (p) => progress?.(p * 0.8));
    const rng = Rng.from('world:' + seed);
    const n = grid().n;
    const state: BareState = {
      seed, tick: 0, startYearsAgo: START_YEARS_AGO, rng: rng.s,
      air: { haze: rng.range(0.7, 1), oxygen: 0, iron: rng.range(0.65, 1), warmth: rng.range(-7, 7) },
      temp: new Float32Array(n), ice: new Float32Array(n), wet: new Float32Array(n),
    };
    for (let i = 0; i < n; i++) state.temp[i] = 32 - 52 * Math.pow(grid().pos[i * 3 + 1]!, 2);
    return new World(state, terrain, (p) => progress?.(0.8 + 0.2 * p));
  }

  get day(): number {
    return Math.floor(this.state.tick / TICKS_PER_DAY);
  }

  advance(ticks: number): void {
    const s = this.state;
    if (s.coarse) this.settle();
    const end = s.tick + ticks;
    for (let step = Math.floor(s.tick / CLIMATE_TICKS) + 1; step * CLIMATE_TICKS <= end; step++) this.climate(((step * CLIMATE_TICKS) / TICKS_PER_DAY) % DAYS_PER_YEAR, CLIMATE_TICKS / TICKS_PER_DAY);
    s.tick = end;
    this.folk.days(ticks / TICKS_PER_DAY);
  }

  /** One long step. Seasons pass as four broad strokes; populations settle in between. */
  age(years = AGE_YEARS): void {
    const s = this.state;
    s.tick += Math.round(years * DAYS_PER_YEAR) * TICKS_PER_DAY;
    this.climate((s.bio.beats * 90) % 360, 30);
    this.bio.age(years);
    this.folk.age(years);
    s.coarse = true;
  }
  /** Two quiet years that bring the seasons back in step with the calendar. */
  private settle(): void {
    const s = this.state;
    const day = (s.tick / TICKS_PER_DAY) % DAYS_PER_YEAR;
    for (let d = 2 * DAYS_PER_YEAR - 5; d >= 0; d -= 5) this.climate((day - d + 3 * DAYS_PER_YEAR) % DAYS_PER_YEAR, 5);
    s.coarse = false;
  }
  /** Long step that suits a journey of this many years: fine enough to matter, few enough to finish. */
  static stride(years: number): number {
    return Math.min(AGE_YEARS, Math.max(50_000, years / 40));
  }

  /** Sunlight reaching a latitude on a day of the year, 0..~1.2, averaged over the day. */
  static sunlight(lat: number, dayOfYear: number): number {
    const dec = TILT * Math.sin((dayOfYear / DAYS_PER_YEAR) * Math.PI * 2);
    const c = -Math.tan(Math.max(-1.55, Math.min(1.55, lat))) * Math.tan(dec);
    const h = Math.acos(Math.max(-1, Math.min(1, c)));
    return Math.max(0, h * Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.sin(h));
  }

  private readonly suns = new Map<number, Float32Array>();
  /** Sunlight on every cell for one day; long journeys ask for the same few days again and again. */
  private sunOn(day: number): Float32Array {
    let s = this.suns.get(day);
    if (!s) {
      s = Float32Array.from(this.lat, (a) => World.sunlight(a, day));
      if (this.suns.size > 80) this.suns.clear();
      this.suns.set(day, s);
    }
    return s;
  }
  private climate(dayOfYear: number, days: number): void {
    const { temp, ice, wet, air } = this.state;
    const { n, near } = this.g;
    const next = this.next;
    const mix = 1 - Math.exp(-0.11 * days);
    const sun = this.sunOn(dayOfYear);
    for (let i = 0; i < n; i++) {
      let sum = 0, cnt = 0;
      for (let k = 0; k < 6; k++) { const q = near[i * 6 + k]!; if (q >= 0) { sum += temp[q]!; cnt++; } }
      const e = this.elev[i]!;
      const land = e > 0;
      const light = sun[i]! * (1 - 0.34 * ice[i]!);
      const goal = -40 + 70 * light + air.warmth + 10 * air.haze - Math.max(0, e) * 0.0058 + (land ? 0 : 2);
      const speed = 1 - Math.exp(-days / (land ? 18 : 95));
      next[i] = temp[i]! + (goal - temp[i]!) * speed + (sum / cnt - temp[i]!) * Math.min(mix, 0.9 - speed); // capped, or long steps would overshoot
    }
    temp.set(next);
    for (let i = 0; i < n; i++) {
      const land = this.elev[i]! > 0;
      const t = temp[i]!;
      const grow = land ? (t < -1 ? 0.02 * (0.25 + wet[i]!) : -0.05 * Math.min(1, (t + 1) / 6)) : t < -2.5 ? 0.012 * Math.min(1, (-t - 2.5) / 6) : -0.03 * Math.min(1, (t + 2.5) / 5);
      ice[i] = Math.max(0, Math.min(1, ice[i]! + grow * days));
      // water carried by the wind, lost as rain on high or cold ground
      const from = wet[this.upwind[i]!]!;
      const up = Math.max(0, this.elev[i]! - Math.max(0, this.elev[this.upwind[i]!]!));
      const goal = land ? from * (0.93 - Math.min(0.35, up / 4200)) : Math.max(from * 0.9, Math.min(1, 0.35 + t / 42));
      next[i] = wet[i]! + (Math.max(0, goal) - wet[i]!) * (1 - Math.exp(-days / 6));
    }
    wet.set(next);
  }

  /** Climate as a small smooth map for the painter: R temp, G wet, B ice, A how alive a place is (5 bits) and in what colour (3 bits). */
  climateMap(w = 256, h = 128): Uint8Array {
    const { temp, ice, wet } = this.state;
    const link = this.mapLinks(w, h);
    const glow = this.bio.glow(), hue = this.bio.colour();
    for (const p of this.state.folk.list) if (p.gone < 0) for (const q of p.villages) if (q.lost < 0) hue[q.cell] = 7;
    const out = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      let t = 0, m = 0, c = 0, v = 0;
      for (let k = 0; k < 3; k++) {
        const q = link.id[i * 3 + k]!, f = link.f[i * 3 + k]!;
        t += temp[q]! * f; m += wet[q]! * f; c += ice[q]! * f; v += glow[q]! * f;
      }
      out[i * 4] = Math.max(0, Math.min(255, ((t + 60) / 120) * 255));
      out[i * 4 + 1] = m * 255;
      out[i * 4 + 2] = c * 255;
      out[i * 4 + 3] = Math.max(1, (Math.min(31, Math.round(v * 31)) << 3) | hue[link.id[i * 3]!]!);
    }
    return out;
  }
  private links?: { id: Int32Array; f: Float32Array };
  private mapLinks(w: number, h: number): { id: Int32Array; f: Float32Array } {
    if (this.links) return this.links;
    const id = new Int32Array(w * h * 3), f = new Float32Array(w * h * 3);
    let last = 0;
    for (let j = 0; j < h; j++)
      for (let i0 = 0; i0 < w; i0++) {
        const i = j & 1 ? w - 1 - i0 : i0;
        const lat = (0.5 - (j + 0.5) / h) * Math.PI, lon = ((i + 0.5) / w - 0.5) * Math.PI * 2;
        last = this.cellAt(lat, lon, last);
        const { pos, near } = this.g;
        const x = Math.cos(lat) * Math.sin(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon);
        const list = [last];
        for (let k = 0; k < 6; k++) if (near[last * 6 + k]! >= 0) list.push(near[last * 6 + k]!);
        const d = list.map((q) => ({ q, d: Math.hypot(pos[q * 3]! - x, pos[q * 3 + 1]! - y, pos[q * 3 + 2]! - z) })).sort((a, b) => a.d - b.d).slice(0, 3);
        const inv = d.map((q) => 1 / (q.d + 0.004));
        const s = inv.reduce((a, b) => a + b, 0);
        d.forEach((q, k) => { id[(j * w + i) * 3 + k] = q.q; f[(j * w + i) * 3 + k] = inv[k]! / s; });
      }
    return (this.links = { id, f });
  }

  /** Nearest cell to a place, walking downhill from a starting guess. */
  cellAt(lat: number, lon: number, start = 0): number {
    const { pos, near } = this.g;
    const x = Math.cos(lat) * Math.sin(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.cos(lon);
    let c = start, best = pos[c * 3]! * x + pos[c * 3 + 1]! * y + pos[c * 3 + 2]! * z;
    for (;;) {
      let moved = false;
      for (let k = 0; k < 6; k++) {
        const q = near[c * 6 + k]!;
        if (q < 0) continue;
        const d = pos[q * 3]! * x + pos[q * 3 + 1]! * y + pos[q * 3 + 2]! * z;
        if (d > best) { best = d; c = q; moved = true; }
      }
      if (!moved) return c;
    }
  }
}
