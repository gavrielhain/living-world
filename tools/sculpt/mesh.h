// Turns a sculpted body at rest into a skin of small triangles that hangs on its bones. The phone poses it and draws it into clean pixels.
#pragma once
#include <map>
#include <unordered_map>
#include "core.h"

struct Vert { V3 p, n; float tone, ao; int mat; int bone[4]; float w[4]; };
struct Mesh { vector<Vert> v; vector<uint32_t> i; };
struct Box { V3 lo, hi; bool in(V3 p, float m = 0) const { return p.x > lo.x - m && p.y > lo.y - m && p.z > lo.z - m && p.x < hi.x + m && p.y < hi.y + m && p.z < hi.z + m; } };

/** One grid of surface nets with cells of size c, inside `area`; cells inside `hole` are left to a finer grid. */
inline void net(const Body& body, const Posed& b, Box area, const Box* hole, float c, Mesh& out) {
  int X = (int)ceilf((area.hi.x - area.lo.x) / c) + 1, Y = (int)ceilf((area.hi.y - area.lo.y) / c) + 1, Z = (int)ceilf((area.hi.z - area.lo.z) / c) + 1;
  auto at = [&](int x, int y, int z) { return V3{area.lo.x + x * c, area.lo.y + y * c, area.lo.z + z * c}; };
  vector<float> d((size_t)X * Y * Z, 1.f); auto id = [&](int x, int y, int z) { return ((size_t)x * Y + y) * Z + z; };
  auto near = [&](V3 p, float r, vector<int>& use) { use.clear(); for (size_t i = 0; i < b.ps.size(); i++) if (len(b.ps[i].c - p) < b.ps[i].R + r) use.push_back((int)i); };
  constexpr int B = 8; // blocks of cells share the list of volumes that can reach them
  parallel(X, [&](int x) { vector<int> use; for (int y0 = 0; y0 < Y; y0 += B) for (int z0 = 0; z0 < Z; z0 += B) { near(at(x, y0 + B / 2, z0 + B / 2), c * B + 0.45f, use); bool any = false; for (int i : use) any |= !b.ps[i].s->cut; if (!any) continue; for (int y = y0; y < min(Y, y0 + B); y++) for (int z = z0; z < min(Z, z0 + B); z++) d[id(x, y, z)] = b.dist(at(x, y, z), use); } });
  vector<int> vid((size_t)X * Y * Z, -1); vector<std::array<int, 3>> where; size_t first = out.v.size();
  for (int x = 0; x + 1 < X; x++) for (int y = 0; y + 1 < Y; y++) for (int z = 0; z + 1 < Z; z++) {
    int in = 0; float D[8]; for (int k = 0; k < 8; k++) { D[k] = d[id(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2))]; in += D[k] < 0; } if (!in || in == 8) continue;
    V3 s{}; int n = 0; for (int a = 0; a < 8; a++) for (int e = 1; e < 8; e <<= 1) { int q = a | e; if (q == a || (D[a] < 0) == (D[q] < 0)) continue; float t = D[a] / (D[a] - D[q]); auto P = [&](int k) { return at(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2)); }; s = s + mix(P(a), P(q), t); n++; }
    vid[id(x, y, z)] = (int)out.v.size(); Vert v{}; v.p = s * (1.f / n); out.v.push_back(v); where.push_back({x, y, z}); }
  parallel((int)(out.v.size() - first), [&](int k) { Vert& v = out.v[first + k]; vector<int> use; near(v.p, 0.45f, use); V3 o = v.p;
    auto G = [&](V3 p, float e) { float q = b.dist(p, use); return norm(V3{b.dist(p + V3{e, 0, 0}, use) - q, b.dist(p + V3{0, e, 0}, use) - q, b.dist(p + V3{0, 0, e}, use) - q}); };
    for (int i = 0; i < 4; i++) { float q = b.dist(v.p, use); v.p = v.p - G(v.p, 0.004f) * clampf(q, -c * 0.4f, c * 0.4f); } if (len(v.p - o) > c) v.p = o;
    Hit h = b.who(v.p, use); Skin sk = body.skin ? body.skin(v.p, h.mat, h.bone) : Skin{}; float e = max(0.012f, c * 0.4f);
    auto D = [&](V3 p) { return b.dist(p, use) - (body.skin ? body.skin(p, h.mat, h.bone).bump : 0); }; V3 m{D(v.p + V3{e, 0, 0}) - D(v.p - V3{e, 0, 0}), D(v.p + V3{0, e, 0}) - D(v.p - V3{0, e, 0}), D(v.p + V3{0, 0, e}) - D(v.p - V3{0, 0, e})}; v.n = norm(m);
    near(v.p, 0.6f, use); float ao = 0, w = 1; for (int i = 1; i <= 5; i++) { float t = 0.07f * i; ao += w * max(0.f, t - b.dist(v.p + v.n * t, use)) / t; w *= 0.8f; }
    v.tone = sk.tone; v.ao = clampf(1 - ao * 0.42f, 0, 1); v.mat = sk.mat >= 0 ? sk.mat : h.mat;
    std::map<int, float> W; for (int i : use) { const auto& q = b.ps[i]; if (q.s->cut) continue; float dd = max(Posed::prim(q, v.p), 0.f); float g = expf(-dd * q.s->stiff); W[q.s->bone] = max(W[q.s->bone], g); }
    vector<std::pair<float, int>> r; for (auto& [bn, g] : W) r.push_back({g, bn}); std::sort(r.rbegin(), r.rend()); float t = 0; for (int i = 0; i < 4; i++) { v.bone[i] = i < (int)r.size() ? r[i].second : 0; v.w[i] = i < (int)r.size() && r[i].first > 0.04f * r[0].first ? r[i].first : 0; t += v.w[i]; } for (float& x : v.w) x /= t; });
  auto quad = [&](int a, int q, int r, int s, bool flip) { if (a < 0 || q < 0 || r < 0 || s < 0) return; if (hole) { V3 m = (out.v[a].p + out.v[r].p) * 0.5f; if (hole->in(m, -c * 0.6f)) return; }
    bool alt = len(out.v[a].p - out.v[r].p) > len(out.v[q].p - out.v[s].p); int T[6] = {a, q, r, a, r, s}, A[6] = {a, q, s, q, r, s}; const int* t = alt ? A : T; for (int k = 0; k < 6; k += 3) { out.i.push_back(t[k]); out.i.push_back(t[k + (flip ? 2 : 1)]); out.i.push_back(t[k + (flip ? 1 : 2)]); } };
  for (int x = 1; x + 1 < X; x++) for (int y = 1; y + 1 < Y; y++) for (int z = 1; z + 1 < Z; z++) { bool s = d[id(x, y, z)] < 0;
    if (s != (d[id(x + 1, y, z)] < 0)) quad(vid[id(x, y - 1, z - 1)], vid[id(x, y, z - 1)], vid[id(x, y, z)], vid[id(x, y - 1, z)], !s);
    if (s != (d[id(x, y + 1, z)] < 0)) quad(vid[id(x - 1, y, z - 1)], vid[id(x - 1, y, z)], vid[id(x, y, z)], vid[id(x, y, z - 1)], !s);
    if (s != (d[id(x, y, z + 1)] < 0)) quad(vid[id(x - 1, y - 1, z)], vid[id(x, y - 1, z)], vid[id(x, y, z)], vid[id(x - 1, y, z)], !s); }
}
/** Drops corners that no triangle uses. */
inline void tidy(Mesh& m) { vector<int> to(m.v.size(), -1); vector<Vert> v; for (uint32_t& i : m.i) { if (to[i] < 0) { to[i] = (int)v.size(); v.push_back(m.v[i]); } i = to[i]; } m.v = v; }
struct Level { float cell, fine; };
/** Writes <file>: length of the description, the description, then for every level its corners (20 bytes each) and triangles. */
inline void saveBody(const std::string& file, const Body& body, const Box& head, const vector<Level>& levels, const std::string& joints, const std::function<void(Mesh&)>& more = nullptr) {
  Pose rest(body.bones); Posed b(body, rest); Box all{b.lo, b.hi}; vector<Mesh> ms;
  for (Level l : levels) { Mesh m; net(body, b, all, &head, l.cell, m); net(body, b, {head.lo - V3{l.fine, l.fine, l.fine}, head.hi + V3{l.fine, l.fine, l.fine}}, nullptr, l.fine, m); if (more) more(m); tidy(m); ms.push_back(m); }
  V3 lo = all.lo, hi = all.hi; for (auto& m : ms) for (auto& v : m.v) { lo = {min(lo.x, v.p.x), min(lo.y, v.p.y), min(lo.z, v.p.z)}; hi = {max(hi.x, v.p.x), max(hi.y, v.p.y), max(hi.z, v.p.z)}; }
  float span = max(hi.x - lo.x, max(hi.y - lo.y, hi.z - lo.z)); vector<uint8_t> bin; auto u8 = [&](float v) { bin.push_back((uint8_t)clampf(roundf(v), 0, 255)); }; auto i8 = [&](float v) { bin.push_back((uint8_t)(int8_t)clampf(roundf(v), -127, 127)); }; auto u16 = [&](int v) { bin.push_back(v & 255); bin.push_back(v >> 8); };
  std::string js = "{\"joints\":" + joints + ",\"lo\":[" + std::to_string(lo.x) + "," + std::to_string(lo.y) + "," + std::to_string(lo.z) + "],\"span\":" + std::to_string(span) + ",\"levels\":[";
  for (size_t k = 0; k < ms.size(); k++) { Mesh& m = ms[k]; bool wide = m.v.size() > 65535; js += std::string(k ? "," : "") + "{\"cell\":" + std::to_string(levels[k].cell) + ",\"v\":" + std::to_string(m.v.size()) + ",\"i\":" + std::to_string(m.i.size()) + ",\"wide\":" + (wide ? "true" : "false") + ",\"at\":" + std::to_string(bin.size()) + "}";
    for (auto& v : m.v) { u16((int)((v.p.x - lo.x) / span * 65535)); u16((int)((v.p.y - lo.y) / span * 65535)); u16((int)((v.p.z - lo.z) / span * 65535)); bin.push_back(v.mat); u8(v.ao * 255); i8(v.n.x * 127); i8(v.n.y * 127); i8(v.n.z * 127); i8(clampf(v.tone, -1, 1) * 127); int left = 255; for (int i = 0; i < 4; i++) bin.push_back(v.bone[i]); uint8_t w[4]; for (int i = 3; i > 0; i--) { w[i] = (uint8_t)roundf(v.w[i] * 255); left -= w[i]; } w[0] = left; for (uint8_t x : w) bin.push_back(x); }
    for (uint32_t i : m.i) { u16(i & 65535); if (wide) u16(i >> 16); } while (bin.size() % 4) bin.push_back(0); printf("%s: cell %.3f, %zu corners, %zu triangles\n", file.c_str(), levels[k].cell, m.v.size(), m.i.size() / 3); }
  // for every bone a ball that holds all of its skin: gives the frame of a picture
  vector<V3> blo(body.bones, {1e9, 1e9, 1e9}), bhi(body.bones, {-1e9, -1e9, -1e9}); for (auto& v : ms[0].v) for (int i = 0; i < 4; i++) if (v.w[i] > 0.1f) { V3 &a = blo[v.bone[i]], &z = bhi[v.bone[i]]; a = {min(a.x, v.p.x), min(a.y, v.p.y), min(a.z, v.p.z)}; z = {max(z.x, v.p.x), max(z.y, v.p.y), max(z.z, v.p.z)}; }
  js += "],\"balls\":["; for (int i = 0; i < body.bones; i++) { V3 c = (blo[i] + bhi[i]) * 0.5f; float r = 0; for (auto& v : ms[0].v) for (int k = 0; k < 4; k++) if (v.bone[k] == i && v.w[k] > 0.1f) r = max(r, len(v.p - c)); if (blo[i].x > 1e8) { c = {}; r = 0; } char t[120]; snprintf(t, 120, "%s[%.3f,%.3f,%.3f,%.3f]", i ? "," : "", c.x, c.y, c.z, r); js += t; } js += "]}"; while (js.size() % 4) js += ' ';
  FILE* f = fopen(file.c_str(), "wb"); if (!f) { perror(file.c_str()); exit(1); } uint32_t n = js.size(); fwrite(&n, 4, 1, f); fwrite(js.data(), 1, n, f); fwrite(bin.data(), 1, bin.size(), f); fclose(f);
}
struct Joint { const char* name; V3 p; };
inline std::string jointsJson(const vector<Joint>& js) { std::string s = "{"; for (auto& j : js) { char t[120]; snprintf(t, 120, "%s\"%s\":[%.4f,%.4f,%.4f]", s.size() > 1 ? "," : "", j.name, j.p.x, j.p.y, j.p.z); s += t; } return s + "}"; }
