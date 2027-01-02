import { GL } from '../gfx/gl';
import { loadBody, Sculptor, type Skin } from '../gfx/body';
import { FOGS, MATS, PAINTS, table, TONES } from '../gfx/palette';
import { QUAD_VS, SHEET_FS } from '../gfx/shaders';
import { Frame } from './body';
import { soaring } from './quetz';
import { KINDS } from './kinds';
import { UNIT, type Act } from './species';
/** Sheets of bodies to look at. window.sheet([{id, act, t, yaw, v, size}], S, cellW, cellH, columns, grow) */
const canvas = document.querySelector('canvas')!, gl = new GL(canvas, true), sc = new Sculptor(gl, 4096, 4096), g = gl.g, prog = gl.program(QUAD_VS, SHEET_FS), pals = Object.fromEntries(Object.entries(PAINTS).map(([k, p]) => [k, gl.texture(TONES, MATS * FOGS * 8, table(p))])), skins = new Map<string, Skin>(), vao = g.createVertexArray()!; g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
interface Want { id: string; act?: Act; t?: number; yaw?: number; v?: number; size?: number; spin?: number; fly?: number; she?: boolean }
Object.assign(window, { sheet: async (list: Want[], S: number, cw: number, ch: number, cols: number, grow = 2): Promise<string> => {
  const rows = Math.ceil(list.length / cols); canvas.width = cw * cols * grow; canvas.height = ch * rows * grow; sc.begin(); const cells: { c: number[]; x: number; y: number; tones: number; pal: string }[] = [];
  for (const [i, w] of list.entries()) { const k = KINDS[w.id]!, unit = UNIT[k.place ?? 'valley']; if (!skins.has(w.id)) skins.set(w.id, await loadBody(gl, `art/${w.id}.body`, unit)); const skin = skins.get(w.id)!, yaw = (w.yaw ?? 0) * Math.PI / 180, f = new Frame(k, 0, 0, yaw, w.size ?? 1); f.male = !w.she; let x = 0, z = 0, h = yaw; const spin = w.spin ?? 0; const act = w.act ?? 'idle', n = Math.round((w.t ?? 1) * 60); for (let q = 0; q < 60 + n; q++) { if (q === 60) f.play(act); if (w.v || spin) { const v = (w.v ?? 0) * unit; h += spin / 60; x += Math.cos(h) * v / 60; z -= Math.sin(h) * v / 60; } if (w.fly !== undefined) f.air = soaring(w.fly + 2, w.v ? 0 : 1, 0, 0); f.step(1 / 60, x, z, h, (w.v ?? 0) * unit, spin); }
    const c = sc.draw(skin, f.bones(skin.joints, x, z, h), h, S / unit, w.size ?? 1); if (c) cells.push({ c, x: (i % cols) * cw + Math.round(cw * 0.45), y: Math.floor(i / cols) * ch + Math.round(ch * 0.86), tones: k.tones, pal: k.place ?? 'valley' }); }
  gl.into(null, canvas.width, canvas.height); g.clearColor(0.52, 0.42, 0.40, 1); g.clear(g.COLOR_BUFFER_BIT); g.useProgram(prog.p); const u = (k: string): WebGLUniformLocation | null => prog.at.get(k) ?? null; gl.bind(0, sc.atlas); g.uniform1i(u('uTex'), 0); g.uniform1i(u('uPal'), 1); const l = [0.70, 0.42, 0.58], m = Math.hypot(...l); g.uniform3f(u('uSun'), l[0]! / m, l[1]! / m, l[2]! / m); g.uniform4f(u('uPower'), 1, 0.66, 0.34, 0);
  for (const { c, x, y, tones, pal } of cells) { gl.bind(1, pals[pal]!); const X = (x - c[4]!) * grow, Y = (y - c[5]!) * grow, w = c[2]! * grow, h = c[3]! * grow; g.viewport(X, canvas.height - Y - h, w, h); g.uniform2f(u('uSize'), c[2]!, c[3]!); g.uniform4f(u('uSrc'), c[0]!, c[1]!, c[2]!, c[3]!); g.uniform1f(u('uTones'), tones); g.bindVertexArray(vao); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
  return canvas.toDataURL('image/png').slice(22);
} }); document.title = 'ready';
