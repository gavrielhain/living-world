import type { GL, Program, Target, Tex } from '../gfx/gl';
import { rgb } from '../gfx/palette';
import { belts, haze, lava, plants, rust, warmth } from './climate';
import { ball, flat, FH, FW, MH, MW, norm, type Land, type Maps, type V3 } from './maps';
/** The Earth, drawn in the same big pixels and planned colours as everything else. */
const ROWS: string[] = [
  /* deep    */ '070b1e 0b1430 101f45 142c5a 1a3b6e 245083 34699a 5a92b6',
  /* shallow */ '0a1a2e 0f2c44 15425c 1d5c72 2c7a86 489a98 79bda8 b5dcc0',
  /* forest  */ '0b1a22 11292a 1a3d30 275437 3c6c3e 5b8848 86a658 bcc878',
  /* jungle  */ '081a20 0c2a2a 124030 1b5836 2c723c 4a8f44 76ac52 b2cc70',
  /* dry     */ '20182a 3a2836 594038 7c5c40 a07c4c bf9c5e dabd7c f2dfa8',
  /* desert  */ '2a1a2a 4c2c34 74483c 9c6a46 c08e56 dbb06e efd092 fcecc0',
  /* tundra  */ '171a2a 282e3c 3e4848 586352 767c60 969778 b8b498 dcd6c0',
  /* rock    */ '18141f 2a2230 433540 5e4c4c 7c665a 9c846c bda686 dfcba8',
  /* rust    */ '201420 3c1f2a 5e3030 84483a a86446 c68556 dfaa74 f4d3a0',
  /* ice     */ '26345c 3c5280 5a78a2 7e9ec0 a4c2d8 c8dee8 e4f0f2 ffffff',
  /* cloud   */ '1c2444 34406a 58658e 8490b0 acb6cc ccd4e0 e6eaee ffffff',
  /* lava    */ '120810 2a0e18 561a1e 8c2c1e c04a22 ea7a2c ffb648 fff0a8',
];
const VS = 'in vec2 aPos;void main(){gl_Position=vec4(aPos,0.,1.);}';
const FS = `uniform sampler2D uA,uB,uFlow,uPal;uniform vec2 uMid;uniform vec2 uSize;uniform float uR,uF,uHot,uCold,uGreen,uRust,uLava,uHaze,uTime,uCloud,uFine,uVeil;uniform mat3 uTurn;uniform vec3 uSun;out vec4 o;
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p,int n){float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}
float bayer(ivec2 p){int x=p.x&3,y=p.y&3,q=x^y,v=((q&1)<<3)|((y&1)<<2)|((q&2))|((y&2)>>1);return(float(v)+.5)/16.;}
vec4 smooth4(sampler2D t,vec2 uv){vec2 z=vec2(${MW}.,${MH}.);if(uFine<.5)return textureLod(t,uv,0.);vec2 p=uv*z-.5,f=fract(p);p-=f;vec4 xy=vec4(f,1.-f);vec2 w0=xy.zw*xy.zw*xy.zw/6.,w3=f*f*f/6.,w1=2./3.-.5*f*f*(2.-f),w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,h0=(p-.5+w1/g0+0.)/z,h1=(p+1.5+w3/g1)/z;
 return mix(mix(textureLod(t,vec2(h1.x,h1.y),0.),textureLod(t,vec2(h0.x,h1.y),0.),g0.x),mix(textureLod(t,vec2(h1.x,h0.y),0.),textureLod(t,h0,0.),g0.x),g0.y);}
vec2 drift(vec2 uv){vec2 p=uv*vec2(${FW}.,${FH}.)-.5,f=fract(p);ivec2 i=ivec2(floor(p));ivec4 x=ivec4(((i.x%${FW})+${FW})%${FW},clamp(i.y,0,${FH - 1}),(((i.x+1)%${FW})+${FW})%${FW},clamp(i.y+1,0,${FH - 1}));return mix(mix(texelFetch(uFlow,x.xy,0).rg,texelFetch(uFlow,x.zy,0).rg,f.x),mix(texelFetch(uFlow,x.xw,0).rg,texelFetch(uFlow,x.zw,0).rg,f.x),f.y);}
vec2 at(vec3 e){return vec2(atan(e.x,e.z)/6.2831853+.5,.5-asin(clamp(e.y,-1.,1.))/3.14159265);}
vec4 land(vec2 uv){vec2 d=uF>0.&&uF<1.?drift(uv):vec2(0);vec4 a=smooth4(uA,uv-d*uF);if(uF<=0.)return a;return mix(a,smooth4(uB,uv+d*(1.-uF)),uF);}
float tall(vec3 e){vec4 v=land(at(e));return v.r*255.-127.5+(fb(e*26.,5)-.47)*mix(15.,9.,clamp(abs(v.r*255.-127.5)/40.,0.,1.));}
void main(){ivec2 px=ivec2(gl_FragCoord.xy);px.y=int(uSize.y)-1-px.y;vec2 d=(vec2(px)+.5-uMid)/uR;float r2=dot(d,d),by=bayer(px);
 if(r2>=1.){float r=sqrt(r2);vec2 q=vec2(px);float s=h3(vec3(q,3.));vec3 c=vec3(.039,.027,.086)+vec3(.012,.012,.03)*fb(vec3(q*.012,1.),3);
  if(s>.9962){float k=.35+.65*fract(s*9177.);k*=.75+.25*sin(uTime*(1.+fract(s*771.)*2.)+s*900.);c=mix(c,mix(vec3(.75,.82,1.),vec3(1.,.9,.72),fract(s*3311.)),k);}
  float lit=dot(normalize(vec3(d.x,-d.y,.0)),uSun)*.5+.5,w=max(6./uR,.035),a=1.-(r-1.)/w;if(a>0.){a=a*a*smoothstep(.12,.75,lit);a=floor(a*4.+by)/4.;vec3 air=mix(vec3(.36,.62,.9),vec3(.86,.58,.34),uHaze);air=mix(air,vec3(1.,.42,.14),uLava);c=mix(c,air,a*.8);}o=vec4(c,1);return;}
 vec3 n=vec3(d.x,-d.y,sqrt(1.-r2)),e=uTurn*n;vec2 uv=at(e);vec4 v=land(uv);float st=max(1.2/uR,.004),h=v.r*255.-127.5,det=fb(e*26.,5)-.47;h+=det*mix(15.,9.,clamp(abs(h)/40.,0.,1.));if(uFine>.5)h+=(ns(e*420.)-.5)*3.;
 vec3 l=uTurn*normalize(vec3(-.62,.62,0.)-n*dot(vec3(-.62,.62,0.),n));float rise=(h-tall(normalize(e+l*st)))*clamp(.5/(st*130.),.25,1.2);
 float la=abs(asin(clamp(e.y,-1.,1.)))*57.2958,km=h>0.?pow(h/127.,2.)*6.:0.,s2=e.y*e.y,warm=mix(uHot,uCold,pow(abs(e.y),3.))-km*6.+(fb(e*9.,3)-.45)*9.;
 float sun=dot(n,uSun),day=smoothstep(-.2,.55,sun);int m;float tone;
 if(h<=0.){float dp=-h;bool ice=warm<-17.+(fb(e*40.,3)-.45)*9.;if(ice){m=9;tone=4.9+(ns(e*70.)-.5)*1.6;}else if(dp<26.){m=1;tone=4.6-dp*.065;}else{m=0;tone=4.1-clamp((dp-26.)/90.,0.,1.)*2.2+(fb(e*14.,3)-.45)*1.1;}
  if(!ice){vec3 hv=normalize(uSun+vec3(0,0,1));float g=pow(max(0.,dot(n,hv)),60.);tone+=g*2.2;}}
 else{float dry=v.g+(fb(e*18.,4)-.47)*.35,cold=warm;tone=4.1+clamp(rise*.34,-2.4,2.2)+(fb(e*60.,3)-.45)*.9;float pick=by-.5;
  if(warm<-17.+pick*3.||v.a>.5+(fb(e*40.,3)-.45)*.5){m=9;tone=5.5+clamp(rise*.2,-1.6,1.);}
  else{float g=uGreen+(fb(e*12.,3)-.45)*.5*step(.02,uGreen)*step(uGreen,.98);bool grows=uGreen>.02&&g+pick*.25>.42;bool low=uGreen>.02&&uGreen<.98&&!grows&&v.b*64.<2.+uGreen*16.;
   if(!grows&&!low){m=uRust+(fb(e*7.,3)-.45)*.9*step(.01,uRust)>.5?8:7;tone+=.25;}
   else if(low){m=6;}
   else if(warm<-4.+pick*4.)m=6;
   else if(dry>.62+pick*.1){m=5;tone+=.9;}
   else if(dry>.36+pick*.1||km>3.4){m=4;tone+=.3;}
   else if(warm>20.+pick*3.)m=3;else{m=2;if(warm<4.)tone-=.35;}
  }
  if(h<2.2&&m!=9)tone+=.8;}
 if(uLava>0.){float q=fb(e*7.+vec3(0,uTime*.03,0),5),cr=abs(q-.47)*16.;if(cr<1.9*uLava+(uLava>.95?2.:0.)+by*.5){m=11;tone=6.6-cr*1.25+by*.6;day=max(day,.85);}else if(uLava>.5){m=11;tone=1.6+(ns(e*30.)-.5)*1.2;day=max(day,.55);}}
 float cl=0.;if(uCloud>0.||uVeil>0.){vec3 w=e*3.1+vec3(uTime*.006,0,uTime*.004);float q=fb(w+2.2*vec3(fb(w*1.3+4.,4),fb(w*1.1+9.,3),0),5),bands=.10*exp(-pow(la/8.,2.))+.10*exp(-pow((la-56.)/14.,2.))-.07*exp(-pow((la-25.)/9.,2.));cl=(q+bands-.57)*9.*uCloud+uVeil*9.-(uVeil>0.?2.5*(1.-uVeil):0.);
  vec3 up=normalize(e+l*.05)*3.1+vec3(uTime*.006,0,uTime*.004);if(cl>by*.9){m=10;tone=4.2+min(cl,2.6)*.8;}else{float q2=fb(up+2.2*vec3(fb(up*1.3+4.,4),fb(up*1.1+9.,3),0),5);if((q2+bands-.57)*9.*uCloud>by*1.1)tone-=1.;}}
 tone=tone*mix(.16,1.,day)+mix(-.35,0.,day);float rim=1.-n.z;
 int t=clamp(int(floor(tone+(by-.5)*.62+.5)),0,7);vec3 c=texelFetch(uPal,ivec2(t,m),0).rgb;
 float a=smoothstep(.55,1.,rim)*day;a=floor(a*5.+by)/5.;vec3 air=mix(vec3(.42,.68,.92),vec3(.84,.6,.4),uHaze);air=mix(air,vec3(1.,.5,.2),uLava);c=mix(c,air,a*mix(.5,.62,uHaze));if(uHaze>0.)c=mix(c,c*vec3(1.08,.95,.8)+vec3(.03,.012,0.),uHaze*.7);o=vec4(c,1);}`;
export class Globe {
  /** million years ago */ ma = 67; /** clouds that close over everything, 0 to 1 */ veil = 0; lon = -79; lat = 40; /** size of the ball, in art pixels */ R = 150; time = 0; clouds = 1; up = 0;
  private readonly prog: Program; private readonly pal: Tex; private readonly flowTex: Tex; private readonly tex: Tex[]; private readonly out: Target; private readonly vao: WebGLVertexArrayObject; private has: (Land | undefined)[] = [undefined, undefined]; private want = ''; private busy: Promise<void> | undefined; private show: { a: number; b: number } = { a: -1, b: -1 }; private next: { a: number; b: number; la: Land; lb: Land } | undefined;
  constructor(private readonly gl: GL, readonly W: number, readonly H: number, readonly S: number, readonly maps: Maps) {
    const g = gl.g; this.prog = gl.program(VS, FS, ['aPos']); const p = new Uint8Array(8 * ROWS.length * 4); ROWS.forEach((r, i) => r.split(' ').forEach((h, t) => p.set([...rgb(h), 255], (i * 8 + t) * 4))); this.pal = gl.texture(8, ROWS.length, p);
    this.tex = [gl.texture(MW, MH, null), gl.texture(MW, MH, null)]; for (const t of this.tex) { g.bindTexture(g.TEXTURE_2D, t.t); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); } this.flowTex = gl.texture(FW, FH, null); g.texImage2D(g.TEXTURE_2D, 0, g.RG32F, FW, FH, 0, g.RG, g.FLOAT, null); this.out = gl.target(W, H); const b = g.createBuffer()!; this.vao = g.createVertexArray()!; gl.made.push(() => { g.deleteBuffer(b); g.deleteVertexArray(this.vao); }); g.bindVertexArray(this.vao); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindVertexArray(null);
  }
  get ready(): boolean { return this.show.a >= 0; }
  get mid(): [number, number] { return [Math.round(this.W / 2), Math.round(this.H * 0.43 - this.up)]; }
  /** Asks for the maps of this moment, one pair at a time. Until they are here the last ones stay. */
  async load(): Promise<void> {
    const q = this.maps.around(this.ma), k = `${q.a}`; if (this.want === k || this.busy) return this.busy; this.want = k;
    this.busy = Promise.all([this.maps.at(q.a), this.maps.at(q.b)]).then(([la, lb]) => { this.next = { a: q.a, b: q.b, la, lb }; }).finally(() => { this.busy = undefined; }); await this.busy;
  }
  /** Height in metres under a spot, and how dry it is. */
  under(lon: number, lat: number): { m: number; dry: number } { const x = (((Math.floor((lon + 180) * 2) % MW) + MW) % MW), y = Math.max(0, Math.min(MH - 1, Math.floor((90 - lat) * 2))), q = this.maps.around(this.ma), L = this.has[q.f > 0.5 ? 1 : 0], i = (y * MW + x) * 4; if (!L) return { m: 0, dry: 0 }; const v = L.px[i]!; return { m: v >= 128 ? ((v - 128) / 127) ** 2 * 6000 : -(((127 - v) / 127) ** 2) * 6500, dry: L.px[i + 1]! / 255 }; }
  private turn(): { right: V3; top: V3; out: V3 } { const out = ball(this.lon, this.lat), a = (this.lon * Math.PI) / 180, right: V3 = [Math.cos(a), 0, -Math.sin(a)], top: V3 = [out[1] * right[2] - out[2] * right[1], out[2] * right[0] - out[0] * right[2], out[0] * right[1] - out[1] * right[0]]; return { right, top, out }; }
  /** Where a spot of the Earth is on the picture, in art pixels; front is above zero when it faces us. */
  spot(lon: number, lat: number): { x: number; y: number; front: number } { const t = this.turn(), p = ball(lon, lat), [cx, cy] = this.mid, d = (q: V3): number => q[0] * p[0] + q[1] * p[1] + q[2] * p[2]; return { x: cx + d(t.right) * this.R, y: cy - d(t.top) * this.R, front: d(t.out) }; }
  /** Which spot of the Earth is under this point of the picture. */
  pick(x: number, y: number): [number, number] | undefined { const [cx, cy] = this.mid, a = (x - cx) / this.R, b = (cy - y) / this.R, r = a * a + b * b; if (r >= 1) return undefined; const c = Math.sqrt(1 - r), t = this.turn(); return flat(norm([0, 1, 2].map((i) => t.right[i]! * a + t.top[i]! * b + t.out[i]! * c) as V3)); }
  draw(): void {
    const g = this.gl.g, u = (n: string): WebGLUniformLocation => this.prog.at.get(n)!; void this.load(); const nx = this.next;
    if (nx) { this.next = undefined; [nx.la, nx.lb].forEach((l, i) => { if (this.has[i] === l) return; this.has[i] = l; g.bindTexture(g.TEXTURE_2D, this.tex[i]!.t); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, MW, MH, g.RGBA, g.UNSIGNED_BYTE, l.px); }); g.bindTexture(g.TEXTURE_2D, this.flowTex.t); g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, FW, FH, g.RG, g.FLOAT, this.maps.flow(nx.a, nx.b)); this.show = { a: nx.a, b: nx.b }; }
    if (this.show.a < 0) return; const L = this.maps.list, a = L[this.show.a]![0], b = L[this.show.b]![0], f = Math.max(0, Math.min(1, (this.ma - a) / (b - a))), w = warmth(this.ma), { hot, cold } = belts(w), t = this.turn(), [cx, cy] = this.mid, sun = norm([-0.5, 0.42, 0.76]);
    this.gl.into(this.out); g.disable(g.BLEND); g.disable(g.DEPTH_TEST); g.useProgram(this.prog.p); [this.tex[0]!, this.tex[1]!, this.flowTex, this.pal].forEach((x, i) => this.gl.bind(i, x)); ['uA', 'uB', 'uFlow', 'uPal'].forEach((n, i) => g.uniform1i(u(n), i));
    g.uniform2f(u('uMid'), cx, cy); g.uniform2f(u('uSize'), this.W, this.H); const one = { uR: this.R, uF: f, uHot: hot, uCold: cold, uGreen: plants(this.ma), uRust: rust(this.ma), uLava: lava(this.ma), uHaze: haze(this.ma), uTime: this.time, uCloud: this.clouds * (1 - lava(this.ma)) * Math.max(0, Math.min(1, (820 - this.R) / 560)), uVeil: this.veil, uFine: this.R > 260 ? 1 : 0 }; for (const [k, v] of Object.entries(one)) { const q = this.prog.at.get(k); if (q) g.uniform1f(q, v); }
    g.uniformMatrix3fv(u('uTurn'), false, [...t.right, ...t.top, ...t.out]); g.uniform3f(u('uSun'), ...sun);
    g.bindVertexArray(this.vao); g.drawArrays(g.TRIANGLES, 0, 3); g.bindVertexArray(null);
    g.bindFramebuffer(g.READ_FRAMEBUFFER, this.out.f); g.bindFramebuffer(g.DRAW_FRAMEBUFFER, null); g.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W * this.S, this.H * this.S, g.COLOR_BUFFER_BIT, g.NEAREST); g.bindFramebuffer(g.FRAMEBUFFER, null);
  }
}
