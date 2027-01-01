import { Buffer as GpuBuffer, BufferUsage, Geometry } from 'pixi.js';
import type { BufferImageSource } from 'pixi.js';
import type { Bitmap } from '../art/bitmap';
import { SPRITE_FRAG, SPRITE_VERT } from './glsl';
import { dataTexture, Pass, type Gpu } from './gpu';

export interface Slot { x: number; y: number; w: number; h: number; ax: number; ay: number }
const ATLAS = 2048, TALL = 3584;

/** Shelf-packed atlas of index sprites. Particles stay for good; cells live on two pages, and when
 * one page fills up only the older one is emptied, so nothing on screen ever blinks. */
export class Atlas {
  readonly data = new Uint8Array(ATLAS * TALL * 4);
  readonly source: BufferImageSource = dataTexture(this.data, ATLAS, TALL);
  private slots = new Map<string, Slot>();
  private x = 0;
  private y = 0;
  private row = 0;
  private uploaded = false;
  private pinned = 0;
  private page = 0;
  private end = TALL;
  constructor(private readonly gpu: Gpu) {}
  get(key: string): Slot | undefined {
    return this.slots.get(key);
  }
  /** Adds a sprite, trimmed to its content; ax/ay is the anchor (centre of the original bitmap). */
  add(key: string, b: Bitmap): Slot {
    return this.addPacked(key, b.pack(), b.w, b.h);
  }
  addPacked(key: string, src: Uint8Array, bw: number, bh: number): Slot {
    let x0 = bw, y0 = bh, x1 = -1, y1 = -1;
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++)
        if (src[(y * bw + x) * 4]) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
    if (x1 < 0) { x0 = y0 = x1 = y1 = 0; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (this.x + w + 1 > ATLAS) { this.x = 0; this.y += this.row + 1; this.row = 0; }
    if (this.y + h + 1 > this.end) this.turn();
    const slot: Slot = { x: this.x, y: this.y, w, h, ax: (bw >> 1) - x0, ay: (bh >> 1) - y0 };
    const px = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const line = src.subarray(((y + y0) * bw + x0) * 4, ((y + y0) * bw + x0 + w) * 4);
      px.set(line, y * w * 4);
      this.data.set(line, ((slot.y + y) * ATLAS + slot.x) * 4);
    }
    if (this.uploaded) this.gpu.upload(this.source, slot.x, slot.y, w, h, px);
    this.x += w + 1;
    this.row = Math.max(this.row, h);
    this.slots.set(key, slot);
    return slot;
  }
  markUploaded(): void {
    this.uploaded = true;
  }
  /** Everything added so far stays forever. */
  pin(): void {
    this.pinned = this.y + this.row + 1;
    this.page = 1;
    this.turn();
  }
  private turn(): void {
    const mid = (this.pinned + TALL) >> 1;
    this.page ^= 1;
    const from = this.page ? mid : this.pinned;
    this.end = this.page ? TALL : mid;
    for (const [k, s] of this.slots) if (s.y >= from && s.y < this.end) this.slots.delete(k);
    this.x = this.row = 0;
    this.y = from;
  }
}

const MAX = 1400;
const FLOATS = 8;

/** One draw call worth of sprites. */
export class SpriteBatch {
  private readonly verts = new Float32Array(MAX * 4 * FLOATS);
  private readonly buffer = new GpuBuffer({ data: this.verts, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST });
  private readonly geometry: Geometry;
  readonly pass: Pass;
  private n = 0;
  constructor(atlas: Atlas, private readonly view: Float32Array) {
    const index = new Uint32Array(MAX * 6);
    for (let i = 0; i < MAX; i++) index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    const stride = FLOATS * 4;
    this.geometry = new Geometry({
      attributes: {
        aPosition: { buffer: this.buffer, format: 'float32x2', stride, offset: 0 },
        aUV: { buffer: this.buffer, format: 'float32x2', stride, offset: 8 },
        aFx: { buffer: this.buffer, format: 'float32x4', stride, offset: 16 },
      },
      indexBuffer: index,
    });
    this.pass = new Pass('sprites', SPRITE_FRAG, { uView: { value: this.view, type: 'vec2<f32>' } }, { uTex: atlas.source }, SPRITE_VERT, this.geometry);
  }
  begin(): void {
    this.n = 0;
  }
  /** x,y are screen art-pixels of the anchor. */
  add(s: Slot, x: number, y: number, scale = 1, fade = 0, shade = 0, warm = 1, depth = 0, flip = false): void {
    if (this.n >= MAX) return;
    const X = Math.round(x - (flip ? s.w - 1 - s.ax : s.ax) * scale), Y = Math.round(y - s.ay * scale);
    const w = Math.max(1, Math.round(s.w * scale)), h = Math.max(1, Math.round(s.h * scale));
    if (X > this.view[0]! || Y > this.view[1]! || X + w < 0 || Y + h < 0) return;
    const v = this.verts;
    let o = this.n++ * 4 * FLOATS;
    for (let c = 0; c < 4; c++) {
      const cx = c === 1 || c === 2 ? 1 : 0;
      const cy = c >= 2 ? 1 : 0;
      v[o++] = X + cx * w;
      v[o++] = Y + cy * h;
      v[o++] = s.x + (flip ? 1 - cx : cx) * s.w;
      v[o++] = s.y + cy * s.h;
      v[o++] = fade;
      v[o++] = shade;
      v[o++] = warm;
      v[o++] = depth;
    }
  }
  end(): void {
    // unused quads collapse to nothing
    this.verts.fill(0, this.n * 4 * FLOATS);
    this.buffer.update();
  }
  get count(): number {
    return this.n;
  }
}
