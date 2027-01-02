// A giant azhdarchid, built after Quetzalcoatlus. Wings of 10.5 m. Facts: docs/facts/quetzalcoatlus.md
// Sculpted as it stands on the ground: a small furry body, a neck like a pole, a beak of two metres without teeth, a low crest. It walks on its hands; the long wing finger folds back.
// The wings are a sheet that the phone stretches between arm, finger and leg (bones from S0 on).
#pragma once
#include "mesh.h"
#include "skin.h"
namespace quetz {
enum Bone { TRUNK, CHEST, N1, N2, N3, HEAD, JAW, AUL, ALL, AML, W1L, W2L, W3L, AUR, ALR, AMR, W1R, W2R, W3R, HUL, HLL, HFL, HUR, HLR, HFR, S0, SEND = S0 + 16, BONES = SEND };
const V3 HIP{0, 1.42f, 0.17f}, KNEE{0.34f, 0.98f, 0.24f}, ANKLE{-0.06f, 0.22f, 0.20f}, TOE{0.12f, 0.05f, 0.20f};
const V3 SHO{0.74f, 1.92f, 0.24f}, ELB{0.46f, 1.50f, 0.40f}, WRI{0.92f, 0.86f, 0.34f}, KNU{1.00f, 0.10f, 0.34f};
// the finger, folded: from the knuckle up along the arm and back past the hips
const V3 F1{0.62f, 1.08f, 0.44f}, F2{-0.02f, 1.90f, 0.46f}, F3{-0.62f, 2.52f, 0.40f};
const V3 NA{0.94f, 2.02f, 0}, NB{1.22f, 2.62f, 0}, NC{1.48f, 3.24f, 0}, SKULL{1.72f, 3.78f, 0}; constexpr float NOD = -0.50f;
inline M34 H() { return move(SKULL) * rotZ(NOD); }
inline V3 jawAt() { return H()(V3{0.06f, -0.07f, 0}); }
inline Body build() {
  Body b; b.bones = BONES;
  b.cone(TRUNK, HIDE, {-0.06f, 1.44f, 0}, 0.175f, {0.45f, 1.70f, 0}, 0.25f, 0.1f); b.ball(CHEST, HIDE, {0.62f, 1.78f, 0}, {0.36f, 0.29f, 0.26f}, 0.12f, rotZ(0.5f)); b.cone(TRUNK, HIDE, {-0.10f, 1.42f, 0}, 0.12f, {-0.30f, 1.32f, 0}, 0.03f, 0.08f);
  b.cone(N1, HIDE, {0.74f, 1.88f, 0}, 0.20f, NB, 0.115f, 0.15f); b.cone(N2, HIDE, NB, 0.115f, NC, 0.105f, 0.08f); b.cone(N3, HIDE, NC, 0.105f, {1.76f, 3.80f, 0}, 0.115f, 0.08f);
  const M34 h = H(), A = rotZ(NOD); auto P = [&](float x, float y, float z) { return h(V3{x, y, z}); };
  b.ball(HEAD, HIDE, P(0.14f, 0.03f, 0), {0.25f, 0.155f, 0.115f}, 0.08f, A); b.cone(HEAD, BEAK, P(0.34f, 0.03f, 0), 0.105f, P(1.95f, -0.10f, 0), 0.014f, 0.06f); b.ball(HEAD, BEAK, P(0.62f, 0.075f, 0), {0.42f, 0.085f, 0.055f}, 0.05f, A * rotZ(-0.06f));
  b.sheet(HEAD, FRILL, h * move({0.34f, 0.10f, 0}), 0.55f, [](V3 p) { float e = max(-p.y - 0.06f, p.y - 0.15f * sqrtf(max(0.f, 1 - (p.x / 0.40f) * (p.x / 0.40f))) - 0.02f * p.x), t = fabsf(p.z) - 0.018f; if (fabsf(p.x) > 0.41f) e = max(e, fabsf(p.x) - 0.40f); return (min(max(e, t), 0.f) + sqrtf(max(e, 0.f) * max(e, 0.f) + max(t, 0.f) * max(t, 0.f))) * 0.6f - 0.01f; }, 0.03f);
  for (int s : {1, -1}) b.ball(HEAD, EYE, P(0.20f, 0.055f, 0.100f * s), {0.036f, 0.034f, 0.024f}, 0.003f, A);
  b.cone(JAW, HIDE, P(0.04f, -0.095f, 0), 0.075f, P(0.36f, -0.105f, 0), 0.070f, 0.02f); b.cone(JAW, BEAK, P(0.36f, -0.10f, 0), 0.070f, P(1.88f, -0.145f, 0), 0.012f, 0.04f);
  for (int s : {1, -1}) {
    int a = s > 0 ? AUL : AUR, l = s > 0 ? HUL : HUR; auto S = [&](V3 v) { return V3{v.x, v.y, v.z * s}; };
    b.cone(a, HIDE, S(SHO), 0.145f, S(ELB), 0.105f, 0.08f); b.ball(a, HIDE, S(mix(SHO, ELB, 0.4f)), {0.13f, 0.24f, 0.11f}, 0.05f, rotZ(-0.55f)); b.cone(a + 1, HIDE, S(ELB), 0.095f, S(WRI), 0.062f, 0.04f); b.cone(a + 2, HIDE, S(WRI), 0.066f, S(KNU), 0.050f, 0.03f);
    for (int i = -1; i < 2; i++) { b.cone(a + 2, HOOF, S({1.01f, 0.085f, 0.34f + i * 0.045f}), 0.028f, S({1.14f, 0.045f, 0.34f + i * 0.10f}), 0.020f, 0.015f); b.cone(a + 2, HOOF, S({1.14f, 0.045f, 0.34f + i * 0.10f}), 0.020f, S({1.21f, 0.015f, 0.34f + i * 0.12f}), 0.006f, 0.01f); }
    b.cone(a + 3, HIDE, S(KNU), 0.050f, S(F1), 0.042f, 0.02f); b.cone(a + 4, HIDE, S(F1), 0.042f, S(F2), 0.032f, 0.01f); b.cone(a + 5, HIDE, S(F2), 0.032f, S(F3), 0.014f, 0.01f);
    b.cone(l, HIDE, S(HIP), 0.120f, S(KNEE), 0.072f, 0.06f); b.cone(l + 1, HIDE, S(KNEE), 0.072f, S(ANKLE), 0.042f, 0.03f); b.cone(l + 2, HIDE, S(ANKLE), 0.045f, S(TOE), 0.042f, 0.02f); for (int i = 0; i < 4; i++) b.cone(l + 2, HOOF, S({0.11f, 0.045f, 0.20f + (i - 1.5f) * 0.028f}), 0.022f, S({0.27f, 0.018f, 0.20f + (i - 1.5f) * 0.062f}), 0.009f, 0.01f);
  }
  b.skin = [h](V3 p, int mat, int bone) {
    Skin s; float fur = fbm({p.x * 9, p.y * 9, p.z * 9}, 3) - 0.5f, big = fbm(p * 1.6f, 3) - 0.5f;
    if (mat == HIDE) { bool head = bone == HEAD || bone == JAW; s.tone = 0.05f + big * 0.5f + fur * 0.7f; s.bump = 0.014f * fur; if (bone <= CHEST) s.tone -= 0.35f * smooth(1.55f, 1.95f, p.y - p.x * 0.35f); if (bone >= N1 && bone <= N3) s.tone += 0.15f - 0.35f * bars({p.y, p.x, p.z}, 9, 3); if (head) { V3 q = h.inv(p); s.tone = -0.1f + fur * 0.4f; if (fabsf(q.y - 0.05f) < 0.05f && q.x > 0.06f) s.tone -= 0.5f; }
      if (bone >= AUL && bone <= W3R) s.tone = -0.1f + big * 0.5f + fur * 0.35f; if (bone >= HUL) s.tone = -0.05f + big * 0.5f; }
    else if (mat == BEAK) { V3 q = h.inv(p); s.tone = 0.15f - 0.45f * smooth(0.03f, 0.10f, q.y) + big * 0.4f - 0.5f * smooth(1.3f, 1.9f, q.x); if (bone == HEAD && q.y < -0.055f - 0.03f * q.x) s.mat = MOUTH; }
    else if (mat == FRILL) s.tone = 0.1f + big * 0.9f; else if (mat == HOOF) s.tone = -0.1f;
    return s; };
  return b;
}
/** The sheet of both wings: eight lines across each, every corner given as how far back from the front edge it lies. Fibres run outward, darker patches, a pale edge. */
inline void wings(Mesh& m) {
  const int N = 22, C = 14; for (int s = 0; s < 2; s++) for (int face = 0; face < 1; face++) { uint32_t o = m.v.size();
    for (int i = 0; i <= N; i++) for (int k = 0; k <= C; k++) { float u = i / (float)N * 7, c = k / (float)C; int a = min(6, (int)u); float f = u - a; Vert v{}; v.p = {c, 0.05f * sinf(PI * c) + 0.05f, 0.1f}; v.n = {0, 1, 0}; float w = fbm({u * 1.3f, c * 3.f, s * 1.f}, 3); v.tone = clampf((w - 0.5f) * 0.9f + 0.10f - 0.30f * powf(0.5f + 0.5f * sinf(c * 42 + u * 2.0f), 6.f) + 0.30f * smooth(0.9f, 1, c) - 0.25f * (1 - c), -1, 1); v.ao = 1; v.mat = BELLY; v.bone[0] = S0 + s * 8 + a; v.bone[1] = S0 + s * 8 + a + 1; v.w[0] = 1 - f; v.w[1] = f; m.v.push_back(v); }
    for (int i = 0; i < N; i++) for (int k = 0; k < C; k++) { uint32_t q = o + i * (C + 1) + k, r = q + C + 1; for (uint32_t x : {q, q + 1, r, q + 1, r + 1, r}) m.i.push_back(x); } }
}
}  // namespace quetz
