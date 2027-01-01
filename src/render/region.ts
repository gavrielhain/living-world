import { Container } from 'pixi.js';
import type { RenderTexture } from 'pixi.js';
import type { PaintedScene, SceneLayer, Vent } from '../art/vent-field';
import { PUFF_RADII, PUFF_VARIANTS, MOTES, bubble, crumb, mote, puff } from '../art/particles';
import { clamp, lerp, smooth } from '../art/bitmap';
import { Rng, noise2 } from '../sim/rng';
import { LAYER_FRAG, WATER_FRAG } from './glsl';
import { dataTexture, Pass, type Gpu } from './gpu';
import { SpriteBatch, type Atlas, type Slot } from './sprites';

export interface RegionCam { x: number; y: number; scale: number }
export interface Extra { batch: number; slot: Slot; x: number; y: number; shade?: number; fade?: number; depth?: number; /** radius of its own light, used in the dark */ lamp?: number }

const BUBBLES = [0.5, 1, 2, 3, 4, 6];

export function loadParticles(atlas: Atlas): void {
  for (const k of ['black', 'white'] as const)
    PUFF_RADII.forEach((r, i) => {
      for (let v = 0; v < PUFF_VARIANTS; v++) atlas.add(`puff/${k}/${i}/${v}`, puff(r, v, k));
    });
  BUBBLES.forEach((r, i) => atlas.add(`bubble/${i}`, bubble(r)));
  MOTES.forEach((_, i) => atlas.add(`mote/${i}`, mote(i)));
  for (let i = 0; i < 6; i++) { atlas.add(`crumb/2/${i}`, crumb(i, 2)); atlas.add(`crumb/5/${i}`, crumb(i, 5)); }
  atlas.pin();
}

interface Drifter { x: number; y: number; k: number; sp: number; ph: number; layer: number; r: number }

/** Draws one painted place: water, layers, smoke, bubbles, drifting life. */
export class RegionView {
  readonly root = new Container();
  private readonly view: Float32Array;
  private readonly water: Pass;
  private readonly layers: { pass: Pass; layer: SceneLayer; cam: Float32Array }[] = [];
  readonly batches: SpriteBatch[] = [];
  private readonly motes: Drifter[] = [];
  private readonly bubbles: Drifter[] = [];
  readonly lights = new Float32Array(16 * 4);
  private readonly camBuf = new Float32Array(2);
  /** x: which water, y: ice overhead, z: light left at this depth */
  readonly mood = new Float32Array(3);

  constructor(private readonly gpu: Gpu, private readonly atlas: Atlas, readonly scene: PaintedScene, viewW: number, viewH: number) {
    this.view = new Float32Array([viewW, viewH]);
    this.mood[0] = scene.env === 'deep' ? 3 : scene.kind === 'field' ? 0 : scene.env === 'shoal' ? 2 : 1;
    if (scene.env === 'shoal') this.mood[2] = 1;
    this.water = new Pass('water', WATER_FRAG, {
      uView: { value: this.view, type: 'vec2<f32>' }, uCam: { value: this.camBuf, type: 'vec2<f32>' }, uScale: { value: 1, type: 'f32' }, uTime: { value: 0, type: 'f32' },
      uSun: { value: 1, type: 'f32' }, uH: { value: scene.h, type: 'f32' }, uMood: { value: this.mood, type: 'vec3<f32>' },
    }, {});
    this.root.addChild(this.water.mesh);
    scene.layers.forEach((layer) => {
      const cam = new Float32Array(2);
      const pass = new Pass('layer', LAYER_FRAG, {
        uView: { value: this.view, type: 'vec2<f32>' }, uCam: { value: cam, type: 'vec2<f32>' }, uScale: { value: 1, type: 'f32' }, uTime: { value: 0, type: 'f32' },
        uSun: { value: 1, type: 'f32' }, uDepth: { value: layer.depth, type: 'f32' }, uSize: { value: new Float32Array([layer.w, layer.h]), type: 'vec2<f32>' }, uWrap: { value: scene.kind === 'hero' ? 0 : 1, type: 'f32' },
      }, { uTex: dataTexture(layer.pixels, layer.w, layer.h) });
      const batch = new SpriteBatch(atlas, this.view);
      // smoke sits behind its own chimney lip, so the batch goes under the layer for the far ones
      this.root.addChild(pass.mesh, batch.pass.mesh);
      this.layers.push({ pass, layer, cam });
      this.batches.push(batch);
    });
    const rng = Rng.from('drift' + scene.w);
    const n = scene.kind === 'field' ? 130 : 90;
    for (let i = 0; i < n; i++) this.motes.push({ x: rng.range(0, 1), y: rng.range(0, 1), k: rng.next(), sp: rng.range(0.4, 1.4), ph: rng.range(0, 6.28), layer: rng.pick([1, 2, 2, 3]), r: 0 });
    for (let i = 0; i < 46; i++) this.bubbles.push({ x: rng.next(), y: rng.next(), k: rng.next(), sp: rng.range(0.6, 1.5), ph: rng.range(0, 6.28), layer: 2, r: rng.int(0, 4) });
  }

  /** Camera centre in the space of layer i, always on whole pixels when settled. */
  layerCam(i: number, cam: RegionCam): [number, number] {
    const l = this.scene.layers[i]!;
    if (this.scene.kind === 'hero') return [Math.round(l.w / 2 + (cam.x - this.scene.w / 2) * l.parallax), Math.round(l.h / 2 + (cam.y - this.scene.h / 2) * l.parallax)];
    const vh = this.view[1]! / cam.scale;
    const maxY = this.scene.h - vh / 2;
    return [Math.round(cam.x * l.parallax), Math.round(l.h - vh / 2 - (maxY - cam.y) * l.parallax)];
  }

  render(target: RenderTexture, cam: RegionCam, time: number, sun: number, detail: number, extras: Extra[]): void {
    const cx = Math.round(cam.x), cy = Math.round(cam.y);
    this.camBuf[0] = cx;
    this.camBuf[1] = cy;
    Object.assign(this.water.u, { uScale: cam.scale, uTime: time, uSun: sun });
    const { w: W, h: H } = this.scene;
    const vw = this.view[0]!, vh = this.view[1]!;
    const hw = Math.floor(vw / 2), hh = Math.floor(vh / 2);
    this.layers.forEach(({ pass, layer, cam: c }, i) => {
      const [lx, ly] = this.layerCam(i, cam);
      c[0] = lx;
      c[1] = ly;
      Object.assign(pass.u, { uScale: cam.scale, uTime: time, uSun: sun });
      const b = this.batches[i]!;
      b.begin();
      const place = (x: number, y: number): [number, number] => {
        let dx = x - lx;
        if (this.scene.kind !== 'hero') dx -= Math.round(dx / layer.w) * layer.w;
        return [dx * cam.scale + hw, (y - ly) * cam.scale + hh];
      };
      for (const v of layer.vents) {
        if (v.kind === 'shimmer') this.seep(b, v, place, time, layer.depth, detail);
        else this.plume(b, v, place, time, layer.depth, cam.scale, detail);
      }
      for (const m of this.motes) {
        if (m.layer !== i || m.k > detail) continue;
        // in the deep the crumbs of the upper world fall like snow
        const y = (((m.y * H + (this.scene.env === 'deep' ? time * m.sp * 5 : -time * m.sp * 1.6)) % H) + H) % H;
        const x = m.x * W + Math.sin(time * 0.3 * m.sp + m.ph) * 12 + time * 2.2;
        const [px, py] = place(x, y);
        const kind = m.k < 0.5 ? (m.k * 6) | 0 : 3 + (((m.k * 2 - 1) * 7) | 0);
        const tw = Math.sin(time * 1.7 * m.sp + m.ph);
        if (kind >= 4 && tw < -0.4) continue;
        b.add(this.atlas.get(`mote/${kind}`)!, px, py, 1, 0, kind < 3 ? -1.2 + tw * 0.5 : tw * 0.7, 1, layer.depth);
      }
      if (i === 2 && this.scene.kind === 'field' && this.scene.env === 'vent')
        for (const q of this.bubbles) {
          if (q.k > detail) continue;
          const life = (time * 0.045 * q.sp + q.y) % 1;
          const col = Math.floor(q.x * 7) / 7;
          const y = H - 80 - life * (H - 110);
          const x = col * W + 20 + (q.x * 7 - Math.floor(q.x * 7)) * 26 + Math.sin(time * 2 * q.sp + q.ph) * (2 + life * 5);
          const [px, py] = place(x, y);
          b.add(this.atlas.get(`bubble/${Math.min(4, Math.floor(q.r * (0.5 + life * 0.8)))}`)!, px, py);
        }
      for (const e of extras) if (e.batch === i) {
        const [px, py] = place(e.x, e.y);
        b.add(e.slot, px, py, 1, e.fade ?? 0, e.shade ?? 0, 1, e.depth ?? 0);
      }
      b.end();
    });
    // lights for the grade pass, expressed in main-layer space
    this.lights.fill(0);
    let n = 0;
    const add = (li: number, k: number): void => {
      const l = this.scene.layers[li]!;
      const [lx, ly] = this.layerCam(li, cam);
      for (const v of [...l.vents].sort((a, b) => b.r - a.r)) {
        if (n >= 16) return;
        let dx = v.x - lx;
        dx -= Math.round(dx / l.w) * l.w;
        if (Math.abs(dx) > vw / 2 / cam.scale + 160 || v.r < 3.4) continue;
        this.lights.set([cx + dx, cy + (v.y - ly) - v.r * 1.5, (this.scene.kind === 'field' ? 64 + v.r * 10 : this.scene.kind === 'pore' ? 60 + v.r * 9 : 100 + v.r * 7) * (li === 2 ? 1 : 0.8), v.power * k], n++ * 4);
      }
    };
    if (this.scene.env === 'deep') {
      if (this.scene.kind === 'field') add(2, 0.9);
      // no sun and no fire: the cells themselves are the lamps
      const [lx, ly] = this.layerCam(2, cam);
      for (const e of extras) {
        if (e.batch !== 2 || n >= 16 || !e.lamp) continue;
        let dx = e.x - lx;
        if (this.scene.kind !== 'hero') dx -= Math.round(dx / this.scene.w) * this.scene.w;
        if (Math.abs(dx) > hw / cam.scale + 60 || Math.abs(e.y - ly) > hh / cam.scale + 60) continue;
        this.lights.set([cx + dx, cy + e.y - ly, e.lamp * (this.scene.kind === 'hero' ? 2.4 : 1), 0.95], n++ * 4);
      }
    } else if (this.scene.kind === 'field') {
      add(2, 0.95);
      add(1, 0.6);
    } else {
      add(2, 0.85);
      add(1, 0.75);
    }
    this.gpu.draw(this.root, target);
  }

  /** Inside the rock warm water shimmers out of the seeps as sparks and tiny bubbles. */
  private seep(b: SpriteBatch, v: Vent, place: (x: number, y: number) => [number, number], time: number, depth: number, detail: number): void {
    const k = this.scene.kind === 'hero' ? 2 : 1;
    const n = Math.round(9 * detail);
    for (let i = 0; i < n; i++) {
      const p = (time * 0.11 + i / n + v.x * 0.01) % 1;
      const cyc = Math.floor(time * 0.11 + i / n + v.x * 0.01);
      const a = noise2(i * 3.1, cyc * 1.7, 5) - 0.5;
      const [px, py] = place(v.x + (a * 34 * p + Math.sin(time * 1.3 + i * 2 + p * 6) * 4 * p) * k, v.y - p * (46 + 30 * noise2(i, cyc, 8)) * k);
      const name = i % 3 === 0 && this.scene.env !== 'deep' ? `bubble/${Math.min(3, (i % 4) + (k > 1 ? 1 : 0))}` : `mote/${i % 3 === 1 ? 7 : 8}`;
      b.add(this.atlas.get(name)!, px, py, 1, smooth(0.6, 1, p) * 0.9, -p * 2.5, 1, depth);
    }
  }

  private plume(b: SpriteBatch, v: Vent, place: (x: number, y: number) => [number, number], time: number, depth: number, scale: number, detail: number): void {
    if (v.r < 3.9) return;
    const [sx] = place(v.x, v.y);
    if (sx < -160 || sx > this.view[0]! + 160) return;
    const n = Math.round((20 + v.r * 2) * (0.55 + 0.45 * detail));
    const height = 56 + v.r * 20;
    const kind = v.kind === 'black' ? 'black' : 'white';
    const speed = 0.085 + v.power * 0.03;
    const items: { p: number; i: number }[] = [];
    for (let i = 0; i < n; i++) items.push({ p: (time * speed + (i + 0.7 * noise2(i * 7.3, v.x, 5)) / n + (v.x % 7) * 0.13) % 1, i });
    items.sort((a, c) => c.p - a.p);
    for (const { p, i } of items) {
      const cyc = Math.floor(time * speed + (i + 0.7 * noise2(i * 7.3, v.x, 5)) / n + (v.x % 7) * 0.13);
      const j = noise2(i * 3.7, cyc * 1.3, 11) - 0.5;
      const k = noise2(i * 5.1 + 9, cyc * 2.1, 17) - 0.5;
      const rise = p * height;
      const sway = (Math.sin(time * 0.5 - p * 5 + v.x) * (4 + v.r * 0.7) + (10 + v.r * 2.4) * p) * p;
      const r = v.r * lerp(0.5, 2.3, Math.pow(p, 0.85)) * (1 + k * 0.9);
      let ri = PUFF_RADII.findIndex((q) => q >= r);
      if (ri < 0) ri = PUFF_RADII.length - 1;
      const slot = this.atlas.get(`puff/${kind}/${ri}/${(i + cyc) % PUFF_VARIANTS}`);
      if (!slot) continue;
      const [px, py] = place(v.x + sway + j * v.r * (0.6 + p * 4.2), v.y - rise + k * 4);
      const fade = kind === 'white' ? 0.12 + 0.88 * smooth(0.15, 0.95, p) : smooth(0.3, 1, p);
      const warm = Math.pow(clamp(1 - p * 2.1, 0, 1), 1.2) * 1.25;
      b.add(slot, px, py, scale === 1 ? 1 : scale, fade, -p * 0.4, warm, depth);
    }
  }

  destroy(): void {
    const shaders = this.layers.map(({ pass }) => pass.mesh.shader as unknown as { destroy(): void; resources: { uTex: { destroy(): void } } });
    const textures = shaders.map((s) => s.resources.uTex);
    this.root.destroy({ children: true });
    for (const s of shaders) s.destroy(); // let go of the texture first, then free it
    for (const t of textures) t.destroy();
  }
}
