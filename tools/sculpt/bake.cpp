// Bakes all art into public/art: one PNG and one JSON per set. Usage: bake <outdir> [set ...]
// A texel: R = faces x (5 bits) + how open to the sky (3), G = faces y (5) + lightness (3), B = material (5) + 0.
#include "triceratops.h"
#include "flora.h"
struct Sheet {
  struct Item { std::string name; Art art; int x = 0, y = 0; }; vector<Item> items; std::string extra;
  void add(const std::string& name, const Art& full) { // keep only what is drawn
    int x0 = full.w, y0 = full.h, x1 = -1, y1 = -1; for (int y = 0; y < full.h; y++) for (int x = 0; x < full.w; x++) if (full.at(x, y).mat) { x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); }
    Art a; a.w = max(1, x1 - x0 + 1); a.h = max(1, y1 - y0 + 1); a.ox = full.ox - x0; a.oy = full.oy - y0; a.px.resize(a.w * a.h); for (int y = 0; y < a.h; y++) for (int x = 0; x < a.w; x++) a.at(x, y) = full.at(x + x0, y + y0); items.push_back({name, a}); }
  void write(const std::string& out, int W = 2048) {
    vector<int> o(items.size()); for (size_t i = 0; i < o.size(); i++) { o[i] = i; W = max(W, items[i].art.w); } std::stable_sort(o.begin(), o.end(), [&](int a, int b) { return items[a].art.h > items[b].art.h; });
    int x = 0, y = 0, row = 0; for (int i : o) { Item& t = items[i]; if (x + t.art.w > W) { x = 0; y += row + 1; row = 0; } t.x = x; t.y = y; x += t.art.w + 1; row = max(row, t.art.h); } int H = y + row; if (H > 8192) fprintf(stderr, "%s is too tall: %d\n", out.c_str(), H);
    vector<uint8_t> px((size_t)W * H * 3); for (Item& t : items) for (int v = 0; v < t.art.h; v++) for (int u = 0; u < t.art.w; u++) { const Px& p = t.art.at(u, v); if (!p.mat) continue; uint8_t* q = &px[((size_t)(t.y + v) * W + t.x + u) * 3]; float d = (((u & 1) ^ (v & 1)) ? 0.25f : -0.25f); auto bits = [](float f, int n) { return (int)clampf(roundf(f * n), 0, n); };
      q[0] = bits(p.nx * 0.5f + 0.5f, 31) << 3 | bits(p.ao, 7); q[1] = bits(p.ny * 0.5f + 0.5f, 31) << 3 | bits(clampf(p.tone, -1, 1) * 0.5f + 0.5f + d / 7, 7); q[2] = p.mat << 3; }
    savePng(out + ".png", W, H, 3, px); FILE* f = fopen((out + ".json").c_str(), "w"); fprintf(f, "{%s\"s\":{", extra.c_str()); for (size_t i = 0; i < items.size(); i++) { Item& t = items[i]; fprintf(f, "%s\"%s\":[%d,%d,%d,%d,%d,%d]", i ? "," : "", t.name.c_str(), t.x, t.y, t.art.w, t.art.h, t.art.ox, t.art.oy); } fprintf(f, "}}"); fclose(f); printf("%s %dx%d, %zu pictures\n", out.c_str(), W, H, items.size()); }
};
static void animal(const std::string& out, const Body& body, float S, int walkN) {
  FINE = S < 20 ? 0.5f : 1; Camera cam; cam.scale = S; cam.ss = S > 20 ? 3 : 4; Sheet s;
  using namespace trike; (void)walkN;
  struct A { const char* name; int n; Pose (*f)(float); int reach; }; const A acts[] = {{"walk", walkN, [](float t) { return pose(walk(t)); }, 80}, {"idle", 10, [](float t) { return pose(idle(t)); }, 80}, {"graze", 14, [](float t) { return pose(graze(t)); }, 40}, {"drink", 10, [](float t) { return pose(drink(t)); }, 60},
    {"halt0", 7, [](float t) { return pose(blend(walk(0), idle(0), t)); }, 80}, {"halt5", 7, [](float t) { return pose(blend(walk(0.5f), idle(0), t)); }, 80}, {"lower", 7, [](float t) { return pose(blend(idle(0), graze(0), t)); }, 40}, {"stoop", 7, [](float t) { return pose(blend(idle(0), drink(0), t)); }, 60}};
  for (const A& a : acts) for (int yaw = -a.reach; yaw <= a.reach; yaw += 20) { vector<Art> f(a.n); parallel(a.n, [&, yaw](int i) { f[i] = draw(body, a.f(i / (float)a.n), yaw * PI / 180, cam, weightOf, false); }); for (int i = 0; i < a.n; i++) s.add(std::string(a.name) + "/" + std::to_string(yaw) + "/" + std::to_string(i), f[i]); }
  char b[400]; snprintf(b, 400, "\"scale\":%g,\"stride\":%g,\"frames\":{\"walk\":%d,\"idle\":10,\"graze\":14,\"drink\":10,\"halt0\":7,\"halt5\":7,\"lower\":7,\"stoop\":7},", S, WALK_STRIDE, walkN); s.extra = b; s.write(out);
}
static void trees(const std::string& out, float S) {
  Sheet s; vector<std::function<Art()>> f = {[=] { return broadleaf(S, 3, 17, 1, LEAF); }, [=] { return broadleaf(S, 8, 13, 1.15f, LEAF2, 0.12f); }, [=] { return broadleaf(S, 21, 20, 0.9f, LEAF3); }, [=] { return broadleaf(S, 34, 15, 1.05f, LEAF, -0.10f); }, [=] { return conifer(S, 5, 27); }, [=] { return conifer(S, 9, 22, 1.1f); }, [=] { return conifer(S, 14, 31, 0.9f); }, [=] { return palm(S, 4, 7); }, [=] { return palm(S, 11, 4.5f); }};
  const char* n[] = {"broad0", "broad1", "broad2", "broad3", "con0", "con1", "con2", "palm0", "palm1"}; vector<Art> a(f.size()); parallel(f.size(), [&](int i) { a[i] = f[i](); }); for (size_t i = 0; i < a.size(); i++) s.add(n[i], a[i]); s.write(out, 1024);
}
static void low(const std::string& out, float S) {
  Sheet s; auto N = [&](const char* k, int i) { return std::string(k) + std::to_string(i); };
  for (int i = 0; i < 4; i++) { s.add(N("fern", i), fern(S, 2 + i * 5, 0.7f + 0.2f * i, 9 + i)); s.add(N("herb", i), herb(S, 3 + i, 1.4f + 0.5f * i, 0.5f + 0.16f * i, i % 2 ? LEAF2 : LEAF, max(0.24f, 2.6f / S))); s.add(N("reed", i), horsetails(S, 6 + i, 1.2f + 0.4f * i, 0.9f + 0.15f * i, 18 + 7 * i)); s.add(N("rock", i), rock(S, 2 + i * 3, V3{1.1f, 0.75f, 0.8f} * (0.35f + 0.28f * i))); }
  s.add("bush0", herb(S, 31, 3.0f, 1.7f, LEAF3, max(0.3f, 3.f / S))); s.add("bush1", herb(S, 37, 2.4f, 2.0f, LEAF, max(0.3f, 3.f / S))); s.add("bush2", palm(S, 9, 0.4f)); s.add("log0", logArt(S, 3, 5.5f, 0.34f)); s.add("log1", logArt(S, 8, 3.2f, 0.24f)); s.write(out, 1024);
}
/** The ground seen from a low angle: soil, litter, cracked mud, all as one relief that repeats sideways. */
static void ground(const std::string& out, float S) {
  const float P = 1024 / 13.f, Z = 44, K = S * sinf(0.22f); int W = (int)roundf(P * S), H = (int)ceilf(Z * K); M34 view = rotX(0.22f);
  auto tile = [&](std::function<float(V3)> f, float x, float z) { float w = smooth(0.82f, 1, x / P); return w > 0 ? mixf(f({x, 0, z}), f({x - P, 0, z}), w) : f({x, 0, z}); };
  Sheet s; Art a; a.w = W; a.h = H; a.ox = 0; a.oy = H; a.px.resize((size_t)W * H);
  parallel(H, [&](int y) { for (int x = 0; x < W; x++) { const int SS = 3; V3 N{}; float T = 0, A = 0; float vote[64] = {};
    for (int j = 0; j < SS; j++) for (int i = 0; i < SS; i++) { float wx = (x + (i + 0.5f) / SS) / S, wz = (H - y - (j + 0.5f) / SS) / K; // z grows away from us here
      float bare = tile([](V3 p) { return fbm(V3{p.x * 0.13f, 4, p.z * 0.17f}, 4); }, wx, wz), wet = smooth(32, 41, wz + 5 * (bare - 0.5f));
      auto h = [&](float X, float Zz) { return tile([&](V3 p) { float f1, f2, id; cells({p.x * 1.7f, 1, p.z * 1.7f}, f1, f2, id); float peb = id > 0.86f ? 0.07f * smooth(0.32f, 0.1f, f1) : 0; float crack = 0.03f * smooth(0.08f, 0, f2 - f1) * wet; return 0.55f * fbm(V3{p.x * 0.35f, 0, p.z * 0.5f}, 3) + 0.16f * fbm(V3{p.x * 1.6f, 3, p.z * 2.1f}, 3) + peb - crack; }, X, Zz); };
      float e = 0.05f, c = h(wx, wz); V3 n = norm({(c - h(wx + e, wz)) / e, 1, -(c - h(wx, wz + e)) / e}); n.z = -n.z * -1; N = N + view.dir({n.x, n.y, n.z});
      float green = tile([](V3 p) { return fbm(V3{p.x * 0.45f, 9, p.z * 0.8f}, 4); }, wx, wz), fine = tile([](V3 p) { return fbm(V3{p.x * 3.2f, 2, p.z * 5}, 2); }, wx, wz); float f1, f2, id; cells({wx * 5.5f, 7, wz * 7.5f}, f1, f2, id);
      int m = MUD; float t = (fine - 0.5f) * 0.8f + (bare - 0.5f) * 0.9f; if (wet > 0.5f) { m = SAND; t -= 0.35f * smooth(0.5f, 1, wet); } else if (green > 0.54f + 0.10f * fine) { m = MOSS; t -= 0.25f; } else if (id > 0.80f && f1 < 0.36f) { m = id > 0.93f ? LEAF2 : DEADWOOD; t += (id - 0.85f) * 3; }
      vote[m]++; T += t; A += clampf(0.72f + 0.35f * (c - 0.35f) * 2, 0.3f, 1); }
    int m = 0; for (int i = 1; i < 64; i++) if (vote[i] > vote[m]) m = i; N = norm(N); a.at(x, y) = {N.x, N.y, N.z, T / (SS * SS), A / (SS * SS), 0, m}; } });
  s.items.push_back({"ground", a}); s.write(out, W);
}
/** Clouds as soft relief, so that the low sun can light them from below and behind. */
static void clouds(const std::string& out) {
  Sheet s; struct C { const char* n; int w, h; float sx, sy, cut; int seed; }; const C cs[] = {{"cum0", 230, 74, 0.020f, 0.034f, 0.46f, 3}, {"cum1", 150, 52, 0.026f, 0.042f, 0.47f, 11}, {"cum2", 300, 60, 0.017f, 0.040f, 0.48f, 27}, {"cir0", 340, 40, 0.008f, 0.075f, 0.50f, 5}, {"cir1", 260, 26, 0.010f, 0.11f, 0.50f, 17}, {"cir2", 400, 30, 0.007f, 0.09f, 0.51f, 23}};
  for (const C& c : cs) { Art a; a.w = c.w; a.h = c.h; a.ox = c.w / 2; a.oy = c.h; a.px.resize(c.w * c.h); bool cum = c.n[1] == 'u'; auto den = [&](float x, float y) { float u = x / c.w * 2 - 1, v = y / c.h; V3 p{x * c.sx, y * c.sy, c.seed * 3.7f}; float n = fbm(p + V3{fbm(p * 2.f, 2) * 0.8f, 0, 0}, 5); float env = cum ? (1 - u * u) * smooth(0, 0.35f, v) * smooth(1.0f, 0.86f, v) * (0.55f + 0.5f * v) : (1 - u * u) * sinf(PI * v); return (n - 1) + env * 1.05f - c.cut + 0.5f; };
    for (int y = 0; y < c.h; y++) for (int x = 0; x < c.w; x++) { float d = den(x, y); if (d <= 0) continue; float e = 1.5f, g = cum ? 7.f : 4.f; float dx = (den(x + e, y) - den(x - e, y)) * g, dy = (den(x, y + e) - den(x, y - e)) * g; V3 n = norm({-dx, dy, 0.55f}); a.at(x, y) = {n.x, n.y, n.z, clampf(d * 2.2f - 0.5f, -1, 1), 1, 0, CLOUD}; } s.add(c.n, a); }
  s.write(out, 1024);
}
int main(int c, char** v) {
  std::string o = v[1]; o += "/"; auto want = [&](const char* k) { if (c < 3) return true; for (int i = 2; i < c; i++) if (std::string(v[i]) == k) return true; return false; };
  if (want("trike")) { Body b = trike::build(); animal(o + "trike-13", b, 13, 20); }
  if (want("trike26")) { Body b = trike::build(); animal(o + "trike-26", b, 26, 20); }
  if (want("trees")) { trees(o + "trees-26", 26); trees(o + "trees-13", 13); trees(o + "trees-7", 7); trees(o + "trees-4", 4); }
  if (want("low")) { low(o + "low-13", 13); low(o + "low-26", 26); }
  if (want("ground")) { ground(o + "ground-13", 13); ground(o + "ground-26", 26); }
  if (want("clouds")) clouds(o + "clouds");
}
