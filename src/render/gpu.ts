import { BufferImageSource, Container, Geometry, GlProgram, Mesh, RenderTexture, Shader, State, UniformGroup, WebGLRenderer } from 'pixi.js';
import { paletteTexturePixels } from '../art/palette';
import { QUAD_VERT } from './glsl';

export type UniformSpec = Record<string, { value: number | Float32Array; type: 'f32' | 'vec2<f32>' | 'vec3<f32>' | 'vec4<f32>'; size?: number }>;

const opaque = (): State => {
  const s = State.for2d();
  s.blend = false;
  s.culling = false;
  return s;
};

export const dataTexture = (pixels: Uint8Array, width: number, height: number): BufferImageSource =>
  new BufferImageSource({
    resource: pixels, width, height, format: 'rgba8unorm', alphaMode: 'no-premultiply-alpha', scaleMode: 'nearest', autoGenerateMipmaps: false,
  });

let quad: Geometry | undefined;
const quadGeometry = (): Geometry =>
  (quad ??= new Geometry({ attributes: { aPosition: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) }));

/** A full-frame shader pass. */
export class Pass {
  readonly mesh: Mesh<Geometry, Shader>;
  readonly u: Record<string, number | Float32Array>;
  private readonly group: UniformGroup;
  constructor(name: string, fragment: string, uniforms: UniformSpec, textures: Record<string, unknown>, vertex = QUAD_VERT, geometry = quadGeometry()) {
    this.group = new UniformGroup(uniforms as never);
    const shader = new Shader({ glProgram: GlProgram.from({ name, vertex, fragment }), resources: { u: this.group, ...textures } as never });
    this.mesh = new Mesh({ geometry, shader, state: opaque() }) as Mesh<Geometry, Shader>;
    this.u = this.group.uniforms as never;
  }
  setTexture(name: string, source: unknown): void {
    (this.mesh.shader as unknown as { resources: Record<string, unknown> }).resources[name] = source;
  }
}

export class Gpu {
  renderer!: WebGLRenderer;
  readonly palette = dataTexture(paletteTexturePixels(), 8, 16);
  async init(canvas: HTMLCanvasElement, w: number, h: number, keep = false): Promise<void> {
    this.renderer = new WebGLRenderer();
    await this.renderer.init({ canvas, width: w, height: h, antialias: false, resolution: 1, autoDensity: false, backgroundAlpha: 1, background: '#0a0716', preserveDrawingBuffer: keep, powerPreference: 'low-power' });
  }
  target(w: number, h: number): RenderTexture {
    return RenderTexture.create({ width: w, height: h, resolution: 1, antialias: false, scaleMode: 'nearest' });
  }
  draw(container: Container, target?: RenderTexture): void {
    this.renderer.render(target ? { container, target, clear: true } : { container, clear: true });
  }
  /** Upload a small rectangle into a data texture without re-sending all of it. */
  upload(source: BufferImageSource, x: number, y: number, w: number, h: number, pixels: Uint8Array): void {
    const gl = this.renderer.gl;
    const tex = (this.renderer.texture as unknown as { getGlSource(s: unknown): { texture: WebGLTexture } }).getGlSource(source).texture;
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.activeTexture(gl.TEXTURE0 + ((this.renderer.texture as unknown as { _activeTextureLocation: number })._activeTextureLocation ?? 0));
  }
}
