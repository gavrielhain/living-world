// What the skins of several species share: scales, folds, soft noise.
#pragma once
#include "core.h"
#include "mats.h"
struct Grain { float big, f1, f2, id; };
inline Grain grain(V3 p, float fine) { Grain g; g.big = fbm(p * 1.1f + V3{3, 1, 5}, 3) - 0.5f; cells(p * fine, g.f1, g.f2, g.id); return g; }
/** Folds where the skin has to give: bands across `dir` around c. */
inline float folds(V3 p, V3 c, V3 dir, float wide, float n, float deep) { V3 q = p - c; float t = dot(q, norm(dir)), g = expf(-dot(q, q) / (wide * wide)); return -deep * g * powf(0.5f + 0.5f * sinf(t * n + fbm(p * 2.4f, 2) * 3), 3.f); }
/** Uneven dark bars across a body. */
inline float bars(V3 p, float n, float wild) { return smooth(0.52f, 0.72f, 0.5f + 0.5f * sinf(p.x * n + fbm(p * 1.6f, 2) * wild)); }
/** The first skin met from `from` along `dir`, and which way it faces. */
inline bool touch(const Body& b, V3 from, V3 dir, V3& at, V3& n) { Pose r(b.bones); Posed q(b, r); vector<int> use; for (size_t i = 0; i < q.ps.size(); i++) use.push_back((int)i); V3 p = from; for (int i = 0; i < 200; i++) { float d = q.dist(p, use); if (d < 0.003f) { float e = 0.02f; n = norm({q.dist(p + V3{e, 0, 0}, use) - q.dist(p - V3{e, 0, 0}, use), q.dist(p + V3{0, e, 0}, use) - q.dist(p - V3{0, e, 0}, use), q.dist(p + V3{0, 0, e}, use) - q.dist(p - V3{0, 0, e}, use)}); at = p; return true; } p = p + dir * max(0.003f, d * 0.8f); if (len(p - from) > 8) break; } return false; }
inline M34 facing(V3 at, V3 up, V3 ahead) { M34 m; m.c1 = norm(up); m.c2 = norm(cross(ahead, m.c1)); m.c0 = cross(m.c1, m.c2); m.t = at; return m; }
