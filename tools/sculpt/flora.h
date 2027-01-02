// Plants, rocks and logs, built from stems and single leaves and drawn with the same pixels as the animals.
#pragma once
#include "core.h"
#include "mats.h"
struct Rng { uint32_t s; explicit Rng(uint32_t seed) : s(seed * 2654435761u + 77) {} float operator()() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (s & 0xffffff) / 16777216.f; } float in(float a, float b) { return a + (b - a) * (*this)(); } };
inline V3 turnAbout(V3 v, V3 ax, float a) { float c = cosf(a), s = sinf(a); return v * c + cross(ax, v) * s + ax * (dot(ax, v) * (1 - c)); }

/** A canvas of fine samples with depth. Positions in metres: x right, y up, z towards us. */
class Easel {
 public:
  float S; int SS, W, H, ox, oy; M34 view; vector<Sub> sub;
  Easel(float scale, float halfW, float up, float down, float pitch = 0.22f, int ss = 4) : S(scale), SS(ss), view(rotX(pitch)) { ox = (int)ceilf(halfW * S) + 2; W = ox * 2; oy = (int)ceilf(up * S) + 2; H = oy + (int)ceilf(down * S) + 2; sub.resize((size_t)W * SS * H * SS); }
  void put(int x, int y, float z, V3 n, int mat, float tone, float ao) { if (x < 0 || y < 0 || x >= W * SS || y >= H * SS) return; Sub& s = sub[(size_t)y * W * SS + x]; if (s.mat && s.d <= -z) return; s = {-z, n, tone, ao, mat}; }
  V3 at(V3 p) const { V3 q = view(p); return {(q.x * S + ox) * SS, (oy - q.y * S) * SS, q.z}; }
  /** A round stem. `look` gives tone and bump for (along 0..1, around -1..1). */
  void tube(V3 a, float ra, V3 b, float rb, int mat, std::function<void(float, float, float&, V3&)> look = nullptr, float ao = 1) {
    V3 A = at(a), B = at(b); float k = S * SS, dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy, R = max(ra, rb) * k + 1; V3 ax = norm(view.dir(b - a));
    for (int y = (int)(min(A.y, B.y) - R); y <= max(A.y, B.y) + R; y++) for (int x = (int)(min(A.x, B.x) - R); x <= max(A.x, B.x) + R; x++) {
      float t = l2 > 0.01f ? clampf(((x - A.x) * dx + (y - A.y) * dy) / l2, 0, 1) : 0, cx = x - A.x - dx * t, cy = y - A.y - dy * t, r = mixf(ra, rb, t) * k, d = sqrtf(cx * cx + cy * cy); if (d > max(r, 0.9f)) continue;
      float u = r > 0.5f ? clampf(d / r, 0, 1) : 0; V3 side = d > 0.01f ? V3{cx / d, -cy / d, 0} : V3{0, 0, 1}; side = norm(side - ax * dot(side, ax)); V3 front = norm(V3{0, 0, 1} - ax * ax.z); V3 n = norm(side * u + front * sqrtf(1 - u * u)); float tone = 0;
      if (look) look(t, (cx * dy - cy * dx > 0 ? 1 : -1) * u, tone, n);
      put(x, y, A.z + (B.z - A.z) * t + mixf(ra, rb, t) * sqrtf(1 - u * u), n, mat, tone, ao);
    }
  }
  /** One leaf: pointed at both ends, lit by a mix of its own face and the shape of the crown it belongs to. */
  void leaf(V3 p, V3 dir, V3 face, float l, float w, int mat, float tone, float ao, V3 crown, float own = 0.35f) {
    dir = norm(dir); V3 s = norm(cross(face, dir)), f = cross(dir, s); if (view.dir(f).z < 0) f = f * -1; V3 n = norm(view.dir(f) * own + view.dir(crown) * (1 - own));
    V3 A = at(p), D = at(p + dir * l), E = at(p + s * (w * 0.5f)); float ux = D.x - A.x, uy = D.y - A.y, vx = E.x - A.x, vy = E.y - A.y, det = ux * vy - uy * vx; if (fabsf(det) < 1.5f) { tube(p, w * 0.1f, p + dir * l, 0.01f, mat, [&](float, float, float& t, V3& N) { t = tone; N = n; }, ao); return; }
    float mx = fabsf(ux) + fabsf(vx), my = fabsf(uy) + fabsf(vy); int x0 = (int)(min(A.x, D.x) - fabsf(vx) - 1), x1 = (int)(max(A.x, D.x) + fabsf(vx) + 1), y0 = (int)(min(A.y, D.y) - fabsf(vy) - 1), y1 = (int)(max(A.y, D.y) + fabsf(vy) + 1); (void)mx; (void)my;
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float X = x - A.x, Y = y - A.y, u = (X * vy - Y * vx) / det, v = (Y * ux - X * uy) / det; if (u < 0 || u > 1) continue; float half = powf(4 * u * (1 - u), 0.7f); if (fabsf(v) > half) continue; put(x, y, A.z + (D.z - A.z) * u + (E.z - A.z) * v, n, mat, tone - (fabsf(v) < 0.14f ? 0.12f : 0), ao); }
  }
  Art done(float step = 0.5f) { return settle(sub, W, H, SS, ox, oy, step, [](int m) { return m == LEAF || m == LEAF2 || m == LEAF3 || m == NEEDLE || m == FERN ? 1.25f : 1.f; }); }
};
inline auto barkLook(float seed, float rough, float moss = 0) { return [=](float t, float u, float& tone, V3& n) { float g = fbm({u * 5 + seed, t * 2.2f, seed}, 3) - 0.5f, f = sinf(u * 11 + g * 7 + seed); tone = g * 0.9f * rough + f * 0.22f * rough; n = norm(n + V3{f * 0.35f * rough, 0, 0}); (void)moss; }; }

/** A clump of leaves around a point: an airy ball, lit as one round shape, whose underside is dark. */
inline void clump(Easel& e, Rng& r, V3 c, V3 R, int count, float l, float w, int mat, V3 crownC, float crownR, float droop = 0.3f) {
  float own = r.in(-0.10f, 0.10f);
  for (int i = 0; i < count; i++) {
    V3 d = norm({r.in(-1, 1), r.in(-0.8f, 1), r.in(-1, 1)}); float q = powf(r(), 0.33f); V3 p = c + V3{d.x * R.x * q, d.y * R.y * q, d.z * R.z * q};
    V3 out = norm(V3{d.x, d.y + 0.1f, d.z} + norm(p - crownC) * 0.35f); V3 dir = norm(d + V3{r.in(-0.5f, 0.5f), r.in(-0.3f, 0.3f) - droop, r.in(-0.5f, 0.5f)}); V3 face = norm(V3{r.in(-0.4f, 0.4f), 1, r.in(0.f, 0.9f)});
    float up = smooth(-0.9f, 0.5f, d.y), deep = clampf(1 - len(p - crownC) / crownR, 0, 1);
    e.leaf(p, dir, face, l * r.in(0.8f, 1.25f), w * r.in(0.85f, 1.2f), mat, own + r.in(-0.10f, 0.10f) + 0.16f * d.y, clampf((0.35f + 0.65f * up) * (0.55f + 0.45f * q) * (1 - deep * 0.35f), 0.1f, 1), out, 0.08f);
  }
}
struct Tip { V3 p, d; float r; };
inline void grow(Easel& e, Rng& r, V3 p, V3 d, float l, float rad, int depth, vector<Tip>& tips, float seed, float spread, float rise) {
  int n = 3; V3 q = p; float a = rad; for (int i = 0; i < n; i++) { V3 k = norm(d + V3{r.in(-0.18f, 0.18f), r.in(-0.05f, 0.14f), r.in(-0.18f, 0.18f)}); V3 z = q + k * (l / n); float b = a * 0.88f; e.tube(q, a, z, b, BARK, barkLook(seed + i, 1), depth > 2 ? 1 : 0.7f); q = z; a = b; d = k; }
  tips.push_back({q, d, rad}); if (depth == 0) return;
  int kids = depth > 2 ? 3 : 2 + (r() < 0.55f); float turn = r.in(0, 6.28f); V3 side = norm(cross(d, V3{0.3f, 0.2f, 1}));
  for (int i = 0; i < kids; i++) { V3 ax = turnAbout(side, d, turn + i * 6.283f / kids); V3 k = norm(turnAbout(d, ax, r.in(0.35f, 0.8f) * spread) + V3{0, rise, 0}); grow(e, r, q, k, l * r.in(0.62f, 0.82f), a * r.in(0.6f, 0.72f), depth - 1, tips, seed + i * 3, spread, rise); }
}
/** A broadleaved tree of the river woods: a forked trunk under a crown of many rounded masses. */
inline Art broadleaf(float S, int seed, float height, float wide, int leaf, float lean = 0) {
  Easel e(S, height * 0.62f * wide + fabsf(lean) * height, height * 1.12f, 0.9f); Rng r(seed); vector<Tip> tips; float trunk = height * 0.026f + 0.08f;
  for (int i = 0; i < 7; i++) { float a = i * 0.9f + r(); e.tube({0, 0.9f, 0}, trunk * 0.7f, {cosf(a) * trunk * 2.4f, -0.05f, sinf(a) * trunk * 2.4f}, trunk * 0.18f, BARK, barkLook(seed + i, 1)); }
  // the crown: an egg of space filled with masses, and a bough reaching for each
  V3 c{lean * height * 0.55f, height * 0.64f, 0}; V3 R{height * 0.36f * wide, height * 0.33f, height * 0.30f * wide}; float fork = height * r.in(0.24f, 0.32f); V3 f{lean * fork, fork, 0};
  e.tube({0, 0, 0}, trunk, f * 0.5f + V3{r.in(-0.12f, 0.12f), 0, 0}, trunk * 0.86f, BARK, barkLook(seed, 1)); e.tube(f * 0.5f + V3{r.in(-0.05f, 0.05f), 0, 0}, trunk * 0.86f, f, trunk * 0.8f, BARK, barkLook(seed + 2, 1));
  vector<V3> mass; int want = 26; for (int tries = 0; (int)mass.size() < want && tries < 900; tries++) { V3 d{r.in(-1, 1), r.in(-0.85f, 1), r.in(-1, 1)}; float l = len(d); if (l > 1 || l < 0.35f) continue; V3 p = c + V3{d.x * R.x, d.y * R.y, d.z * R.z}; bool ok = true; for (V3 m : mass) if (len(V3{(m.x - p.x), (m.y - p.y) * 1.3f, (m.z - p.z) * 0.7f}) < height * 0.125f) ok = false; if (ok) mass.push_back(p); }
  for (V3 m : mass) { V3 k = mix(f, m, 0.5f) + V3{(m.x - f.x) * 0.16f, -height * 0.03f, 0}; float a = trunk * r.in(0.30f, 0.5f); e.tube(f, a, k, a * 0.7f, BARK, barkLook(seed + m.x, 1), 0.75f); e.tube(k, a * 0.7f, m, a * 0.25f, BARK, barkLook(seed + m.y, 1), 0.6f); }
  float l = max(0.30f, 4.4f / S), w = max(0.18f, 2.9f / S); for (V3 m : mass) { float s = height * r.in(0.085f, 0.125f); int n = (int)clampf(s * s / (l * w) * 7.5f, 40, 900); clump(e, r, m, {s * 1.35f, s * 0.80f, s * 1.2f}, n, l, w, leaf, c, max(R.x, R.y) * 1.2f); }
  return e.done();
}
/** A swamp conifer (Metasequoia, Glyptostrobus): a straight fluted trunk and level, feathery boughs. */
inline Art conifer(float S, int seed, float height, float wide = 1) {
  Easel e(S, height * 0.24f * wide, height * 1.03f, 0.9f); Rng r(seed); float trunk = height * 0.022f + 0.08f;
  for (int i = 0; i < 9; i++) { float a = i * 0.7f + r() * 0.3f; e.tube({cosf(a) * trunk * 0.4f, height * 0.13f, sinf(a) * trunk * 0.4f}, trunk * 0.45f, {cosf(a) * trunk * 2.1f, -0.05f, sinf(a) * trunk * 2.1f}, trunk * 0.30f, BARK, barkLook(seed + i, 1.2f)); }
  for (int i = 0; i < 8; i++) e.tube({0, height * i / 8.f, 0}, trunk * (1 - i / 8.3f), {0, height * (i + 1) / 8.f, 0}, trunk * (1 - (i + 1) / 8.3f), BARK, barkLook(seed + i * 2, 1.2f));
  int levels = (int)(height * 2.1f); for (int i = 0; i < levels; i++) { float t = (i + r()) / levels, y = height * (0.26f + 0.73f * t), reach = height * 0.205f * wide * powf(1 - t, 0.72f) * r.in(0.72f, 1.12f) + 0.10f; float tip = clampf(reach / (height * 0.07f), 0.28f, 1); int arms = 5;
    for (int j = 0; j < arms; j++) { float a = i * 2.4f + j * 6.283f / arms + r.in(-0.3f, 0.3f); V3 d = norm({cosf(a), 0.20f - 0.3f * (1 - t), sinf(a)}), b{0, y, 0}, q = b + d * reach + V3{0, -reach * 0.10f, 0}; e.tube(b, 0.05f + reach * 0.012f, q, 0.02f, BARK, nullptr, 0.5f);
      int sprays = (int)clampf(reach * S * 1.15f, 8, 150); for (int k = 0; k < sprays; k++) { float u = sqrtf(r.in(0.06f, 1)); V3 p = mix(b, q, u) + V3{r.in(-0.1f, 0.1f), r.in(-0.14f, 0.1f), r.in(-0.1f, 0.1f)}; V3 s = norm(cross(d, {0, 1, 0})) * (r() < 0.5f ? 1.f : -1.f); V3 dir = norm(s * 0.8f + d * 0.7f + V3{0, r.in(-0.9f, -0.1f), 0});
        e.leaf(p, dir, {0, 1, 0.2f}, max(0.5f, 4.4f / S) * r.in(0.6f, 1.2f) * (1.25f - 0.5f * u) * tip, max(0.16f, 2.2f / S) * (0.5f + 0.5f * tip), NEEDLE, r.in(-0.12f, 0.12f) + 0.4f * (u - 0.6f), clampf(0.18f + 0.85f * u, 0, 1), norm(V3{d.x, 0.55f, d.z}), 0.25f); } } }
  return e.done();
}
/** A fan palm. */
inline Art palm(float S, int seed, float height) {
  Easel e(S, 3.6f + height * 0.1f, height + 3.2f, 0.8f); Rng r(seed); V3 p{0, 0, 0}; V3 d = norm({r.in(-0.12f, 0.12f), 1, 0}); float a = 0.24f;
  for (int i = 0; i < 8; i++) { V3 q = p + d * (height / 8); e.tube(p, a, q, a * 0.96f, BARK, [&](float t, float u, float& tone, V3& n) { float ring = sinf((t + i) * height / 8 / 0.16f * 3.14f); tone = ring * 0.35f + (fbm({u * 4, t * 9 + i, 1}, 2) - 0.5f) * 0.5f; n = norm(n + V3{0, ring * 0.35f, 0}); }); p = q; a *= 0.97f; d = norm(d + V3{r.in(-0.04f, 0.04f), 0, 0}); }
  for (int i = 0; i < 46; i++) { float az = i * 2.399f, el = mixf(1.35f, -1.15f, powf(i / 45.f, 0.85f)); V3 o{cosf(az) * cosf(el), sinf(el), sinf(az) * cosf(el)}; float stem = r.in(0.9f, 1.4f); V3 q = p + o * stem; bool dead = i > 38; if (dead) q = p + V3{o.x * 0.35f, -0.8f, o.z * 0.35f}; e.tube(p, 0.04f, q, 0.025f, dead ? DEADWOOD : PALM, nullptr, 0.6f);
    V3 s = norm(cross(o, {0, 1, 0.01f})), up = norm(cross(s, o)); for (int k = -9; k <= 9; k++) { float an = k * 0.155f; V3 dir = norm(o * cosf(an) + s * sinf(an) + V3{0, -0.16f - 0.10f * fabsf(k) / 9 - (dead ? 1.4f : 0), 0}); float l = r.in(1.0f, 1.25f) * (1 - 0.25f * fabsf(an)); V3 mid = q + dir * (l * 0.62f); e.leaf(q, dir, up, l * 0.72f, 0.13f, dead ? DEADWOOD : PALM, 0.10f * (k % 2) + r.in(-0.1f, 0.1f), 0.55f + 0.35f * smooth(-0.8f, 0.6f, el), up, 0.5f); e.leaf(mid - dir * 0.1f, norm(dir + V3{0, -0.55f, 0}), up, l * 0.45f, 0.08f, dead ? DEADWOOD : PALM, 0.15f, 0.6f + 0.35f * smooth(-0.8f, 0.6f, el), up, 0.5f); } }
  return e.done();
}
/** One fern frond, arching, with its leaflets. */
inline void frond(Easel& e, Rng& r, V3 p, V3 out, float l, int mat, float steep) {
  V3 d = norm(out + V3{0, steep, 0}); int n = (int)clampf(l * 16, 8, 34); float stepL = l / n; V3 s = norm(cross(d, {0, 1, 0}));
  for (int i = 0; i < n; i++) { float t = i / (float)n; V3 q = p + d * stepL; e.tube(p, 0.018f * (1 - t) + 0.004f, q, 0.012f, mat, [](float, float, float& tone, V3&) { tone = -0.3f; }); float w = l * 0.27f * sinf(PI * powf(1 - t, 0.8f) * 0.93f + 0.06f); V3 up = norm(cross(s, d));
    for (int k : {1, -1}) e.leaf(q, norm(s * (float)k + d * 0.55f + V3{0, -0.18f, 0}), up, w * r.in(0.85f, 1.1f), max(0.07f, l * 0.055f), mat, r.in(-0.12f, 0.12f) + 0.2f * t, 0.45f + 0.55f * t, up, 0.65f);
    d = norm(d + V3{0, -(steep * 0.75f + 0.55f) / n, 0}); p = q; }
}
inline Art fern(float S, int seed, float l, int fronds, int mat = FERN) {
  Easel e(S, l * 1.15f, l * 1.15f, l * 0.5f); Rng r(seed); for (int i = 0; i < fronds; i++) { float a = i * 2.399f + r() * 0.5f; frond(e, r, {cosf(a) * 0.05f, 0, sinf(a) * 0.05f}, {cosf(a), 0, sinf(a)}, l * r.in(0.75f, 1.1f), mat, r.in(1.3f, 3.2f)); }
  return e.done(0.15f);
}
/** Low broadleaved growth: what covered the ground before there was grass. */
inline Art herb(float S, int seed, float w, float h, int mat, float l) {
  Easel e(S, w * 0.75f, h * 1.5f, 0.5f); Rng r(seed); int n = (int)(w * h * 26); for (int i = 0; i < n; i++) { float a = r.in(0, 6.283f), q = sqrtf(r()); V3 b{cosf(a) * q * w * 0.45f, 0, sinf(a) * q * w * 0.28f}; float t = h * r.in(0.35f, 1.f) * (1.15f - q * q * 0.75f); V3 d = norm({cosf(a) * q * 0.7f + r.in(-0.2f, 0.2f), 1, sinf(a) * q * 0.4f}); V3 top = b + d * t; e.tube(b, 0.02f, top, 0.012f, mat, [](float, float, float& tone, V3&) { tone = -0.45f; }, 0.5f);
    int m = 4 + (int)(t * 4); for (int k = 0; k < m; k++) { float u = r.in(0.35f, 1); V3 p = mix(b, top, u); float z = r.in(0, 6.283f); e.leaf(p, norm({cosf(z), r.in(-0.1f, 0.5f), sinf(z)}), norm({r.in(-0.3f, 0.3f), 1, 0.3f}), l * r.in(0.7f, 1.2f), l * 0.55f, mat, r.in(-0.22f, 0.22f) + 0.3f * (u - 0.6f), clampf(0.1f + u * 0.5f + p.y / h * 0.5f, 0, 1), norm({b.x / w, 0.8f, 0.45f + b.z / w}), 0.45f); } }
  return e.done(0.25f);
}
inline Art horsetails(float S, int seed, float w, float h, int n) {
  Easel e(S, w * 0.7f, h * 1.15f, 0.4f); Rng r(seed); for (int i = 0; i < n; i++) { V3 b{r.in(-0.5f, 0.5f) * w, 0, r.in(-0.3f, 0.3f)}; float t = h * r.in(0.5f, 1); V3 top = b + V3{r.in(-0.22f, 0.22f) * t, t, 0}; float shade = r.in(-0.25f, 0.25f); e.tube(b, 0.035f, top, 0.02f, FERN, [&](float u, float, float& tone, V3&) { tone = shade + (sinf(u * t * 26) > 0.75f ? -0.7f : 0.1f); }); if (r() < 0.4f) e.tube(top, 0.05f, top + V3{0, 0.16f, 0}, 0.03f, DEADWOOD); }
  return e.done(0.2f);
}
inline Art rock(float S, int seed, V3 R, int mat = STONE, float mossy = 0.4f) {
  Body b; Rng r(seed); b.ball(0, mat, {0, R.y * 0.12f, 0}, R, 0.05f, rotY(r.in(0, 3)) * rotZ(r.in(-0.25f, 0.25f))); for (int i = 0; i < 4; i++) b.ball(0, mat, {r.in(-0.6f, 0.6f) * R.x, r.in(-0.1f, 0.45f) * R.y, r.in(-0.4f, 0.5f) * R.z}, R * r.in(0.4f, 0.6f), 0.06f, rotZ(r.in(-0.6f, 0.6f)) * rotY(r.in(0, 3)));
  b.skin = [=](V3 p, int, int) { Skin s; float f1, f2, id; cells(p * (1.9f / R.x) + V3{(float)seed, 0, 0}, f1, f2, id); float n = fbm(p * 2.2f + V3{(float)seed, 2, 3}, 4) - 0.5f; s.bump = n * 0.34f * R.y + id * 0.14f * R.y - 0.05f * R.y * smooth(0.07f, 0, f2 - f1) * (n > 0); s.tone = n * 0.9f - 0.1f; if (mossy > 0 && p.y > R.y * (1.05f - mossy) + n * 1.8f * R.y) { s.mat = MOSS; s.tone = (fbm(p * 9, 2) - 0.5f) * 1.2f; } return s; };
  Camera c; c.scale = S; return draw(b, Pose(1), 0, c);
}
inline Art logArt(float S, int seed, float l, float rad) {
  Easel e(S, l * 0.6f, rad * 5 + 1, 0.6f); Rng r(seed); V3 a{-l / 2, rad * 0.55f, 0.3f}, b{l / 2, rad * 0.85f, -0.3f}; auto look = [&](float t, float u, float& tone, V3& n) { float g = fbm({t * l * 1.3f, u * 6, (float)seed}, 4) - 0.5f, f = sinf(u * 13 + g * 8); tone = g * 1.3f + f * 0.3f - 0.15f; n = norm(n + V3{g * 0.5f, f * 0.45f + g, 0}); };
  e.tube(a, rad, mix(a, b, 0.5f), rad * 0.92f, DEADWOOD, look); e.tube(mix(a, b, 0.5f), rad * 0.92f, b, rad * 0.7f, DEADWOOD, look);
  for (int i = 0; i < 4; i++) { V3 p = mix(a, b, r.in(0.2f, 0.95f)); e.tube(p, rad * 0.35f, p + V3{r.in(-0.3f, 0.6f), r.in(0.3f, 1) * rad * 3, r.in(-0.2f, 0.5f)}, rad * 0.12f, DEADWOOD, look); }
  for (int i = 0; i < l * 90; i++) { V3 p = mix(a, b, r.in(0.02f, 0.9f)); e.leaf(p + V3{0, rad * 0.9f, r.in(-0.5f, 0.6f) * rad}, {r.in(-1, 1), r.in(0, 1), r.in(-1, 1)}, {0, 1, 0}, 0.13f, 0.11f, MOSS, r.in(-0.4f, 0.4f), 1, {0, 1, 0.3f}, 0.2f); }
  return e.done(0.3f);
}
