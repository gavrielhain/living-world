import { GL, type Program, type Sheet, type Target, type Tex } from '../gfx/gl';
import { rgb, SUNSET, table, TONES, MATS, FOGS } from '../gfx/palette';
import { FINAL_FS, GROUND_FS, QUAD_VS, SHADOW_FS, SHADOW_VS, SKY_FS, SPRITE_FS, SPRITE_VS } from '../gfx/shaders';
import type { Herd, Trike } from './herd';
import { bank, DEEP, LAY, type Land, type Thing } from './land';

const PITCH = Math.sin(0.22);
const DOT_VS = `uniform vec2 uSize; in vec2 aPos; in vec4 aDst; in vec4 aSrc; in vec4 aOpt; in vec4 aSway; flat out vec3 vC; void main(){ vec2 p=(aDst.xy+aPos*aDst.zw)/uSize*2.-1.; vC=aSrc.rgb+0.*(aOpt.rgb+aSway.rgb); gl_Position=vec4(p.x,-p.y,0,1); }`;
const DOT_FS = `flat in vec3 vC; out vec4 o; void main(){ o=vec4(vC,1); }`;
export interface Sheets { trike: Sheet; trees: Sheet; low: Sheet; ground: Sheet; far: [Sheet, Sheet, Sheet]; clouds: Sheet }
type Opt = { flip?: boolean; fog?: number; shade?: number; tone?: number; sway?: number; phase?: number; sink?: number; /** how deep the gloom at its foot is */ dark?: number };
/** Draws the valley into a small picture of art pixels, then onto the screen in whole steps. */
export class View {
  camX = 46; camZ = 14; time = 0; zoom: 13 | 26 = 13; rays = 1;
  private readonly sky: Program; private readonly sprite: Program; private readonly shadow: Program; private readonly ground: Program; private readonly final: Program; private readonly dots: Program;
  private readonly back: Target; private readonly main: Target; private readonly lay: Target; private readonly pal: Tex; private readonly buf: WebGLBuffer; private readonly quadVao: WebGLVertexArrayObject; private readonly instVao: WebGLVertexArrayObject;
  private readonly data = new Float32Array(16 * 4096); private n = 0; private tex: Tex | undefined; private prog: Program | undefined;
  private readonly skyList = new Float32Array(SUNSET.sky.flatMap(rgb).map((v) => v / 255));
  constructor(private readonly gl: GL, readonly W: number, readonly H: number, private readonly scale: number, private readonly land: Land, private readonly herd: Herd, private readonly sets: Record<13 | 26, Sheets>) {
    this.sky = gl.program(QUAD_VS, SKY_FS); this.sprite = gl.program(SPRITE_VS, SPRITE_FS); this.shadow = gl.program(SHADOW_VS, SHADOW_FS); this.ground = gl.program(QUAD_VS, GROUND_FS); this.final = gl.program(QUAD_VS, FINAL_FS); this.dots = gl.program(DOT_VS, DOT_FS);
    this.back = gl.target(W, H); this.main = gl.target(W, H); this.lay = gl.target(W, H); this.pal = gl.texture(TONES, MATS * FOGS, table(SUNSET));
    const g = gl.g, q = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, q); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); this.buf = g.createBuffer()!;
    for (const p of [this.sky, this.sprite, this.shadow, this.ground, this.final, this.dots]) ['aPos', 'aDst', 'aSrc', 'aOpt', 'aSway'].forEach((n, i) => g.bindAttribLocation(p.p, i, n)), g.linkProgram(p.p), this.again(p);
    this.quadVao = g.createVertexArray()!; g.bindVertexArray(this.quadVao); g.bindBuffer(g.ARRAY_BUFFER, q); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.instVao = g.createVertexArray()!; g.bindVertexArray(this.instVao); g.bindBuffer(g.ARRAY_BUFFER, q); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.bufferData(g.ARRAY_BUFFER, this.data.byteLength, g.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) { g.enableVertexAttribArray(1 + i); g.vertexAttribPointer(1 + i, 4, g.FLOAT, false, 64, i * 16); g.vertexAttribDivisor(1 + i, 1); }
  }
  private again(p: Program): void { const g = this.gl.g; for (const k of [...p.at.keys()]) { const l = g.getUniformLocation(p.p, k); if (l) p.at.set(k, l); } }
  // ------------------------------------------------ places on the screen
  get S(): number { return this.zoom; } get K(): number { return this.zoom * PITCH; }
  /** The screen row of the nearest ground. */
  get foot(): number { return this.zoom === 13 ? Math.round(this.H * (this.H > this.W ? 0.84 : 0.97)) : Math.round(Math.min(this.H * (this.H > this.W ? 0.70 : 0.80) + this.camZ * this.K, this.H * 0.95 + 60)); }
  private px(x: number, par = 1, s = this.S): number { return Math.round((x - this.camX * par) * s + this.W / 2); }
  private py(z: number): number { return Math.round(this.foot - z * this.K); }
  get sun(): [number, number] { return [Math.round(this.W * (this.H > this.W ? 0.70 : 0.66) - this.camX * 0.25 + 11), this.py(DEEP) - (this.H > this.W ? 104 : 92)]; }

  // ------------------------------------------------ one frame
  private common(p: Program): void { const g = this.gl.g; g.useProgram(p.p); const u = (k: string): WebGLUniformLocation | null => p.at.get(k) ?? null; this.gl.bind(1, this.pal); g.uniform1i(u('uPal'), 1); g.uniform1i(u('uTex'), 0); g.uniform1i(u('uShade'), 2); g.uniform1i(u('uBack'), 3); const l = [0.70, 0.42, 0.58], m = Math.hypot(...l); g.uniform3f(u('uSun'), l[0]! / m, l[1]! / m, l[2]! / m); g.uniform4f(u('uPower'), 1, 0.66, 0.34, 0); g.uniform1f(u('uTime'), this.time); g.uniform2f(u('uSize'), this.W, this.H); g.uniform2f(u('uSunAt'), ...this.sun); g.uniform3fv(u('uSky'), this.skyList); g.uniform1f(u('uCam'), this.camX * 13); }
  private quad(p: Program): void { const g = this.gl.g; void p; g.bindVertexArray(this.quadVao); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
  private begin(p: Program): void { this.flush(); this.common(p); this.prog = p; }
  private flush(): void { if (!this.n) return; const g = this.gl.g; if (this.tex) this.gl.bind(0, this.tex); g.bindVertexArray(this.instVao); g.bindBuffer(g.ARRAY_BUFFER, this.buf); g.bufferSubData(g.ARRAY_BUFFER, 0, this.data, 0, this.n * 16); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, this.n); this.n = 0; }
  private push(t: Tex | undefined, v: number[]): void { if (t !== this.tex || this.n >= 4095) { this.flush(); this.tex = t; } this.data.set(v, this.n++ * 16); }
  private put(s: Sheet, name: string, x: number, y: number, o: Opt = {}): void {
    const q = s.s[name]; if (!q) throw new Error('no picture ' + name); const [sx, sy, w, h, ox, oy] = q, left = o.flip ? x - (w - ox) : x - ox, top = y - oy;
    if (this.prog === this.shadow) { const reach = h * 1.6; if (left - reach > this.W || left + w + 4 < 0) return; this.push(s.tex, [left, top, w, h, sx, sy, w, h, o.flip ? 1 : 0, oy, 0, 0, 0, 0, 0, 0]); return; }
    if (left > this.W + 8 || left + w < -8 || top > this.H || top + h < 0) return; const pad = o.sway ? Math.ceil(o.sway) : 0;
    void pad; this.push(s.tex, [left, top, w, h, sx, sy, w, h, o.flip ? 1 : 0, o.fog ?? 0, o.shade ?? 0, o.tone ?? 0, o.sway ?? 0, o.phase ?? 0, o.sink ? h - o.sink : 9999, o.dark ?? 0]);
  }
  private dot(x: number, y: number, w: number, h: number, c: string): void { const [r, g, b] = rgb(c); this.push(undefined, [x, y, w, h, r / 255, g / 255, b / 255, 0, 0, 0, 0, 0, 0, 0, 0, 0]); }
  picture(a: Trike): string { const n = this.sets[13].trike.frames[a.act]!; const u = a.act === 'walk' ? a.phase - Math.floor(a.phase) : a.back ? 0.999 - a.t : a.t; const yaw = a.act === 'graze' || a.act === 'lower' ? Math.max(-40, Math.min(40, a.yaw)) : a.act === 'drink' || a.act === 'stoop' ? Math.max(-60, Math.min(60, a.yaw)) : a.yaw; return `${a.act}/${yaw}/${Math.min(n - 1, Math.max(0, Math.floor(u * n)))}`; }

  draw(): void {
    const { gl, W, H } = this, g = gl.g, set = this.sets[this.zoom], k = this.zoom / 13, far = this.py(DEEP), q = (p: Program, n: string): WebGLUniformLocation | null => p.at.get(n) ?? null;
    g.disable(g.BLEND);
    // behind the river
    gl.into(this.back); this.common(this.sky); g.uniform1f(q(this.sky, 'uHorizon'), far - 2); this.quad(this.sky);
    this.begin(this.sprite); const CL: [string, number, number, number][] = [['cir3', 300, 440, 0.3], ['cir1', 20, 380, 0.35], ['cir2', 640, 470, 0.3], ['cir0', 880, 395, 0.3], ['cir2', 180, 290, 0.5], ['cir0', 480, 250, 0.6], ['cir3', 760, 300, 0.5], ['cir1', 60, 196, 0.8], ['cir3', 420, 172, 0.9], ['cir0', 800, 205, 0.8], ['cir2', 240, 128, 1.1], ['cir1', 620, 118, 1.1], ['cir0', 930, 140, 1.0]];
    for (const [n, x, up, v] of CL) { const X = ((x + this.time * v - this.camX * 0.9) % 1000 + 1000) % 1000 - 180; const d = Math.hypot(X - this.sun[0], up - 100) / 330; this.put(set.clouds, n, Math.round(X), far - up + 40, { tone: 0.10 - 0.34 * Math.min(1, d) - (up > 200 ? 0.06 : 0) }); }
    const rows: [number, number, number, number][] = [[2, 0.30, 3, 9], [1, 0.48, 2, 5], [0, 0.72, 1, 0]];
    for (const [i, par, fog, up] of rows) { if (i < 2) this.growth(13, far - up - 3, par, fog + 1, 4, -0.10); const sh = set.far[i as 0 | 1 | 2], s = [7, 4, 3][i]! * (this.zoom === 26 ? 1.85 : 1); for (const t of this.land.far[i]!) { const X = Math.round((t.x - 46 - (this.camX - 46) * par) * s + W / 2); const d = Math.abs(X - this.sun[0]); this.put(sh, t.name, X, far - up + Math.round(t.phase * 0.5), { fog, sway: 0.8, phase: t.phase, tone: d < 60 ? 0.05 : -0.03, dark: [0.30, 0.42, 0.34][i]! }); } }
    this.growth(13, far + 2, 0.72, 1, 5.5, 0);
    this.flush();
    // shadows
    gl.into(this.lay); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); this.begin(this.shadow); g.uniform3f(q(this.shadow, 'uLay'), -LAY[0], LAY[1] * PITCH, 0);
    for (const t of this.land.things) this.put(t.set === 'trees' ? set.trees : set.low, t.name, this.px(t.x), this.py(t.z)); for (const a of this.herd.all) this.put(set.trike, this.picture(a), this.px(a.x), this.py(a.z), { flip: a.flip }); this.flush();
    // the near world
    gl.into(this.main); g.bindFramebuffer(g.READ_FRAMEBUFFER, this.back.f); g.blitFramebuffer(0, 0, W, H, 0, 0, W, H, g.COLOR_BUFFER_BIT, g.NEAREST); g.bindFramebuffer(g.READ_FRAMEBUFFER, null);
    this.common(this.ground); gl.bind(0, set.ground.tex); gl.bind(2, this.lay); gl.bind(3, this.back); g.uniform4f(q(this.ground, 'uCam'), Math.round(this.camX * this.S - W / 2), this.foot, this.K, this.S); g.uniform2f(q(this.ground, 'uFar'), DEEP, set.ground.tex.h); this.quad(this.ground);
    this.tex = undefined; this.begin(this.dots); const u = Math.round(k);
    for (const s of this.herd.steps) { const x = this.px(s.x), y = this.py(s.z), old = this.herd.time - s.at; if (s.z > bank(s.x) - 0.3) continue; const c = old < 25 ? '553c3b' : old < 55 ? '674b42' : '76584a', w = u === 1 ? [3, 4, 3] : [4, 7, 8, 7, 4]; w.forEach((n, k) => this.dot(x - (n >> 1), y - (w.length >> 1) + k, n, 1, c)); this.dot(x - (w[1]! >> 1), y + (w.length >> 1) + 1, w[1]!, 1, this.land.shadeAt(s.x, s.z) > 0.4 ? '4a3538' : old < 40 ? 'a07d5e' : '8a6953'); }
    this.flush(); this.tex = undefined; this.begin(this.sprite);
    const near: { z: number; f: () => void }[] = [];
    for (const t of this.land.things) { const deep = t.z - bank(t.x); near.push({ z: t.z, f: () => this.put(t.set === 'trees' ? set.trees : set.low, t.name, this.px(t.x), this.py(t.z), { sway: t.tall ? 1.3 * u : t.name[0] === 'r' && t.name[1] === 'o' || t.name[0] === 'l' ? 0 : 1.2 * u, phase: t.phase, shade: t.tall ? 0 : 0.85 * this.land.shadeAt(t.x, t.z), ...(deep > 0 ? { sink: Math.round(deep * 1.5) + 1 } : {}) }) }); }
    for (const a of this.herd.all) near.push({ z: a.z, f: () => this.put(set.trike, this.picture(a), this.px(a.x), this.py(a.z), { flip: a.flip, shade: 0.8 * this.land.shadeAt(a.x + 1, a.z) }) });
    near.sort((a, b) => b.z - a.z); for (const t of near) t.f(); this.flush();
    // dust from the feet, and midges in the last light
    this.tex = undefined; this.begin(this.dots);
    for (const p of this.herd.puffs) { const o = (this.herd.time - p.at) / 1.4, x = this.px(p.x), y = this.py(p.z); for (let i = 0; i < 5; i++) { const a = i * 1.3 + p.at; if (o * 5 > 4.6 - (i % 3)) continue; this.dot(Math.round(x + Math.cos(a) * (2 + o * 7) * u), Math.round(y - (1 + o * (3 + (i % 3) * 2)) * u), u, u, o < 0.5 ? 'c49d72' : 'a37c5d'); } }
    for (let i = 0; i < 46; i++) { const c = i % 4, X = this.px([22, 49, 71, 118][c]! + Math.sin(this.time * 0.5 + i * 2.1) * 1.6 + Math.sin(this.time * 1.9 + i) * 0.5, 1), Y = this.py(bank(40) - 4) - 16 * k - Math.round((Math.sin(this.time * 0.7 + i * 1.3) * 1.1 + Math.sin(this.time * 2.3 + i * 3)) * 6); if ((Math.sin(this.time * 3 + i * 5) > -0.3)) this.dot(X, Math.round(Y), 1, 1, 'ffeba6'); }
    this.flush(); this.tex = undefined; this.begin(this.sprite); // leaves close to us, dark against the light
    for (const t of this.land.front) this.put(this.sets[26].low, t.name, Math.round((t.x - this.camX * 1.3) * this.S + W / 2), this.foot + 16 + Math.round((-t.z / 9) ** (H > W ? 0.7 : 1) * (H > W ? H + 26 - this.foot - 16 : 46)), { sway: 2, phase: t.phase, tone: -0.13 - 0.05 * t.z / -9, shade: 0.35 }); this.flush();
    g.enable(g.BLEND); g.disable(g.BLEND);
    gl.into(null, W * this.scale, H * this.scale); this.common(this.final); gl.bind(0, this.main); g.uniform1f(q(this.final, 'uRays'), this.rays); this.quad(this.final);
  }
  /** A belt of low growth along the other bank, so that no wood stands on bare ground. */
  private growth(s: 13 | 26, y: number, par: number, fog: number, gap: number, tone: number): void { const names = ['bush0', 'herb3', 'bush1', 'herb2', 'bush0', 'fern3'], from = Math.floor(((this.camX - 46) * par * 7 - this.W / 2) / (gap * 7)) - 2, n = Math.ceil(this.W / (gap * 7)) + 4; for (let i = from; i < from + n; i++) { const r = Math.abs(Math.sin(i * 12.9898 + y * 0) * 43758.5453) % 1, X = Math.round((i + r * 0.7) * gap * 7 - (this.camX - 46) * par * 7 + this.W / 2); this.put(this.sets[s].low, names[Math.floor(r * 6)]!, X, y, { fog, tone, flip: r > 0.5, sway: 0.7, phase: r * 6 }); } }
  /** What stands at a screen point, nearest first. */
  hit(x: number, y: number): Trike | undefined { return [...this.herd.all].sort((a, b) => a.z - b.z).find((a) => { const q = this.sets[this.zoom].trike.s[this.picture(a)]!, X = this.px(a.x), Y = this.py(a.z); return x > X - (a.flip ? q[2] - q[4] : q[4]) && x < X + (a.flip ? q[4] : q[2] - q[4]) && y > Y - q[5] && y < Y + 6; }); }
  thing(t: Thing): [number, number] { return [this.px(t.x), this.py(t.z)]; }
}
