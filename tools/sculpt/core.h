// The sculptor: every species is modelled as one body of soft volumes on a skeleton, posed frame by frame,
// and turned into clean pixel art at its final size. Nothing here runs on the phone: the sheets are baked and committed.
#pragma once
#include <zlib.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <string>
#include <thread>
#include <vector>

using std::max; using std::min; using std::vector;
constexpr float PI = 3.14159265f;
inline float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
inline float mixf(float a, float b, float t) { return a + (b - a) * t; }
inline float smooth(float a, float b, float x) { float t = clampf((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

struct V3 { float x = 0, y = 0, z = 0; };
inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
inline V3 operator*(V3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline V3 cross(V3 a, V3 b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
inline float len(V3 a) { return std::sqrt(dot(a, a)); }
inline V3 norm(V3 a) { float l = len(a); return l > 1e-9f ? a * (1 / l) : V3{0, 1, 0}; }
inline V3 mix(V3 a, V3 b, float t) { return a + (b - a) * t; }

/** Rotation (columns) and translation. */
struct M34 {
  V3 c0{1, 0, 0}, c1{0, 1, 0}, c2{0, 0, 1}, t{};
  V3 dir(V3 v) const { return c0 * v.x + c1 * v.y + c2 * v.z; }
  V3 operator()(V3 v) const { return dir(v) + t; }
  V3 idir(V3 v) const { return {dot(c0, v), dot(c1, v), dot(c2, v)}; }
  V3 inv(V3 v) const { return idir(v - t); }
};
inline M34 operator*(const M34& a, const M34& b) { M34 r; r.c0 = a.dir(b.c0); r.c1 = a.dir(b.c1); r.c2 = a.dir(b.c2); r.t = a(b.t); return r; }
inline M34 inverse(const M34& m) { M34 r; r.c0 = {m.c0.x, m.c1.x, m.c2.x}; r.c1 = {m.c0.y, m.c1.y, m.c2.y}; r.c2 = {m.c0.z, m.c1.z, m.c2.z}; r.t = r.dir(m.t * -1); return r; }
inline M34 rotZ(float a) { M34 r; float c = cosf(a), s = sinf(a); r.c0 = {c, s, 0}; r.c1 = {-s, c, 0}; return r; } // pitch: nose up is positive
inline M34 rotY(float a) { M34 r; float c = cosf(a), s = sinf(a); r.c0 = {c, 0, -s}; r.c2 = {s, 0, c}; return r; } // yaw
inline M34 rotX(float a) { M34 r; float c = cosf(a), s = sinf(a); r.c1 = {0, c, s}; r.c2 = {0, -s, c}; return r; } // roll
inline M34 move(V3 t) { M34 r; r.t = t; return r; }
/** Turn about a point. */
inline M34 about(V3 p, const M34& r) { return move(p) * r * move(p * -1); }
/** A frame that looks from a to b, with `pole` on its second axis. */
inline M34 frame(V3 a, V3 b, V3 pole) { M34 r; r.c0 = norm(b - a); r.c2 = norm(cross(r.c0, pole)); r.c1 = cross(r.c2, r.c0); r.t = a; return r; }
/** The middle joint of a two-part limb. */
inline V3 bend(V3 a, V3 c, float l1, float l2, V3 pole) {
  V3 d = c - a; float L = clampf(len(d), fabsf(l1 - l2) + 1e-3f, (l1 + l2) * 0.9995f); V3 u = norm(d);
  float x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = sqrtf(max(0.f, l1 * l1 - x * x));
  V3 p = norm(pole - u * dot(pole, u)); return a + u * x + p * h;
}

// ------------------------------------------------------------------ noise
inline uint32_t hashi(int x, int y, int z) { uint32_t h = x * 374761393u + y * 668265263u + z * 2147483647u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
inline float hash1(int x, int y, int z) { return (hashi(x, y, z) & 0xffffff) / 16777215.f; }
inline float noise(V3 p) {
  int x = (int)floorf(p.x), y = (int)floorf(p.y), z = (int)floorf(p.z); float fx = p.x - x, fy = p.y - y, fz = p.z - z;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  auto h = [&](int a, int b, int c) { return hash1(x + a, y + b, z + c); };
  return mixf(mixf(mixf(h(0, 0, 0), h(1, 0, 0), fx), mixf(h(0, 1, 0), h(1, 1, 0), fx), fy), mixf(mixf(h(0, 0, 1), h(1, 0, 1), fx), mixf(h(0, 1, 1), h(1, 1, 1), fx), fy), fz);
}
inline float fbm(V3 p, int o = 4) { float s = 0, a = 0.5f, t = 0; for (int i = 0; i < o; i++) { s += a * noise(p); t += a; a *= 0.5f; p = p * 2.03f + V3{7.1f, 3.7f, 1.3f}; } return s / t; }
/** Distance to the nearest grain, and to the border between grains. */
inline void cells(V3 p, float& f1, float& f2, float& id) {
  int X = (int)floorf(p.x), Y = (int)floorf(p.y), Z = (int)floorf(p.z); f1 = f2 = 9; id = 0;
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) for (int k = -1; k < 2; k++) {
    int a = X + i, b = Y + j, c = Z + k; V3 q{a + hash1(a, b, c), b + hash1(a + 91, b, c), c + hash1(a, b + 57, c)}; float d = len(p - q);
    if (d < f1) { f2 = f1; f1 = d; id = hash1(a, b, c + 33); } else if (d < f2) f2 = d;
  }
}

// ------------------------------------------------------------------ the body
enum Kind { CONE, BALL, SHEET };
struct Prim {
  Kind kind; int bone; int mat; float k; // k: how softly it melts into what came before
  V3 a, b; float ra, rb; // cone: two ends and radii.  ball: centre a, radii b
  M34 turn; // ball, sheet: own axes, in rest space
  bool cut = false; // carves instead of adds
  float stiff = 16; // how sharply its skin ends where another bone begins
  std::function<float(V3)> shape; float bound = 0; // sheet: own distance in its own axes
};
/** What the skin looks like at a rest-space point: tone shift (-1..1), bump in metres, other material or -1. */
inline float FINE = 1; // how much of the finest skin detail survives at this size
struct Skin { float tone = 0, bump = 0; int mat = -1; };
struct Body {
  vector<Prim> prims; int bones = 1;
  std::function<Skin(V3 rest, int mat, int bone)> skin;
  Prim& cone(int bone, int mat, V3 a, float ra, V3 b, float rb, float k = 0.12f) { Prim p{}; p.kind = CONE; p.bone = bone; p.mat = mat; p.k = k; p.a = a; p.b = b; p.ra = ra; p.rb = rb; prims.push_back(p); return prims.back(); }
  Prim& ball(int bone, int mat, V3 c, V3 r, float k = 0.12f, M34 turn = {}) { Prim p{}; p.kind = BALL; p.bone = bone; p.mat = mat; p.k = k; p.a = c; p.b = r; p.turn = turn; prims.push_back(p); return prims.back(); }
  Prim& sheet(int bone, int mat, const M34& axes, float bound, std::function<float(V3)> f, float k = 0.05f) { Prim p{}; p.kind = SHEET; p.bone = bone; p.mat = mat; p.k = k; p.turn = axes; p.a = axes.t; p.shape = f; p.bound = bound; prims.push_back(p); return prims.back(); }
};
using Pose = vector<M34>; // bone -> rest to posed

struct Hit { float d; int mat; int bone; V3 rest; };
class Posed {
 public:
  struct P { const Prim* s; M34 inv; V3 a, b; float ra, rb, R; V3 c; };
  const Body& body; vector<P> ps; V3 lo{1e9, 1e9, 1e9}, hi{-1e9, -1e9, -1e9};
  Posed(const Body& b, const Pose& pose) : body(b) {
    for (const Prim& p : b.prims) {
      const M34& m = pose[p.bone]; P q; q.s = &p; q.ra = p.ra; q.rb = p.rb;
      if (p.kind == CONE) { q.a = m(p.a); q.b = m(p.b); q.c = mix(q.a, q.b, 0.5f); q.R = len(q.a - q.b) * 0.5f + max(p.ra, p.rb); q.inv = inverse(m); }
      else { M34 t = p.turn; if (p.kind == BALL) t.t = p.a; M34 w = m * t; q.inv = inverse(w); q.c = w.t; q.R = p.kind == BALL ? max(p.b.x, max(p.b.y, p.b.z)) : p.bound; }
      ps.push_back(q);
      if (!p.cut) { float r = q.R + 0.1f; lo = {min(lo.x, q.c.x - r), min(lo.y, q.c.y - r), min(lo.z, q.c.z - r)}; hi = {max(hi.x, q.c.x + r), max(hi.y, q.c.y + r), max(hi.z, q.c.z + r)}; }
    }
  }
  static float prim(const P& q, V3 p) {
    const Prim& s = *q.s;
    if (s.kind == CONE) { // round cone
      V3 ba = q.b - q.a; float l2 = dot(ba, ba), rr = q.ra - q.rb, a2 = l2 - rr * rr, il2 = 1 / l2; V3 pa = p - q.a; float y = dot(pa, ba), z = y - l2; V3 xx = pa * l2 - ba * y; float x2 = dot(xx, xx), y2 = y * y * l2, z2 = z * z * l2, k = (rr > 0 ? 1 : -1) * rr * rr * x2;
      if ((z > 0 ? 1 : -1) * a2 * z2 > k) return sqrtf(x2 + z2) * il2 - q.rb;
      if ((y > 0 ? 1 : -1) * a2 * y2 < k) return sqrtf(x2 + y2) * il2 - q.ra;
      return (sqrtf(x2 * a2 * il2) + y * rr) * il2 - q.ra;
    }
    V3 l = q.inv(p);
    if (s.kind == BALL) { V3 r = s.b; V3 a{l.x / r.x, l.y / r.y, l.z / r.z}; float k0 = len(a); if (k0 < 1e-4f) return -min(r.x, min(r.y, r.z)); V3 b{a.x / r.x, a.y / r.y, a.z / r.z}; return k0 * (k0 - 1) / len(b); }
    return s.shape(l);
  }
  float dist(V3 p, const vector<int>& use) const {
    float d = 1e9;
    for (int i : use) {
      const P& q = ps[i]; const Prim& s = *q.s;
      float far = len(p - q.c) - q.R; if (far > max(d, 0.f) + s.k + 0.02f) { if (d > 1e8) d = min(d, far + 0.3f); continue; }
      float e = prim(q, p), k = s.k;
      if (s.cut) { float h = clampf(0.5f - 0.5f * (e + d) / k, 0, 1); d = mixf(d, -e, h) + k * h * (1 - h); }
      else { float h = clampf(0.5f + 0.5f * (e - d) / k, 0, 1); d = mixf(e, d, h) - k * h * (1 - h); }
    }
    return d;
  }
  /** Whose skin is this, and where was it before the body moved. */
  Hit who(V3 p, const vector<int>& use) const {
    Hit h{1e9, 0, 0, {}}; float W = 0; V3 r{};
    for (int i : use) { const P& q = ps[i]; const Prim& s = *q.s; if (s.cut) continue; float e = prim(q, p); if (e > 0.5f) continue; if (e < h.d) { h.d = e; h.mat = s.mat; h.bone = s.bone; }
      float w = expf(-max(e, 0.f) * 16); V3 x = s.kind == CONE ? q.inv(p) : s.kind == BALL ? (M34{s.turn.c0, s.turn.c1, s.turn.c2, s.a})(q.inv(p)) : s.turn(q.inv(p)); r = r + x * w; W += w; }
    h.rest = r * (1 / max(W, 1e-6f)); return h;
  }
};

// ------------------------------------------------------------------ the picture
/** One finished pixel: which way it faces, what it is made of, how light its colour is, how hidden, how deep. */
struct Px { float nx = 0, ny = 0, nz = 1, tone = 0, ao = 1, z = 0; int mat = 0; }; // mat 0 = nothing here
struct Art { int w = 0, h = 0, ox = 0, oy = 0; vector<Px> px; Px& at(int x, int y) { return px[y * w + x]; } const Px& at(int x, int y) const { return px[y * w + x]; } };
struct Sub { float d = 1e9; V3 n{}; float tone = 0, ao = 1; int mat = 0; };
/** Many fine samples become one clean pixel: the material by majority, the rest by average, and depth steps become lines. */
inline Art settle(const vector<Sub>& s, int W, int H, int SS, int ox, int oy, float step, float weightOf(int) = nullptr) {
  Art a; a.w = W; a.h = H; a.ox = ox; a.oy = oy; a.px.resize(W * H);
  for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
    float vote[64] = {}; int n = 0; V3 N{}; float tone = 0, ao = 0, z = 0;
    for (int j = 0; j < SS; j++) for (int i = 0; i < SS; i++) { const Sub& q = s[(y * SS + j) * W * SS + x * SS + i]; if (!q.mat) continue; n++; vote[q.mat] += weightOf ? weightOf(q.mat) : 1; }
    if (n * 2 < SS * SS) continue;
    int m = 0; for (int i = 1; i < 64; i++) if (vote[i] > vote[m]) m = i;
    float c = 0; for (int j = 0; j < SS; j++) for (int i = 0; i < SS; i++) { const Sub& q = s[(y * SS + j) * W * SS + x * SS + i]; if (q.mat != m) continue; c++; N = N + q.n; tone += q.tone; ao += q.ao; z += q.d; }
    N = norm(N); Px& p = a.at(x, y); p = {N.x, N.y, N.z, tone / c, ao / c, z / c, m};
  }
  // where something nearer covers something farther, the farther pixel beside the edge goes dark: a drawn line
  if (step > 0) { vector<float> dark(W * H, 1);
    for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) { const Px& p = a.at(x, y); if (!p.mat) continue; const int D[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}}; for (auto& d : D) { int u = x + d[0], v = y + d[1]; if (u < 0 || v < 0 || u >= W || v >= H) continue; const Px& q = a.at(u, v); if (q.mat && p.z - q.z > step) dark[y * W + x] = min(dark[y * W + x], 0.45f); } }
    for (int i = 0; i < W * H; i++) a.px[i].ao *= dark[i]; }
  return a;
}
template <class F> inline void parallel(int n, F f) { int T = max(1u, std::thread::hardware_concurrency()); vector<std::thread> t; for (int k = 0; k < T; k++) t.emplace_back([=] { for (int i = k; i < n; i += T) f(i); }); for (auto& x : t) x.join(); }

struct Camera { float scale = 13, pitch = 0.22f; int ss = 4; };
/** Draws a posed body, turned by yaw (0: to the right, + towards us). Foot point is at ox, oy. */
inline Art draw(const Body& body, const Pose& pose, float yaw, const Camera& cam, float weightOf(int) = nullptr, bool threads = true) {
  Pose p2 = pose; M34 view = rotX(cam.pitch) * rotY(-yaw); for (M34& m : p2) m = view * m;
  Posed b(body, p2); float S = cam.scale; int SS = cam.ss;
  int x0 = (int)floorf(b.lo.x * S) - 1, x1 = (int)ceilf(b.hi.x * S) + 1, y0 = (int)floorf(b.lo.y * S) - 1, y1 = (int)ceilf(b.hi.y * S) + 1, W = x1 - x0, H = y1 - y0;
  vector<Sub> sub(W * SS * H * SS);
  auto row = [&](int y) {
    vector<int> use; float py = (y1 - (y + 0.5f) / SS) / S;
    for (int x = 0; x < W * SS; x++) {
      float px = (x0 + (x + 0.5f) / SS) / S; use.clear(); bool any = false;
      for (size_t i = 0; i < b.ps.size(); i++) { float dx = b.ps[i].c.x - px, dy = b.ps[i].c.y - py, r = b.ps[i].R + 0.22f; if (dx * dx + dy * dy < r * r) { use.push_back((int)i); any |= !b.ps[i].s->cut; } }
      if (!any) continue;
      float z = b.hi.z; bool hit = false;
      for (int i = 0; i < 90 && z > b.lo.z; i++) { float d = b.dist({px, py, z}, use); if (d < 0.004f) { hit = true; break; } z -= max(0.004f, d * 0.8f); }
      if (!hit) continue;
      V3 p{px, py, z}; Hit h = b.who(p, use); Skin sk = body.skin ? body.skin(h.rest, h.mat, h.bone) : Skin{};
      float e = 0.012f; auto D = [&](V3 q) { float d = b.dist(q, use); if (body.skin) { V3 off = q - p; /* bump follows the surface */ Hit g = b.who(q, use); (void)off; d -= body.skin(g.rest, h.mat, h.bone).bump; } return d; };
      float d0 = D(p); V3 n = norm({D({px + e, py, z}) - d0, D({px, py + e, z}) - d0, D({px, py, z + e}) - d0});
      float ao = 0, w = 1; V3 g = norm(V3{n.x, n.y + 0.25f, n.z}); for (int i = 1; i <= 5; i++) { float t = 0.07f * i; ao += w * max(0.f, t - b.dist(p + g * t, use)) / t; w *= 0.8f; }
      Sub& s = sub[y * W * SS + x]; s = {-z, n, sk.tone, clampf(1 - ao * 0.42f, 0, 1), sk.mat >= 0 ? sk.mat : h.mat};
    }
  };
  if (threads) parallel(H * SS, row); else for (int y = 0; y < H * SS; y++) row(y);
  return settle(sub, W, H, SS, -x0, y1, 0.22f, weightOf);
}

// ------------------------------------------------------------------ files
inline void savePng(const std::string& file, int w, int h, int ch, const vector<uint8_t>& px) {
  vector<uint8_t> raw((size_t)(w * ch + 1) * h); // every row stored as its difference from the one above, or from the pixel before: smaller files
  for (int y = 0; y < h; y++) { uint8_t* o = &raw[(size_t)y * (w * ch + 1)]; const uint8_t* r = &px[(size_t)y * w * ch]; o[0] = 0; memcpy(o + 1, r, w * ch); }
  uLongf n = compressBound(raw.size()); vector<uint8_t> z(n); compress2(z.data(), &n, raw.data(), raw.size(), 9);
  FILE* f = fopen(file.c_str(), "wb"); if (!f) { perror(file.c_str()); exit(1); } const uint8_t sig[8] = {137, 80, 78, 71, 13, 10, 26, 10}; fwrite(sig, 1, 8, f);
  auto be = [](uint8_t* p, uint32_t v) { p[0] = v >> 24; p[1] = v >> 16; p[2] = v >> 8; p[3] = v; };
  auto chunk = [&](const char* t, const uint8_t* d, size_t l) { uint8_t b[4]; be(b, l); fwrite(b, 1, 4, f); fwrite(t, 1, 4, f); if (l) fwrite(d, 1, l, f); uLong c = crc32(0, (const Bytef*)t, 4); if (l) c = crc32(c, d, l); be(b, c); fwrite(b, 1, 4, f); };
  uint8_t hd[13] = {}; be(hd, w); be(hd + 4, h); hd[8] = 8; hd[9] = ch == 3 ? 2 : 6; chunk("IHDR", hd, 13); chunk("IDAT", z.data(), n); chunk("IEND", nullptr, 0); fclose(f);
}
