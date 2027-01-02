/** All shaders. Positions are art pixels from the top left. Colours come only from the palette texture or the sky list. */
/** One point of a picture. Whoever asks must stay inside it. Never ask a picture for its size (textureSize): some drivers answer with the size of another one, and the valley turns black. */
const SPOT = `/* from 0 to 1 between two edges, in either order */ float rise(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
vec4 spot(sampler2D t,ivec2 q){ return texelFetch(t,q,0); }
`;
const COMMON = SPOT + `
uniform vec3 uSun; uniform vec4 uPower; uniform float uTime; uniform sampler2D uPal;
// uPower: open sky, sun, rim light from behind, flash
float h21(vec2 p){ uvec2 q=uvec2(ivec2(p)+ivec2(40000)); uint h=q.x*374761393u+q.y*668265263u; h=(h^(h>>13u))*1274126177u; return float((h^(h>>16u))&0xffffffu)/16777215.; }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float bayer(vec2 p){ ivec2 q=ivec2(p)&3; int d=q.x^q.y; return (float((d&1)*8+(q.y&1)*4+(d>>1)*2+(q.y>>1))+.5)/16.; }
vec3 pal(int mat,float tone,int fog){ return spot(uPal,ivec2(clamp(int(floor(tone)),0,7),fog*32+mat)).rgb; }
struct Tx{ vec3 n; float ao,tone; int mat; };
Tx unpack(vec3 c){ ivec3 b=ivec3(c*255.+.5); Tx t; t.mat=b.b>>3; vec2 n=vec2(b.r>>3,b.g>>3)/31.*2.-1.; t.n=vec3(n,sqrt(max(0.,1.-dot(n,n)))); t.ao=float(b.r&7)/7.; t.tone=float(b.g&7)/7.*2.-1.; return t; }
float light(Tx t,float shade){ float sky=.5+.5*t.n.y, d=max(0.,dot(t.n,uSun)), open=rise(.2,.75,t.ao);
  float rim=rise(.55,.95,length(t.n.xy))*max(0.,dot(normalize(t.n.xy+vec2(1e-4)),normalize(uSun.xy+vec2(0,.35))));
  return (.13+.21*sky)*uPower.x*(.35+.65*t.ao)+(uPower.y*d*open+uPower.z*rim*open*t.ao)*(1.-shade)+t.tone*.24+uPower.w*(.4+.6*max(0.,t.n.y)); }
`;
export const QUAD_VS = `uniform vec2 uSize; in vec2 aPos; out vec2 vPix; void main(){ vPix=vec2(aPos.x,1.-aPos.y)*uSize; gl_Position=vec4(aPos*2.-1.,0,1); }`;
/** Sky, sun and the far mountains. */
export const SKY_FS = COMMON + `uniform vec3 uSky[14]; uniform vec2 uSize; uniform float uHorizon; uniform vec2 uSunAt; uniform float uPan; in vec2 vPix; out vec4 o;
float ridge(float x,float s){ float a=0.,k=1.,t=0.; for(int i=0;i<5;i++){ a+=k*(1.-abs(vn(vec2(x*s,float(i)*17.+s*90.))*2.-1.)); t+=k; k*=.5; s*=2.1; } return a/t; }
void main(){ vec2 p=floor(vPix); float top=uHorizon-430.; float t=clamp((p.y-top)/(uHorizon-top),0.,1.); t=pow(t,1.25)*11.;
  vec2 d=p+.5-uSunAt; float r=length(d*vec2(1,1.06)); t+=3.4*exp(-r/52.)+1.6*exp(-length(d*vec2(.35,1.4))/60.);
  int i=int(floor(clamp(t+(bayer(p)-.5)*.95,0.,13.))); vec3 c=uSky[i]; if(r<15.5) c=uSky[13]; else if(r<17.) c=uSky[12];
  // stars that already show in the darkest part
  if(t<1.6&&h21(p+7.)>.9975) c=uSky[int(4.+3.*h21(p+3.))];
  float x=p.x+uPan*.06; float a=uHorizon-26.-52.*pow(ridge(x,.0042),2.2), b=uHorizon-10.-34.*pow(ridge(x+900.,.0075),2.);
  if(p.y>a){ float s=ridge(x+2.,.0042)-ridge(x-2.,.0042); float face=s*sign(uSunAt.x-p.x)*26.+(ridge(x+p.y*1.7,.05)-.55)*1.1; float q=5.1+face+(p.y-a)*.018; c=mix(pal(20,clamp(q+bayer(p)*.9-.4,2.,7.),0),uSky[9],.45); }
  if(p.y>b){ float s=ridge(x+902.,.0075)-ridge(x+898.,.0075); float q=3.6+s*sign(uSunAt.x-p.x)*18.+(ridge(x+p.y*1.3,.06)-.55)+(p.y-b)*.03; c=mix(pal(20,clamp(q+bayer(p)*.9-.4,1.,6.),0),uSky[8],.25); }
  o=vec4(c,1); }`;
export const SPRITE_VS = `uniform vec2 uSize; uniform float uTime; in vec2 aPos; in vec4 aDst; in vec4 aSrc; in vec4 aOpt; in vec4 aSway; in vec4 aDeep; out vec2 vUv; flat out vec4 vOpt; flat out vec4 vSrc; flat out vec4 vSway; flat out vec4 vDeep;
void main(){ vec2 k=aPos; vec2 p=aDst.xy+k*aDst.zw; vUv=k*aSrc.zw; vOpt=aOpt; vSrc=aSrc; vSway=aSway; vDeep=aDeep; p=p/uSize*2.-1.; gl_Position=vec4(p.x,-p.y,0,1); }`;
/** Opt: flip, haze step, in shade, tone shift. Sway: pixels at the top, phase, sinking row (from the top), gloom at the foot. Deep: metres away from us, block of colours, then for bodies the row of the foot (-1 for flat pictures).
 *  A body knows how far each of its pixels is, so a head bends behind a stone and a tail passes before a trunk. */
export const SPRITE_FS = COMMON + `uniform sampler2D uTex; uniform vec3 uLens; /* sine and cosine of looking down, px per metre */ in vec2 vUv; flat in vec4 vOpt; flat in vec4 vSrc; flat in vec4 vSway; flat in vec4 vDeep; out vec4 o;
void main(){ vec2 q=floor(vUv); float up=1.-q.y/vSrc.w;
  if(vSway.x>0.){ float w=sin(uTime*.9+vSway.y+q.y*.035)*.6+sin(uTime*2.1+vSway.y*1.7+floor(q.x/7.)*.6+q.y*.06)*.4; q.x+=floor(w*vSway.x*up*up+.5); }
  if(q.x<0.||q.x>=vSrc.z||q.y>=vSway.z) discard; if(vOpt.x>.5) q.x=vSrc.z-1.-q.x; bool body=vDeep.z>=0.;
  vec4 c=spot(uTex,ivec2(vSrc.xy+q)); Tx t=unpack(c.rgb); if(t.mat==0) discard; if(vOpt.x>.5) t.n.x=-t.n.x;
  float z=vDeep.x; if(body) z-=((c.a*255.-1.)/254.*32.-16.)*uLens.y-(vDeep.z-q.y)/uLens.z*uLens.x; gl_FragDepth=clamp((z+15.)/90.,0.,1.);
  float l=light(t,vOpt.z)+vOpt.w-vSway.w*rise(.75,.12,up); o=vec4(pal(t.mat,clamp(l*8.2,0.,7.),int(vOpt.y)+6*int(vDeep.y)),1); }`;
/** One body by itself, for looking at. */
export const SHEET_FS = COMMON + `uniform sampler2D uTex; uniform vec4 uSrc; uniform float uTones; in vec2 vPix; out vec4 o; void main(){ Tx t=unpack(spot(uTex,ivec2(uSrc.xy+floor(vPix))).rgb); if(t.mat==0) discard; o=vec4(pal(t.mat,clamp(light(t,0.)*8.2,0.,7.),int(uTones)*6),1); }`;
/** A shadow on the ground: the same picture laid down away from the sun. */
export const SHADOW_VS = `uniform vec2 uSize; uniform vec3 uLay; in vec2 aPos; in vec4 aDst; in vec4 aSrc; in vec4 aOpt; in vec4 aSway; out vec2 vUv; flat out vec4 vOpt; flat out vec4 vSrc;
void main(){ float foot=aOpt.y; vec2 k=aPos; float h=foot-k.y*aDst.w; vec2 p=vec2(aDst.x+k.x*aDst.z+uLay.x*h, aDst.y+foot+uLay.y*h); vUv=k*aSrc.zw; vOpt=aOpt; vSrc=aSrc; p=p/uSize*2.-1.; gl_Position=vec4(p.x,-p.y,0,1); }`;
export const SHADOW_FS = SPOT + `uniform sampler2D uTex; in vec2 vUv; flat in vec4 vOpt; flat in vec4 vSrc; out vec4 o; void main(){ vec2 q=floor(vUv); if(vOpt.x>.5) q.x=vSrc.z-1.-q.x; if(int(spot(uTex,ivec2(vSrc.xy+q)).b*255.+.5)>>3==0) discard; o=vec4(1); }`;
/** Ground, bank and river. The river mirrors what was already drawn behind it. */
export const GROUND_FS = COMMON + `uniform sampler2D uTex,uShade,uBack; uniform vec2 uSize; uniform vec4 uCam; /* left edge in px, foot line y, px per metre deep, px per metre */ uniform vec2 uSunAt; uniform float uWet; uniform float uSnow; uniform vec3 uFar; /* depth of far bank, ground texture height */ uniform vec3 uSky[14]; in vec2 vPix; out vec4 o;
float bank(float x){ return 33.5+2.6*sin(x*.071+1.)+1.5*sin(x*.19+2.)+.5*sin(x*.53); }
void main(){ vec2 p=floor(vPix); float z=(uCam.y-p.y)/uCam.z, x=(p.x+uCam.x)/uCam.w; float e=bank(x)+(vn(vec2(x*2.3,z*.7))-.5)*1.1; float shade=spot(uShade,ivec2(p.x,uSize.y-1.-p.y)).r; float far=uCam.y-uFar.x*uCam.z;
  if(p.y<far){ discard; }
  if(z<e){ float w=mod(p.x+uCam.x,uFar.z), rows=uFar.y; float v=p.y-(uCam.y-rows); if(v<0.) v=mod(-v-1.,rows); if(v>=rows){ float k=floor(rows*.7); v=mod(v-rows,2.*k); v=v<k?rows-1.-v:rows-2.*k+v; } Tx t=unpack(spot(uTex,ivec2(w,clamp(v,0.,rows-1.))).rgb);
    float wet=max(rise(3.2,.2,e-z),uWet*rise(.52,.70,vn(vec2(x*.55,z*1.6)))); if(uSnow>.5){ float lie=max(rise(2.0,.5,e-z+1.2*vn(vec2(x*.9,z))),uWet*rise(.25,.55,vn(vec2(x*.55,z*1.6))+.25*uWet)); if(lie>.5+.3*bayer(p)){ t.mat=17; t.tone=t.tone*.35+.12; } t.ao=max(t.ao,.5*lie); } else { if(wet>.55+.3*bayer(p)) t.mat=17; t.tone-=wet*.75; t.ao=max(t.ao,.5); } float l=light(t,shade*.92)*.80-.02*rise(0.,40.,uCam.y-p.y-90.); // low sun rakes along the soil
    if(uSnow<.5&&wet>.8&&shade<.5) l+=.20*step(.62,vn(vec2(x*3.,z*9.)))*rise(260.,20.,abs(p.x-uSunAt.x));
    if(e-z<.16) l+=.25; o=vec4(pal(t.mat,clamp(l*8.2+(bayer(p)-.5)*.35,0.,7.),0),1); return; }
  // water
  float dist=p.y-far; float s=uCam.w/13.; float row=floor(p.y/max(1.,floor(s+.5))); float amp=1.+dist*.055; float rip=sin(row*1.9+uTime*1.3)*.5+sin(row*.83-uTime*.9+p.x*.021)*.8+(vn(vec2(p.x*.05+uTime*.35,row*.9))-.5)*2.6; vec2 m=vec2(p.x+floor(rip*amp+.5),far-1.-dist*1.55-floor(vn(vec2(row,floor(uTime*3.)))*2.)); m.x=clamp(m.x,0.,uSize.x-1.); m.y=max(m.y,0.);
  vec3 c=spot(uBack,ivec2(m.x,uSize.y-1.-m.y)).rgb; float shallow=rise(3.5,0.,z-e); float wave=vn(vec2(p.x*.045+uTime*.25,row*.55-uTime*.15)); float q=wave+shade*-.25; vec3 deep=pal(24,clamp(1.2+q*3.2,0.,7.),0);
  float k=.34+.16*floor(wave*3.)/3.+.25*shallow; k=floor(k*5.+bayer(p))/5.; c=mix(c,deep,clamp(k,0.,.8));
  if(shallow>.55+.4*bayer(p)) c=mix(c,pal(17,2.,0),.5);
  // the road of the sun
  float dx=abs(p.x-uSunAt.x); float lane=exp(-dx/(13.+dist*.55)); float run=vn(vec2(p.x*(.30-.0009*dist)+sin(row*2.3)*9.+uTime*.7,row*1.37-uTime*.55)); float fine=vn(vec2(p.x*.62-uTime*.9,row*3.1+uTime*.8)); float g=run*.72+fine*.28-(1.-lane)*.60;
  if(g>.47) c=uSky[13]; else if(g>.38) c=uSky[12]; else if(g>.30) c=uSky[11]; else if(g>.235&&bayer(p)>.4) c=uSky[10];
  if(uWet>.01&&uSnow<.5){ vec2 g=vec2(p.x+uCam.x,p.y*3.); vec2 w=floor(g/14.); float h=h21(w+floor(uTime*2.+h21(w)*7.)*13.); if(h<.3*uWet){ float t=fract(uTime*2.+h21(w)*7.); vec2 e=mod(g,14.)-7.; if(abs(length(e)-t*6.)<.9) c=mix(c,uSky[9],.5); } }
  if(z-e<.35+.2*sin(x*1.3+uTime*.8)&&z-e>.12) c=pal(24,6.,0);
  o=vec4(c,1); }`;
/** Evening rays, rain, the dark between two evenings, and the last copy to the real screen. */
export const FINAL_FS = COMMON + `uniform sampler2D uTex; uniform vec2 uSize; uniform vec2 uSunAt; uniform float uRays; uniform vec3 uSky[14]; uniform vec3 uAir; /* rain, night, px step */ in vec2 vPix; out vec4 o;
void main(){ vec2 p=floor(vPix); vec3 c=spot(uTex,ivec2(p.x,uSize.y-1.-p.y)).rgb; vec2 d=p-uSunAt; float r=length(d); float a=atan(d.y,d.x); float n=vn(vec2(a*9.+uTime*.03,3.))*.6+vn(vec2(a*23.-uTime*.05,9.))*.4; float s=rise(.52,.78,n)*rise(20.,110.,r)*exp(-r/330.)*uRays*step(0.,d.y+40.)*rise(190.,70.,d.y); s=floor(s*4.+bayer(p))/4.; c=mix(c,uSky[11],s*.30); c=mix(c,uSky[10],floor(exp(-r/95.)*3.*uRays+bayer(p))/3.*.28);
  if(uAir.x>.01&&uAir.z>.5){ c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(.86,.93,1.04)+vec3(.05,.06,.08),.50*uAir.x); for(int i=0;i<4;i++){ float f=float(i), k=9.+f*5.; vec2 q=vec2(p.x+f*41.+sin(p.y*.021+uTime*(.6+.2*f)+f*2.)*(5.+f*4.)+uTime*(14.+f*12.),p.y-uTime*(38.+f*26.)); vec2 w=floor(q/k); float h=h21(w+f*57.); vec2 e=mod(q,k)-vec2(h*7919.-floor(h*7919.),h*104.7-floor(h*104.7))*(k-3.); float n=f<2.?1.:2.; if(h>1.-.55*uAir.x&&e.x>=0.&&e.x<n&&e.y>=0.&&e.y<n) c=mix(c,vec3(.97,.98,1.),.55+.14*f); } }
  else if(uAir.x>.01){ float g=dot(c,vec3(.3,.55,.15)); c=mix(c,vec3(g*.72,g*.84,g*1.06)+vec3(.02,.03,.06),.55*uAir.x); for(int i=0;i<3;i++){ float f=float(i), k=1.+f*.6; vec2 q=vec2(p.x+p.y*.16+f*37.,p.y-uTime*(430.+f*130.)); vec2 w=vec2(floor(q.x/(3.+f*3.)),floor(q.y/(26.+f*14.))); float h=h21(w+f*91.); vec2 e=vec2(mod(q.x,3.+f*3.),mod(q.y,26.+f*14.)); if(h>1.-.34*uAir.x&&e.x<1.&&e.y<(7.+f*5.)*(.5+h)) c=mix(c,vec3(.66,.74,.88),.20+.10*f); } }
  c*=1.-uAir.y; o=vec4(c,1); }`;
