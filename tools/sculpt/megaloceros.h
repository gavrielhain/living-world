// Megaloceros giganteus, a grown stag. 2 m at the shoulder; antlers 3.4 m across. Facts: docs/facts/ice-age.md
// Long legs, a hump on the withers; after the cave paintings: a pale coat, a dark hump, a dark line along back and side, a dark collar. Palmed antlers that spread to the sides.
#pragma once
#include "fur.h"
namespace mega {
using namespace quad;
const Limbs L{{0, 1.52f, 0.19f}, {0.28f, 1.14f, 0.25f}, {-0.24f, 0.68f, 0.21f}, {-0.10f, 0.06f, 0.21f}, {1.32f, 1.36f, 0.18f}, {1.13f, 1.06f, 0.22f}, {1.26f, 0.56f, 0.20f}, {1.28f, 0.06f, 0.20f}};
const V3 NA{1.44f, 1.60f, 0}, NB{1.78f, 1.92f, 0}, SKULL{2.06f, 2.16f, 0}; constexpr float NOD = -0.42f;
const V3 TAIL[4] = {{-0.46f, 1.62f, 0}, {-0.54f, 1.52f, 0}, {-0.58f, 1.42f, 0}, {-0.59f, 1.32f, 0}};
inline M34 H() { return move(SKULL) * rotZ(NOD); }
inline V3 jawAt() { return H()(V3{0.06f, -0.09f, 0}); }
inline float back(float x) { float d = (x - 1.16f) / 0.36f; return 1.74f + 0.26f * expf(-d * d); }
inline Body build() {
  Body b; b.bones = BONES;
  b.ball(TRUNK, HIDE, {0.38f, 1.40f, 0}, {0.78f, 0.36f, 0.31f}, 0.1f); b.ball(TRUNK, HIDE, {-0.10f, 1.47f, 0}, {0.42f, 0.33f, 0.27f}, 0.2f); b.ball(CHEST, HIDE, {1.08f, 1.38f, 0}, {0.52f, 0.43f, 0.31f}, 0.2f); b.ball(CHEST, FRILL, {1.14f, 1.78f, 0}, {0.30f, 0.20f, 0.13f}, 0.16f); b.ball(CHEST, HIDE, {1.34f, 1.24f, 0}, {0.24f, 0.28f, 0.20f}, 0.15f);
  b.cone(N1, HIDE, {1.30f, 1.55f, 0}, 0.30f, {1.78f, 1.88f, 0}, 0.20f, 0.2f); b.cone(N2, HIDE, {1.74f, 1.86f, 0}, 0.205f, {2.05f, 2.12f, 0}, 0.145f, 0.12f);
  const M34 h = H(), A = rotZ(NOD); auto P = [&](float x, float y, float z) { return h(V3{x, y, z}); };
  b.ball(HEAD, HIDE, P(0.04f, 0.03f, 0), {0.16f, 0.13f, 0.115f}, 0.06f, A); b.cone(HEAD, HIDE, P(0.12f, 0.00f, 0), 0.115f, P(0.44f, -0.035f, 0), 0.068f, 0.05f); b.ball(HEAD, BEAK, P(0.515f, -0.04f, 0), {0.050f, 0.055f, 0.058f}, 0.03f, A);
  for (int s : {1, -1}) { b.ball(HEAD, HIDE, P(0.14f, -0.035f, 0.06f * s), {0.14f, 0.085f, 0.05f}, 0.04f, A); b.ball(HEAD, HIDE, P(0.145f, 0.060f, 0.090f * s), {0.060f, 0.025f, 0.028f}, 0.015f, A); b.ball(HEAD, EYE, P(0.15f, 0.030f, 0.104f * s), {0.031f, 0.029f, 0.018f}, 0.003f, A); b.ball(HEAD, MOUTH, P(0.545f, -0.015f, 0.038f * s), {0.018f, 0.014f, 0.014f}, 0.004f, A); b.ball(HEAD, HIDE, P(-0.13f, 0.07f, 0.20f * s), {0.062f, 0.030f, 0.155f}, 0.02f, A * rotY(0.75f * s) * rotX(-0.45f * s));
    // antlers: a round beam, then a broad hand with points along its front and outer edge
    auto W = [&](float x, float y, float z) { return SKULL + V3{x, y, z * s}; }; horn(b, X, HORN, {W(0.00f, 0.12f, 0.07f), W(-0.10f, 0.28f, 0.17f), W(-0.16f, 0.42f, 0.34f), W(-0.12f, 0.54f, 0.56f)}, 0.055f, 0.058f, 10); horn(b, X, HORN, {W(0.00f, 0.17f, 0.10f), W(0.16f, 0.22f, 0.14f), W(0.26f, 0.34f, 0.17f)}, 0.032f, 0.010f, 6);
    const V3 R0{-0.12f, 0.54f, 0.56f}, R1{-0.26f, 0.92f, 1.40f}; for (int i = 0; i < 9; i++) { float u = i / 8.f; V3 q = mix(R0, R1, u) + V3{0, -0.05f * sinf(u * PI), 0}; float w = 0.07f + 0.24f * sinf(PI * (0.10f + 0.72f * u)); b.ball(X, HORN, W(q.x, q.y, q.z), {w, 0.030f, 0.13f}, 0.04f, rotX(-0.42f * s) * rotZ(0.50f)); }
    for (int i = 0; i < 6; i++) { float u = 0.10f + 0.17f * i; V3 q = mix(R0, R1, u), e = q + V3{0.17f, 0.10f, 0.02f}; horn(b, X, HORN, {W(e.x, e.y, e.z), W(e.x + 0.15f + 0.04f * (i % 2), e.y + 0.12f, e.z + 0.06f), W(e.x + 0.20f + 0.05f * (i % 2), e.y + 0.30f + 0.06f * u, e.z + 0.14f)}, 0.042f, 0.009f, 6); } for (int i = 0; i < 3; i++) { V3 q = R1 + V3{-0.18f + 0.14f * i, -0.06f + 0.05f * i, 0.02f}; horn(b, X, HORN, {W(q.x, q.y, q.z), W(q.x - 0.05f + 0.05f * i, q.y + 0.14f, q.z + 0.16f), W(q.x - 0.08f + 0.08f * i, q.y + 0.34f, q.z + 0.24f)}, 0.042f, 0.009f, 6); } horn(b, X, HORN, {W(-0.24f, 0.60f, 0.72f), W(-0.42f, 0.66f, 0.76f), W(-0.54f, 0.80f, 0.80f)}, 0.036f, 0.009f, 6); }
  b.cone(JAW, HIDE, P(0.06f, -0.09f, 0), 0.075f, P(0.40f, -0.100f, 0), 0.040f, 0.02f); b.ball(JAW, BEAK, P(0.475f, -0.095f, 0), {0.040f, 0.020f, 0.036f}, 0.015f, A);
  for (int i = 0; i < 3; i++) b.cone(T1 + i, i < 2 ? HIDE : FRILL, TAIL[i], 0.050f - 0.008f * i, TAIL[i + 1], 0.040f - 0.010f * i, 0.04f);
  for (int s : {1, -1}) {
    int q = s > 0 ? HUL : HUR, f = s > 0 ? FUL : FUR; auto S = [&](V3 v) { return V3{v.x, v.y, v.z * s}; };
    b.ball(q, HIDE, S({0.03f, 1.34f, 0.19f}), {0.29f, 0.40f, 0.135f}, 0.10f, rotZ(0.48f)); b.cone(q, HIDE, S({0.10f, 1.28f, 0.21f}), 0.145f, S(L.KNEE), 0.090f, 0.1f); b.cone(q + 1, HIDE, S(L.KNEE), 0.090f, S(L.ANKLE), 0.044f, 0.06f); b.ball(q + 1, HIDE, S({0.10f, 1.00f, 0.235f}), {0.10f, 0.19f, 0.065f}, 0.06f, rotZ(-0.85f)); b.ball(q + 1, HIDE, S({-0.265f, 0.71f, 0.21f}), {0.032f, 0.062f, 0.032f}, 0.02f); b.cone(q + 2, HIDE, S(L.ANKLE), 0.045f, S({-0.12f, 0.17f, 0.21f}), 0.034f, 0.03f); b.ball(q + 2, HIDE, S({-0.115f, 0.15f, 0.21f}), {0.044f, 0.042f, 0.042f}, 0.02f); cloven(b, q + 3, {-0.09f, 0.045f, 0.21f}, 0.058f, s);
    b.ball(CHEST, HIDE, S({1.18f, 1.44f, 0.20f}), {0.20f, 0.38f, 0.11f}, 0.10f, rotZ(0.35f)); b.cone(f, HIDE, S({1.26f, 1.26f, 0.20f}), 0.135f, S(L.ELB), 0.088f, 0.1f); b.cone(f + 1, HIDE, S(L.ELB), 0.082f, S(L.WRI), 0.046f, 0.06f); b.ball(f + 1, HIDE, S({1.265f, 0.56f, 0.20f}), {0.048f, 0.065f, 0.048f}, 0.02f); b.cone(f + 2, HIDE, S(L.WRI), 0.044f, S({1.27f, 0.17f, 0.20f}), 0.034f, 0.03f); b.ball(f + 2, HIDE, S({1.27f, 0.15f, 0.20f}), {0.044f, 0.042f, 0.042f}, 0.02f); cloven(b, f + 3, {1.295f, 0.045f, 0.20f}, 0.060f, s);
    for (int i = 0; i < 14; i++) { float u = i / 13.f; V3 q0 = mix(V3{1.42f, 1.34f, 0}, V3{2.0f, 1.99f, 0}, u); lock(b, u < 0.55f ? N1 : N2, BELLY, S({q0.x, q0.y + 0.05f, 0.085f - 0.03f * u}), S({q0.x - 0.05f, q0.y - 0.15f - 0.08f * (1 - u) - 0.05f * rnd(i, s), 0.05f}), 0.045f, 0.05f); }
  }
  crest(b, FRILL, 0.90f, 1.46f, 30, [](float x) { return x < 1.36f ? CHEST : N1; }, [](float x) { return back(x); }, 0.06f, 0.024f);
  for (Prim& p : b.prims) if (p.stiff == 16) p.stiff = p.bone == HEAD || p.bone == JAW ? 80 : 30;
  b.skin = [h](V3 p, int mat, int bone) {
    Skin s; float big = fbm(p * 2.4f + V3{9, 4, 1}, 3) - 0.5f; bool limb = bone >= FUL && bone <= HFR, head = bone == HEAD || bone == JAW, neck = bone == N1 || bone == N2;
    if (mat == HIDE || mat == BELLY || mat == FRILL) {
      float q = hair(p, limb ? V3{0.05f, -1, 0} : head ? V3{-1, 0.2f, 0} : neck ? V3{-0.5f, -1, 0} : V3{-1, -0.5f, 0}, 30); s.tone = q * 0.85f + big * 0.4f + 0.06f; s.bump = q * (neck ? 0.03f : 0.014f); float top = back(p.x);
      if (mat == HIDE && !limb && !head && !neck) { float d = fabsf(p.y - (1.43f + 0.05f * sinf(p.x * 3))) + 0.03f * q; if (d < 0.026f && p.x > -0.1f && p.x < 1.12f) s.mat = FRILL; if (p.y > top - 0.055f) s.mat = FRILL; if (p.y < 1.20f + 0.05f * q) { s.mat = BELLY; } s.tone -= 0.12f * smooth(top - 0.35f, top, p.y); if (p.x < -0.33f && p.y < 1.62f) s.mat = BELLY; }
      if (neck && mat == HIDE) { float t = (p.x - 1.44f) * 0.72f + (p.y - 1.6f) * 0.69f; if (fabsf(t - 0.52f) < 0.055f + 0.05f * q) s.mat = FRILL; if (t < 0.45f) s.tone += 0.1f; }
      if (limb) { s.tone -= 0.28f * smooth(1.05f, 0.5f, p.y); if (mat == HIDE && p.z * (p.z > 0 ? 1 : -1) < 0.17f) s.mat = BELLY; } if (head) { V3 k = h.inv(p); if (bone == JAW || k.y < -0.07f) s.mat = BELLY; s.tone -= 0.3f * smooth(0.3f, 0.48f, k.x); if (fabsf(k.y + 0.07f) < 0.012f && k.x > 0.25f) s.mat = MOUTH; }
    } else if (mat == HORN) s.tone = -0.05f + 0.6f * (fbm(V3{p.x * 9, p.y * 9, p.z * 4}, 3) - 0.5f) + 0.25f * smooth(3.0f, 3.35f, p.y); else if (mat == BEAK) s.tone = -0.3f; else if (mat == HOOF) s.tone = -0.1f;
    return s; };
  return b;
}
inline std::string js() { return jointsJson(joints(L, NA, NB, SKULL, jawAt(), TAIL[0], TAIL[1], TAIL[2], SKULL + V3{0, 0.12f, 0})); }
}  // namespace mega
