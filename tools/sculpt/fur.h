// Fur: streaks that follow the lie of the hair, and single locks that break the outline.
#pragma once
#include "skin.h"
/** Streaks along `lie`: -0.5..0.5. `fine`: hairs per metre across. */
inline float hair(V3 p, V3 lie, float fine, float longer = 0.13f) { V3 d = norm(lie); float along = dot(p, d); V3 q = p - d * along; float wave = fbm(p * 1.9f, 2) * 0.5f; return fbm((q + d * (along * longer + wave * 0.12f)) * fine, 3) - 0.5f; }
/** One lock: thick where it grows, a point at its end, a little bent. */
inline void lock(Body& b, int bone, int mat, V3 a, V3 to, float r, float k = 0.05f) { V3 m = mix(a, to, 0.55f) + V3{0.02f, 0, 0}; b.cone(bone, mat, a, r, m, r * 0.72f, k); b.cone(bone, mat, m, r * 0.72f, to, r * 0.18f, 0.02f); }
inline float rnd(int i, int k = 0) { return hash1(i * 7 + 3, k * 13 + 5, 91); }
/** The bones that the four-footed beasts of the steppe share. X is for horns or antlers. */
namespace quad {
enum Bone { TRUNK, CHEST, N1, N2, HEAD, JAW, T1, T2, T3, FUL, FLL, FHL, FTL, FUR, FLR, FHR, FTR, HUL, HLL, HAL, HFL, HUR, HLR, HAR, HFR, X, BONES };
struct Limbs { V3 HIP, KNEE, ANKLE, TOE, SHO, ELB, WRI, HAND; };
inline vector<Joint> joints(const Limbs& l, V3 n1, V3 n2, V3 skull, V3 jaw, V3 t0, V3 t1, V3 t2, V3 x) { return {{"hip", l.HIP}, {"knee", l.KNEE}, {"ankle", l.ANKLE}, {"toe", l.TOE}, {"shoulder", l.SHO}, {"elbow", l.ELB}, {"wrist", l.WRI}, {"hand", l.HAND}, {"n1", n1}, {"n2", n2}, {"skull", skull}, {"jaw", jaw}, {"t0", t0}, {"t1", t1}, {"t2", t2}, {"x", x}}; }
/** A curve through points, drawn as a horn that thins towards its end. */
inline void horn(Body& b, int bone, int mat, const vector<V3>& P, float r0, float r1, int N, float bow = 1.3f) { auto at = [&](float u) { int n = (int)P.size() - 1, i = min(n - 1, (int)(u * n)); float t = u * n - i; V3 a = P[max(0, i - 1)], q = P[i], r = P[i + 1], d = P[min(n, i + 2)]; return (q * 2 + (r - a) * t + (a * 2 - q * 5 + r * 4 - d) * (t * t) + (q * 3 - a - r * 3 + d) * (t * t * t)) * 0.5f; }; for (int i = 0; i < N; i++) { float u = i / (float)N, v = (i + 1) / (float)N; b.cone(bone, mat, at(u), mixf(r0, r1, powf(u, bow)), at(v), mixf(r0, r1, powf(v, bow)), 0.01f); } }
/** A cloven hoof: two halves, side by side. */
inline void cloven(Body& b, int bone, V3 at, float r, int s) { for (int k : {1, -1}) { b.cone(bone, HOOF, {at.x - r * 0.3f, at.y + r * 0.7f, (at.z + k * r * 0.48f) * s}, r * 0.62f, {at.x + r * 0.9f, r * 0.42f, (at.z + k * r * 0.52f) * s}, r * 0.42f, 0.01f); } }
}  // namespace quad
/** A crest along the back: many thin hairs that lie backwards. `bone` and `y` by place. */
inline void crest(Body& b, int mat, float x0, float x1, int n, std::function<int(float)> bone, std::function<float(float)> y, float high, float r) { for (int i = 0; i < n; i++) { float u = (i + 0.5f * rnd(i, 31)) / n, x = mixf(x0, x1, u), z = (rnd(i, 32) - 0.5f) * r * 3, e = sinf(PI * clampf(u * 0.9f + 0.08f, 0, 1)), h = high * (0.45f + 0.55f * e) * (0.7f + 0.5f * rnd(i, 33)); lock(b, bone(x), mat, {x + 0.03f, y(x) - r * 0.9f, z}, {x - h * 1.7f, y(x) + h * 0.55f, z * 1.5f}, r, r * 1.1f); } }
