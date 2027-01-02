/** The smallest WebGL2 layer that the valley needs. */
export class GL {
  readonly g: WebGL2RenderingContext;
  /** how to let go of everything made here, in order */ readonly made: (() => void)[] = [];
  /** Let go of whatever was made after this many. */
  drop(from: number): void { while (this.made.length > from) this.made.pop()!(); }
  private readonly ends = new Map<WebGLTexture, () => void>();
  /** Never let go of this picture. */
  keep(t: Tex): void { const i = this.made.indexOf(this.ends.get(t.t) ?? (() => {})); if (i >= 0) this.made.splice(i, 1); }
  constructor(canvas: HTMLCanvasElement, keep = false) {
    const g = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: keep });
    if (!g) throw new Error('WebGL2 is missing');
    this.g = g; g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  program(vs: string, fs: string, attribs: string[] = ['aPos', 'aDst', 'aSrc', 'aOpt', 'aSway', 'aDeep']): Program {
    const g = this.g, p = g.createProgram()!;
    for (const [t, s] of [[g.VERTEX_SHADER, vs], [g.FRAGMENT_SHADER, fs]] as const) { const q = g.createShader(t)!; g.shaderSource(q, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n' + s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(q) ?? 'shader'); g.attachShader(p, q); }
    attribs.forEach((n, i) => g.bindAttribLocation(p, i, n)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) ?? 'link');
    this.made.push(() => g.deleteProgram(p)); const at = new Map<string, WebGLUniformLocation>(); const n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < n; i++) { const name = g.getActiveUniform(p, i)!.name.replace('[0]', ''); at.set(name, g.getUniformLocation(p, name)!); }
    return { p, at };
  }
  texture(w: number, h: number, data: ArrayBufferView | null, repeat = false): Tex { const g = this.g, t = g.createTexture()!; this.made.push(() => g.deleteTexture(t)); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, data); this.crisp(repeat); return { t, w, h }; }
  /** Four whole numbers of 16 bits for every point. */
  whole(w: number, h: number): Tex { const g = this.g, t = g.createTexture()!; this.made.push(() => g.deleteTexture(t)); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16UI, w, h, 0, g.RGBA_INTEGER, g.UNSIGNED_SHORT, null); this.crisp(false); return { t, w, h }; }
  image(i: ImageBitmap, repeat = false): Tex { const g = this.g, t = g.createTexture()!; const end = (): void => g.deleteTexture(t); this.made.push(end); this.ends.set(t, end); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGB8, g.RGB, g.UNSIGNED_BYTE, i); this.crisp(repeat); return { t, w: i.width, h: i.height }; }
  private crisp(repeat: boolean): void { const g = this.g; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, repeat ? g.REPEAT : g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); }
  target(w: number, h: number, deep = false): Target { const g = this.g, tex = this.texture(w, h, null), f = g.createFramebuffer()!; this.made.push(() => g.deleteFramebuffer(f)); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex.t, 0); if (deep) { const z = g.createRenderbuffer()!; this.made.push(() => g.deleteRenderbuffer(z)); g.bindRenderbuffer(g.RENDERBUFFER, z); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, w, h); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, z); } return { ...tex, f }; }
  into(t: Target | null, w = t!.w, h = t!.h): void { const g = this.g; g.bindFramebuffer(g.FRAMEBUFFER, t?.f ?? null); g.viewport(0, 0, w, h); }
  bind(unit: number, t: Tex): void { const g = this.g; g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, t.t); }
}
export interface Tex { t: WebGLTexture; w: number; h: number }
export interface Target extends Tex { f: WebGLFramebuffer }
export interface Program { p: WebGLProgram; at: Map<string, WebGLUniformLocation> }

/** One baked sheet: where every picture lies, and its foot point. */
export interface Sheet { tex: Tex; s: Record<string, [number, number, number, number, number, number]>; scale: number; stride: number; frames: Record<string, number> }
export async function loadSheet(gl: GL, url: string, repeat = false): Promise<Sheet> {
  const [j, b] = await Promise.all([fetch(url + '.json').then((r) => r.json()), fetch(url + '.png').then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))]);
  const tex = gl.image(b as ImageBitmap, repeat); (b as ImageBitmap).close(); return { scale: 1, stride: 1, frames: {}, ...j, tex };
}
