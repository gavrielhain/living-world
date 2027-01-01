/** Art lab: draws contact sheets for the visual review loop. Not part of the app. */
import { ANIMS, FRAMES, cellBox, drawCell, firstCell, varyCell, type CellAnim } from './art/cell';
import { Bitmap } from './art/bitmap';
import { R, RAMPS, RAMP_NAMES } from './art/palette';
import { fbm2, Rng } from './sim/rng';
import { paintNear, paintScene, type Env } from './art/envs';
import type { Extra } from './render/region';
import { Gpu, Pass } from './render/gpu';
import { Atlas } from './render/sprites';
import { RegionView, loadParticles } from './render/region';
import { GRADE_FRAG, SCREEN_VERT } from './render/glsl';
import { Container } from 'pixi.js';
import { PlanetView } from './render/planet';
import { planetZoom } from './app/camera';
import { World } from './sim/world';
import { drawLine, wrap } from './text/font';
import { toDir } from './sim/grid';
import { paintHabitat } from './art/habitats';
import { Cast, paintCreature } from './life/cast';
import { Stage, type Resident } from './life/stage';
import { arenaOf } from './life/arena';
import { genomeOf, mutate, planOf, type Genome, type Trait } from './sim/traits';
import { bodyOf } from './sim/body';

const canvas = (w: number, h: number, bg = '#0f2438'): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  document.body.append(c);
  return [c, g];
};
const paint = (g: CanvasRenderingContext2D, b: Bitmap, x: number, y: number): void => {
  const t = document.createElement('canvas');
  t.width = b.w;
  t.height = b.h;
  t.getContext('2d')!.putImageData(new ImageData(b.toRGBA(), b.w, b.h), 0, 0);
  g.drawImage(t, x, y);
};
const gradePass = (gpu: Gpu, src: unknown, w: number, h: number): Pass => new Pass('grade', GRADE_FRAG, {
  uView: { value: new Float32Array([w, h]), type: 'vec2<f32>' }, uTime: { value: 0, type: 'f32' }, uSun: { value: 1, type: 'f32' }, uCam: { value: new Float32Array(2), type: 'vec2<f32>' }, uScale: { value: 1, type: 'f32' }, uH: { value: 1, type: 'f32' },
  uLights: { value: new Float32Array(64), type: 'vec4<f32>', size: 16 }, uKindA: { value: 0, type: 'f32' }, uKindB: { value: 0, type: 'f32' }, uMix: { value: 0, type: 'f32' }, uWipe: { value: 0, type: 'f32' }, uFade: { value: 1, type: 'f32' },
}, { uA: src, uB: src, uPal: gpu.palette }, SCREEN_VERT);

const gen = (o: Partial<Record<Trait, number>>): Genome => genomeOf(o);
/** Invented neighbours for looking at a place before a world has them. */
const CASTS: Record<string, Partial<Record<Trait, number>>[]> = {};
const base = { core: 2, stick: 2, jobs: 3, sex: 1 }, soft = { ...base, gut: 1, axis: 2, muscle: 2, nerves: 1 };
CASTS.reef = [
  { ...base, size: 7, root: 2, shell: 2, arms: 2, hunt: 2, light: 1, pigment: 2, gut: 1, hue: 6, tone: 2, stem: 1, pattern: 1 }, { ...base, size: 7, root: 2, shell: 3, arms: 1, hunt: 1, gut: 1, hue: 9, tone: 2, pattern: 2 }, { ...base, size: 6, root: 2, arms: 3, hunt: 2, gut: 1, hue: 2, tone: 2 },
  { ...base, size: 7, root: 1, filter: 3, hue: 4, tone: 2, pattern: 3 }, { ...base, size: 7, root: 2, light: 4, pigment: 1, stem: 1, leaf: 2, hue: 7 }, { ...base, size: 7, root: 2, light: 4, pigment: 2, leaf: 1, hue: 1, tone: 2 },
  { ...soft, size: 7, fins: 2, muscle: 3, spine: 1, eyes: 3, nerves: 2, herd: 3, graze: 2, hue: 5, pattern: 2, tone: 2, smell: 1, brain: 1 }, { ...soft, size: 8, fins: 3, muscle: 3, spine: 1, eyes: 3, nerves: 2, graze: 3, jaws: 1, hue: 1, pattern: 4, tone: 2, display: 2, brain: 1 }, { ...soft, size: 10, fins: 3, muscle: 4, spine: 2, eyes: 4, nerves: 3, hunt: 4, jaws: 3, smell: 2, hue: 8, pattern: 1, tone: 1, brain: 2 },
  { ...soft, size: 7, shell: 3, graze: 2, hue: 3, pattern: 3, tone: 2, eyes: 1 }, { ...soft, size: 7, plates: 3, legs: 3, segments: 2, scav: 3, jaws: 1, eyes: 2, hue: 0, pattern: 1, tone: 2, arms: 1, smell: 2 }, { ...soft, size: 8, arms: 4, hunt: 3, eyes: 4, nerves: 3, brain: 2, hide: 2, muscle: 3, hue: 10, tone: 2, pattern: 5 }, { ...base, size: 7, float: 2, gut: 1, hunt: 1, arms: 3, glow: 1, hue: 4, tone: 3 },
];
const beast = { ...soft, spine: 2, legs: 2, lungs: 2, skin: 2, eyes: 3, nerves: 3, brain: 2, muscle: 3, eggs: 1 }, green = { ...base, pigment: 1, light: 4, root: 2, skin: 2, leaf: 2 };
CASTS.forest = [{ ...green, size: 10, stem: 5, pipes: 2, hue: 3, leaf: 3 }, { ...green, size: 9, stem: 4, pipes: 2, hue: 7, leaf: 2, flower: 2 }, { ...green, size: 7, stem: 2, pipes: 1, hue: 4, leaf: 3 }, { ...green, size: 6, stem: 1, flower: 2, hue: 9 }, { ...green, size: 5, hue: 3, leaf: 0 },
  { ...beast, size: 9, graze: 3, hue: 1, pattern: 3, herd: 1, fur: 2, blood: 1, ears: 2 }, { ...beast, size: 8, hunt: 4, jaws: 2, hue: 8, pattern: 1, tail: 1 }, { ...soft, size: 6, plates: 2, legs: 3, segments: 2, skin: 2, graze: 2, hue: 5, tone: 2 }, { ...beast, size: 7, wings: 3, graze: 2, hue: 6, blood: 2, herd: 2 }, { ...soft, size: 6, skin: 2, shell: 2, lungs: 1, graze: 2, hue: 2 }];
CASTS.plain = [CASTS.forest[0]!, { ...green, size: 6, stem: 1, flower: 3, hue: 6 }, { ...green, size: 6, stem: 2, pipes: 1, hue: 4 }, { ...beast, size: 10, graze: 4, hue: 0, herd: 3, tusks: 1, fur: 1, blood: 2, pattern: 2 } as never, { ...beast, size: 9, hunt: 4, jaws: 3, hue: 9, blood: 2, herd: 1, legs: 3 }, { ...beast, size: 8, graze: 3, hue: 5, herd: 3, legs: 3, pattern: 4 }, CASTS.forest[7]!, CASTS.forest[8]!];
CASTS.desert = [{ ...green, size: 7, stem: 3, spikes: 2, hue: 3, leaf: 0 }, { ...green, size: 5, hue: 5, leaf: 0 }, { ...beast, size: 8, graze: 2, hue: 1, plates: 2, pattern: 1 }, { ...beast, size: 7, hunt: 3, jaws: 2, hue: 6 }, { ...CASTS.forest[7]!, hue: 0, hunt: 2, poison: 2 }];
CASTS.tundra = [{ ...green, size: 5, hue: 3, leaf: 0 }, { ...green, size: 8, stem: 4, pipes: 1, hue: 8 }, { ...beast, size: 10, graze: 3, fur: 3, blood: 2, herd: 3, hue: 1 }, { ...beast, size: 9, hunt: 4, jaws: 2, fur: 3, blood: 2, hue: 8, herd: 2 }];
CASTS.shore = [{ ...green, size: 5, hue: 3, leaf: 0 }, { ...green, size: 7, stem: 2, pipes: 1, hue: 4, leaf: 2 }, { ...soft, size: 7, plates: 3, legs: 3, arms: 1, skin: 2, lungs: 1, scav: 3, hue: 0, eyes: 2 }, { ...beast, size: 8, skin: 1, lungs: 1, hunt: 3, fins: 2, hue: 4 }, { ...CASTS.forest[9]!, hue: 7 }, CASTS.forest[8]!];
const neighbours = (name: string, seed: number): Resident[] => CASTS[name]!.map((o, i) => { let g = gen(o), z = seed * 977 + i * 131; const plan = planOf(g), roll = (): number => { z = (z * 1103515245 + 12345) & 0x7fffffff; return z / 0x7fffffff; }; for (let k = 0; k < 10; k++) { const m = mutate(g, roll); if (m && planOf(m.genome) === plan) g = m.genome; } const b = bodyOf(g); return { id: seed * 40 + i + 1, name: String(i), genome: g, root: seed * 40 + i + 1, mass: b.fixed ? 2.2 : 0.9 / (1 + Math.max(0, b.size - 7)), share: 0.1, main: b.light ? 'light' : b.hunt + b.graze + b.filter > 0 ? 'prey' : 'dead', hunter: 0, prey: 0, born: 0 }; });

const sheets: Record<string, (q: URLSearchParams) => void | Promise<void>> = {
  /** A living place with everybody in it, after it has run for a while. */
  async place(q) {
    const w = Number(q.get('w') ?? 270), h = Number(q.get('h') ?? 585), xs = (q.get('x') ?? '150,420,690').split(',').map(Number), env = (q.get('e') ?? 'reef') as Env, seed = Number(q.get('seed') ?? 1), sun = Number(q.get('sun') ?? 1);
    const run = Number(q.get('run') ?? 20), every = (q.get('dt') ?? '0').split(',').map(Number), [, g] = canvas(w * xs.length * every.length, h), el = document.createElement('canvas'), gpu = new Gpu();
    await gpu.init(el, w, h, true);
    const atlas = new Atlas(gpu);
    loadParticles(atlas);
    const t0 = performance.now(), scene = paintHabitat(env, seed, Number(q.get('alive') ?? 0.9)), t1 = performance.now();
    const arena = arenaOf(scene), stage = new Stage(arena, 'lab' + seed), cast = new Cast(stage, atlas, paintCreature);
    if (!q.has('bare')) stage.fill(neighbours(q.get('c') ?? env, seed));
    for (let i = 0; i < run * 30; i++) stage.step(1 / 30, 1 - sun);
    const view = new RegionView(gpu, atlas, scene, w, h);
    view.mood[3] = Number(q.get('era') ?? 0.5);
    if (q.has('wet')) { view.mood[1] = Number(q.get('wet')); view.rain = Math.max(0, view.mood[1] - 0.5) * 2; view.snowy = env === 'tundra'; }
    const rt = gpu.target(w, h), cam = new Float32Array(2);
    const grade = gradePass(gpu, rt.source, w, h), stageC = new Container();
    stageC.addChild(grade.mesh);
    let i = 0;
    for (const d of every) {
      for (let k = 0; k < d * 30; k++) stage.step(1 / 30, 1 - sun);
      for (const x of xs) {
        const y = q.has('y') ? Number(q.get('y')) : scene.h - Math.floor(h / 2);
        view.render(rt, { x, y, scale: 1 }, stage.time, sun, 1, [...cast.behind(stage.time, scene.back ?? [], scene.layers[1]!.w, 1), ...cast.draw(stage.time)]);
        cam[0] = x; cam[1] = y; (grade.u.uLights as Float32Array).set(view.lights); (grade.u.uCam as Float32Array).set(cam);
        Object.assign(grade.u, { uTime: stage.time, uSun: sun, uH: scene.h, uKindA: arena.medium === 'air' ? 5 : 1 });
        gpu.draw(stageC);
        atlas.markUploaded();
        g.drawImage(el, i++ * w, 0);
      }
    }
    const say = { paint: Math.round(t1 - t0), rest: Math.round(performance.now() - t1), agents: stage.agents.length, perches: scene.perches?.length, why: stage.agents.reduce((o, a) => { if (a.k.mode !== 'fixed') o[a.k.plan + ':' + a.why] = (o[a.k.plan + ':' + a.why] ?? 0) + 1; return o; }, {} as Record<string, number>) };
    console.error(JSON.stringify(say));
  },
  /** Planets: seeds x zooms. */
  async planet(q) {
    const w = 270, h = Number(q.get('h') ?? 585);
    const seeds = (q.get('seeds') ?? '1,2,3').split(',');
    const zs = (q.get('z') ?? '0').split(',').map(Number);
    const [, g] = canvas(w * seeds.length * zs.length, h);
    const el = document.createElement('canvas');
    const gpu = new Gpu();
    await gpu.init(el, w, h, true);
    const rt = gpu.target(w, h);
    const grade = gradePass(gpu, rt.source, w, h);
    const stage = new Container();
    stage.addChild(grade.mesh);
    let i = 0;
    for (const seed of seeds) {
      const world = World.create(seed);
      const view = new PlanetView(gpu, world.terrain.height, world.terrain.volcanoes, world.terrain.vents, w, h);
      view.setClimate(world.climateMap());
      const v = world.terrain.vents[Number(q.get('v') ?? 0)]!;
      const air = { ...world.state.air, haze: Number(q.get('haze') ?? world.state.air.haze), oxygen: Number(q.get('oxy') ?? 0) };
      for (const z of zs) {
        const cam = { ...planetZoom(z, w, h), lat: z > 0 ? v.lat : 0.25, lon: q.has('lon') ? Number(q.get('lon')) : v.lon };
        view.render(rt, cam, Number(q.get('t') ?? 5), toDir(cam.lat + 0.55, cam.lon - Number(q.get('sl') ?? 0.75)), air, !q.has('noclouds'));
        gpu.draw(stage);
        g.drawImage(el, i++ * w, 0);
      }
      view.destroy();
    }
  },
  /** Real renderer, one or more moments of a scene side by side. */
  async scene(q) {
    const w = Number(q.get('w') ?? 270), h = Number(q.get('h') ?? 585);
    const xs = (q.get('x') ?? '100,400,700').split(',').map(Number);
    const ts = (q.get('t') ?? '10').split(',').map(Number);
    const [, g] = canvas(w * xs.length * ts.length, h);
    const el = document.createElement('canvas');
    const gpu = new Gpu();
    await gpu.init(el, w, h, true);
    const atlas = new Atlas(gpu);
    loadParticles(atlas);
    const t0 = performance.now();
    const kind = q.get('k') ?? 'field';
    const seed = Number(q.get('seed') ?? 1);
    const env = (q.get('e') ?? 'vent') as Env, alive = Number(q.get('alive') ?? 1);
    let scene = paintScene(kind === 'field' ? 'field' : 'pore', env, seed, alive);
    if (kind === 'hero') {
      const probe = new RegionView(gpu, atlas, scene, w, h);
      const c = { x: xs[0]!, y: Number(q.get('y') ?? 450), scale: 1 };
      scene = paintNear(env, seed, [0, 1, 2].map((i) => probe.layerCam(i, c)), alive);
      xs.fill(scene.w / 2);
    }
    const extras: Extra[] = [];
    const cellR = Number(q.get('cells') ?? 0);
    if (cellR) {
      const rng = Rng.from('lab');
      const n = kind === 'hero' ? 1 : 26;
      for (let i = 0; i < n; i++) {
        const a = ANIMS[i % 8]!;
        extras.push({ batch: 2, slot: atlas.add('c' + i, drawCell(i ? varyCell(firstCell(), rng) : firstCell(), n > 1 ? a : 'idle', 3, rng.range(0, 6), cellR)), x: n === 1 ? scene.w / 2 : rng.range(0, 720), y: n === 1 ? scene.h / 2 : rng.range(100, 850), lamp: 56 });
      }
    }
    console.info('paint ms', performance.now() - t0);
    const view = new RegionView(gpu, atlas, scene, w, h);
    view.mood[1] = Number(q.get('ice') ?? 0); if (env === 'deep') view.mood[2] = Number(q.get('dim') ?? 0);
    const rt = gpu.target(w, h);
    const size = new Float32Array([w, h]);
    const cam = new Float32Array(2);
    const grade = new Pass('grade', GRADE_FRAG, {
      uView: { value: size, type: 'vec2<f32>' }, uTime: { value: 0, type: 'f32' }, uSun: { value: 1, type: 'f32' }, uCam: { value: cam, type: 'vec2<f32>' }, uScale: { value: 1, type: 'f32' }, uH: { value: scene.h, type: 'f32' },
      uLights: { value: view.lights, type: 'vec4<f32>', size: 16 }, uKindA: { value: scene.kind === 'field' ? 1 : env === 'shoal' ? 3 : 2, type: 'f32' }, uKindB: { value: 0, type: 'f32' }, uMix: { value: 0, type: 'f32' }, uWipe: { value: 0, type: 'f32' }, uFade: { value: 1, type: 'f32' },
    }, { uA: rt.source, uB: rt.source, uPal: gpu.palette }, SCREEN_VERT);
    const stage = new Container();
    stage.addChild(grade.mesh);
    let i = 0;
    for (const t of ts)
      for (const x of xs) {
        const y = kind === 'hero' ? scene.h / 2 : q.has('y') ? Number(q.get('y')) : scene.h - Math.floor(h / 2);
        const sun = Number(q.get('sun') ?? 1);
        view.render(rt, { x, y, scale: 1 }, t, sun, 1, extras);
        cam[0] = x; cam[1] = y;
        Object.assign(grade.u, { uTime: t, uSun: sun });
        gpu.draw(stage);
        g.drawImage(el, i++ * w, 0);
      }
  },
  font() {
    const text = 'אבגדהוזחטיכךלמםנןסעפףצץקרשת 0123456789 .,:;!?-–"()%+/°·…\nלפני 3.8 מיליארד שנה, בקרקעית ים חם וירוק, נפתח סדק בסלע.\nהמים שעלו ממנו היו חמים כמו נשימה. איש עוד לא היה שם כדי לקרוא לזה "בית", ובכל זאת משהו נשאר.\nטמפרטורה: 74.5° (עומק 320 מטר) · שנה 1,204 · 12%';
    const lines = wrap(text, 244);
    const [, g] = canvas(260, lines.length * 15 + 8, '#1a1329');
    g.fillStyle = '#fdf0b6';
    lines.forEach((l, i) => drawLine(l, 252, 5 + i * 15, (x, y) => g.fillRect(x, y, 1, 1)));
  },
  palette() {
    const [, g] = canvas(8 * 12, RAMP_NAMES.length * 12);
    RAMP_NAMES.forEach((n, i) => RAMPS[n].forEach((c, s) => { g.fillStyle = c; g.fillRect(s * 12, i * 12, 12, 12); }));
  },
  cellanims(q) {
    const r = Number(q.get('r') ?? 15);
    const anims = (q.get('a')?.split(',') ?? ANIMS) as CellAnim[];
    const box = cellBox(r);
    const crop = Math.round(box * 0.72);
    const off = Math.round((box - crop) / 2);
    const cols = Math.max(...anims.map((a) => FRAMES[a]));
    const [, g] = canvas(cols * crop, anims.length * crop);
    anims.forEach((a, j) => {
      for (let i = 0; i < FRAMES[a]; i++) {
        g.save();
        g.beginPath();
        g.rect(i * crop, j * crop, crop, crop);
        g.clip();
        paint(g, drawCell(firstCell(), a, i, Number(q.get('h') ?? 0), r), i * crop - off, j * crop - off);
        g.restore();
      }
    });
  },
  cellheads(q) {
    const r = Number(q.get('r') ?? 15);
    const box = cellBox(r);
    const [, g] = canvas(box * 4, box * 2);
    for (let i = 0; i < 8; i++) paint(g, drawCell(firstCell(), 'move', 2, (i / 8) * Math.PI * 2, r), (i % 4) * box, ((i / 4) | 0) * box);
  },
  /** App icon, 64 art pixels: a first cell rising over the rim of a burning young planet. */
  icon(q) {
    const mask = q.has('mask');
    const N = 64;
    const b = new Bitmap(N, N);
    const rng = Rng.from('icon');
    const px = 32, py = 92, pr = 50;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const d = Math.hypot(x - px, y - py);
        const glow = Math.max(0, 1 - (d - pr) / 26);
        const lean = Math.max(0, 1 - Math.hypot(x - 14, y - 40) / 46);
        if (d > pr + 3) b.set(x, y, glow > 0.62 ? R.ember : R.abyss, glow > 0.62 ? 0.4 + (glow - 0.62) * 5 + lean * 1.4 : 0.5 + glow * 2.2 + lean);
        else if (d > pr) b.set(x, y, R.ember, 3.4 + (pr + 3 - d) * 0.5 + lean * 2.6);
        else {
          const land = fbm2(x * 0.085 + 3, y * 0.13, 5, 4);
          const lit = 5.2 - Math.max(0, (x - 8) * 0.062) - (pr - d) * 0.05;
          const isLand = land > 0.53;
          const edge = isLand && fbm2(x * 0.085 + 3, (y - 1) * 0.13, 5, 4) <= 0.53;
          b.set(x, y, isLand ? R.ochre : R.lagoon, isLand ? lit + (edge ? 0.9 : 0) - (land - 0.53) * 4 : lit - 0.6 + (land > 0.5 ? 1 : 0));
        }
      }
    for (let i = 0; i < 26; i++) { const x = rng.int(1, 62), y = rng.int(1, 34); b.set(x, y, rng.chance(0.3) ? R.haze : R.ice, rng.int(3, 6)); }
    const r = mask ? 11 : 13;
    const c = drawCell(firstCell(), 'move', 2, -0.95, r);
    b.blit(c, 32 - (c.w >> 1) + 1, 28 - (c.h >> 1));
    const [, g] = canvas(N, N);
    if (!mask) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = Math.min(x, N - 1 - x) + Math.min(y, N - 1 - y); if (k < 7 && !(k > 4 && Math.min(x, N - 1 - x, y, N - 1 - y) > 1)) b.ramp[y * N + x] = 0; }
    g.clearRect(0, 0, N, N);
    paint(g, b, 0, 0);
  },
  /** Android launcher icon in layers (72 art px, the middle 48 are always visible): l=bg, fg or mono. */
  launcher(q) {
    const N = 72, l = q.get('l') ?? 'bg';
    const b = new Bitmap(N, N), rng = Rng.from('launcher');
    const px = 36, py = 104, pr = 56;
    if (l === 'bg') {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const d = Math.hypot(x - px, y - py), glow = Math.max(0, 1 - (d - pr) / 27), lean = Math.max(0, 1 - Math.hypot(x - 17, y - 48) / 46);
        if (d > pr + 3) b.set(x, y, glow > 0.62 ? R.ember : R.abyss, glow > 0.62 ? 0.4 + (glow - 0.62) * 5 + lean * 1.4 : 0.5 + glow * 2.2 + lean);
        else if (d > pr) b.set(x, y, R.ember, 3.4 + (pr + 3 - d) * 0.5 + lean * 2.6);
        else {
          const land = fbm2(x * 0.085 + 3, y * 0.13, 5, 4), isLand = land > 0.53, lit = 5.2 - Math.max(0, (x - 12) * 0.055) - (pr - d) * 0.05;
          b.set(x, y, isLand ? R.ochre : R.lagoon, isLand ? lit - (land - 0.53) * 4 : lit - 0.6 + (land > 0.5 ? 1 : 0));
        }
      }
      for (let i = 0; i < 34; i++) { const x = rng.int(1, 70), y = rng.int(1, 40); b.set(x, y, rng.chance(0.3) ? R.haze : R.ice, rng.int(3, 6)); }
    } else { const c = drawCell(firstCell(), 'move', 2, -0.95, 10); b.blit(c, 37 - (c.w >> 1), 33 - (c.h >> 1)); }
    const [, g] = canvas(N, N);
    g.clearRect(0, 0, N, N);
    paint(g, b, 0, 0);
    if (l === 'mono') { const im = g.getImageData(0, 0, N, N); for (let i = 0; i < im.data.length; i += 4) { const lum = im.data[i]! * 0.3 + im.data[i + 1]! * 0.6 + im.data[i + 2]! * 0.1; im.data[i + 3] = im.data[i + 3]! && lum > 70 ? 255 : 0; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; } g.putImageData(im, 0, 0); }
  },
  /** Opening screen: one cell swimming on the spot, frames in a row, 64 art px each (the middle circle of 42 is visible). */
  splash(q) {
    const N = 64, n = FRAMES.move, [, g] = canvas(N * n, N);
    g.clearRect(0, 0, N * n, N);
    for (let i = 0; i < n; i++) { const c = drawCell(firstCell(), 'move', i, Number(q.get('h') ?? -0.95), Number(q.get('r') ?? 9)); g.save(); g.beginPath(); g.rect(i * N, 0, N, N); g.clip(); paint(g, c, i * N + 36 - (c.w >> 1), 27 - (c.h >> 1)); g.restore(); }
  },
  /** The name of the app in its own letters. */
  name(q) {
    const t = q.get('t') ?? 'עולם חי', lines = wrap(t, 400), w = Number(q.get('w') ?? 50), [, g] = canvas(w, 15 * lines.length);
    g.clearRect(0, 0, w, 99);
    lines.forEach((l, i) => { g.fillStyle = '#7f4a34'; drawLine(l, w - 2, 2 + i * 15, (x, y) => g.fillRect(x, y, 1, 1)); g.fillStyle = '#fdc660'; drawLine(l, w - 2, 1 + i * 15, (x, y) => g.fillRect(x, y, 1, 1)); });
  },
  /** Real strains from a real history: each row is one world, oldest ancestor to living cells. */
  strains(q) {
    const r = Number(q.get('r') ?? 15), box = Math.round(cellBox(r) * 0.8), off = Math.round((cellBox(r) - box) / 2);
    const seeds = (q.get('seeds') ?? 'c,e5,2').split(','), cols = Number(q.get('n') ?? 7);
    const [, g] = canvas(box * cols, box * seeds.length);
    seeds.forEach((seed, j) => {
      const w = World.create(seed);
      for (let i = 0; i < Number(q.get('age') ?? 1500); i++) w.age();
      const live = [...w.life.s.strains].sort((a, b) => b.total - a.total).slice(0, cols - 1);
      [w.life.find(w.life.line(live[0]!.id).at(-1)!.id)!, ...live].forEach((s, i) => {
        g.save(); g.beginPath(); g.rect(i * box, j * box, box, box); g.clip();
        paint(g, drawCell(lookOf(s.genome, s.id), (q.get('a') as CellAnim) ?? 'idle', 2, Number(q.get('h') ?? -0.5), r), i * box - off, j * box - off);
        g.restore();
      });
    });
  },
  cellfamily(q) {
    const r = Number(q.get('r') ?? 15);
    const box = cellBox(r);
    const [, g] = canvas(box * 5, box * 3);
    const rng = Rng.from('family');
    for (let i = 0; i < 15; i++) paint(g, drawCell(varyCell(firstCell(), rng, 1.4), 'idle', i, rng.range(0, 6.28), r), (i % 5) * box, ((i / 5) | 0) * box);
  },
};
export { sheets, canvas, paint };
const q = new URLSearchParams(location.search);
const run = async (): Promise<void> => {
  await sheets[q.get('s') ?? 'palette']!(q);
  document.title = 'ready';
};
void run();
