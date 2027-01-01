/** Shared GLSL. Everything is drawn as (ramp, shade, warm, depth) and only becomes colour in GRADE. */
const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

/** Full-frame quad into an index target: row 0 is the top of the screen. */
export const QUAD_VERT = `${HEAD}
in vec2 aPosition;
void main() { gl_Position = vec4(aPosition * 2.0 - 1.0, 0.0, 1.0); }`;

/** Same quad for the real screen, which has its origin at the bottom. */
export const SCREEN_VERT = `${HEAD}
in vec2 aPosition;
out vec2 vUv;
void main() { vUv = aPosition; gl_Position = vec4(aPosition.x * 2.0 - 1.0, 1.0 - aPosition.y * 2.0, 0.0, 1.0); }`;

export const NOISE = `
float h21(vec2 p) { uvec2 q = uvec2(ivec2(p)) * uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y) * 1597334673u; return float(n >> 8) / 16777215.0; }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return vn(p) * 0.55 + vn(p * 2.03 + 7.1) * 0.29 + vn(p * 4.1 - 3.7) * 0.16; }
float bayer(ivec2 p) {
  int x = p.x & 3, y = p.y & 3;
  int v = (y == 0) ? (x == 0 ? 0 : x == 1 ? 8 : x == 2 ? 2 : 10)
        : (y == 1) ? (x == 0 ? 12 : x == 1 ? 4 : x == 2 ? 14 : 6)
        : (y == 2) ? (x == 0 ? 3 : x == 1 ? 11 : x == 2 ? 1 : 9)
        : (x == 0 ? 15 : x == 1 ? 7 : x == 2 ? 13 : 5);
  return (float(v) + 0.5) / 16.0;
}
vec4 px(float ramp, float shade, float warm, float depth) { return vec4(ramp / 255.0, clamp(shade, 0.0, 7.0) * 32.0 / 255.0, clamp(warm, 0.0, 1.0), clamp(depth, 0.0, 1.0)); }
`;

const CAUSTIC = `
float caustic(vec2 q, float t) {
  vec2 p = mod(q, 6.28318) - 250.0; vec2 i = p; float c = 1.0;
  for (int n = 0; n < 3; n++) { float tt = t * (1.0 - 3.2 / float(n + 1));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / 0.005), p.y / (cos(i.y + tt) / 0.005))); }
  c = 1.17 - pow(c / 3.0, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}`;

/** Open water behind the field: depth gradient, murk, and the surface seen from below. */
export const WATER_FRAG = `${HEAD}${NOISE}${CAUSTIC}
uniform vec2 uView; uniform vec2 uCam; uniform float uScale; uniform float uTime; uniform float uSun; uniform float uH; uniform vec4 uMood;
out vec4 o;
float cloud(vec2 p, float t) { // heaps: big soft masses, with rounded heads growing out of them
  vec2 q = vec2(p.x * 0.0085 + t * 0.01, p.y * 0.019); float a = vn(q) * 0.62 + vn(q * 2.1 + 5.0) * 0.38;
  float b = 1.0 - abs(vn(vec2(p.x * 0.04 + t * 0.022, p.y * 0.06)) * 2.0 - 1.0), c = 1.0 - abs(vn(vec2(p.x * 0.105 + t * 0.03, p.y * 0.14 + 9.0)) * 2.0 - 1.0);
  return a * 0.76 + b * 0.16 + c * 0.08; }
/** The open sky: haze of the young world or clean blue, sun and stars, clouds lit from above, and the sea when there is one. */
vec4 sky(vec2 sp, vec2 w) {
  float bb = bayer(ivec2(sp)), line = uMood.z > 0.5 ? 466.0 : 540.0, sx = (uCam.x * 0.06), low = clamp((w.y - line + 330.0) / 330.0, 0.0, 1.2);
  float night = 1.0 - smoothstep(0.1, 0.45, uSun), dusk = (1.0 - night) * (1.0 - smoothstep(0.5, 0.85, uSun)), grey = smoothstep(0.35, 0.9, uMood.y);
  if (uMood.z > 0.5 && w.y > line) { // the sea, out to the horizon
    float far = (w.y - line) / 90.0, row = 26.0 / (far + 0.16), swell = sin(row * 5.0 + w.x * 0.02 * (1.0 - far) + uTime * 0.8 + vn(vec2(w.x * 0.02, row)) * 3.0);
    float glint = vn(vec2(w.x * (0.16 - 0.1 * far) + uTime * 0.3, row * 3.0 - uTime * 0.6)), path = exp(-abs(sp.x - uView.x * 0.68 + sin(row) * 6.0) / (14.0 + far * 46.0));
    float r = uMood.w > bb ? 1.0 : 2.0, s = (r == 1.0 ? 4.6 : 3.4) + far * 0.5 + swell * 0.55 - night * 2.5 - grey * 0.5;
    if (glint > 0.74 - path * 0.3) { r = path * uSun > 0.25 ? (dusk > 0.3 ? 3.0 : 12.0) : 10.0; if (r == 12.0) r = 10.0; s = 4.6 + path * 2.2 - night * 1.6; }
    if (swell > 0.93 && far > 0.35 && glint > 0.4) { r = 10.0; s = 6.0 - night * 2.0; }
    return px(r, s, 0.0, 0.2);
  }
  float s, r; vec2 sun = vec2(uView.x * 0.68, 0.0);
  float up = low * 1.0 + (bb - 0.5) * 0.11;
  if (uMood.w > 0.45 + (bb - 0.5) * 0.5) { r = 10.0; s = 2.7 + up * 2.7; if (up < 0.16) { r = 1.0; s = 4.3; } } // blue, paler towards the horizon
  else { r = up < 0.34 ? 9.0 : 11.0; s = r == 9.0 ? 3.2 + up * 2.2 : 2.8 + up * 3.0; } // no oxygen yet: a thick orange sky
  if (dusk > 0.0) { float k = up + dusk * 0.45; if (k > 0.5) { r = k > 1.12 ? 3.0 : k > 0.86 ? 11.0 : k > 0.66 ? 7.0 : 9.0; s = r == 3.0 ? 5.4 : r == 11.0 ? 5.0 : r == 7.0 ? 4.5 : 4.3; } }
  if (night > bb * 0.9) { r = up > 0.75 ? 9.0 : 1.0; s = r == 9.0 ? 1.8 + up * 0.3 : 1.0 + up * 1.9; float st = h21(floor(sp) + 31.0); if (st > 0.9965 && up < 0.95 && grey < 0.5) { r = 10.0; s = 4.0 + 2.4 * sin(uTime * (0.6 + st * 2.0) + st * 900.0); } }
  // sun and moon keep their own hours
  float hy = mix(line - 20.0, 90.0, smoothstep(0.3, 1.0, uSun)) - (uCam.y - uH + uView.y * 0.5) * 0.1, dy = (w.y - hy), ds = length(vec2(sp.x - sun.x, dy));
  if (uSun > 0.18 && ds < 15.0 * (1.0 + dusk * 0.5)) { r = 3.0; s = ds < 12.0 * (1.0 + dusk * 0.5) ? 7.0 : 6.0; } else if (uSun > 0.18 && ds < 40.0 + 26.0 * dusk && bb < 0.75 - ds / (54.0 + 30.0 * dusk)) { s += 1.0; }
  float mn = length(vec2(sp.x - uView.x * 0.27, w.y - 150.0)); if (night > 0.6 && mn < 13.0) { float cut = length(vec2(sp.x - uView.x * 0.27 - 6.0, w.y - 146.0)); r = 10.0; s = cut < 11.0 ? 2.0 : 6.4 - (vn(sp * 0.3) > 0.66 ? 1.0 : 0.0); }
  // clouds: flat below, piled above, brighter on the side of the sun
  vec2 cp = vec2(sp.x + sx, w.y * (1.0 + low * 0.9)); float need = 0.755 - uMood.y * 0.37, c = cloud(cp, uTime);
  if (c > need) { float k = (c - need) / 0.2, lit = (c - cloud(cp + vec2(7.0, -6.0), uTime)) * 8.0; float cs = 4.9 + lit + min(1.0, k) * 0.9 - grey * (1.7 + k * 0.7) + (bb - 0.5) * 0.5;
    r = uMood.w > 0.4 ? (grey > 0.5 ? 5.0 : 10.0) : 11.0; if (cs < 4.2 && grey < 0.5) r = uMood.w > 0.4 ? 9.0 : 7.0; if (dusk > 0.25) { r = cs > 5.0 ? 3.0 : 7.0; cs -= 0.2; } s = clamp(cs - night * 3.0, night > 0.5 ? 1.0 : 2.4, 7.0); if (night > 0.5) r = 9.0; }
  return px(r, s, 0.0, 0.2);
}
void main() {
  vec2 sp = floor(gl_FragCoord.xy);
  vec2 w = floor((sp + 0.5 - uView * 0.5) / uScale) + uCam;
  if (uMood.x > 3.5) { o = sky(sp, w); return; }
  float q = w.y / uH;
  bool open = uMood.x < 0.5;
  if (uMood.x > 2.5) q = 0.86 - 0.34 * uMood.z + 0.2 * q + 0.1 * vn(vec2(w.x * 0.007, w.y * 0.011 + uTime * 0.03)); // the deep: hardly any light left
  else if (uMood.x > 1.5) q = 0.16 + 0.26 * q + 0.14 * vn(vec2(w.x * 0.008, w.y * 0.01 + uTime * 0.05)); // between grains of sunlit sand
  else if (uMood.x > 0.5) q = 0.36 + 0.3 * q + 0.16 * vn(vec2(w.x * 0.009, w.y * 0.009 + uTime * 0.04)); // inside the rock there is no surface
  else if (uMood.z > 0.5) q *= 0.62; // shallow: the light reaches the floor
  float murk = fbm(vec2(w.x * 0.006 + uTime * 0.01, w.y * 0.021)) - 0.5;
  float qq = q + murk * 0.07 - (w.x - uCam.x) * 0.00022;
  float mixv = smoothstep(0.37, 0.52, qq);
  float s = (mixv < 0.5 ? mix(5.4, 2.9, smoothstep(0.0, 0.44, qq)) : mix(3.7, 1.7, smoothstep(0.42, 0.9, qq)));
  s = floor(s * 3.0 + 0.5) / 3.0 - (1.0 - uSun) * mix(2.6, 0.6, q);
  float ramp = bayer(ivec2(w)) < mixv ? 1.0 : 2.0;
  if (ramp == 2.0 && uMood.w > 0.0) { float turn = uMood.w * 1.5 - qq * 0.5; if (bayer(ivec2(w) + 2) < turn) { ramp = 1.0; s += 1.15; if (s > 6.1 + 0.5 * bayer(ivec2(w))) { ramp = 10.0; s = 5.0; } } } // iron gone: green water clears to blue
  if (uMood.x > 2.5) { // veils of cold light, made by things too small to see
    float bend = vn(vec2(w.y * 0.011 - uTime * 0.02, 3.0 + w.x * 0.002)) + 0.4 * vn(vec2(w.y * 0.034 + uTime * 0.03, 8.0));
    float veil = 1.0 - abs(vn(vec2(w.x * 0.0066 + bend * 1.25 + uTime * 0.012, w.y * 0.0016)) - 0.5) * 5.2;
    veil *= (0.4 + 0.75 * smoothstep(0.25, 0.8, vn(vec2(w.y * 0.012 + 4.0, w.x * 0.006 + uTime * 0.02)))) * (1.0 - uMood.z * 0.9);
    veil *= 0.55 + 0.45 * vn(vec2(w.x * 0.05 + uTime * 0.05, w.y * 0.006));
    if (veil > 0.16) { if (bayer(ivec2(w)) < veil * 1.1) ramp = 9.0; s += veil * 1.2; }
    float spark = vn(w * 0.91 + 17.0); if (veil > 0.3 && spark > 0.965) { ramp = 10.0; s = 4.0 + 2.0 * sin(uTime * 1.3 + w.x); }
  }
  // surface seen from below: a trembling skin of hazy light
  float wave = sin(w.x * 0.05 + uTime * 0.9) * 2.0 + sin(w.x * 0.021 - uTime * 0.55) * 3.0 + vn(vec2(w.x * 0.12, uTime * 0.7)) * 5.0;
  bool under = uMood.y > 0.5 && (open || uMood.x > 2.5);
  float d = !open ? 99.0 : w.y - 22.0 - wave * (1.0 - uMood.y);
  if (under) { // a ceiling of ice: hanging keels, green light leaking through the thin places
    vec2 c = vec2(w.x * 0.018, 3.0);
    float keel = 26.0 + 62.0 * vn(c) * vn(c * 2.7 + 4.0) + 10.0 * vn(vec2(w.x * 0.11, 8.0));
    float e = keel - w.y;
    if (e > 0.0) {
      float sheet = vn(vec2(w.x * 0.03 + w.y * 0.05, w.y * 0.09)); float cut = abs(vn(vec2(w.x * 0.045 + w.y * 0.02, w.y * 0.03 + 5.0)) - 0.5);
      ramp = 10.0; s = 3.2 + sheet * 2.3 - clamp(e * 0.018, 0.0, 1.0) + (e < 2.0 ? 1.6 : 0.0);
      if (cut < 0.03) s -= 1.5; else if (cut < 0.055) s += 0.8;
      if (e > 2.0 && vn(vec2(w.x * 0.012, 2.0)) > 0.56 + bayer(ivec2(w)) * 0.16) { ramp = 8.0; s += 0.5; }
      s -= (1.0 - uSun) * 3.4;
    } else s -= 0.55;
  }
  else if (d < 0.0) { // the underside of the waves: long folds of hazy sky
    float fold = vn(vec2(w.x * 0.02 + uTime * 0.12, w.y * 0.22 - uTime * 0.1)) + 0.6 * vn(vec2(w.x * 0.055 - uTime * 0.2, w.y * 0.4));
    ramp = 11.0; s = 4.1 + fold * 2.3 + clamp(d * 0.03, -0.8, 0.0) - (1.0 - uSun) * 4.2;
  }
  else if (d < 30.0) {
    float c = caustic(vec2(w.x * 0.045, d * 0.24), uTime * 0.6);
    float near = 1.0 - d / 30.0;
    if (d < 1.5) { ramp = 11.0; s = 7.0 - (1.0 - uSun) * 3.5; }
    else if (c * near > 0.22) { ramp = c * near > 0.42 ? 11.0 : 2.0; s = 6.4 - (1.0 - uSun) * 3.0; }
    else s += near * 0.8;
  }
  o = px(ramp, s, 0.0, 1.0);
}`;

/** One painted parallax layer. */
export const LAYER_FRAG = `${HEAD}${NOISE}${CAUSTIC}
uniform sampler2D uTex; uniform vec2 uView; uniform vec2 uCam; uniform float uScale; uniform float uTime; uniform float uSun; uniform float uDepth; uniform vec2 uSize; uniform float uWrap; uniform float uFloor;
out vec4 o;
void main() {
  vec2 w = floor((floor(gl_FragCoord.xy) + 0.5 - floor(uView * 0.5)) / uScale + uCam);
  if (w.y < 0.0 || w.y >= uSize.y) discard;
  if (uWrap > 0.5) w.x = mod(w.x, uSize.x); else if (w.x < 0.0 || w.x >= uSize.x) discard;
  vec4 t = texelFetch(uTex, ivec2(w), 0);
  if (t.r == 0.0) discard;
  if (t.a > 0.2 && t.a < 0.3) { // a still, heavy lake: b holds how far below its far shore we are
    float far = t.b * 255.0, wob = sin(w.y * 1.3 - uTime * 1.1 + w.x * 0.03) * (0.5 + far * 0.05) + (vn(vec2(w.x * 0.05 + uTime * 0.2, w.y * 0.6)) - 0.5) * 4.0;
    vec4 m = texelFetch(uTex, ivec2(mod(w.x + floor(wob), uSize.x), max(0.0, w.y - far * 2.6 - 1.0)), 0);
    float line = vn(vec2(w.x * 0.035 - uTime * 0.16, w.y * 0.42 + uTime * 0.12));
    if (uFloor < -0.5) { // open water under the sky holds the sky, and a dark hem under the far bank
      float r = 10.0, k = 3.1 + far * 0.05 + (line - 0.5) * 1.6 - (1.0 - uSun) * 0.6; if (far < 3.5 + wob * 0.6) { r = 1.0; k = 2.6; } else if (far < 6.0 + wob && bayer(ivec2(w)) < 0.5) { r = 1.0; k = 3.4; }
      if (line > 0.8) k += 1.4; if (uSun > 0.4 && vn(vec2(w.x * 0.3 + uTime, w.y * 1.7)) > 0.93) k = 7.0;
      o = px(r, k, 0.0, uDepth); return;
    }
    float r = 1.0, k = 1.1;
    if (m.r > 0.0 && m.a > 0.4) { r = floor(m.r * 255.0 + 0.5); k = m.g * 255.0 / 32.0 - 1.1 - far * 0.02; if (r == 4.0 || r == 5.0) { r = 1.0; k += 0.6; } }
    else if (vn(vec2(w.x * 0.02 + uTime * 0.03, 3.0)) > 0.5) { r = 9.0; k = 1.9; }
    if (line > 0.76) { r = 10.0; k = 2.5 + (line - 0.76) * 9.0; }
    o = px(r, k, 0.0, uDepth); return;
  }
  float s = t.g * 255.0 / 32.0;
  float up = max(0.0, t.a * 255.0 - 128.0) / 127.0;
  float rp = floor(t.r * 255.0 + 0.5);
  if (uFloor < -0.5) { up = 0.0; float shade = vn(vec2(w.x * 0.006 + uTime * 0.05, w.y * 0.012)); if (shade + (bayer(ivec2(w)) - 0.5) * 0.05 > 0.64) s -= 0.55 * uSun; } // shadows of clouds cross the land
  if (uFloor > 0.5 && (rp == 6.0 || rp == 11.0) && up > 0.02 && uDepth < 0.7) { // pale sand takes the dancing light whole, small and quick far away, wide and slow near us
    float near = clamp((w.y / uSize.y - 0.62) * 2.6, 0.0, 1.0);
    float net = caustic(vec2(w.x * mix(0.1, 0.05, near), w.y * mix(0.34, 0.13, near)), uTime * 0.62);
    s += smoothstep(0.05, 0.3, net) * 1.5 * uSun * (1.0 - uDepth) - 0.18;
    up = 0.0;
  }
  if (up > 0.12 && uDepth < 0.7) {
    vec2 bend = vec2(vn(w * 0.021 + 3.0), vn(w * 0.021 + 47.0)) * 5.0; // so the net never shows that it repeats
    float c = caustic(vec2(w.x * 0.055, w.y * (uFloor > 0.5 ? 0.11 : 0.055)) + bend, uTime * 0.55);
    float high = 1.0 - smoothstep(0.35, 1.0, w.y / uSize.y) * 0.55;
    s += step(0.2, c) * (c > 0.4 ? 1.7 : 0.9) * smoothstep(0.12, 0.55, up) * high * uSun * (1.0 - uDepth);
  }
  // living films (mint and coral) pass a slow pulse of light from one end to the other
  if (uFloor > -0.5 && (rp == 8.0 || rp == 7.0 || rp == 9.0)) s += 0.9 * step(0.86, sin(w.x * 0.045 + w.y * 0.06 + 2.0 * vn(w * 0.03) - uTime * 0.9)) * (1.0 - uDepth);
  o = px(t.r * 255.0, s, t.b, uDepth);
}`;

export const SPRITE_VERT = `${HEAD}
in vec2 aPosition; in vec2 aUV; in vec4 aFx;
uniform vec2 uView;
out vec2 vUV; flat out vec4 vFx;
void main() { vUV = aUV; vFx = aFx; gl_Position = vec4(aPosition / uView * 2.0 - 1.0, 0.0, 1.0); }`;

/** aFx = fade 0..1, shade offset, warm multiplier, depth */
export const SPRITE_FRAG = `${HEAD}${NOISE}
uniform sampler2D uTex;
in vec2 vUV; flat in vec4 vFx;
out vec4 o;
void main() {
  ivec2 p = ivec2(floor(vUV));
  vec4 t = texelFetch(uTex, p, 0);
  if (t.r == 0.0 || bayer(p) < vFx.x) discard;
  float s = t.g * 255.0 / 32.0 + vFx.y, r = t.r * 255.0;
  if (vFx.w > 0.3) { s = mix(s, 2.7, vFx.w * 0.6); if (r == 4.0 || r == 5.0) r = 1.0; }
  o = px(r, s, t.b * vFx.z, vFx.w);
}`;

/** Final pass: light, warm halos, quantising to the palette, and the dissolve between scenes. */
export const GRADE_FRAG = `${HEAD}${NOISE}
uniform sampler2D uA; uniform sampler2D uB; uniform sampler2D uPal;
uniform vec2 uView; uniform float uTime; uniform float uSun; uniform vec2 uCam; uniform float uScale; uniform float uH;
uniform vec4 uLights[16]; uniform float uKindA; uniform float uKindB; uniform float uMix; uniform float uWipe; uniform float uFade;
in vec2 vUv; out vec4 o;
float rays(vec2 w, float t) {
  float k = w.x + w.y * 0.42;
  float a = vn(vec2(k * 0.035 + t * 0.03, t * 0.06)) * vn(vec2(k * 0.09 - t * 0.05, 4.0 + t * 0.08));
  float b = vn(vec2(k * 0.016 - t * 0.02, 9.0 + t * 0.04));
  return smoothstep(0.25, 0.62, a) * (0.45 + 0.75 * b) + smoothstep(0.62, 0.95, b) * 0.35;
}
void main() {
  ivec2 p = ivec2(floor(vUv * uView));
  vec2 q = vec2(p);
  float d = h21(q) * 0.1 + bayer(p) * 0.9;
  float m = uMix;
  if (uWipe > 0.5 && m > 0.0 && m < 1.0) { // a rising waterline of foam
    float line = uView.y * (1.18 - m * 1.36) + sin(q.x * 0.07 + uTime * 3.0) * 4.0 + vn(vec2(q.x * 0.09, uTime * 1.5)) * 14.0;
    float dist = q.y - line;
    if (abs(dist) < 5.0 + 9.0 * vn(q * 0.11 + vec2(0.0, -uTime * 2.0)) && vn(q * 0.3 + vec2(0.0, uTime * 4.0)) > 0.34) {
      float fs = dist < -2.0 ? 6.0 : dist < 3.0 ? 7.0 : 5.0;
      o = vec4(texelFetch(uPal, ivec2(int(fs), 9), 0).rgb * uFade, 1.0); return;
    }
    m = dist > 0.0 ? 1.0 : 0.0;
  }
  bool useB = d < m;
  vec4 t = useB ? texelFetch(uB, p, 0) : texelFetch(uA, p, 0);
  float kind = useB ? uKindB : uKindA;
  float ramp = floor(t.r * 255.0 + 0.5), s = t.g * 255.0 / 32.0;
  vec2 w = (q + 0.5 - floor(uView * 0.5)) / uScale + uCam;
  ivec2 dp = p + ivec2(floor(uCam));
  float b = bayer(dp);
  if (kind > 0.5) {
    float halo = 0.0, fl = 1.0;
    for (int i = 0; i < 16; i++) {
      if (uLights[i].w <= 0.0) continue;
      vec2 dv = (w - uLights[i].xy) * vec2(1.0, 0.92);
      dv.y *= dv.y < 0.0 ? 0.72 : 1.25; // heat rises: the halo leans upward
      float f = 1.0 - length(dv) / uLights[i].z;
      if (f > 0.0) halo += uLights[i].w * 1.25 * f * f * f * (0.86 + 0.14 * sin(uTime * (2.1 + float(i) * 0.37) + float(i) * 2.0));
    }
    fl = 0.86 + 0.1 * sin(uTime * 2.3 + w.x * 0.02) + 0.06 * sin(uTime * 5.1);
    bool water = ramp < 2.5 && t.a > 0.3, air = kind > 4.5 && t.a > 0.15 && t.a < 0.25;
    bool day = kind < 1.5 || (kind > 2.5 && kind < 3.5) || kind > 4.5;
    if (day && kind < 4.5) {
      float r = rays(w, uTime) * uSun * (1.0 - smoothstep(0.05, kind > 2.5 ? 1.5 : 0.8, w.y / uH + 0.12 * vn(vec2((w.x + w.y * 0.42) * 0.05, 2.0)))) * (0.35 + 0.65 * t.a);
      s += r * 1.5;
    }
    if (!water && !air) s -= (1.0 - uSun) * (kind > 4.5 ? 2.1 : 1.25) * (1.0 - min(1.0, t.b * 1.6 + (kind > 4.5 ? halo * 1.1 : 0.0))) * (day ? 1.0 : 0.0);
    if (day && !water && !air && t.b < 0.1 && halo < 0.12 + b * 0.3 && (ramp == 6.0 || ramp == 11.0) && smoothstep(0.55, 0.1, uSun) * 0.95 > b + 0.12) { ramp = b < 0.34 ? 9.0 : 1.0; s = max(s - 0.3, 1.1); } // moonlight takes the gold out of the sand
    float warm = t.b * fl + halo * (water ? t.a : kind > 4.5 && !air ? 0.62 : 0.18);
    if (warm > 0.02) {
      if (water) { // violet, then rose, then fire
        s += warm * 2.1;
        if (ramp == 2.0) { if (warm > 0.3 + b * 0.4) { ramp = 6.0; s = 1.9 + warm * 2.6; } }
        else { if (warm > 0.16 + b * 0.34) { ramp = 9.0; s = 1.6 + warm * 2.3; }
        if (warm > 0.48 + b * 0.36) { ramp = 7.0; s = 1.5 + warm * 2.4; } }
        if (warm > 0.8 + b * 0.35) { ramp = 3.0; s = 1.6 + warm * 2.8; }
      } else {
        s += warm * 2.3 * (1.0 - s / 8.5);
        if ((ramp == 4.0 || ramp == 5.0) && warm > 0.24 + b * 0.3) { ramp = 11.0; s -= 0.35; }
        if ((ramp == 4.0 || ramp == 5.0 || ramp == 11.0) && warm > 0.62 + b * 0.35) { ramp = 3.0; }
      }
    }
  }
  s = clamp(s, 0.0, 7.0);
  float base = floor(s);
  s = min(7.0, base + step(b, (s - base - 0.32) / 0.36));
  o = vec4(texelFetch(uPal, ivec2(int(s), int(ramp) - 1), 0).rgb, 1.0);
  if (uFade < 1.0 && d > uFade) o = vec4(texelFetch(uPal, ivec2(0, 0), 0).rgb, 1.0);
}`;

const SPHERE = `
uniform vec2 uView; uniform vec2 uCenter; uniform float uR; uniform float uMorph; uniform float uLat; uniform float uLon; uniform float uTime;
const float PI = 3.14159265;
vec3 noiseHash3(vec3 p) { return p; }
float h31(vec3 p) { uvec3 q = uvec3(ivec3(p)) * uvec3(1597334673u, 3812015801u, 2798796415u); uint n = (q.x ^ q.y ^ q.z) * 1597334673u; n ^= n >> 15; return float((n * 2246822519u) >> 8) / 16777215.0; }
float vn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
/** Globe that unrolls: morph 0 is a ball seen from space, morph 1 a flat map. Returns false in open space. */
bool toSphere(vec2 frag, out vec3 d, out float rho, out float rim) {
  vec2 p = (frag - uCenter) / uR; p.y = -p.y;
  rho = length(p);
  float k = max(1.0 - uMorph, 0.0001);
  rim = sin(min(PI * 0.5, PI * k)) / k; if (uMorph > 0.995) rim = PI;
  if (rho >= rim) return false;
  float c = uMorph > 0.995 ? rho : asin(min(1.0, rho * k)) / k;
  vec3 C = vec3(cos(uLat) * sin(uLon), sin(uLat), cos(uLat) * cos(uLon));
  vec3 E = vec3(cos(uLon), 0.0, -sin(uLon));
  vec3 N = vec3(-sin(uLat) * sin(uLon), cos(uLat), -sin(uLat) * cos(uLon));
  vec2 q = rho > 0.00001 ? p / rho : vec2(0.0);
  d = cos(c) * C + sin(c) * (q.x * E + q.y * N);
  return true;
}
vec2 toUv(vec3 d) { return vec2(atan(d.x, d.z) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(d.y, -1.0, 1.0)) / PI); }
`;

/** Pass 1: height above the sea for every pixel, with fine relief added as we come closer. */
export const GEO_FRAG = `${HEAD}${SPHERE}
uniform sampler2D uHeight;
out vec4 o;
float hAt(ivec2 p) { p.x = (p.x + 1024) & 1023; p.y = clamp(p.y, 0, 511); vec4 t = texelFetch(uHeight, p, 0); return (floor(t.r * 255.0 + 0.5) * 256.0 + floor(t.g * 255.0 + 0.5)) * 0.25 - 8192.0; }
void main() {
  vec3 d; float rho, rim;
  if (!toSphere(gl_FragCoord.xy, d, rho, rim)) { o = vec4(0.0); return; }
  // ragged coasts: bend the lookup a little so the coarse map never shows its grid
  vec3 dw = normalize(d + (vec3(vn3(d * 110.0), vn3(d * 110.0 + 31.0), vn3(d * 110.0 + 67.0)) - 0.5) * 0.011 + (vec3(vn3(d * 290.0), vn3(d * 290.0 + 31.0), vn3(d * 290.0 + 67.0)) - 0.5) * 0.004);
  vec2 uv = toUv(dw) * vec2(1024.0, 512.0) - 0.5;
  ivec2 i = ivec2(floor(uv)); vec2 f = fract(uv);
  float h = mix(mix(hAt(i), hAt(i + ivec2(1, 0)), f.x), mix(hAt(i + ivec2(0, 1)), hAt(i + ivec2(1, 1)), f.x), f.y);
  float rough = 60.0 + min(900.0, abs(h) * 0.42);
  float fr = 90.0, a = 1.0;
  for (int k = 0; k < 4; k++) { // stop where the relief would be finer than a pixel
    float vis = smoothstep(1.6, 4.0, uR / fr);
    if (vis <= 0.0) break;
    h += (vn3(d * fr + float(k) * 7.7) - 0.5) * rough * a * vis;
    fr *= 2.1; a *= 0.55;
  }
  float v = clamp((h + 8192.0) * 4.0, 1.0, 65534.0);
  o = vec4(floor(v / 256.0) / 255.0, mod(v, 256.0) / 255.0, 1.0, 1.0);
}`;

/** Pass 2: paint sea, land, ice, clouds, air and stars as ramp + shade. */
export const PLANET_FRAG = `${HEAD}${NOISE}${SPHERE}
uniform sampler2D uGeo; uniform sampler2D uClimate; uniform vec3 uSunDir; uniform vec4 uAir; uniform vec4 uSpots[56]; uniform float uClouds; uniform float uSky; uniform vec3 uSunView;
out vec4 o;
float H(ivec2 p) { vec4 t = texelFetch(uGeo, clamp(p, ivec2(0), ivec2(uView) - 1), 0); if (t.b < 0.5) return -9000.0; return (floor(t.r * 255.0 + 0.5) * 256.0 + floor(t.g * 255.0 + 0.5)) * 0.25 - 8192.0; }
float cloudAt(vec3 d, float wet, float fine) {
  float lat = d.y;
  float spin = uTime * 0.0035;
  vec3 q = vec3(d.x * cos(spin) - d.z * sin(spin), d.y, d.x * sin(spin) + d.z * cos(spin));
  vec3 o = q * 2.6 + uSky;
  vec3 w = vec3(vn3(o + 3.0), vn3(o + 11.0), vn3(o + 19.0)) - 0.5;
  vec3 p = q * vec3(3.0, 5.2, 3.0) + w * 2.3 + vec3(uSky, uSky * 0.7, uTime * 0.012);
  float n = vn3(p) * 0.5 + vn3(p * 2.1 + 5.0) * 0.27 + vn3(p * 4.3 + 9.0) * 0.15;
  if (fine > 0.0) n += (vn3(p * 9.0) - 0.5) * 0.14 * fine + (vn3(p * 21.0) - 0.5) * 0.09 * fine;
  float belt = 0.07 * cos(lat * 9.0) - 0.05 * smoothstep(0.35, 0.5, abs(lat)) * smoothstep(0.7, 0.55, abs(lat));
  return n + belt + (wet - 0.5) * 0.16;
}
vec4 life(vec4 t) { return vec4(t.rgb, floor(floor(t.a * 255.0 + 0.5) / 8.0) / 31.0); }
float hueRamp(int h) { return h == 1 ? 8.0 : h == 2 ? 6.0 : h == 3 ? 7.0 : h == 4 ? 11.0 : h == 5 ? 2.0 : h == 6 ? 9.0 : 12.0; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec2 fp = vec2(p);
  vec3 d; float rho, rim;
  float b = bayer(p);
  bool hit = toSphere(gl_FragCoord.xy, d, rho, rim);
  vec2 lightDir = uSunView.xy;
  float haze = uAir.x, oxy = uAir.y, iron = uAir.z;
  float edgePx = (rho - rim) * uR;
  float airRamp = b < smoothstep(0.02, 0.3, oxy) ? 10.0 : 11.0;
  if (!hit) {
    vec2 q = (gl_FragCoord.xy - uCenter); q.y = -q.y;
    float side = dot(normalize(q), lightDir) + 0.25 * uSunView.z;
    // the glow of the air, in clear steps
    float g = edgePx / (4.0 + 9.0 * smoothstep(-0.7, 0.9, side));
    if (g < 1.0 && uMorph < 0.6) {
      float lit = smoothstep(-0.75, 0.75, side);
      float s = (1.0 - g) * (0.2 + 5.4 * lit);
      if (s > 0.55) { o = px(airRamp, s, 0.0, 0.0); return; }
    }
    // space: soft violet dust and two sizes of star
    float dust = fbm(fp * 0.011 + 3.0) * 0.65 + 0.35 * fbm(vec2(fp.x * 0.008 + fp.y * 0.014, 5.0));
    float s = clamp((dust - 0.44) * 6.5, 0.0, 1.9);
    o = px(dust > 0.56 && b < (dust - 0.56) * 7.0 ? 9.0 : 1.0, s * 0.9, 0.0, 0.0);
    vec2 c = floor(fp / 17.0); vec2 sp = floor(vec2(h21(c + 3.0), h21(c + 71.0)) * 15.0) + 1.0;
    vec2 l = fp - c * 17.0 - sp; float hh = h21(c + 131.0);
    if (hh > 0.52) {
      float tw = sin(uTime * (0.7 + hh * 2.0) + hh * 40.0);
      float R = hh > 0.93 ? 1.0 : 0.0;
      float man = abs(l.x) + abs(l.y);
      if (man < 0.5) o = px(hh > 0.8 ? 10.0 : hh > 0.66 ? 11.0 : 9.0, 4.2 + R * 2.8 + tw * 0.9, 0.0, 0.0);
      else if (R > 0.5 && man < 1.5 && tw > -0.3) o = px(10.0, 3.0, 0.0, 0.0);
    }
    return;
  }
  vec2 uv = toUv(d);
  int hue = 1; vec4 cl; { vec2 q = uv * vec2(256.0, 128.0) - 0.5; ivec2 i = ivec2(floor(q)); vec2 f = fract(q); 
    #define CC(a, c) texelFetch(uClimate, ivec2((i.x + (a) + 256) & 255, clamp(i.y + (c), 0, 127)), 0)
    #define C(a, c) life(CC(a, c))
    vec2 wob = (vec2(vn3(d * 31.0), vn3(d * 31.0 + 9.0)) - 0.5) * 1.1 + (b - 0.5) * 0.35; // the borders between colours wander
    hue = int(CC(f.x + wob.x > 0.5 ? 1 : 0, f.y + wob.y > 0.5 ? 1 : 0).a * 255.0 + 0.5) & 7;
    cl = mix(mix(C(0, 0), C(1, 0), f.x), mix(C(0, 1), C(1, 1), f.x), f.y); }
  float temp = cl.r * 120.0 - 60.0, wet = cl.g, ice = cl.b;
  float h = H(p), hl = H(p + ivec2(-1, 0)), hr = H(p + ivec2(1, 0)), hu = H(p + ivec2(0, -1)), hd = H(p + ivec2(0, 1));
  float km = 6371.0 / uR; // one pixel, in kilometres
  float relief = clamp(((hr - hl) * 0.62 + (hd - hu) * 0.78) / (km * 15.0 + 62.0), -1.5, 1.5);
  float near2 = smoothstep(260.0, 700.0, uR);
  float grain = mix(vn3(d * uR * 0.32), vn3(d * uR * 0.085) * 0.62 + vn3(d * uR * 0.21) * 0.38, near2) - 0.5;
  float ramp, s; bool sea = h < 0.0;
  if (sea) {
    float deep = clamp(-h / 5200.0, 0.0, 1.0);
    s = 4.55 - 3.0 * pow(deep, 0.42) - relief * 0.22 + (vn3(d * 14.0 + uTime * 0.01) - 0.5) * 0.35;
    float green = clamp(iron * (1.0 - oxy * 1.6), 0.0, 1.0);
    ramp = 0.34 + b * 0.2 + (vn3(d * 7.0) - 0.5) * 0.3 < green - deep * 0.62 ? 2.0 : 1.0;
    if (ramp == 1.0) s += 0.75;
    // water thick with life turns milky green in swirls that follow the currents
    vec3 wv0 = vec3(vn3(d * 9.0 + uTime * 0.012), vn3(d * 9.0 + 31.0), vn3(d * 9.0 + 57.0)) - 0.5;
    float swirl = vn3(d * 24.0 + wv0 * 4.2) * 0.6 + vn3(d * 61.0 + wv0 * 7.0) * 0.4;
    float milk = cl.a * 1.15 - 0.62 * swirl - mix(0.5, 0.06, green); // old seas are rich everywhere, young blue ones only where currents bring food up
    if (milk > 0.0) { if (b < 0.25 + milk * 2.4) ramp = hue == 0 || hue == 7 ? 8.0 : hueRamp(hue); s += 0.35 + milk * 1.5; if (milk > 0.3 && swirl < 0.3) s += 0.9; }
    bool shore = hl >= 0.0 || hr >= 0.0 || hu >= 0.0 || hd >= 0.0;
    if (h > -160.0 && !shore) s = max(s, 4.6);
    if (shore) { float foam = sin(uTime * 1.1 + (d.x + d.y * 1.7 + d.z) * 140.0); s = foam > 0.1 ? 6.2 : 5.1; }
    // short wave strokes when we are close
    if (uR > 330.0) { float wv = vn(vec2(fp.x * 0.11 + uCenter.x + uLon * uR * 0.11, (fp.y - uLat * uR) * 0.62 + sin(uTime * 0.6) * 0.8)); if (wv > 0.83) s += 0.8; }
    float cold = ice + grain * 0.22 + (vn3(d * 46.0) - 0.5) * 0.3;
    if (cold > 0.42) { // plates of sea ice, parted by dark leads and pushed-up ridges
      vec3 w = d + (vn3(d * 22.0) - 0.5) * 0.035;
      float lead = abs(vn3(w * 13.0) - 0.5);
      ramp = 10.0; s = 5.0 + (vn3(d * 9.0) - 0.5) * 1.6 + (floor(vn3(w * 17.0) * 3.0) - 1.0) * 0.35;
      float thin = 1.6 / uR + 0.004;
      if (lead < thin * 1.6) s = 2.6; else if (lead < thin * 3.4) s += 0.7;
      if (uR > 240.0) {
        float lead2 = abs(vn3(w * 47.0 + 5.0) - 0.5);
        if (lead2 < 11.0 / uR) s = min(s, 3.4); else if (lead2 < 22.0 / uR) s += 0.5;
      }
      if (cold < 0.455) s = 3.2;
    }
  } else {
    float alt = clamp(h / 5200.0, 0.0, 1.0);
    float dry = 1.0 - wet + grain * 0.3;
    // bare young land: rust and ash, violet-black where the rain keeps it wet
    ramp = dry > 0.74 + b * 0.14 ? 6.0 : dry > 0.42 + b * 0.16 ? 11.0 : 4.0;
    s = (ramp == 4.0 ? 3.3 : ramp == 6.0 ? 3.35 : 2.85) + alt * 1.5 + grain * 0.85;
    if (alt > 0.34 + b * 0.12) { ramp = b < 0.5 + alt * 0.5 ? 5.0 : 4.0; s = 3.2 + alt * 1.9 + grain * 0.6; }
    if (uAir.w > 0.004) { // what really grows here: films first, then steppe, then closed forest
      float veg = smoothstep(0.12, 0.85, cl.a) * smoothstep(-6.0, 4.0, temp) * (1.0 - alt * 0.9) + grain * 0.42;
      if (veg > 0.16 + b * 0.22) { float wood = smoothstep(0.42, 0.72, veg + (wet - 0.4) * 0.4); ramp = (hue == 0 || hue == 7) && wood < 0.25 + b * 0.3 && dry > 0.5 ? 6.0 : hue == 7 && vn3(d * uR * 0.16) > 0.56 ? 6.0 : hueRamp(hue); s = (ramp == 6.0 ? 4.3 : 4.5 - wood * 1.7) + grain * 1.7 + alt; }
    }
    s -= relief * 2.35;
    if (near2 > 0.0) { // dry river beds and long cracks run between the higher ground
      float vein = abs(vn3(d * 74.0 + (vn3(d * 150.0) - 0.5) * 1.1) - 0.5);
      float vein2 = abs(vn3(d * 190.0 + 7.0) - 0.5);
      if (vein < 0.018 * near2) s -= 1.6; else if (vein < 0.034 * near2) s += 0.7;
      if (vein2 < 0.02 * near2 && alt < 0.3) s -= 0.8;
    }
    if (hd < 0.0 || hr < 0.0) s = min(s, 1.7); // the shaded side of the coast
    else if (hu < 0.0 || hl < 0.0) s += 0.9;
    float snow = ice * 0.9 + grain * 0.24 + smoothstep(0.55, 0.95, alt) * smoothstep(14.0, -6.0, temp) * 0.6;
    if (snow > 0.46) { ramp = 10.0; s = 5.35 - relief * 3.0 + (vn3(d * min(uR * 0.09, 260.0)) - 0.5) * 1.6; }
  }
  float warm = 0.0, storm = 0.0, alive = sea ? cl.a : 0.0;
  // volcanoes and vents
  for (int i = 0; i < 56; i++) {
    vec4 v = uSpots[i];
    if (v.w == 0.0) continue;
    vec3 off = d - v.xyz; float dist = length(off) * uR; // in pixels
    if (v.w > 0.0) {
      float size = max(1.1, uR * 0.0042) * (0.8 + v.w * 0.5);
      float pulse = 0.75 + 0.25 * sin(uTime * 1.7 + float(i) * 2.4);
      if (dist < size && h > -40.0) { ramp = 3.0; s = 6.6 - dist / size * 2.4 + pulse * 0.5; warm = 1.0; }
      else if (dist < size * 4.2 && !sea) {
        float a = atan(off.y, dot(off, vec3(d.z, 0.0, -d.x)));
        float flow = vn(vec2(a * 2.6 + float(i), 1.0)) ;
        if (flow > 0.55 && dist < size * (1.4 + flow * 3.0) && h > 0.0) { ramp = 3.0; s = 5.0 - dist / size * 0.7 + pulse * 0.6; warm = 0.8; }
        else { float g2 = 1.0 - dist / (size * 4.2); if (g2 > 0.35 + b * 0.6) { ramp = 3.0; s = 1.6 + g2 * 1.6; warm = 0.5; } }
      }
    } else if (sea && uR > 190.0) { // a vent field: a breathing ring of warm light
      float t = fract(uTime * 0.32 + float(i) * 0.37);
      float r0 = 2.0 + t * 7.0;
      if (dist < 1.6) { ramp = 3.0; s = 6.8; warm = 1.0; }
      else if (abs(dist - r0) < 0.62 && b > t * 1.05 - 0.05) { ramp = 7.0; s = 6.3 - t * 2.0; warm = 1.0; }
    }
  }
  // clouds, with their shadows falling away from the light
  float near = smoothstep(170.0, 800.0, uR);
  float fine = smoothstep(150.0, 420.0, uR);
  float need = 0.578 + near * 0.15 - haze * 0.02;
  if (uClouds > 0.0) {
    vec3 E = normalize(vec3(d.z, 0.0, -d.x) + 1e-5); vec3 Nn = cross(d, E);
    vec3 sd = normalize(d + E * 0.013 * -1.0 + Nn * 0.02);
    float cs = cloudAt(sd, wet, 0.0);
    if (cs > need + 0.012) s -= 1.15 * (1.0 - warm);
    float c = cloudAt(d, wet, fine);
    if (c > need) {
      float k = (c - need) / 0.17;
      float side = (c - cloudAt(normalize(d - E * 0.02 + Nn * 0.02), wet, fine)) * 9.0;
      float cr = b < smoothstep(0.02, 0.3, oxy) ? 10.0 : 11.0;
      ramp = cr; s = clamp(floor(4.5 + k * 1.9 + side + (b - 0.5) * 0.45), 3.0, 7.0); if (k < 0.1) s = 4.0;
      warm *= 0.25; storm = k; alive = 0.0;
    }
  }
  // daylight: the terminator, and a warm band where the sun is low
  float day = dot(d, uSunDir);
  float light = smoothstep(-0.16, 0.4, day);
  float dusk = smoothstep(-0.2, 0.0, day) * (1.0 - smoothstep(0.02, 0.3, day));
  float flatten = uMorph * 0.5;
  float drop = (1.0 - light) * mix(3.3, 2.5, uMorph);
  s = s - drop * (1.0 - warm * 0.9);
  if (dusk > 0.25 + b * 0.75 && ramp != 3.0) { ramp = 11.0; s = min(s + 0.35, 5.0); }
  if (light < 0.35 + b * 0.25 && warm < 0.2) { if (ramp != 10.0) ramp = 1.0; s = max(s, 0.55) + uMorph * 0.9; }
  if (light < 0.4) {
    // crowded water glimmers in the dark wherever a wave stirs it
    if (alive > 0.35 && ice < 0.3) {
      float stir = vn3(d * 52.0 + vec3(uTime * 0.05, 0.0, uTime * 0.03)) * 0.55 + vn3(d * 17.0 - uTime * 0.02) * 0.45;
      float gl = (alive - 0.35) * 0.9 + stir - 0.86;
      if (gl > 0.0) { ramp = b < gl * 7.0 ? 8.0 : ramp; s = max(s, 1.5 + gl * 11.0); }
      if (gl > 0.06 && h21(fp + floor(uTime * 1.5 + h21(fp) * 9.0)) > 0.985) { ramp = 8.0; s = 6.4; }
    }
    // where somebody keeps a fire going
    if (hue == 7 && storm == 0.0 && cl.a > 0.05) { float one = h21(floor(d.xy * uR * 0.45) + floor(d.z * uR * 0.45) * 7.0); if (one > 0.86) { ramp = 3.0; s = sea ? 4.2 : 5.6 + sin(uTime * 2.0 + one * 90.0) * 0.5; } else if (one > 0.7) { ramp = 3.0; s = 2.4; } }
    // thunder inside the thick clouds
    if (storm > 0.12) {
      vec3 cell = floor(d * 9.0); float id = h21(cell.xy * 3.1 + cell.z * 17.0);
      float beat = uTime * 0.55 + id * 31.0, when = fract(beat);
      if (h21(vec2(id * 91.0, floor(beat))) > 0.72 && when < 0.16 && fract(when * 19.0) < 0.62) {
        vec3 c0 = (cell + 0.38 + 0.24 * vec3(h21(vec2(id, floor(beat) + 1.0)), h21(vec2(id, floor(beat) + 2.0)), h21(vec2(id, floor(beat) + 3.0)))) / 9.0;
        float reach = 1.0 - length(d - c0) / 0.04 + (vn3(d * 40.0) - 0.5) * 0.5;
        float fork = uR > 260.0 ? abs(vn3(d * 48.0 + id * 9.0) - 0.5) * uR : 99.0; // from close by, the bolt itself
        if (reach > 0.1 && fork < 2.2) { ramp = 10.0; s = 7.0; }
        else if (reach > 0.05 + b * 0.45) { ramp = reach > 0.6 && uR < 260.0 ? 10.0 : 9.0; s = (uR > 260.0 ? 1.8 : 3.2) + reach * 4.0; }
      }
    }
  }
  // sun glitter on open water
  if (sea && ice < 0.3 && uMorph < 0.9 && uSunView.z > -0.1) {
    vec2 q = (gl_FragCoord.xy - uCenter) / uR; q.y = -q.y;
    float g = 1.0 - length((q - normalize(uSunView + vec3(0.0, 0.0, 1.0)).xy) * vec2(1.0, 1.25)) / 0.3;
    if (g > 0.0 && vn(vec2(fp.x * 0.35, fp.y * 1.1 + uTime * 0.7)) < g * 0.62 && s > 1.5 && ramp < 2.5) { ramp = 11.0; s = 5.2 + g * 2.0; }
  }
  // air over the limb: thicker toward the edge of the ball
  float limb = smoothstep(rim * 0.8, rim, rho) * (1.0 - smoothstep(0.35, 0.8, uMorph));
  if (limb > 0.0) {
    vec2 q = normalize((gl_FragCoord.xy - uCenter) * vec2(1.0, -1.0));
    float lit = smoothstep(-0.6, 0.8, dot(q, lightDir) + 0.25 * uSunView.z);
    s -= limb * (1.0 - lit) * 1.6;
    if (limb * (0.25 + 0.95 * lit) > 0.32 + b * 0.62) { ramp = airRamp; s = 1.2 + lit * 4.6 * limb; }
  }
  o = px(ramp, s, 0.0, 0.0);
}`;
