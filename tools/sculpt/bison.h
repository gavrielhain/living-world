// Bison priscus, a grown bull. 1.9 m at the hump, 2.9 m long. Facts: docs/facts/ice-age.md
// High hump over the shoulders, low hips, a great woolly forehead, beard, "trousers" on the forelegs, short hair behind; horns wider than in the bison of today.
#pragma once
#include "fur.h"
namespace bison {
using namespace quad;
const Limbs L{{0, 1.30f, 0.21f}, {0.26f, 0.95f, 0.27f}, {-0.17f, 0.54f, 0.25f}, {-0.05f, 0.07f, 0.25f}, {1.36f, 1.10f, 0.23f}, {1.14f, 0.84f, 0.27f}, {1.27f, 0.44f, 0.25f}, {1.30f, 0.07f, 0.25f}};
const V3 NA{1.50f, 1.38f, 0}, NB{1.72f, 1.34f, 0}, SKULL{1.90f, 1.30f, 0}; constexpr float NOD = -0.88f, BIG = 1.24f;
const V3 TAIL[4] = {{-0.50f, 1.46f, 0}, {-0.60f, 1.22f, 0}, {-0.62f, 0.94f, 0}, {-0.60f, 0.62f, 0}};
inline M34 H() { return move(SKULL) * rotZ(NOD); }
inline V3 jawAt() { return H()(V3{0.08f, -0.13f, 0} * BIG); }
inline float back(float x) { float d = (x - 1.24f) / (x > 1.24f ? 0.55f : 0.72f); return 1.50f + 0.40f * expf(-d * d); }
inline Body build() {
  Body b; b.bones = BONES;
  b.ball(TRUNK, HIDE, {0.35f, 1.15f, 0}, {0.80f, 0.42f, 0.38f}, 0.1f); b.ball(TRUNK, HIDE, {-0.12f, 1.24f, 0}, {0.44f, 0.36f, 0.31f}, 0.2f); b.ball(CHEST, FRILL, {1.18f, 1.18f, 0}, {0.56f, 0.56f, 0.39f}, 0.2f); b.ball(CHEST, FRILL, {1.20f, 1.56f, 0}, {0.46f, 0.32f, 0.20f}, 0.25f); b.ball(CHEST, FRILL, {1.30f, 0.86f, 0}, {0.34f, 0.28f, 0.26f}, 0.15f);
  b.cone(N1, FRILL, {1.42f, 1.38f, 0}, 0.38f, {1.72f, 1.32f, 0}, 0.31f, 0.2f); b.cone(N2, FRILL, {1.70f, 1.32f, 0}, 0.30f, {1.92f, 1.26f, 0}, 0.23f, 0.15f);
  const M34 h = H(), A = rotZ(NOD); auto P = [&](float x, float y, float z) { return h(V3{x, y, z} * BIG); }; const size_t first = b.prims.size();
  b.ball(HEAD, FRILL, P(0.06f, 0.06f, 0), {0.21f, 0.20f, 0.185f}, 0.08f, A); b.cone(HEAD, HIDE, P(0.16f, -0.01f, 0), 0.155f, P(0.46f, -0.04f, 0), 0.105f, 0.08f); b.ball(HEAD, BEAK, P(0.545f, -0.045f, 0), {0.075f, 0.085f, 0.095f}, 0.04f, A);
  for (int s : {1, -1}) { b.ball(HEAD, HIDE, P(0.20f, -0.07f, 0.09f * s), {0.17f, 0.11f, 0.065f}, 0.05f, A); b.ball(HEAD, HIDE, P(0.235f, 0.055f, 0.125f * s), {0.065f, 0.032f, 0.035f}, 0.02f, A); b.ball(HEAD, EYE, P(0.24f, 0.020f, 0.143f * s), {0.032f, 0.029f, 0.022f}, 0.003f, A); b.ball(HEAD, MOUTH, P(0.59f, -0.005f, 0.060f * s), {0.022f, 0.016f, 0.016f}, 0.005f, A); b.ball(HEAD, HIDE, P(0.01f, -0.02f, 0.235f * s), {0.045f, 0.045f, 0.11f}, 0.02f, A * rotX(-0.3f * s));
    vector<V3> w; for (V3 v : {V3{0.07f, 0.11f, 0.13f}, V3{0.10f, 0.11f, 0.28f}, V3{0.10f, 0.18f, 0.41f}, V3{0.02f, 0.30f, 0.46f}, V3{-0.10f, 0.38f, 0.40f}}) w.push_back(P(v.x, v.y, v.z * s)); horn(b, X, HORN, w, 0.068f, 0.012f, 16, 1.2f); }
  b.cone(JAW, HIDE, P(0.08f, -0.13f, 0), 0.115f, P(0.44f, -0.135f, 0), 0.060f, 0.03f); b.ball(JAW, BEAK, P(0.53f, -0.115f, 0), {0.055f, 0.030f, 0.06f}, 0.02f, A);
  for (int i = 0; i < 9; i++) lock(b, JAW, FRILL, P(0.10f + i * 0.035f, -0.18f, (i % 3 - 1) * 0.06f), P(0.16f + i * 0.030f, -0.18f, (i % 3 - 1) * 0.05f) + V3{-0.05f, -0.22f - 0.10f * sinf(i * 0.4f) - 0.06f * rnd(i, 2), 0}, 0.045f);
  for (int i = 0; i < 16; i++) { float a = i * 2.4f, r = 0.11f * sqrtf(i / 16.f); V3 q = P(0.10f + r * cosf(a), 0.20f, r * 1.3f * sinf(a)); lock(b, HEAD, FRILL, q, q + A(V3{0.13f, 0.03f, 0.05f * sinf(a)}), 0.045f); }
  for (size_t i = first; i < b.prims.size(); i++) { Prim& p = b.prims[i]; if (p.kind == BALL) p.b = p.b * BIG; else { p.ra *= BIG; p.rb *= BIG; } }
  b.cone(T1, HIDE, TAIL[0], 0.055f, TAIL[1], 0.036f, 0.06f); b.cone(T2, HIDE, TAIL[1], 0.036f, TAIL[2], 0.028f, 0.03f); for (int i = 0; i < 4; i++) lock(b, T3, FRILL, TAIL[2] + V3{0, 0.05f, (i % 2 - 0.5f) * 0.03f}, TAIL[3] + V3{(i - 1.5f) * 0.03f, 0, (i % 2 - 0.5f) * 0.05f}, 0.034f);
  for (int s : {1, -1}) {
    int q = s > 0 ? HUL : HUR, f = s > 0 ? FUL : FUR; auto S = [&](V3 v) { return V3{v.x, v.y, v.z * s}; };
    b.ball(q, HIDE, S({0.03f, 1.12f, 0.22f}), {0.32f, 0.42f, 0.155f}, 0.10f, rotZ(0.45f)); b.cone(q, HIDE, S({0.10f, 1.06f, 0.24f}), 0.165f, S(L.KNEE), 0.110f, 0.1f); b.cone(q + 1, HIDE, S(L.KNEE), 0.110f, S(L.ANKLE), 0.060f, 0.06f); b.ball(q + 1, HIDE, S({-0.19f, 0.57f, 0.25f}), {0.05f, 0.07f, 0.045f}, 0.03f); b.cone(q + 2, HIDE, S(L.ANKLE), 0.058f, S({-0.07f, 0.17f, 0.25f}), 0.050f, 0.03f); b.ball(q + 2, HIDE, S({-0.06f, 0.15f, 0.25f}), {0.058f, 0.05f, 0.056f}, 0.02f); cloven(b, q + 3, {-0.03f, 0.05f, 0.25f}, 0.075f, s);
    b.ball(CHEST, FRILL, S({1.28f, 1.14f, 0.27f}), {0.24f, 0.42f, 0.14f}, 0.12f, rotZ(0.3f)); b.cone(f, FRILL, S({1.30f, 1.00f, 0.25f}), 0.17f, S(L.ELB), 0.125f, 0.1f); b.cone(f + 1, FRILL, S(L.ELB), 0.120f, S(L.WRI), 0.064f, 0.06f); b.cone(f + 2, HIDE, S(L.WRI), 0.062f, S({1.28f, 0.17f, 0.25f}), 0.050f, 0.03f); b.ball(f + 2, HIDE, S({1.28f, 0.15f, 0.25f}), {0.058f, 0.05f, 0.056f}, 0.02f); cloven(b, f + 3, {1.31f, 0.05f, 0.25f}, 0.080f, s);
    for (int i = 0; i < 12; i++) { float a = i * 0.55f; lock(b, f, FRILL, S({1.17f + 0.11f * cosf(a), 0.94f, 0.26f + 0.10f * sinf(a)}), S({1.20f + 0.12f * cosf(a), 0.48f - 0.08f * rnd(i, s + 3), 0.26f + 0.10f * sinf(a)}), 0.045f); }
    for (int i = 0; i < 20; i++) { float u = i / 19.f, x = 0.78f + 0.86f * u; lock(b, x < 1.45f ? CHEST : N1, FRILL, S({x, 0.94f, 0.25f - 0.06f * u}), S({x - 0.03f, 0.62f - 0.10f * sinf(u * PI) - 0.07f * rnd(i, s + 5), 0.20f - 0.08f * u}), 0.055f); float y = 1.05f + 0.55f * rnd(i, s + 7); lock(b, CHEST, FRILL, S({x * 0.8f + 0.28f, y, 0.37f - 0.20f * smooth(1.1f, 1.7f, y)}), S({x * 0.8f + 0.20f, y - 0.24f, 0.41f - 0.20f * smooth(1.2f, 1.8f, y)}), 0.05f, 0.05f); }
    for (int i = 0; i < 12; i++) { float x = -0.35f + 1.05f * i / 11.f; lock(b, TRUNK, HIDE, S({x, 0.86f, 0.22f}), S({x - 0.04f, 0.70f - 0.05f * rnd(i, s), 0.17f}), 0.045f); }
  }
  crest(b, FRILL, 0.75f, 1.84f, 50, [](float x) { return x < 1.45f ? CHEST : x < 1.70f ? N1 : N2; }, [](float x) { return x < 1.5f ? back(x) : mixf(1.80f, 1.54f, (x - 1.5f) / 0.35f); }, 0.065f, 0.028f);
  for (Prim& p : b.prims) if (p.stiff == 16) p.stiff = p.bone == HEAD || p.bone == JAW ? 60 : 26;
  b.skin = [h](V3 p, int mat, int bone) {
    Skin s; float big = fbm(p * 2.3f + V3{1, 4, 8}, 3) - 0.5f; bool limb = bone >= FUL && bone <= HFR, head = bone == HEAD || bone == JAW;
    if (mat == HIDE || mat == BELLY || mat == FRILL) {
      float wool = mat == FRILL ? 1.f : 0.45f, q = hair(p, limb ? V3{0.05f, -1, 0} : head ? V3{0.5f, -0.9f, 0} : V3{-0.6f, -1, 0}, mat == FRILL ? 19 : 30); s.tone = q * (0.7f + 0.6f * wool) + big * 0.45f; s.bump = q * 0.045f * wool;
      if (!limb && !head && mat == HIDE) { float edge = 0.72f + 0.25f * (fbm(p * 5, 2) - 0.5f); if (p.x > edge) s.mat = FRILL; s.tone += 0.10f - 0.30f * smooth(back(p.x) - 0.2f, back(p.x), p.y) - 0.35f * smooth(0.95f, 0.75f, p.y); } if (mat == FRILL && !head && !limb) s.tone += 0.22f * smooth(1.45f, 1.85f, p.y);
      if (limb && mat == HIDE) s.tone -= 0.55f * smooth(0.95f, 0.45f, p.y); if (head && mat == HIDE) s.tone -= 0.45f;
    } else if (mat == HORN) { V3 k = h.inv(p); s.tone = -0.1f - 0.55f * smooth(0.32f, 0.50f, fabsf(k.z)) + 0.3f * (fbm(p * 24, 2) - 0.5f); } else if (mat == HOOF) s.tone = -0.1f; else if (mat == BEAK) s.tone = -0.25f;
    return s; };
  return b;
}
inline std::string js() { return jointsJson(joints(L, NA, NB, SKULL, jawAt(), TAIL[0], TAIL[1], TAIL[2], H()(V3{0.05f, 0.1f, 0}))); }
}  // namespace bison
