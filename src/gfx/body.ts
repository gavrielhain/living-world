import type { GL, Target, Tex } from './gl';
import { inverse, rotX, rotY, times, type M, type V } from './m34';
void inverse;
export const MAXB = 48; const NOTHING = new Uint32Array(4);
const SKIN_VS = `uniform vec4 uB[${MAXB * 3}]; uniform vec3 uLo; uniform float uSpan; uniform vec4 uView; /* pixels per metre, foot x, foot y from below, 0 */ uniform vec2 uCell;
in vec3 aP; in vec2 aMA; in vec4 aNT; in vec4 aB; in vec4 aW; out vec3 vN; out vec2 vTA; flat out float vM; out float vZ;
void main(){ vec3 p=uLo+aP*uSpan; ivec4 b=ivec4(aB+.5)*3; vec4 X=uB[b.x]*aW.x+uB[b.y]*aW.y+uB[b.z]*aW.z+uB[b.w]*aW.w, Y=uB[b.x+1]*aW.x+uB[b.y+1]*aW.y+uB[b.z+1]*aW.z+uB[b.w+1]*aW.w, Z=uB[b.x+2]*aW.x+uB[b.y+2]*aW.y+uB[b.z+2]*aW.z+uB[b.w+2]*aW.w;
  vec4 q=vec4(p,1); vec3 w=vec3(dot(X,q),dot(Y,q),dot(Z,q)); vN=vec3(dot(X.xyz,aNT.xyz),dot(Y.xyz,aNT.xyz),dot(Z.xyz,aNT.xyz)); vTA=vec2(aNT.w,aMA.y); vM=aMA.x; vZ=w.z; gl_Position=vec4((w.xy*uView.x+uView.yz)/uCell*2.-1.,-w.z/16.,1); }`;
const SKIN_FS = `in vec3 vN; in vec2 vTA; flat in float vM; in float vZ; out uvec4 o; /* all in one picture of whole numbers: direction, tone and shade, material, nearness. */
void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; uvec4 a=uvec4(clamp(vec4(n.xy*.5+.5,vTA.x*.5+.5,vTA.y),0.,1.)*255.+.5); o=uvec4(a.x<<8|a.y,a.z<<8|a.w,uint(vM+.5),uint(clamp((vZ+16.)/32.,0.,1.)*65535.)); }`;
/** Many fine samples become one clean pixel: the material by majority, the rest by average; where something nearer covers something farther, a drawn line. */
const SETTLE_VS = `in vec2 aPos; void main(){ gl_Position=vec4(aPos*2.-1.,0,1); }`;
const SETTLE_FS = `precision highp usampler2D; uniform usampler2D uA; uniform int uSS; uniform vec4 uAt; /* cell corner in the atlas, its size */ uniform float uS; out vec4 o;
/* never outside the body's own corner: what lies there is another body, or no memory at all, and some drivers fall over it */
uvec4 at(ivec2 q){ return any(lessThan(q,ivec2(0)))||any(greaterThanEqual(q,ivec2(uAt.zw)*uSS))?uvec4(0):texelFetch(uA,q,0); }
float dep(uvec4 c){ return float(c.a)/65535.*32.-16.; }
vec4 look(uvec4 c){ return vec4(float(c.r>>8),float(c.r&255u),float(c.g>>8),float(c.g&255u))/255.; }
bool edge(ivec2 q,float z){ uvec4 d=at(q); return d.b>0u&&dep(d)-z>.20; }
/* how many samples of each material: four bits each, eight in a number. Plain numbers, because not every driver bears a list that is asked at a place known only while it runs */
uint one(uint c,int k){ return ((c>>uint(k*4))&15u)<15u?c+(1u<<uint(k*4)):c; }
float votes(uint c,int k){ return float((c>>uint(k*4))&15u); }
float weigh(int m){ return m==6?3.2:m==4?1.35:m==8?1.1:1.; }
void main(){ ivec2 p=ivec2(gl_FragCoord.xy)-ivec2(uAt.xy); p.y=int(uAt.w)-1-p.y; ivec2 b=p*uSS; int n=0; uint c0=0u,c1=0u,c2=0u,c3=0u;
  for(int j=0;j<uSS;j++) for(int i=0;i<uSS;i++){ int m=int(at(b+ivec2(i,j)).b)&31; if(m>0){ n++; int k=m&7; if(m<8) c0=one(c0,k); else if(m<16) c1=one(c1,k); else if(m<24) c2=one(c2,k); else c3=one(c3,k); } }
  if(n*2<uSS*uSS) discard; int m=0; float most=0.; for(int i=1;i<32;i++){ int k=i&7; float v=(i<8?votes(c0,k):i<16?votes(c1,k):i<24?votes(c2,k):votes(c3,k))*weigh(i); if(v>most){ most=v; m=i; } }
  vec4 a=vec4(0); float z=0.,c=0.; for(int j=0;j<uSS;j++) for(int i=0;i<uSS;i++){ uvec4 d=at(b+ivec2(i,j)); if((int(d.b)&31)!=m) continue; a+=look(d); z+=dep(d); c+=1.; } a/=c; z/=c;
  ivec2 mid=b+uSS/2; float line=1.,hid=0.; float R=floor(.16*uS*float(uSS));
  if(edge(mid+ivec2(uSS,0),z)||edge(mid-ivec2(uSS,0),z)||edge(mid+ivec2(0,uSS),z)||edge(mid-ivec2(0,uSS),z)) line=.45;
  for(int i=0;i<8;i++){ float an=float(i)*.7854+.39; vec2 t=vec2(cos(an),sin(an))*R*((i&1)==0?1.:2.1); uvec4 d=at(mid+ivec2(t)); if(d.b>0u){ float e=dep(d)-z; hid+=smoothstep(.05,.22,e)*(1.-smoothstep(.6,1.5,e)); } }
  float ao=a.a*line*(1.-.07*hid); vec2 N=a.xy*2.-1.; ivec3 q=ivec3(int(floor((N.x*.5+.5)*31.+.5))<<3|int(floor(clamp(ao,0.,1.)*7.+.5)),int(floor((N.y*.5+.5)*31.+.5))<<3|int(floor(clamp(a.z,0.,1.)*7.+.5)),m<<3); o=vec4(vec3(q)/255.,(1.+floor(clamp((z+16.)/32.,0.,1.)*254.+.5))/255.); }`;
export interface Level { cell: number; count: number; vao: WebGLVertexArrayObject; type: number }
export interface Skin { joints: Record<string, V>; balls: [number, number, number, number][]; lo: V; span: number; levels: Level[]; raw?: ArrayBuffer }
/** `k`: steps in a metre of the place it lives in. */
export async function loadBody(gl: GL, url: string, k = 1): Promise<Skin> {
  const buf = await fetch(url).then((r) => r.arrayBuffer()), n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) as { joints: Record<string, V>; balls: [number, number, number, number][]; lo: V; span: number; levels: { cell: number; v: number; i: number; wide: boolean; at: number }[] }, g = gl.g;
  const levels = head.levels.map((l) => { const from = 4 + n + l.at, vao = g.createVertexArray()!; g.bindVertexArray(vao); const vb = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, new Uint8Array(buf, from, l.v * 20), g.STATIC_DRAW); const ib = g.createBuffer()!; g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, from + l.v * 20, l.i * (l.wide ? 4 : 2)), g.STATIC_DRAW);
    const A: [number, number, number, boolean, number][] = [[0, 3, g.UNSIGNED_SHORT, true, 0], [2, 4, g.BYTE, true, 8], [3, 4, g.UNSIGNED_BYTE, false, 12], [4, 4, g.UNSIGNED_BYTE, true, 16]]; for (const [i, c, t, nrm, o] of A) { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, c, t, nrm, 20, o); } g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.UNSIGNED_BYTE, false, 20, 6); g.bindVertexArray(null); return { cell: l.cell * k, count: l.i, vao, type: l.wide ? g.UNSIGNED_INT : g.UNSIGNED_SHORT }; });
  const far = (v: V): V => [v[0] * k, v[1] * k, v[2] * k]; return { joints: Object.fromEntries(Object.entries(head.joints).map(([n, v]) => [n, far(v)])), balls: head.balls.map((b) => b.map((v) => v * k) as typeof b), lo: far(head.lo), span: head.span * k, levels };
}
/** Where a fresh picture lies in the atlas: corner, size, and its foot point from the top left. */
export type Cell = [number, number, number, number, number, number];
/** Draws posed bodies, many times too large, and settles them into pixels on one sheet of this moment. */
export class Sculptor {
  /** how far we look down */ pitch = 0.22; readonly atlas: Target; private readonly fine: WebGLFramebuffer; private readonly a: Tex; private readonly skin: ReturnType<GL['program']>; private readonly settle: ReturnType<GL['program']>; private x = 0; private y = 0; private row = 0; private readonly bones = new Float32Array(MAXB * 12); private readonly quad: WebGLVertexArrayObject; private readonly size: [number, number];
  constructor(private readonly gl: GL, w = 2048, h = 1024, fw = 1536, fh = 1280) {
    const g = gl.g; this.size = [fw, fh]; this.atlas = gl.target(w, h); this.a = gl.whole(fw, fh); this.fine = g.createFramebuffer()!; g.bindFramebuffer(g.FRAMEBUFFER, this.fine); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.a.t, 0);
    const z = g.createRenderbuffer()!; gl.made.push(() => { g.deleteRenderbuffer(z); g.deleteFramebuffer(this.fine); }); g.bindRenderbuffer(g.RENDERBUFFER, z); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, fw, fh); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, z);
    this.skin = gl.program(SKIN_VS, SKIN_FS, ['aP', 'aMA', 'aNT', 'aB', 'aW']); this.settle = gl.program(SETTLE_VS, SETTLE_FS, ['aPos']);
    this.quad = g.createVertexArray()!; g.bindVertexArray(this.quad); const q = g.createBuffer()!; g.bindBuffer(g.ARRAY_BUFFER, q); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindVertexArray(null);
  }
  begin(): void { const g = this.gl.g; this.x = this.y = this.row = 0; this.gl.into(this.atlas); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); }
  /** yaw 0: to the right, + towards us. size: 1 is an adult. */
  draw(s: Skin, pose: M[], yaw: number, S: number, size = 1): Cell | undefined {
    const g = this.gl.g, V = times(rotX(this.pitch), rotY(-yaw)), B = this.bones; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    pose.forEach((m, i) => { const q = times(V, m); for (let r = 0; r < 3; r++) { B[i * 12 + r * 4] = q[r]! * size; B[i * 12 + r * 4 + 1] = q[3 + r]! * size; B[i * 12 + r * 4 + 2] = q[6 + r]! * size; B[i * 12 + r * 4 + 3] = q[9 + r]! * size; } const [bx, by, bz, br] = s.balls[i]!; if (!br) return; const X = (q[0]! * bx + q[3]! * by + q[6]! * bz + q[9]!) * size, Y = (q[1]! * bx + q[4]! * by + q[7]! * bz + q[10]!) * size, R = br * size + 0.05; x0 = Math.min(x0, X - R); x1 = Math.max(x1, X + R); y0 = Math.min(y0, Y - R); y1 = Math.max(y1, Y + R); });
    const X0 = Math.floor(x0 * S) - 1, X1 = Math.ceil(x1 * S) + 1, Y0 = Math.floor(y0 * S) - 1, Y1 = Math.ceil(y1 * S) + 1, w = X1 - X0, h = Y1 - Y0; let ss = S * size < 20 ? 4 : 3; while (ss > 1 && (w * ss > this.size[0] || h * ss > this.size[1])) ss--;
    if (this.x + w > this.atlas.w) { this.x = 0; this.y = this.row; } if (this.y + h > this.atlas.h || w * ss > this.size[0] || h * ss > this.size[1]) return undefined; const ax = this.x, ay = this.y; this.x += w + 1; this.row = Math.max(this.row, ay + h + 1);
    const u = (p: typeof this.skin, k: string): WebGLUniformLocation | null => p.at.get(k) ?? null, lv = S * size < 20 && s.levels.length > 1 ? s.levels[1]! : s.levels[0]!;
    g.bindFramebuffer(g.FRAMEBUFFER, this.fine); g.viewport(0, 0, w * ss, h * ss); g.enable(g.SCISSOR_TEST); g.scissor(0, 0, w * ss, h * ss); g.enable(g.DEPTH_TEST); g.clearBufferuiv(g.COLOR, 0, NOTHING); g.clear(g.DEPTH_BUFFER_BIT); g.useProgram(this.skin.p); g.uniform4fv(u(this.skin, 'uB'), B, 0, pose.length * 12); g.uniform3f(u(this.skin, 'uLo'), ...s.lo); g.uniform1f(u(this.skin, 'uSpan'), s.span); g.uniform4f(u(this.skin, 'uView'), S, -X0, -Y0, 0); g.uniform2f(u(this.skin, 'uCell'), w, h); g.bindVertexArray(lv.vao); g.drawElements(g.TRIANGLES, lv.count, lv.type, 0); g.disable(g.DEPTH_TEST);
    g.bindFramebuffer(g.FRAMEBUFFER, this.atlas.f); g.viewport(ax, ay, w, h); g.scissor(ax, ay, w, h); g.useProgram(this.settle.p); this.gl.bind(0, this.a); g.uniform1i(u(this.settle, 'uA'), 0); g.uniform1i(u(this.settle, 'uSS'), ss); g.uniform4f(u(this.settle, 'uAt'), ax, ay, w, h); g.uniform1f(u(this.settle, 'uS'), S); g.bindVertexArray(this.quad); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.disable(g.SCISSOR_TEST); g.bindVertexArray(null);
    return [ax, ay, w, h, -X0, Y1];
  }
}
