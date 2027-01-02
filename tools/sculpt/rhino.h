// Coelodonta antiquitatis, grown. About 1.7 m at the hump, 3.5 m long. Facts: docs/facts/ice-age.md
// A long head carried low, a broad square lip for grass, a front horn flat as a blade, a hump over the shoulders, short legs, shaggy hair and, after the paintings of Chauvet, a dark band around the middle.
#pragma once
#include "fur.h"
namespace rhino {
using namespace quad;
const Limbs L{{0, 1.20f, 0.27f}, {0.27f, 0.78f, 0.34f}, {-0.10f, 0.38f, 0.32f}, {0.00f, 0.08f, 0.32f}, {1.40f, 1.12f, 0.28f}, {1.20f, 0.78f, 0.35f}, {1.35f, 0.38f, 0.32f}, {1.37f, 0.08f, 0.32f}};
const V3 NA{1.55f, 1.30f, 0}, NB{1.80f, 1.24f, 0}, SKULL{1.98f, 1.20f, 0}; constexpr float NOD = -0.62f;
const V3 TAIL[4] = {{-0.58f, 1.30f, 0}, {-0.70f, 1.10f, 0}, {-0.74f, 0.88f, 0}, {-0.75f, 0.60f, 0}};
inline M34 H() { return move(SKULL) * rotZ(NOD); }
inline V3 jawAt() { return H()(V3{0.10f, -0.13f, 0}); }
inline V3 hornAt() { return H()(V3{0.62f, 0.10f, 0}); }
inline float back(float x) { float d = (x - 1.42f) / (x > 1.42f ? 0.5f : 0.62f); return 1.50f + 0.28f * expf(-d * d); }
inline Body build() {
  Body b; b.bones = BONES;
  b.ball(TRUNK, HIDE, {0.45f, 1.06f, 0}, {0.92f, 0.50f, 0.50f}, 0.1f); b.ball(TRUNK, HIDE, {-0.14f, 1.10f, 0}, {0.52f, 0.46f, 0.43f}, 0.2f); b.ball(CHEST, HIDE, {1.22f, 1.12f, 0}, {0.60f, 0.54f, 0.46f}, 0.2f); b.ball(CHEST, HIDE, {1.40f, 1.50f, 0}, {0.44f, 0.26f, 0.22f}, 0.22f); b.ball(TRUNK, HIDE, {0.55f, 0.80f, 0}, {0.80f, 0.28f, 0.42f}, 0.15f);
  b.cone(N1, HIDE, {1.48f, 1.30f, 0}, 0.40f, {1.80f, 1.24f, 0}, 0.33f, 0.2f); b.cone(N2, HIDE, {1.78f, 1.24f, 0}, 0.33f, {2.02f, 1.18f, 0}, 0.25f, 0.15f);
  const M34 h = H(), A = rotZ(NOD); auto P = [&](float x, float y, float z) { return h(V3{x, y, z}); };
  b.ball(HEAD, HIDE, P(0.06f, 0.06f, 0), {0.22f, 0.20f, 0.18f}, 0.10f, A); b.cone(HEAD, HIDE, P(0.14f, 0.00f, 0), 0.195f, P(0.58f, -0.03f, 0), 0.145f, 0.08f); b.ball(HEAD, HIDE, P(0.64f, 0.03f, 0), {0.16f, 0.13f, 0.12f}, 0.06f, A); b.ball(HEAD, BEAK, P(0.755f, -0.075f, 0), {0.105f, 0.105f, 0.150f}, 0.06f, A * rotZ(-0.35f));
  for (int s : {1, -1}) { b.ball(HEAD, HIDE, P(0.24f, -0.08f, 0.10f * s), {0.20f, 0.14f, 0.09f}, 0.06f, A); b.ball(HEAD, HIDE, P(0.33f, 0.075f, 0.125f * s), {0.08f, 0.035f, 0.04f}, 0.02f, A); b.ball(HEAD, EYE, P(0.34f, 0.035f, 0.150f * s), {0.034f, 0.031f, 0.024f}, 0.003f, A); b.ball(HEAD, MOUTH, P(0.80f, -0.03f, 0.105f * s), {0.030f, 0.016f, 0.02f}, 0.006f, A);
    b.ball(HEAD, HIDE, P(-0.08f, 0.26f, 0.165f * s), {0.070f, 0.165f, 0.050f}, 0.02f, A * rotZ(0.45f) * rotX(0.35f * s)); for (int i = 0; i < 3; i++) lock(b, HEAD, FRILL, P(-0.10f + 0.02f * i, 0.34f, 0.18f * s), P(-0.19f + 0.05f * i, 0.45f, 0.21f * s), 0.02f); }
  // the front horn: a blade, rubbed smooth on the snow
  { const int N = 22; for (int i = 0; i < N; i++) { float u = i / (float)(N - 1); V3 q = P(0.64f + 0.26f * u - 0.50f * u * u, 0.10f + 1.02f * u, 0); b.ball(X, HORN, q, {0.135f * powf(1 - u, 0.72f) + 0.018f, 0.055f, 0.046f * (1 - u * 0.72f)}, 0.025f, A * rotZ(-0.25f + 0.75f * u)); } }
  horn(b, HEAD, HORN, {P(0.35f, 0.13f, 0), P(0.37f, 0.27f, 0), P(0.35f, 0.41f, 0)}, 0.085f, 0.018f, 8, 1.1f);
  b.cone(JAW, HIDE, P(0.10f, -0.16f, 0), 0.13f, P(0.58f, -0.185f, 0), 0.075f, 0.03f); b.ball(JAW, BEAK, P(0.69f, -0.19f, 0), {0.09f, 0.040f, 0.105f}, 0.03f, A);
  b.cone(T1, HIDE, TAIL[0], 0.075f, TAIL[1], 0.050f, 0.08f); b.cone(T2, HIDE, TAIL[1], 0.050f, TAIL[2], 0.035f, 0.03f); for (int i = 0; i < 4; i++) lock(b, T3, FRILL, TAIL[2] + V3{0, 0.05f, (i % 2 - 0.5f) * 0.04f}, TAIL[3] + V3{(i - 1.5f) * 0.03f, 0, (i % 2 - 0.5f) * 0.05f}, 0.035f);
  for (int s : {1, -1}) {
    int q = s > 0 ? HUL : HUR, f = s > 0 ? FUL : FUR; auto S = [&](V3 v) { return V3{v.x, v.y, v.z * s}; };
    b.ball(q, HIDE, S({0.05f, 1.00f, 0.30f}), {0.38f, 0.46f, 0.22f}, 0.12f, rotZ(0.35f)); b.cone(q, HIDE, S({0.10f, 0.92f, 0.32f}), 0.22f, S(L.KNEE), 0.155f, 0.1f); b.cone(q + 1, HIDE, S(L.KNEE), 0.155f, S(L.ANKLE), 0.105f, 0.06f); b.cone(q + 2, HIDE, S(L.ANKLE), 0.110f, S({-0.01f, 0.13f, 0.32f}), 0.115f, 0.05f);
    b.ball(CHEST, HIDE, S({1.36f, 1.14f, 0.32f}), {0.25f, 0.44f, 0.17f}, 0.12f, rotZ(0.3f)); b.cone(f, HIDE, S({1.36f, 1.00f, 0.32f}), 0.20f, S(L.ELB), 0.155f, 0.1f); b.cone(f + 1, HIDE, S(L.ELB), 0.155f, S(L.WRI), 0.110f, 0.06f); b.cone(f + 2, HIDE, S(L.WRI), 0.112f, S({1.36f, 0.13f, 0.32f}), 0.115f, 0.05f);
    for (int i = -1; i < 2; i++) { b.ball(q + 3, HOOF, S({0.12f - abs(i) * 0.045f, 0.055f, 0.32f + i * 0.085f}), {0.065f, 0.050f, 0.046f}, 0.012f); b.ball(f + 3, HOOF, S({1.49f - abs(i) * 0.045f, 0.055f, 0.32f + i * 0.085f}), {0.065f, 0.050f, 0.046f}, 0.012f); } b.ball(q + 3, HIDE, S({0.03f, 0.10f, 0.32f}), {0.12f, 0.09f, 0.12f}, 0.04f); b.ball(f + 3, HIDE, S({1.40f, 0.10f, 0.32f}), {0.12f, 0.09f, 0.12f}, 0.04f);
    for (int i = 0; i < 40; i++) { float u = (i + 0.7f * rnd(i, s + 2)) / 40.f, x = -0.52f + 2.05f * u; int bone = x > 0.82f ? CHEST : TRUNK; float side = 0.40f - 0.10f * powf(fabsf(u - 0.5f) * 2, 2.4f), clump = 0.5f + 0.5f * sinf(u * 29 + s), y0 = 0.94f + 0.20f * rnd(i, s + 4), y1 = 0.60f - 0.10f * sinf(u * PI) - 0.10f * clump; lock(b, bone, BELLY, S({x + 0.03f, y0, side}), S({x - 0.06f, y1, side - 0.05f}), 0.062f, 0.08f); }
    for (int i = 0; i < 14; i++) { float x = -0.40f + 1.9f * rnd(i, s + 20), y = 1.12f + 0.26f * rnd(i, s + 21); lock(b, x > 0.82f ? CHEST : TRUNK, HIDE, S({x + 0.04f, y, 0.43f}), S({x - 0.06f, y - 0.28f, 0.475f}), 0.05f, 0.07f); }
    for (int i = 0; i < 8; i++) { lock(b, i < 4 ? N1 : N2, BELLY, S({1.52f + i * 0.055f, 1.04f, 0.20f}), S({1.50f + i * 0.055f, 0.70f + 0.02f * i - 0.08f * rnd(i, 8), 0.17f}), 0.055f); float a = i * 0.8f; lock(b, f, HIDE, S({1.24f + 0.13f * cosf(a), 0.80f, 0.35f + 0.12f * sinf(a)}), S({1.27f + 0.14f * cosf(a), 0.44f, 0.34f + 0.13f * sinf(a)}), 0.045f); lock(b, q, HIDE, S({0.20f + 0.13f * cosf(a), 0.78f, 0.34f + 0.12f * sinf(a)}), S({0.08f + 0.14f * cosf(a), 0.46f, 0.33f + 0.12f * sinf(a)}), 0.045f); }
  }
  crest(b, FRILL, 1.0f, 1.92f, 44, [](float x) { return x < 1.52f ? CHEST : x < 1.78f ? N1 : N2; }, [](float x) { return x < 1.6f ? back(x) : mixf(1.72f, 1.46f, (x - 1.6f) / 0.31f); }, 0.085f, 0.030f);
  for (Prim& p : b.prims) if (p.stiff == 16) p.stiff = p.bone == HEAD || p.bone == JAW ? 60 : 24;
  b.skin = [h](V3 p, int mat, int bone) {
    Skin s; float big = fbm(p * 2.1f + V3{2, 7, 3}, 3) - 0.5f; bool limb = bone >= FUL && bone <= HFR, head = bone == HEAD || bone == JAW;
    if (mat == HIDE || mat == BELLY || mat == FRILL) {
      float q = hair(p, limb ? V3{0.05f, -1, 0} : head ? V3{0.9f, -0.5f, 0} : V3{-0.6f, -1, 0}, head ? 26 : 17); s.tone = q * 1.2f + big * 0.5f; s.bump = q * (head ? 0.018f : 0.05f);
      float band = smooth(0.18f, 0.36f, p.x) * smooth(0.98f, 0.80f, p.x); if (!limb && !head && mat != FRILL) { if (band > 0.5f + 0.6f * q) { s.mat = FRILL; s.tone -= 0.38f; } s.tone -= 0.18f * smooth(back(p.x) - 0.35f, back(p.x), p.y); }
      if (limb) s.tone -= 0.42f * smooth(0.65f, 0.2f, p.y); if (mat == BELLY) s.tone += 0.05f - 0.3f * smooth(0.85f, 0.5f, p.y); if (head) { V3 k = h.inv(p); s.tone += 0.10f - 0.35f * smooth(0.45f, 0.7f, k.x); }
    } else if (mat == HORN) { V3 k = h.inv(p); s.tone = -0.10f + 0.55f * smooth(0.95f, 0.25f, k.y) * -0.6f + 0.35f * (fbm(V3{p.x * 30, p.y * 3, 1}, 2) - 0.5f); } else if (mat == HOOF) s.tone = 0.1f; else if (mat == BEAK) s.tone = (fbm(p * 20, 2) - 0.5f) * 0.4f;
    return s; };
  return b;
}
inline std::string js() { return jointsJson(joints(L, NA, NB, SKULL, jawAt(), TAIL[0], TAIL[1], TAIL[2], hornAt())); }
}  // namespace rhino
