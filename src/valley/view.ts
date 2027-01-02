import { Frame } from '../beast/body';
import { KINDS } from '../beast/kinds';
import { UNIT } from '../beast/species';
import { loadBody, Sculptor, type Cell, type Skin } from '../gfx/body';
import { GL, type Program, type Sheet, type Target, type Tex } from '../gfx/gl';
import { at, clamp } from '../gfx/m34';
import { BURNT, FOGS, ICE, MATS, PAINTS, rgb, table, TONES, type Paint } from '../gfx/palette';
import { FINAL_FS, GROUND_FS, QUAD_VS, SHADOW_FS, SHADOW_VS, SKY_FS, SPRITE_FS, SPRITE_VS } from '../gfx/shaders';
import type { Beast, Kind } from './beast';
import { bank, DEEP, LAY, WIDTH, type Thing } from './land';
import type { Life } from './life';

const DOT_VS = `uniform vec2 uSize; in vec2 aPos; in vec4 aDst; in vec4 aSrc; flat out vec3 vC; void main(){ vec2 p=(aDst.xy+aPos*aDst.zw)/uSize*2.-1.; vC=aSrc.rgb; gl_Position=vec4(p.x,-p.y,clamp((aSrc.a+15.)/90.,0.,1.)*2.-1.,1); }`;
const DOT_FS = `flat in vec3 vC; out vec4 o; void main(){ o=vec4(vC,1); }`;
export interface Sheets { trees: Sheet; low: Sheet; ground: Sheet; far: [Sheet, Sheet, Sheet]; clouds: Sheet }
/** Everything a kind of place needs to be drawn. */
export interface Art { sets: Record<13 | 26, Sheets>; skins: Partial<Record<Kind, Skin>> }
type Opt = { flip?: boolean; fog?: number; shade?: number; tone?: number; sway?: number; phase?: number; sink?: number; /** how deep the gloom at its foot is */ dark?: number; /** metres away from us */ z?: number; /** block of colours */ block?: number };
interface Seen { b: Beast; c: Cell; x: number; y: number; z: number; lift: number; /** its mouth on the picture */ mx: number; my: number }
const FRONT = -14;
/** Draws the valley into a small picture of art pixels, then onto the screen in whole steps. */
export class View {
  camX = 62; camZ = 14; time = 0; zoom: 13 | 26 = 13; rays = 1; /** the dark between two evenings, 0..1 */ night = 0; /** how far the picture moves up, and sideways, to make room for a card */ cover = 0; side = 0; /** who is marked */ mark = 0; flash = 0; shake = 0; readonly seen: Seen[] = []; life: Life;
  private readonly sky: Program; private readonly sprite: Program; private readonly shadow: Program; private readonly ground: Program; private readonly final: Program; private readonly dots: Program; private readonly sculptor: Sculptor;
  private readonly back: Target; private readonly main: Target; private readonly lay: Target; private readonly pal: Tex; private readonly buf: WebGLBuffer; private readonly quadVao: WebGLVertexArrayObject; private readonly instVao: WebGLVertexArrayObject;
  private readonly data = new Float32Array(20 * 4096); private n = 0; private tex: Tex | undefined; private prog: Program | undefined; private readonly skyList = new Float32Array(42); private readonly pitch: number; private readonly paint: Paint; private readonly sets: Art['sets']; private readonly skins: Art['skins'];
  constructor(private readonly gl: GL, readonly W: number, readonly H: number, /** screen pixels in one pixel of the picture */ readonly scale: number, life: Life, art: Art) {
    this.life = life; this.sets = art.sets; this.skins = art.skins; this.paint = PAINTS[life.realm.paint]; this.pitch = this.tall ? 0.33 : 0.22;
    this.sky = gl.program(QUAD_VS, SKY_FS); this.sprite = gl.program(SPRITE_VS, SPRITE_FS); this.shadow = gl.program(SHADOW_VS, SHADOW_FS); this.ground = gl.program(QUAD_VS, GROUND_FS); this.final = gl.program(QUAD_VS, FINAL_FS); this.dots = gl.program(DOT_VS, DOT_FS); this.sculptor = new Sculptor(gl); this.sculptor.pitch = this.pitch;
    this.back = gl.target(W, H); this.main = gl.target(W, H, true); this.lay = gl.target(W, H); this.pal = gl.texture(TONES, MATS * FOGS * 8, table(this.paint));
    const g = gl.g, q = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, q); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); this.buf = g.createBuffer()!;
    this.quadVao = g.createVertexArray()!; g.bindVertexArray(this.quadVao); g.bindBuffer(g.ARRAY_BUFFER, q); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.instVao = g.createVertexArray()!; g.bindVertexArray(this.instVao); g.bindBuffer(g.ARRAY_BUFFER, q); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.bufferData(g.ARRAY_BUFFER, this.data.byteLength, g.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) { g.enableVertexAttribArray(1 + i); g.vertexAttribPointer(1 + i, 4, g.FLOAT, false, 80, i * 16); g.vertexAttribDivisor(1 + i, 1); } g.bindVertexArray(null);
  }
  // ------------------------------------------------ places on the screen
  get tall(): boolean { return this.H > this.W; } get S(): number { return this.zoom; } get K(): number { return this.zoom * Math.sin(this.pitch); }
  private get mid(): number { return Math.round(this.W / 2 + this.side); }
  /** The screen row of the nearest ground. */
  get foot(): number { return -Math.round(this.cover) + (this.zoom === 13 ? Math.round(this.H * (this.tall ? 0.80 : 0.95)) : Math.round(Math.min(this.H * (this.tall ? 0.66 : 0.80) + this.camZ * this.K, this.H * 0.95 + (this.tall ? 90 : 60)))); }
  private px(x: number, par = 1, s = this.S): number { return Math.round((x - this.camX * par) * s + this.mid); }
  private py(z: number): number { return Math.round(this.foot - z * this.K); }
  get sun(): [number, number] { return [Math.round(this.W * (this.tall ? 0.70 : 0.66) - this.camX * 0.25 + 15 + this.side), this.py(DEEP) - Math.round((this.tall ? 104 : 92) - 26 * Math.min(1, this.life.s.dusk / 600))]; }
  /** Keep the picture inside the valley. */
  bound(): void { const half = this.mid / this.zoom; this.camX = clamp(this.camX, half, WIDTH - half); this.camZ = clamp(this.camZ, 1, 34); }

  // ------------------------------------------------ one frame
  private common(p: Program): void { const g = this.gl.g, w = this.life.s.wet; g.useProgram(p.p); const u = (k: string): WebGLUniformLocation | null => p.at.get(k) ?? null; this.gl.bind(1, this.pal); g.uniform1i(u('uPal'), 1); g.uniform1i(u('uTex'), 0); g.uniform1i(u('uShade'), 2); g.uniform1i(u('uBack'), 3); const l = [0.70, 0.42, 0.58], m = Math.hypot(...l); g.uniform3f(u('uSun'), l[0]! / m, l[1]! / m, l[2]! / m); g.uniform4f(u('uPower'), 1 + 0.12 * w, 0.66 - 0.46 * w, 0.34 - 0.24 * w, this.flash * 0.55); g.uniform1f(u('uTime'), this.time); g.uniform2f(u('uSize'), this.W, this.H); g.uniform2f(u('uSunAt'), this.sun[0], this.sun[1] + w * 400); g.uniform3fv(u('uSky'), this.skyList); g.uniform1f(u('uPan'), this.camX * 13); g.uniform3f(u('uLens'), Math.sin(this.pitch), Math.cos(this.pitch), this.S); g.uniform1f(u('uWet'), w); g.uniform3f(u('uAir'), w, this.night, this.life.realm.snow ? 1 : 0); g.uniform1f(u('uSnow'), this.life.realm.snow ? 1 : 0); }
  private quad(): void { const g = this.gl.g; g.bindVertexArray(this.quadVao); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
  private begin(p: Program): void { this.flush(); this.common(p); this.prog = p; this.tex = undefined; }
  private flush(): void { if (!this.n) return; const g = this.gl.g; if (this.tex) this.gl.bind(0, this.tex); g.bindVertexArray(this.instVao); g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.bufferSubData(g.ARRAY_BUFFER, 0, this.data, 0, this.n * 20); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, this.n); this.n = 0; }
  private push(t: Tex | undefined, v: number[]): void { if (t !== this.tex || this.n >= 4095) { this.flush(); this.tex = t; } this.data.set(v, this.n++ * 20); }
  private put(s: Sheet, name: string, x: number, y: number, o: Opt = {}): void {
    const q = s.s[name]; if (!q) throw new Error('no picture ' + name); const [sx, sy, w, h, ox, oy] = q, left = o.flip ? x - (w - ox) : x - ox, top = y - oy;
    if (this.prog === this.shadow) { const reach = h * 1.6; if (left - reach > this.W || left + w + 4 < 0) return; this.push(s.tex, [left, top, w, h, sx, sy, w, h, o.flip ? 1 : 0, oy, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); return; }
    if (left > this.W + 8 || left + w < -8 || top > this.H || top + h < 0) return;
    this.push(s.tex, [left, top, w, h, sx, sy, w, h, o.flip ? 1 : 0, o.fog ?? 0, o.shade ?? 0, o.tone ?? 0, o.sway ?? 0, o.phase ?? 0, o.sink ? h - o.sink : 9999, o.dark ?? 0, o.z ?? FRONT, o.block ?? 0, -1, 0]);
  }
  private dot(x: number, y: number, w: number, h: number, c: string, z = FRONT): void { const [r, g, b] = rgb(c); this.push(undefined, [x, y, w, h, r / 255, g / 255, b / 255, z, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); }
  /** Every body that can be seen, drawn for this moment. Its place is rounded to whole pixels and its feet are computed from there, so they stay on their spot of ground. */
  private bodies(): void {
    const S = this.S, sc = this.sculptor; sc.begin(); this.seen.length = 0; const margin = 9 + this.W / 2 / S; const list = this.life.s.beasts.filter((b) => Math.abs(b.x - this.camX) < margin + b.y * 1.6).sort((a, b) => a.z - b.z);
    for (const b of list) { const skin = this.skins[b.kind]!, f = this.life.frame(b), X = this.px(b.x), Y = this.py(b.z), x = (X - this.mid) / S + this.camX, z = (this.foot - Y) / this.K, bones = f.bones(skin.joints, x, z, b.head), c = sc.draw(skin, bones, b.head, S, b.size), rig = f.s.rig, lift = Math.round(b.y * S * Math.cos(this.pitch)); if (!c) continue; const m = at(bones[rig.head[0]]!, skin.joints[rig.jaw[1]]!), C = Math.cos(b.head), N = Math.sin(b.head), k = S * b.size; this.seen.push({ b, c, x: X, y: Y, z: b.z, lift, mx: X + k * (C * m[0] - N * m[2]), my: Y - lift - k * (m[1] * Math.cos(this.pitch) + (-N * m[0] - C * m[2]) * Math.sin(this.pitch)) }); }
  }
  /** What lives beyond the edge of this picture is not drawn, but nobody is ever lost. */
  draw(): void {
    const { gl, W, H, life } = this, g = gl.g, s = life.s, set = this.sets[this.zoom], k = this.zoom / 13, far = this.py(DEEP), q = (p: Program, n: string): WebGLUniformLocation | null => p.at.get(n) ?? null, u = Math.round(k), land = life.land;
    this.paint.mood.sky.forEach((c, i) => { const a = rgb(c), b = rgb(this.paint.storm[i]!); for (let j = 0; j < 3; j++) this.skyList[i * 3 + j] = (a[j]! + (b[j]! - a[j]!) * s.wet) / 255 + this.flash * 0.35; });
    g.disable(g.BLEND); g.disable(g.DEPTH_TEST); this.bodies();
    // behind the river
    gl.into(this.back); this.common(this.sky); g.uniform1f(q(this.sky, 'uHorizon'), far - 2); this.quad();
    this.begin(this.sprite); const CL: [string, number, number, number][] = [['cir3', 300, 440, 0.3], ['cir1', 20, 380, 0.35], ['cir2', 640, 470, 0.3], ['cir0', 880, 395, 0.3], ['cir2', 180, 290, 0.5], ['cir0', 480, 250, 0.6], ['cir3', 760, 300, 0.5], ['cir1', 60, 196, 0.8], ['cir3', 420, 172, 0.9], ['cir0', 800, 205, 0.8], ['cir2', 240, 128, 1.1], ['cir1', 620, 118, 1.1], ['cir0', 930, 140, 1.0]];
    if (s.wet < 0.85) for (const [n, x, up, v] of CL) { const X = ((x + this.time * v - this.camX * 0.9) % 1000 + 1000) % 1000 - 180; const d = Math.hypot(X - this.sun[0], up - 100) / 330; this.put(set.clouds, n, Math.round(X), far - up + 40, { tone: 0.10 - 0.34 * Math.min(1, d) - (up > 200 ? 0.06 : 0) - 0.3 * s.wet }); }
    const rows: [number, number, number, number][] = [[2, 0.30, 3, 9], [1, 0.48, 2, 5], [0, 0.72, 1, 0]];
    for (const [i, par, fog, up] of rows) { if (i < 2) this.growth(13, far - up - 3, par, fog + 1, 4, -0.10); const sh = set.far[i as 0 | 1 | 2], v = [7, 4, 3][i]! * (this.zoom === 26 ? 1.85 : 1); for (const t of land.far[i]!) { const X = Math.round((t.x - 46 - (this.camX - 46) * par) * v + this.mid); const d = Math.abs(X - this.sun[0]); this.put(sh, t.name, X, far - up + Math.round(t.phase * 0.5), { fog, sway: 0.8 + s.wet, phase: t.phase, tone: d < 60 ? 0.05 : -0.03, dark: [0.30, 0.42, 0.34][i]! }); } }
    this.growth(13, far + 2, 0.72, 1, 5.5, 0);
    for (const b of this.seen) if (b.lift > 30 && b.b.z > 30) this.body(b); // the river mirrors those who fly over it
    this.flush();
    // shadows
    gl.into(this.lay); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); if (s.wet < 0.7) { this.begin(this.shadow); g.uniform3f(q(this.shadow, 'uLay'), -LAY[0], LAY[1] * Math.sin(this.pitch), 0);
      for (const t of land.things) this.put(t.set === 'trees' ? set.trees : set.low, t.name, this.px(t.x), this.py(t.z)); for (const { c, x, y, lift } of this.seen) this.push(this.sculptor.atlas, [x - c[4], y - c[5] - lift, c[2], c[3], c[0], c[1], c[2], c[3], 0, c[5] + lift, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); this.flush(); }
    // the near world
    gl.into(this.main); g.bindFramebuffer(g.READ_FRAMEBUFFER, this.back.f); g.blitFramebuffer(0, 0, W, H, 0, 0, W, H, g.COLOR_BUFFER_BIT, g.NEAREST); g.bindFramebuffer(g.READ_FRAMEBUFFER, null);
    this.common(this.ground); gl.bind(0, set.ground.tex); gl.bind(2, this.lay); gl.bind(3, this.back); g.uniform4f(q(this.ground, 'uCam'), Math.round(this.camX * this.S - this.mid), this.foot, this.K, this.S); g.uniform3f(q(this.ground, 'uFar'), DEEP, set.ground.tex.h, set.ground.tex.w); this.quad();
    g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.clear(g.DEPTH_BUFFER_BIT); g.depthMask(false); this.begin(this.dots);
    for (const p of life.steps) { const x = this.px(p.x), y = this.py(p.z), old = s.time - p.at; if (p.z > bank(p.x) - 0.3 || x < -9 || x > W + 9) continue; const T = this.paint.steps, c = T[old < 25 ? 0 : old < 55 ? 1 : 2]!, w = (u === 1 ? [3, 4, 3] : [4, 7, 8, 7, 4]).map((n) => Math.max(1, Math.round(n * p.w))); if (p.w < 0.5) w.length = Math.max(1, w.length - 1); w.forEach((n, k) => this.dot(x - (n >> 1), y - (w.length >> 1) + k, n, 1, c)); const n = w[1] ?? w[0]!; this.dot(x - (n >> 1), y + (w.length >> 1) + 1, n, 1, T[land.shadeAt(p.x, p.z) > 0.4 ? 3 : old < 40 ? 4 : 5]!); }
    for (const p of life.blood) { const x = this.px(p.x), y = this.py(p.z), old = s.time - p.at, n = Math.max(1, Math.round(p.r * this.S)), c = old < 30 ? '6e1f24' : old < 100 ? '572026' : '4c2a2c'; this.dot(x, y, n, Math.max(1, n >> 1), c); if (n > 3) this.dot(x + 1, y - 1, n - 2, 1, c); }
    this.flush(); g.depthMask(true); this.begin(this.sprite);
    const near: { z: number; f: () => void }[] = [];
    for (const t of land.things) { const deep = t.z - bank(t.x), burnt = t.burnt !== undefined; near.push({ z: t.z, f: () => this.put(t.set === 'trees' ? set.trees : set.low, t.name, this.px(t.x), this.py(t.z), { z: t.z, sway: (t.tall ? 1.3 * u : t.name[0] === 'r' && t.name[1] === 'o' || t.name[0] === 'l' ? 0 : 1.2 * u) * (1 + s.wet), phase: t.phase, shade: t.tall ? 0 : 0.85 * land.shadeAt(t.x, t.z), block: burnt ? BURNT : 0, tone: t.food !== undefined && t.food < 0.3 ? -0.10 : 0, ...(deep > 0 ? { sink: Math.round(deep * 1.5) + 1 } : {}) }) }); }
    for (const b of this.seen) near.push({ z: b.z, f: () => this.body(b) });
    near.sort((a, b) => a.z - b.z); for (const t of near) t.f(); this.flush();
    this.begin(this.dots); this.effects(u, k); this.flush(); g.disable(g.DEPTH_TEST);
    this.begin(this.sprite); // leaves close to us, dark against the light
    const reach = (this.tall ? H + 26 : this.foot + 62) - this.foot - 16 - (this.tall ? Math.round(this.cover) : 0); for (const t of land.front) { const d = -t.z / 9; this.put(this.sets[26].low, t.name, Math.round((t.x - this.camX * 1.3) * this.S + this.mid), this.foot + 16 + Math.round(d ** (this.tall ? 0.7 : 1) * reach), { sway: 2, phase: t.phase, tone: -0.13 - 0.05 * d, shade: 0.35 }); } this.flush();
    const sx = this.shake > 0 ? Math.round(Math.sin(this.time * 71) * this.shake * 3) : 0, sy = this.shake > 0 ? Math.round(Math.cos(this.time * 83) * this.shake * 2) : 0; gl.into(null, W * this.scale, H * this.scale); if (sx || sy) g.viewport(sx * this.scale, sy * this.scale, W * this.scale, H * this.scale); this.common(this.final); gl.bind(0, this.main); g.uniform1f(q(this.final, 'uRays'), this.rays * (1 - s.wet)); this.quad();
  }
  private body({ b, c, x, y, lift }: Seen): void { const ice = b.frozen > this.life.s.time; this.push(this.sculptor.atlas, [x - c[4], y - c[5] - lift, c[2], c[3], c[0], c[1], c[2], c[3], 0, 0, b.y > 1 ? 0 : 0.8 * this.life.land.shadeAt(b.x + 1, b.z), b.dead ? -0.03 - 0.10 * (1 - b.meat) : 0, 0, 0, 9999, 0, b.z, ice ? ICE : KINDS[b.kind]!.tones, c[5], 0]); }
  /** Dust, sparks, flames and light: everything made of single pixels. */
  private effects(u: number, k: number): void {
    const { life } = this, s = life.s, now = s.time, R = (i: number): number => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
    const me = this.mark ? this.seen.find((q) => q.b.id === this.mark) : undefined; if (me && !me.b.dead) { const x = Math.round(me.x - me.c[4] + me.c[2] / 2), y = Math.max(8, me.y - me.c[5] - me.lift - 12 + Math.round(Math.sin(this.time * 2.6) * 1.5)); for (let i = 0; i < 5; i++) { this.dot(x - 5 + i, y + i, 11 - i * 2, 1, '2a1626'); if (i < 4) this.dot(x - 4 + i, y + i, 9 - i * 2, 1, i < 1 ? 'fff6cf' : 'fdc660'); } }
    for (const p of life.puffs) { const o = (now - p.at) / 1.6, x = this.px(p.x), y = this.py(p.z); for (let i = 0; i < 6; i++) { const a = i * 1.3 + p.at; if (o * 5 > 4.8 - (i % 3)) continue; this.dot(Math.round(x + Math.cos(a) * (2 + o * 8 * p.big) * u), Math.round(y - (1 + o * (3 + (i % 3) * 3) * p.big) * u), u, u, this.paint.dust[o < 0.5 ? 0 : 1], p.z - 0.5); } }
    for (const t of life.land.things) if (t.burnt && t.burnt > 0 && t.tall) { const X = this.px(t.x), Y = this.py(t.z), h = t.tall * this.S; if (X < -60 || X > this.W + 60) continue; for (let i = 0; i < 70; i++) { const life1 = (this.time * (0.5 + R(i) * 0.6) + R(i + 99)) % 1, a = R(i + 7) * 2 - 1, up = (0.25 + R(i + 31) * 0.6) * h, x = X + a * h * 0.24 * (1 - life1 * 0.5) + Math.sin(this.time * 4 + i) * 2, y = Y - up - life1 * h * 0.18, c = life1 < 0.25 ? 'fff0c4' : life1 < 0.5 ? 'ffc857' : life1 < 0.75 ? 'ee7a35' : '8a3430', n = life1 < 0.5 ? 2 * u : u; this.dot(Math.round(x), Math.round(y), n, n + (life1 < 0.5 ? u : 0), c, t.z - 1); } for (let i = 0; i < 26; i++) { const l = (this.time * 0.16 + R(i + 200)) % 1; this.dot(Math.round(X + Math.sin(l * 5 + i) * 8 * k + l * 40), Math.round(Y - h * (0.8 + l)), Math.round((2 + l * 4) * u), Math.round((1 + l * 2) * u), l < 0.4 ? '4a3a44' : '5c4c55', t.z - 1); } }
    for (const b of life.bolts) { const o = now - b.at; if (o > 0.45) continue; let x = this.px(b.x), y = this.py(b.z); const top = y - Math.round(this.H * 0.95); for (let i = 0; y > top; i++) { const dx = Math.round((R(b.seed + i * 3 + Math.floor(o * 14)) - 0.5) * 16 * u), h = 9 * u; for (let j = 0; j < h; j++) { const X = Math.round(x + (dx * j) / h); this.dot(X - u, y - j, 3 * u, 1, o < 0.15 ? 'ffffff' : 'cfd8ff'); } if (R(b.seed + i * 7) > 0.8) for (let j = 0; j < 22 * u; j++) this.dot(Math.round(x + dx + j * (R(i) > 0.5 ? 0.8 : -0.8)), y - h + j, u, 1, 'aebcf2'); x += dx; y -= h; } }
    for (const q of life.glows) { const o = (now - q.at) / 3, b = life.get(q.id), X = this.px(b?.x ?? q.x), Y = this.py(b?.z ?? q.z) - (b ? b.y * this.S : 0), z = (b?.z ?? q.z) - 3, big = (b ? KINDS[b.kind]!.long * b.size * 0.34 : 2) * this.S, C = ({ heal: ['d6ffb8', '8fe07a', 'fff6cf'], feed: ['ffe08a', 'e8a04a', 'c9e27c'], make: ['fff6cf', 'ffd894', 'f2ab62'], move: ['e6d2ff', 'b79af0', 'fff6cf'], ice: ['e9fbff', '9fd8f4', 'ffffff'], kill: ['3a1824', '120a14', '5c2834'], chosen: ['fff6cf', 'ffd894', 'fff6cf'] } as Record<string, string[]>)[q.kind] ?? ['fff6cf']; for (let i = 0; i < 46; i++) { const a = R(i + 3) * 6.283, d = R(i + 51), t = clamp(o * 1.6 - d * 0.5, 0, 1); if (t <= 0 || t >= 1) continue; const rise = q.kind === 'kill' ? -t * 10 : t * 34, r = q.kind === 'make' || q.kind === 'move' ? big * (1.25 - t) : big * (0.55 + 0.45 * R(i + 9)); const x = X + Math.cos(a + t * (q.kind === 'move' ? 3 : 0.7)) * r + Math.cos(0) * big * 0.35, y = Y - 6 * k - rise * k * 0.7 - R(i + 70) * big * 0.55; const c = C[i % C.length]!, n = (t < 0.6 ? 2 : 1) * u; this.dot(Math.round(x), Math.round(y), n, n, c, z); if (q.kind === 'heal' && i % 5 === 0 && t < 0.7) { this.dot(Math.round(x) - u, Math.round(y), 4 * u, n, c, z); this.dot(Math.round(x), Math.round(y) - u, n, 4 * u, c, z); } } }
    if (life.realm.snow) { // breath in the cold, and ice that glitters in the air
      for (const q of this.seen) { if (q.b.dead || q.b.size < 0.3) continue; const run = q.b.wind < 0.6 ? 1.5 : 3.4, o = ((now + q.b.id * 1.7) % run) / Math.min(1.7, run), way = Math.cos(q.b.head), reach = this.S * 0.42 * Math.sqrt(KINDS[q.b.kind]!.long * q.b.size / 6); if (o > 1) continue; for (let i = 0; i < 9; i++) { const a = R(i + q.b.id * 13), t = clamp(o * 1.5 - a * 0.5, 0, 1); if (t <= 0 || t > 0.55 + 0.45 * R(i + 5)) continue; const n = (t < 0.5 ? 2 : 1) * u; this.dot(Math.round(q.mx + way * reach * (1.0 + t * 1.5) + (R(i + 40) - 0.5) * reach * t * 1.6), Math.round(q.my + reach * 0.30 - t * reach * 0.7 + (R(i + 60) - 0.5) * reach * t), n, u, t < 0.35 ? 'fbf7ee' : 'd5dbe4', q.z - 1); } }
      if (s.wet < 0.4) for (let i = 0; i < 40; i++) { const t = this.time * (0.10 + 0.06 * R(i)) + R(i + 9), X = ((R(i + 3) * 1.3 * this.W + Math.sin(t * 7 + i) * 9 - this.camX * this.S * 0.6) % this.W + this.W) % this.W, Y = this.foot - (1 - t % 1) * this.H * 0.55; if (Math.sin(this.time * 3.1 + i * 5) > 0.55) this.dot(Math.round(X), Math.round(Y), 1, 1, 'fffdf2'); } return; }
    if (s.wet < 0.4) for (let i = 0; i < 46; i++) { const c = i % 4, X = this.px([22, 49, 71, 118][c]! + Math.sin(this.time * 0.5 + i * 2.1) * 1.6 + Math.sin(this.time * 1.9 + i) * 0.5, 1), Y = this.py(bank(40) - 4) - 16 * k - Math.round((Math.sin(this.time * 0.7 + i * 1.3) * 1.1 + Math.sin(this.time * 2.3 + i * 3)) * 6); if (Math.sin(this.time * 3 + i * 5) > -0.3) this.dot(X, Math.round(Y), 1, 1, 'ffeba6', 28); }
  }
  /** A belt of low growth along the other bank, so that no wood stands on bare ground. */
  private growth(v: 13 | 26, y: number, par: number, fog: number, gap: number, tone: number): void { const names = this.life.realm.belt, from = Math.floor(((this.camX - 46) * par * 7 - this.mid) / (gap * 7)) - 2, n = Math.ceil(this.W / (gap * 7)) + 4; for (let i = from; i < from + n; i++) { const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, X = Math.round((i + r * 0.7) * gap * 7 - (this.camX - 46) * par * 7 + this.mid); this.put(this.sets[v].low, names[Math.floor(r * 6)]!, X, y, { fog, tone, flip: r > 0.5, sway: 0.7, phase: r * 6 }); } }
  /** A small picture of one of them, standing, for the cards. */
  face(kind: Kind, young = false, w = 64, h = 42): ImageData {
    const from = this.gl.made.length, g = this.gl.g, skin = this.skins[kind]!, size = young ? 0.5 : 1, sp = KINDS[kind]!, f = new Frame(sp, 0, 0, 0.35, size), S = (({ trike: 6.6, rex: 4.7, edmo: 4.6, anky: 6.4, quetz: 8.2 } as Partial<Record<Kind, number>>)[kind] ?? Math.min(54 / sp.long, 36 / sp.high)) * (young ? 1.75 : 1) * (w / 64), t = this.gl.target(w, h); f.step(0.05, 0, 0, 0.35, 0, 0); this.sculptor.begin(); const c = this.sculptor.draw(skin, f.bones(skin.joints, 0, 0, 0.35), 0.35, S, size); g.disable(g.BLEND); g.disable(g.DEPTH_TEST);
    this.gl.into(t); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); const px = new Uint8Array(w * h * 4); if (c) { const keep = [this.W, this.H] as const; const me = this as { W: number; H: number }; me.W = w; me.H = h; this.begin(this.sprite); this.push(this.sculptor.atlas, [Math.round((w - c[2]) / 2), h - 2 - c[3], c[2], c[3], c[0], c[1], c[2], c[3], 0, 0, 0, 0.02, 0, 0, 9999, 0, 0, KINDS[kind]!.tones, -1, 0]); this.flush(); me.W = keep[0]; me.H = keep[1]; g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px); }
    const out = new ImageData(w, h); for (let y = 0; y < h; y++) out.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); this.gl.drop(from); g.bindFramebuffer(g.FRAMEBUFFER, null); return out;
  }
  /** Who is at a point of the picture, nearest first. Small ones are easier to touch than they look. */
  hit(x: number, y: number): Beast | undefined { let best: Beast | undefined, d = 1e9; for (const { b, c, x: X, y: Y, lift } of this.seen) { const l = X - c[4], t = Y - c[5] - lift, pad = c[2] < 90 ? 14 : 3; if (x < l - pad || x > l + c[2] + pad || y < t - pad || y > t + c[3] + pad) continue; const q = Math.hypot((x - l - c[2] / 2) / c[2], (y - t - c[3] / 2) / c[3]) + b.z * 0.01; if (q < d) { d = q; best = b; } } return best; }
  /** The top of a body on the picture, for a sign above it. */
  above(b: Beast): [number, number] | undefined { const s = this.seen.find((q) => q.b === b); return s && [s.x - s.c[4] + s.c[2] / 2, s.y - s.c[5] - s.lift]; }
  /** The place on the ground under a point of the picture. */
  place(x: number, y: number): [number, number] { return [(x - this.mid) / this.S + this.camX, (this.foot - y) / this.K]; }
  tree(t: Thing): [number, number] { return [this.px(t.x), this.py(t.z)]; }
}
export async function loadSkins(gl: GL, ids: Kind[]): Promise<Art['skins']> { const all = await Promise.all(ids.map((i) => loadBody(gl, `art/${i}.body`, UNIT[KINDS[i]!.place ?? 'valley']))); return Object.fromEntries(ids.map((k, i) => [k, all[i]!])); }
