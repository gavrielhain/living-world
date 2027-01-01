import type { Friend } from './save';
import { Container } from 'pixi.js';
import type { RenderTexture } from 'pixi.js';
import { clamp, lerp, smooth } from '../art/bitmap';
import { HERO_ZOOM, PORE_H, PORE_VIEW, PORE_W } from '../art/pore';
import type { Env, PaintedScene } from '../art/vent-field';
import { GRADE_FRAG, SCREEN_VERT } from '../render/glsl';
import { Pass, type Gpu } from '../render/gpu';
import { PlanetView, pick, project, sunDirection, wrapLon, type PlanetCam } from '../render/planet';
import { RegionView, loadParticles, type Extra } from '../render/region';
import { Atlas } from '../render/sprites';
import { hash2, noise2 } from '../sim/rng';
import type { Terrain } from '../sim/terrain';
import { TILT, World, type Air } from '../sim/world';
import { arenaOf, isLand, poreArena } from '../life/arena';
import { Cast } from '../life/cast';
import { MicroCast } from '../life/micro';
import { Stage, type Agent, type Note } from '../life/stage';
import { visible } from '../sim/report';
import { planetZoom } from './camera';
import type { CellMap, PlaceReport } from '../sim/sim.worker';
import type { Painter } from './painter';
import { T, planOf } from '../sim/traits';
import type { ViewState } from './save';

/** Zoom levels: 0 globe, 1-2 map, 3 a living place, 4 among the grains, 5 one cell. */
export const LEVELS = ['כוכב הלכת', 'מפת העולם', 'ממעוף ציפור', 'גן הארובות', 'בתוך הסלע', 'יצור אחד'];
const CLOSE: Record<Env, [string, string]> = {
  vent: ['גן הארובות', 'בתוך הסלע'], shoal: ['החול המואר', 'בין הגרגרים'], deep: ['מישור החושך', 'בין יריעות החימר'], reef: ['השונית', 'בין הגרגרים'], slope: ['המדרון', 'בין הגרגרים'],
  shore: ['החוף', ''], forest: ['היער', ''], plain: ['הערבה', ''], desert: ['המדבר', ''], tundra: ['ארץ השלג', ''],
};
const sunFrom = (lon: number): [number, number, number] => [Math.sin(lon + 0.5) * 0.94, 0.33, Math.cos(lon + 0.5) * 0.94];
/** A place that can be entered. */
export interface Spot { cell: number; env: Env; lat: number; lon: number; vent: number; dim: number }
/** Default viewing angle: the sun stands to the upper left of the planet. */
export const SUN_SIDE = 0.8;

export interface Quality { clouds: boolean; detail: number }

export class Director {
  private readonly atlas: Atlas;
  private readonly rtA: RenderTexture;
  private readonly rtB: RenderTexture;
  private readonly grade: Pass;
  private readonly stage = new Container();
  private readonly camBuf = new Float32Array(2);
  private planet?: PlanetView;
  private terrain?: Terrain;
  private field?: RegionView;
  private pore?: RegionView;
  private hero?: RegionView;
  /** Those big enough to see, and those who need a microscope. */
  private life?: Stage;
  private cast?: Cast;
  private small?: Stage;
  private tiny?: MicroCast;
  private star?: Agent;
  /** The one the camera walks beside. */
  private beside?: Agent;
  private cells?: CellMap;
  private ventOf = new Map<number, number>();
  spot?: Spot;
  /** Latest news from the simulation about the place we are in. */
  private place?: PlaceReport;
  private sketch: { alive: number; ice: number } | undefined;
  private speed = 1;
  private owing = 0;
  private heroOrigin = { x: 0, y: 0 };
  private loading = '';
  private worldSeed = 0;
  readonly view: ViewState;
  /** Where zooming is heading; the shown zoom follows it smoothly. */
  goal: number;
  private fly?: { lat: number; lon: number; z: number };
  private spin = { lat: 0, lon: 0, x: 0, y: 0 };
  touching = false;
  busy = false;
  /** Art pixels at the bottom hidden by an open card; the followed cell moves up out of its way. */
  covered = 0;
  private lift = 0;
  /** True while a reopened world repaints the exact place where we left it. */
  restoring = false;
  onNoVent: () => void = () => {};
  /** Called when we enter a place (its map cell) or leave it (-1). */
  onSpot: (cell: number) => void = () => {};
  /** Births and deaths we watched, on their way back to the numbers of the planet. */
  onOwe: (cell: number, list: [number, number][]) => void = () => {};
  /** What the creatures around us just did. */
  onNotes: (notes: Note[]) => void = () => {};
  /** Someone we follow, by species and by the number on its card. */
  friends: Friend[] = [];
  /** Time stands still: nobody on the stage moves. */
  halted = false;
  sky = { night: false, rain: false };
  private noVentAt = -9;
  private time = 0;
  private idle = 0;

  constructor(private readonly gpu: Gpu, private readonly painter: Painter, readonly w: number, readonly h: number, view: ViewState) {
    this.view = view;
    this.goal = view.z;
    this.atlas = new Atlas(gpu);
    loadParticles(this.atlas);
    this.rtA = gpu.target(w, h);
    this.rtB = gpu.target(w, h);
    this.grade = new Pass('grade', GRADE_FRAG, {
      uView: { value: new Float32Array([w, h]), type: 'vec2<f32>' }, uTime: { value: 0, type: 'f32' }, uSun: { value: 1, type: 'f32' }, uCam: { value: this.camBuf, type: 'vec2<f32>' }, uScale: { value: 1, type: 'f32' }, uH: { value: 720, type: 'f32' },
      uLights: { value: new Float32Array(64), type: 'vec4<f32>', size: 16 }, uKindA: { value: 0, type: 'f32' }, uKindB: { value: 0, type: 'f32' }, uMix: { value: 0, type: 'f32' }, uWipe: { value: 0, type: 'f32' }, uFade: { value: 1, type: 'f32' },
    }, { uA: this.rtA.source, uB: this.rtB.source, uPal: gpu.palette }, SCREEN_VERT);
    this.stage.addChild(this.grade.mesh);
  }

  setWorld(seed: string, terrain: Terrain, climate: Uint8Array, view: ViewState, cells: CellMap): void {
    this.planet?.destroy();
    this.dropRegions();
    this.terrain = terrain;
    this.worldSeed = [...seed].reduce((s, c) => (s * 31 + c.codePointAt(0)!) >>> 0, 7);
    this.planet = new PlanetView(this.gpu, terrain.height, terrain.volcanoes, terrain.vents, this.w, this.h);
    this.planet.setClimate(climate);
    Object.assign(this.view, view);
    this.goal = view.z;
    this.fly = undefined;
    this.cells = cells;
    this.ventOf.clear();
    terrain.vents.forEach((v, i) => this.ventOf.set(this.cellAt(v.lat, v.lon, true), i));
    this.spot = undefined;
    this.place = undefined;
    if (this.view.z > 2) {
      const v = terrain.vents[this.view.vent];
      this.spot = this.spotAt(v ? this.cellAt(v.lat, v.lon, true) : this.view.spot);
      if (this.spot) { this.onSpot(this.spot.cell); if (isLand(this.spot.env)) this.view.z = this.goal = Math.min(3, this.goal); } else this.view.z = this.goal = 1;
    }
    this.restoring = this.view.z > 2;
  }
  setClimate(map: Uint8Array): void {
    this.planet?.setClimate(map);
  }
  private cellAt(lat: number, lon: number, sea = false): number {
    const c = this.cells!;
    let best = 0, d = -9;
    for (let i = 0; i < c.lat.length; i++) { if (sea && c.elev[i]! >= 0) continue; const q = Math.sin(lat) * Math.sin(c.lat[i]!) + Math.cos(lat) * Math.cos(c.lat[i]!) * Math.cos(lon - c.lon[i]!); if (q > d) { d = q; best = i; } }
    return best;
  }
  ventAt(cell: number): number {
    return this.ventOf.get(cell) ?? -1;
  }
  private spotAt(cell: number): Spot | undefined {
    const c = this.cells!;
    if (!(cell >= 0 && cell < c.lat.length)) return undefined;
    const vent = this.ventOf.get(cell) ?? -1, elev = c.elev[cell]!;
    const v = this.terrain!.vents[vent];
    return { cell, vent, env: vent >= 0 ? 'vent' : elev > 0 ? 'plain' : elev > -260 ? 'shoal' : 'deep', lat: v?.lat ?? c.lat[cell]!, lon: v?.lon ?? c.lon[cell]!, dim: elev > -3200 ? 0.45 : 0.04 };
  }
  /** The enterable place under the middle of the screen. */
  private under(aim?: { lat: number; lon: number }): Spot | undefined {
    // sent to an exact place: land there, not at a chimney that happens to be near it
    const exact = aim && this.spotAt(this.cellAt(aim.lat, aim.lon));
    if (exact) return exact;
    const near = this.nearestVent();
    if (near && near.angle * this.cam.r < 26) return this.spotAt(this.cellAt(near.lat, near.lon, true));
    return this.spotAt(this.cellAt(this.view.lat, this.view.lon));
  }
  /** Fresh numbers about the place we are in. */
  setPlace(rep: PlaceReport): void {
    if (rep.spot.cell !== this.spot?.cell) return;
    const fresh = !this.place;
    this.place = rep;
    if (fresh) { this.spot.env = rep.spot.env; if (isLand(rep.spot.env)) this.goal = Math.min(this.goal, 3); }
    this.populate();
  }
  private hamlet = '';
  private populate(quiet = true): void {
    const p = this.place;
    if (!p) return;
    if (this.life) { const key = p.villages.map((v) => `${v.name}${v.style}${v.skills.join()}${Math.round(Math.log2(Math.max(2, v.size)) * 0.6)}`).join(); if (key !== this.hamlet) { this.hamlet = key; this.life.raise(p.villages.map((v) => ({ ...v, seed: Math.floor(hash2(v.name.length * 31 + v.name.charCodeAt(v.name.length - 1), v.style, 9) * 1e5) }))); } this.life.fill(Director.seen(p, this.life.arena.medium === 'air'), quiet); this.join(this.life); this.callByName(); }
    if (this.small) { this.small.fill(p.list.filter((r) => r.genome[T.size]! <= 4 && !visible(r.genome) || ['cell', 'ball', 'film'].includes(planOf(r.genome))).slice(0, 9), quiet); this.join(this.small); }
  }
  /** In a village everyone on the stage is somebody: the same people whose stories are told. */
  private callByName(): void {
    for (const v of this.place?.villages ?? []) {
      const free = v.persons.filter((p) => !this.life?.agents.some((a) => a.person === p.id && !a.dead));
      for (const a of this.life?.agents ?? []) if (a.k.id === v.species && !a.person && !a.dead) { const young = a.size < 0.8, i = Math.max(0, free.findIndex((p) => p.child === young)), p = free.splice(i, 1)[0]; if (p) { a.person = p.id; a.name = p.name; if (p.child) a.size = Math.min(a.size, 0.72); } }
    }
  }
  /** Who can be seen with bare eyes: the heaviest, and one of every kind of body. */
  private static seen(p: PlaceReport, air: boolean): PlaceReport['list'] {
    const home = new Set(p.villages.map((v) => v.species)), list = p.list.filter((r) => visible(r.genome) || home.has(r.id)).sort((a, b) => Number(home.has(b.id)) - Number(home.has(a.id))), plans = new Set<string>(), out: PlaceReport['list'] = [];
    for (const r of list) { const k = planOf(r.genome); if (!plans.has(k)) { plans.add(k); out.push(r); } }
    for (const r of list) if (out.length < (air ? 13 : 15) && !out.includes(r)) out.push(r);
    return out;
  }
  /** Friends who live here step back on the stage as themselves. */
  private join(s: Stage): void {
    for (const f of this.friends) { if (f.cell !== this.spot?.cell || s.find(f.id)) continue; const k = s.kinds.find((q) => q.id === f.species); if (k) s.adopt(k, f.id, f.mind); }
  }
  get here(): PlaceReport | undefined {
    return this.spot && this.place?.spot.cell === this.spot.cell ? this.place : undefined;
  }
  get stages(): Stage[] {
    return [this.life, this.small].filter((q): q is Stage => !!q);
  }
  /** The stage in front of the eyes right now. */
  get shown(): Stage | undefined {
    return this.view.z > 3.5 ? this.small : this.view.z > 2.3 ? this.life : undefined;
  }
  find(id: number): Agent | undefined {
    return this.life?.find(id) ?? this.small?.find(id);
  }
  set rush(v: number) {
    this.speed = v;
    for (const s of this.stages) s.rush = v;
  }
  walkWith(a: Agent | undefined): void {
    this.beside = a;
  }
  /** The micro scenery has three kinds of ground. */
  private get ground(): Env {
    const e = this.spot?.env ?? 'vent';
    return e === 'vent' || e === 'deep' ? e : 'shoal';
  }
  levelName(i: number): string {
    return i === 3 || i === 4 ? CLOSE[this.spot?.env ?? 'vent'][i - 3]! : LEVELS[i]!;
  }
  private dropRegions(): void {
    for (const k of ['field', 'pore', 'hero'] as const) { this[k]?.destroy(); this[k] = undefined; }
    this.life = this.small = undefined;
    this.cast = undefined;
    this.tiny = undefined;
    this.star = this.beside = undefined;
    this.loading = '';
    this.sketch = undefined;
  }

  // ---- regions are painted in the background and swapped in when ready
  private spotSeed(s: Spot): number {
    return Math.floor(hash2(this.worldSeed & 0xffff, s.vent >= 0 ? s.vent + 1 : s.cell + 1000, this.worldSeed >>> 16) * 1e6) + 1;
  }
  private want(kind: 'field' | 'pore' | 'hero'): void {
    const spot = this.spot, here = this.here;
    if (!spot || !here) return; // paint only what is known to be there
    // how alive and how frozen it looks is fixed when we arrive, so all levels match
    this.sketch ??= { alive: here.weight > 0 ? clamp(0.3 + 0.24 * Math.log10(here.weight * 12 + 1), 0.15, 1) : 0, ice: here.spot.ice };
    const { alive, ice } = this.sketch;
    const key = `${this.worldSeed}/${spot.cell}/${kind}`;
    if (this[kind] || this.loading.includes(key)) return;
    this.loading += key + ';';
    const seed = this.spotSeed(spot), env = kind === 'field' ? spot.env : this.ground;
    const land = (s: PaintedScene): void => {
      if (key !== `${this.worldSeed}/${this.spot?.cell}/${kind}` || !this.loading.includes(key)) return;
      this.loading = this.loading.replace(key + ';', '');
      const view = new RegionView(this.gpu, this.atlas, s, this.w, this.h);
      this[kind] = view;
      if (kind === 'field' && !isLand(env)) view.mood[1] = ice > 0.5 ? 1 : 0;
      if (kind === 'field') {
        this.life = new Stage(arenaOf(s), `${this.worldSeed}/${spot.cell}`);
        this.life.tick = this.tick;
        this.life.rush = this.speed;
        this.hamlet = '';
        this.cast = new Cast(this.life, this.atlas, (c) => this.painter.ask({ job: 'creature', c }), 8, (t) => this.painter.ask({ job: 'thing', t }));
        this.populate();
      }
      if (env === 'deep') view.mood[2] = spot.dim;
      if (kind === 'field' && !this.view.fy) {
        // open on the tallest chimney
        const v = [...s.layers[2]!.vents].sort((a, b) => a.y - b.y)[0];
        this.view.fx = this.life?.square ? this.life.square.x : env === 'vent' && v ? Math.round(v.x + 30) : this.crowded(s.w);
        this.view.fy = s.h - Math.floor(this.h / 2);
      }
      if (kind === 'pore') {
        const small = (this.small = new Stage(poreArena(env, seed, s.layers[2]!.vents.filter((v) => v.r > 3).map((v) => ({ x: v.x, y: v.y, r: v.r }))), `${this.worldSeed}/${spot.cell}/small`, true));
        small.tick = this.tick;
        small.rush = this.speed;
        this.tiny = new MicroCast(small, this.atlas, (c) => this.painter.ask({ job: 'cell', ...c }), (c) => this.painter.ask({ job: 'creature', c }));
        this.populate();
        if (!this.view.py) {
          const a = small.agents.find((q) => !q.dead);
          this.view.px = a?.x ?? PORE_W / 2;
          this.view.py = a?.y ?? PORE_H / 2;
        }
      }
    };
    if (kind === 'hero') {
      const star = this.star!;
      // the camera may have gone round the scene several times; keep every layer where it is
      const x = star.x - Math.round((star.x - this.view.px) / PORE_W) * PORE_W;
      const c = { x, y: star.y, scale: 1 };
      this.heroOrigin = { x: star.x, y: star.y };
      const centres = [0, 1, 2].map((i) => this.pore!.layerCam(i, c));
      void this.painter.ask<PaintedScene>({ job: 'hero', env, seed, alive, centres }).then(land);
    } else void this.painter.ask<PaintedScene>({ job: kind, env, seed, alive }).then(land);
  }

  /** Open where most of them are. */
  private crowded(w: number): number {
    const l = this.life?.agents ?? [];
    let best = w / 2, most = -1;
    for (let x = 0; x < w; x += 40) { let n = 0; for (const a of l) { const d = Math.abs(a.x - x - Math.round((a.x - x) / w) * w); if (d < 110) n += a.k.mode === 'fixed' ? 0.6 : 1.2; } if (n > most) { most = n; best = x; } }
    return best;
  }
  get cam(): PlanetCam {
    return { lat: this.view.lat, lon: this.view.lon, ...planetZoom(Math.min(this.view.z, 3), this.w, this.h) };
  }

  // ---- input
  /** Finger moved by dx, dy art pixels. */
  drag(dx: number, dy: number, dt: number): void {
    this.fly = undefined;
    if (dx || dy) this.beside = undefined;
    const v = this.view;
    if (v.z < 2.5) {
      const k = 1 / this.cam.r;
      v.lat = clamp(v.lat + dy * k, -1.45, 1.45);
      v.lon = wrapLon(v.lon - (dx * k) / Math.max(0.25, Math.cos(v.lat)));
      if (dt > 0) { this.spin.lat = (dy * k) / dt; this.spin.lon = -(dx * k) / Math.max(0.25, Math.cos(v.lat)) / dt; }
    } else if (v.z < 3.5) { v.fx -= dx; v.fy -= dy; if (dt > 0) { this.spin.x = -dx / dt; this.spin.y = -dy / dt; } }
    else if (v.z < 4.5) { v.px -= dx; v.py -= dy; if (dt > 0) { this.spin.x = -dx / dt; this.spin.y = -dy / dt; } }
  }
  /** Multiply zoom by a pinch step. */
  pinch(dz: number): void {
    this.zoomTo(this.goal + dz);
  }
  zoomTo(z: number, aim?: { lat: number; lon: number }): void {
    z = clamp(z, 0, 5);
    if (z > 3 && this.goal > 2.5 && this.spot && isLand(this.spot.env)) { if (z > 3.3 && this.time - this.noVentAt > 6) { this.noVentAt = this.time; this.onNoVent(); } z = 3; }
    if (z > 2 && this.goal <= 2.001) {
      if (this.view.z < 1.2) { this.goal = Math.min(z, 2); return; }
      const s = this.under(aim);
      if (!s) return;
      this.enter(s);
      this.fly = undefined;
    }
    if (z > 4.02 && !this.star) this.star = this.nearestActor(this.view.px, this.view.py);
    if (z > 4.02 && !this.star) z = 4;
    this.goal = z;
  }
  private enter(s: Spot): void {
    if (this.spot?.cell === s.cell && this.field) return;
    this.dropRegions();
    this.place = undefined;
    this.spot = s;
    Object.assign(this.view, { vent: s.vent, spot: s.cell, fx: 0, fy: 0, px: 0, py: 0 });
    this.onSpot(s.cell);
  }
  private leave(): void {
    this.owe();
    this.spot = undefined;
    this.place = undefined;
    Object.assign(this.view, { vent: -1, spot: -1 });
    this.onSpot(-1);
    this.dropRegions();
  }
  /** Hand the changes we saw back to the planet. */
  owe(): void {
    if (!this.spot) return;
    const sum = new Map<number, number>();
    for (const s of this.stages) { for (const [k, d] of s.owed) sum.set(k, (sum.get(k) ?? 0) + d); s.owed.clear(); }
    if (sum.size) this.onOwe(this.spot.cell, [...sum]);
  }
  /** Finger lifted: below the map the zoom always settles on a whole level, so pixels stay perfect. */
  settle(): void {
    if (this.goal > 2) this.goal = clamp(Math.round(this.goal + (this.goal > this.view.z ? 0.15 : -0.15)), 2, 5);
  }
  flyTo(lat: number, lon: number, z: number): void {
    this.fly = { lat, lon, z };
  }
  nearestVent(): { i: number; angle: number; lat: number; lon: number } | null {
    let best: { i: number; angle: number; lat: number; lon: number } | null = null;
    this.terrain?.vents.forEach((v, i) => {
      const c = Math.sin(v.lat) * Math.sin(this.view.lat) + Math.cos(v.lat) * Math.cos(this.view.lat) * Math.cos(v.lon - this.view.lon);
      const angle = Math.acos(clamp(c, -1, 1));
      if (!best || angle < best.angle) best = { i, angle, lat: v.lat, lon: v.lon };
    });
    return best;
  }
  private nearestActor(x: number, y: number): Agent | undefined {
    return Director.near(this.small, x, y, 1e9);
  }
  private static near(s: Stage | undefined, x: number, y: number, reach: number): Agent | undefined {
    let best: Agent | undefined, d = reach;
    for (const a of s?.agents ?? []) {
      if (a.fade > 0.6) continue;
      const w = s!.arena.w, dx = a.x - x - Math.round((a.x - x) / w) * w, L = a.k.L * a.size, up = a.k.mode === 'fixed' ? L * 0.42 : a.k.mode === 'walk' ? L * 0.25 : 0;
      const q = Math.hypot(dx, a.y - up - y) - L * 0.42 + (a.k.mode === 'fixed' ? 6 : 0);
      if (q < d) { d = q; best = a; }
    }
    return best;
  }
  /** Who stands nearest to the middle of the picture. */
  nearest(ok: (a: Agent) => boolean): Agent | undefined {
    const s = this.shown, v = this.view, x = v.z > 3.5 ? v.px : v.fx, y = v.z > 3.5 ? v.py : v.fy;
    let best: Agent | undefined, d = Math.min(this.w, this.h) * 0.5;
    for (const a of s?.agents ?? []) { if (a.fade > 0.5 || !ok(a)) continue; const q = Math.hypot(a.x - x - Math.round((a.x - x) / s!.arena.w) * s!.arena.w, a.y - y); if (q < d) { d = q; best = a; } }
    return best;
  }
  /** Where the head of someone is on the screen, in art pixels; null when out of the picture. */
  headOf(a: Agent): [number, number] | null {
    const v = this.view, s = this.life; if (!s || v.z <= 2.7 || v.z > 3.5 || !s.agents.includes(a)) return null;
    const w = s.arena.w, x = a.x - v.fx - Math.round((a.x - v.fx) / w) * w + this.w / 2, y = a.y - a.k.L * a.size * (a.k.mode === 'walk' ? 0.72 : 0.4) - v.fy + this.h / 2;
    return x > 6 && x < this.w - 6 && y > 20 && y < this.h - 40 ? [x, y] : null;
  }
  /** What is under a finger? */
  tap(x: number, y: number): { kind: 'place'; lat: number; lon: number } | { kind: 'agent'; agent: Agent } | { kind: 'rock' } | null {
    const v = this.view;
    if (v.z <= 2.3) {
      const p = pick(this.cam, x, y);
      return p ? { kind: 'place', ...p } : null;
    }
    if (v.z > 4.5 && this.star) return { kind: 'agent', agent: this.star };
    if (v.z > 3.5) {
      const a = Director.near(this.small, v.px + x - this.w / 2, v.py + y - this.h / 2, 16);
      return a ? { kind: 'agent', agent: a } : null;
    }
    const a = Director.near(this.life, v.fx + x - this.w / 2, v.fy + y - this.h / 2, 14);
    return a ? { kind: 'agent', agent: a } : { kind: 'rock' };
  }
  focusCell(a: Agent): void {
    if (this.star !== a) { this.hero?.destroy(); this.hero = undefined; this.star = a; }
    this.zoomTo(5);
  }
  screenOf(lat: number, lon: number): [number, number] | null {
    return project(this.cam, lat, lon);
  }

  // ---- every frame
  update(dt: number, dayPart: number, sunLon: number): void {
    this.time += dt;
    const v = this.view;
    if (this.fly) {
      const f = this.fly;
      const k = 1 - Math.exp(-dt * 2.6);
      v.lat += (f.lat - v.lat) * k;
      v.lon = wrapLon(v.lon + wrapLon(f.lon - v.lon) * k);
      const left = Math.hypot(f.lat - v.lat, wrapLon(f.lon - v.lon));
      this.goal = left > 0.5 ? Math.min(this.goal, Math.min(f.z, 1)) : f.z > 2 ? 2 : f.z;
      if (left < 0.006 && Math.abs(v.z - this.goal) < 0.06) {
        this.fly = undefined;
        if (f.z > 2) this.zoomTo(f.z, f);
      }
    }
    if (this.restoring) {
      this.want('field');
      if (v.z > 3) this.want('pore');
      if (v.z > 4 && this.pore) { this.star ??= this.nearestActor(v.px, v.py); this.want('hero'); }
      this.restoring = !this.field || (v.z > 3 && !this.pore) || (v.z > 4 && (!this.hero || !this.starReady()));
      if (this.restoring) return;
    }
    this.lift += (this.covered - this.lift) * (1 - Math.exp(-dt * 5));
    if (!this.beside?.gone && this.beside?.dead) { /* stay by its side until it is gone */ } else if (this.beside && !this.life?.agents.includes(this.beside)) this.beside = undefined;
    // never zoom past a level that is still being painted
    const need: ('field' | 'pore' | 'hero' | undefined) = this.goal > 2 && v.z >= 2 && !this.field ? 'field' : this.goal > 3 && v.z >= 2.9 && !this.pore ? 'pore' : this.goal > 4 && v.z >= 3.9 && (!this.hero || !this.starReady()) ? 'hero' : undefined;
    if (v.z > 1.4 && this.spot && this.goal > 2) this.want('field');
    if (this.spot && this.goal <= 2 && v.z < 2.05) this.leave();
    if (v.z > 2.6 && this.field && !isLand(this.spot!.env) && (v.z > 2.98 || this.goal > 3)) this.want('pore');
    if (this.goal > 4 && this.pore && this.star) this.want('hero');
    this.busy = !!need;
    let stop = this.goal;
    if (need === 'field') stop = Math.min(stop, 2.3);
    if (need === 'pore') stop = Math.min(stop, 3.25);
    if (need === 'hero') stop = Math.min(stop, 4.25);
    const step = (stop - v.z) * (1 - Math.exp(-dt * (v.z > 2 || stop > 2 ? 3.2 : 7)));
    v.z = Math.abs(stop - v.z) < 0.002 ? stop : v.z + clamp(step, -dt * 2.4, dt * 2.4);
    if (this.goal < 3.5 && v.z < 3.4 && this.hero) { this.hero.destroy(); this.hero = undefined; }
    if (this.goal <= 4 && v.z < 4.02 && this.star) { this.star = undefined; this.hero?.destroy(); this.hero = undefined; }

    // coasting after a swipe
    if (!this.touching) {
      const s = this.spin;
      if (v.z < 2.5) { v.lat = clamp(v.lat + s.lat * dt, -1.45, 1.45); v.lon = wrapLon(v.lon + s.lon * dt); }
      else if (v.z < 3.5) { v.fx += s.x * dt; v.fy += s.y * dt; }
      else if (v.z < 4.5) { v.px += s.x * dt; v.py += s.y * dt; }
      const damp = Math.exp(-dt * 3.4);
      s.lat *= damp; s.lon *= damp; s.x *= damp; s.y *= damp;
      // seen from space the planet turns under a still sun; close up we ride along with the ground
      if (!this.fly) v.lon = wrapLon(v.lon - dayPart * (1 - smooth(0.25, 0.8, v.z)));
      this.idle += dt;
      // left alone in space, the view drifts back to the sunlit side
      if (!this.fly && v.z < 0.3 && this.idle > 5) v.lon = wrapLon(v.lon + wrapLon(sunLon + SUN_SIDE - v.lon) * (1 - Math.exp(-dt * 0.3)));
    } else this.idle = 0;
    if (v.z > 2 && this.spot) {
      const t = this.spot;
      const k = 1 - Math.exp(-dt * 5);
      v.lat += (t.lat - v.lat) * k;
      v.lon = wrapLon(v.lon + wrapLon(t.lon - v.lon) * k);
    }
    if (this.field) {
      const s = this.field.scene;
      v.fy = clamp(v.fy, Math.min(this.h / 2 - 26, s.h - this.h / 2), s.h - Math.floor(this.h / 2));
    }
    const reach = this.h / 2 / this.poreScale();
    v.py = clamp(v.py, reach, PORE_H - reach);
    if (this.star && v.z > 4) {
      // the camera leans after the cell it follows
      const k = 1 - Math.exp(-dt * 2.2);
      let dx = this.star.x - v.px;
      dx -= Math.round(dx / PORE_W) * PORE_W;
      v.px += dx * k;
      v.py += (this.star.y - v.py) * k;
    }
    this.live(dt);
    // the cell we were with is gone: step back to the others
    if (this.star && v.z > 4 && !this.small!.agents.includes(this.star)) { this.star = undefined; this.hero?.destroy(); this.hero = undefined; this.goal = Math.min(this.goal, 4); v.z = Math.min(v.z, 4.3); }
  }

  /** The followed cell must be drawn before we arrive, never pop in late. */
  private starReady(): boolean {
    return !!this.star && !!this.tiny!.ready(this.star, 2);
  }
  private poreScale(): number {
    const z = this.view.z;
    return z < 4 ? Math.max(lerp(0.72, 1, smooth(0.3, 1, z - 3)), this.h / PORE_VIEW) : Math.pow(HERO_ZOOM, z - 4);
  }

  private clockLight = 1;
  /** Let those on the stage we look at live on. */
  private live(dt: number): void {
    if (this.halted) dt = 0;
    const v = this.view, night = clamp(1 - this.clockLight * 1.15, 0, 1);
    if (this.life && v.z > 2.2 && v.z < 3.7) { this.life.eye = v.fx; this.life.tick = this.tick; this.life.step(dt, night); }
    if (this.small && v.z > 3.1) { this.small.eye = v.px; this.small.tick = this.tick; this.small.step(dt, this.spot!.env === 'shoal' || this.spot!.env === 'reef' ? night : 0.3); }
    const a = this.beside, s = this.life;
    if (a && s && v.z > 2.6 && v.z < 3.5 && !this.touching) {
      const k = 1 - Math.exp(-dt * 2.4), w = s.arena.w;
      let dx = a.x + a.face * 14 - v.fx; dx -= Math.round(dx / w) * w;
      v.fx += dx * k;
      v.fy += (a.y - (a.k.mode === 'walk' ? 30 : 0) + Math.min(this.lift / 2, 120) - v.fy) * k;
    }
    for (const q of this.stages) if (q.notes.length) this.onNotes(q.notes.splice(0));
    this.owing += dt;
    if (this.owing > 6) { this.owing = 0; this.owe(); }
  }
  private tick = 0;
  private swarm(detail: number): Extra[] {
    const t = this.tiny, sc = this.pore?.scene;
    if (!t || !sc) return [];
    const out = [...t.draw(1, (a) => [a.x, a.y]), ...t.crumbs((c) => [c.x, c.y])];
    for (const layer of [1, 0]) {
      const l = sc.layers[layer]!;
      for (const q of t.far(this.time, 1 - layer, l.w, l.h, detail)) out.push({ batch: layer, slot: q.slot, x: q.x, y: q.y, depth: l.depth, shade: -0.4 });
    }
    return out;
  }

  draw(tick: number, air: Air, q: Quality): void {
    const v = this.view;
    if (!this.planet || this.restoring) return;
    const day = (tick / 1440) % 365;
    const sun = sunDirection(tick, day, TILT);
    const up = Math.sin(v.lat) * sun.dir[1] + Math.cos(v.lat) * Math.cos(sun.lon - v.lon) * Math.cos(Math.asin(sun.dir[1]));
    const light = clamp(smooth(-0.12, 0.4, up) * 0.96 + 0.04, 0, 1);
    const g = this.grade.u;
    const drawPlanet = (rt: RenderTexture): void => {
      this.planet!.render(rt, this.cam, this.time, sun.dir, air, q.clouds, tick / 525600e6);
    };
    const env = this.spot?.env ?? 'vent', micro = this.ground, dry = isLand(env);
    this.clockLight = light; this.tick = tick;
    this.sky.night = light < 0.3; this.sky.rain = dry && (this.field?.rain ?? 0) > 0.3;
    const turn = smooth(0.004, 0.09, air.oxygen);
    const down = env === 'deep' ? light * this.spot!.dim : light;
    const inside = micro === 'shoal' ? light : 1;
    const closeKind = micro === 'shoal' ? 3 : 2;
    const drawField = (rt: RenderTexture): void => {
      const t = clamp(v.z - 2, 0, 1);
      const s = this.field!.scene;
      const top = Math.min(this.h / 2 - 26, s.h - this.h / 2);
      const f = this.field!;
      f.mood[3] = turn;
      if (dry) { // weather belongs to the place: wet lands get more of it
        const wet = this.here?.spot.wet ?? 0.3, sky = noise2(tick * 0.0016, this.spot!.cell * 0.7, 12) * 0.75 + noise2(tick * 0.0061, this.spot!.cell, 13) * 0.25;
        f.mood[1] = clamp(0.1 + wet * 0.5 + (sky - 0.5) * 1.5, 0, 1);
        f.rain = smooth(0.62, 0.95, f.mood[1]!);
        f.snowy = (this.here?.spot.temp ?? 10) < 1.5;
      }
      const y = lerp(top - 40, v.fy, smooth(0.3, 1, t));
      const scale = v.z > 3 ? Math.pow(3, v.z - 3) : 1;
      this.field!.render(rt, { x: v.fx, y: v.z < 3 ? y : lerp(v.fy, v.fy, 1), scale }, this.time, down, q.detail, this.cast && v.z > 2.34 ? [...this.cast.behind(this.time, s.back ?? [], s.layers[1]!.w, q.detail), ...this.cast.draw(this.time)] : []);
      this.lightsFrom(this.field!, v.fx, v.z < 3 ? y : v.fy, scale);
    };
    const drawPore = (rt: RenderTexture): void => {
      const scale = this.poreScale();
      this.pore!.render(rt, { x: v.px, y: v.py, scale }, this.time, inside, q.detail, this.swarm(q.detail));
      this.lightsFrom(this.pore!, v.px, v.py, scale);
    };
    const drawHero = (rt: RenderTexture): void => {
      const s = this.hero!.scene;
      const a = this.star!;
      const rel = (x: number, y: number): [number, number] => {
        let dx = x - this.heroOrigin.x;
        dx -= Math.round(dx / PORE_W) * PORE_W;
        return [s.w / 2 + dx * HERO_ZOOM, s.h / 2 + (y - this.heroOrigin.y) * HERO_ZOOM];
      };
      const [cx, y0] = rel(v.px, v.py);
      const extras: Extra[] = [];
      extras.push(...this.tiny!.draw(2, (o) => { const [x, y] = rel(o.x, o.y); return o !== a && Math.hypot(x - cx, y - y0) > 420 ? null : [x, y]; }));
      extras.push(...this.tiny!.crumbs((c) => { const [x, y] = rel(c.x, c.y); return Math.hypot(x - cx, y - y0) > 380 ? null : [x, y]; }));
      const scale = lerp(0.62, 1, smooth(0.25, 1, v.z - 4));
      const cy = y0 + Math.min(this.lift / 2, Math.max(0, s.h - this.h) / 2);
      this.hero!.render(rt, { x: cx, y: cy, scale }, this.time, inside, q.detail, extras);
      this.lightsFrom(this.hero!, Math.round(cx), Math.round(cy), scale);
    };
    const ground = dry ? 5 : 1;
    let A = 0, B = 0, mix = 0, wipe = 0;
    if (v.z <= 2.34 || !this.field) drawPlanet(this.rtA);
    else if (v.z < 2.72) { drawPlanet(this.rtA); drawField(this.rtB); B = ground; mix = smooth(2.34, 2.72, v.z); wipe = 1; }
    else if (v.z <= 3.32 || !this.pore) { drawField(this.rtA); A = ground; }
    else if (v.z < 3.68) { drawField(this.rtA); A = ground; drawPore(this.rtB); B = closeKind; mix = smooth(3.32, 3.68, v.z); }
    else if (v.z <= 4.3 || !this.hero) { drawPore(this.rtA); A = closeKind; }
    else if (v.z < 4.64) { drawPore(this.rtA); A = closeKind; drawHero(this.rtB); B = closeKind; mix = smooth(4.3, 4.64, v.z); }
    else { drawHero(this.rtA); A = closeKind; }
    Object.assign(g, { uTime: this.time, uSun: v.z < 2.34 ? light : down, uKindA: A, uKindB: B, uMix: mix, uWipe: wipe, uH: 720 });
    this.gpu.draw(this.stage);
    this.atlas.markUploaded();
  }
  private lightsFrom(r: RegionView, x: number, y: number, scale: number): void {
    (this.grade.u.uLights as Float32Array).set(r.lights);
    this.camBuf[0] = Math.round(x);
    this.camBuf[1] = Math.round(y);
    this.grade.u.uScale = scale;
  }
  /** A small portrait of the whole planet at another moment. */
  picture(map: Uint8Array, air: Air, size: number, lon = this.view.lon): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    if (!this.planet) return c;
    const keep = this.planet.climateNow(), r = size / 2 - 5, g = this.grade.u;
    this.planet.setClimate(map);
    this.planet.render(this.rtA, { ...this.cam, lat: this.view.lat * 0.6, lon, r, morph: 0, cx: size / 2, cy: size / 2 }, this.time, sunFrom(lon), air, false);
    Object.assign(g, { uKindA: 0, uKindB: 0, uMix: 0, uWipe: 0, uSun: 1 });
    this.gpu.draw(this.stage);
    c.getContext('2d')!.drawImage(this.gpu.renderer.canvas as HTMLCanvasElement, 0, 0, size, size, 0, 0, size, size);
    this.planet.setClimate(keep);
    return c;
  }
  get heroActor(): Agent | undefined {
    return this.view.z > 4.5 ? this.star : undefined;
  }
  /** Local clock hour under the camera. */
  hour(tick: number): number {
    const u = (tick % 1440) / 1440 + this.view.lon / (Math.PI * 2);
    return ((((u % 1) + 1) % 1) * 24 + 12) % 24;
  }
  static season(lat: number, day: number): string {
    const s = World.sunlight(lat, day % 365) - World.sunlight(lat, (day + 182) % 365);
    if (Math.abs(lat) < 0.35 || Math.abs(s) < 0.12) return '';
    return s > 0 ? 'קיץ' : 'חורף';
  }
}
