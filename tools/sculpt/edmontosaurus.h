// Edmontosaurus annectens, adult. 11 m long, 2.9 m high at the hips. Facts: docs/facts/edmontosaurus.md
// A long low head with a broad downturned bill, a deep neck, a fleshy crest from the neck to the hips, one row of spikes along the tail, hooves, slender forelegs.
#pragma once
#include "skin.h"
namespace edmo {
enum Bone { TRUNK, CHEST, N1, N2, HEAD, JAW, T1, T2, T3, T4, T5, FUL, FLL, FHL, FUR, FLR, FHR, HUL, HLL, HAL, HFL, HUR, HLR, HAR, HFR, BONES };
const V3 HIP{0, 2.35f, 0.40f}, KNEE{0.60f, 1.56f, 0.56f}, ANKLE{-0.20f, 0.78f, 0.50f}, TOE{0.10f, 0.16f, 0.50f};
const V3 SHO{2.42f, 1.78f, 0.42f}, ELB{2.16f, 1.18f, 0.54f}, WRI{2.44f, 0.46f, 0.47f}, HAND{2.50f, 0.10f, 0.47f};
const V3 NA{2.72f, 2.05f, 0}, NB{3.25f, 2.42f, 0}, SKULL{3.78f, 2.74f, 0}; constexpr float NOD = -0.38f;
const V3 TAIL[6] = {{-0.5f, 2.40f, 0}, {-1.6f, 2.30f, 0}, {-2.8f, 2.18f, 0}, {-4.0f, 2.08f, 0}, {-5.1f, 2.02f, 0}, {-6.15f, 2.02f, 0}};
constexpr float BIG = 1.18f;
inline M34 H() { return move(SKULL) * rotZ(NOD); }
inline V3 jawAt() { return H()(V3{0.06f, -0.16f, 0} * BIG); }
/** The line of the back: height at x. */
inline float back(float x) { if (x > 2.55f) { float t = clampf((x - 2.55f) / 1.15f, 0, 1); return mixf(2.66f, 3.02f, t * t * (3 - 2 * t)); } if (x > -0.4f) return 2.90f - 0.10f * (x - 0.5f) * (x - 0.5f) * 0.62f; float t = (-0.4f - x) / 5.7f; return mixf(2.84f, 2.06f, powf(clampf(t, 0, 1), 0.72f)); }
inline Body build() {
  Body b; b.bones = BONES;
  b.ball(TRUNK, HIDE, {1.05f, 1.98f, 0}, {1.35f, 0.82f, 0.68f}, 0.1f); b.ball(TRUNK, HIDE, {0.1f, 2.34f, 0}, {0.92f, 0.56f, 0.48f}, 0.3f); b.ball(CHEST, HIDE, {2.05f, 1.94f, 0}, {0.72f, 0.72f, 0.52f}, 0.3f); b.ball(TRUNK, HIDE, {1.15f, 1.55f, 0}, {0.95f, 0.45f, 0.54f}, 0.3f);
  b.cone(TRUNK, HIDE, {-0.45f, 2.66f, 0}, 0.17f, {1.2f, 2.66f, 0}, 0.18f, 0.3f); b.cone(CHEST, HIDE, {1.2f, 2.66f, 0}, 0.18f, {2.5f, 2.36f, 0}, 0.24f, 0.3f);
  b.cone(N1, HIDE, {2.30f, 1.98f, 0}, 0.44f, NB, 0.36f, 0.3f); b.cone(N2, HIDE, NB, 0.36f, {3.80f, 2.72f, 0}, 0.235f, 0.2f); b.cone(N2, HIDE, {2.9f, 2.50f, 0}, 0.20f, {3.72f, 2.86f, 0}, 0.13f, 0.2f);
  const float R[6] = {0.50f, 0.40f, 0.29f, 0.195f, 0.115f, 0.035f}; for (int i = 0; i < 5; i++) { b.cone(T1 + i, HIDE, TAIL[i], R[i] * 0.86f, TAIL[i + 1], R[i + 1] * 0.86f, i ? 0.12f : 0.4f); V3 m = mix(TAIL[i], TAIL[i + 1], 0.5f); b.ball(T1 + i, HIDE, m, {len(TAIL[i] - TAIL[i + 1]) * 0.62f, (R[i] + R[i + 1]) * 0.60f, (R[i] + R[i + 1]) * 0.34f}, 0.12f, rotZ(atan2f(TAIL[i].y - TAIL[i + 1].y, TAIL[i].x - TAIL[i + 1].x))); } // deep and narrow
  // ---- the crest: one fleshy sheet from the neck to the hips, cut short by bone so that it bends with the body
  auto crest = [&](int bone, float x0, float x1) { V3 c{(x0 + x1) / 2, back((x0 + x1) / 2), 0}; b.sheet(bone, FRILL, move(c), (x1 - x0) * 0.5f + 0.45f, [=](V3 q) { float x = q.x + c.x, y = q.y + c.y - back(x), top = (0.25f - 0.10f * smooth(2.5f, 3.2f, x)) * smooth(3.72f, 3.2f, x) * smooth(-0.75f, 0.0f, x) + 0.02f * sinf(x * 15); float e = max(max(y - top, -0.25f - y), max(x0 - 0.02f - x, x - x1 - 0.02f)), t = fabsf(q.z) - 0.045f; return (min(max(e, t), 0.f) + sqrtf(max(e, 0.f) * max(e, 0.f) + max(t, 0.f) * max(t, 0.f))) * 0.7f - 0.012f; }, 0.05f); };
  crest(N2, 3.1f, 3.7f); crest(N1, 2.5f, 3.1f); crest(CHEST, 1.4f, 2.5f); crest(TRUNK, -0.7f, 1.4f);
  for (int i = 0; i < 24; i++) { float u = i / 23.f, x = -0.75f - 5.1f * u; int bone = T1; for (int k = 1; k < 5; k++) if (x < TAIL[k].x) bone = T1 + k; float y = back(x) - 0.10f, L = 0.25f * (1 - 0.72f * u); b.cone(bone, FRILL, {x, y, 0}, 0.075f * (1 - 0.5f * u), {x - 0.09f, y + 0.10f + L, 0}, 0.012f, 0.02f); }
  for (int s : {1, -1}) {
    int h = s > 0 ? HUL : HUR, f = s > 0 ? FUL : FUR; auto S = [&](V3 v) { return V3{v.x, v.y, v.z * s}; };
    b.ball(CHEST, HIDE, S({2.12f, 2.08f, 0.42f}), {0.20f, 0.46f, 0.14f}, 0.14f, rotZ(0.5f));
    b.ball(h, HIDE, S({0.10f, 2.06f, 0.48f}), {0.52f, 0.76f, 0.30f}, 0.12f, rotZ(0.52f)); b.ball(h, HIDE, S({0.40f, 1.84f, 0.57f}), {0.28f, 0.50f, 0.22f}, 0.08f, rotZ(0.5f)); b.cone(h, HIDE, S({-0.28f, 2.14f, 0.40f}), 0.31f, S({0.30f, 1.56f, 0.54f}), 0.21f, 0.12f);
    b.cone(h + 1, HIDE, S(KNEE), 0.235f, S(ANKLE), 0.135f, 0.08f); b.ball(h + 1, HIDE, S({0.26f, 1.32f, 0.55f}), {0.21f, 0.36f, 0.20f}, 0.10f, rotZ(-0.8f)); b.cone(h + 2, HIDE, S(ANKLE), 0.145f, S({0.06f, 0.22f, 0.50f}), 0.165f, 0.06f); b.ball(h + 2, HIDE, S({-0.02f, 0.12f, 0.50f}), {0.17f, 0.10f, 0.16f}, 0.05f);
    for (int i = -1; i < 2; i++) { b.cone(h + 3, HIDE, S({0.10f, 0.15f, 0.50f + i * 0.08f}), 0.115f, S({0.30f - abs(i) * 0.05f, 0.11f, 0.50f + i * 0.16f}), 0.095f, 0.05f); b.ball(h + 3, HOOF, S({0.38f - abs(i) * 0.06f, 0.075f, 0.50f + i * 0.19f}), {0.115f, 0.072f, 0.085f}, 0.01f); }
    b.cone(f, HIDE, S({2.40f, 1.86f, 0.42f}), 0.25f, S(ELB), 0.145f, 0.12f); b.cone(f + 1, HIDE, S(ELB), 0.140f, S(WRI), 0.088f, 0.06f); b.cone(f + 2, HIDE, S(WRI), 0.092f, S({2.49f, 0.14f, 0.47f}), 0.085f, 0.04f); b.ball(f + 2, HOOF, S({2.53f, 0.07f, 0.47f}), {0.105f, 0.07f, 0.085f}, 0.02f);
  }
  const M34 h = H(), A = rotZ(NOD); auto P = [&](float x, float y, float z) { return h(V3{x, y, z} * BIG); }; const size_t first = b.prims.size();
  b.ball(HEAD, HIDE, P(0.16f, 0.00f, 0), {0.32f, 0.25f, 0.195f}, 0.10f, A); b.cone(HEAD, HIDE, P(0.28f, 0.01f, 0), 0.205f, P(0.80f, -0.07f, 0), 0.130f, 0.10f); b.ball(HEAD, HIDE, P(0.68f, 0.03f, 0), {0.30f, 0.10f, 0.09f}, 0.06f, A * rotZ(-0.12f));
  b.ball(HEAD, BEAK, P(0.96f, -0.10f, 0), {0.20f, 0.095f, 0.185f}, 0.06f, A * rotZ(-0.30f)); b.ball(HEAD, BEAK, P(1.09f, -0.185f, 0), {0.075f, 0.105f, 0.165f}, 0.04f, A * rotZ(-0.5f));
  for (int s : {1, -1}) { b.ball(HEAD, HIDE, P(0.34f, -0.09f, 0.12f * s), {0.27f, 0.14f, 0.085f}, 0.06f, A * rotZ(-0.1f)); b.ball(HEAD, HIDE, P(0.30f, 0.135f, 0.125f * s), {0.12f, 0.055f, 0.055f}, 0.03f, A); b.ball(HEAD, EYE, P(0.30f, 0.065f, 0.170f * s), {0.054f, 0.050f, 0.038f}, 0.004f, A); }
  b.cone(JAW, HIDE, P(0.08f, -0.20f, 0), 0.155f, P(0.78f, -0.215f, 0), 0.090f, 0.03f); b.ball(JAW, BEAK, P(0.94f, -0.225f, 0), {0.15f, 0.050f, 0.135f}, 0.03f, A * rotZ(-0.2f));
  for (size_t i = first; i < b.prims.size(); i++) { Prim& p = b.prims[i]; if (p.kind == BALL) p.b = p.b * BIG; else { p.ra *= BIG; p.rb *= BIG; } }
  b.skin = [h](V3 p, int mat, int bone) {
    Skin s; Grain g = grain(p, 7.5f);
    if (mat == HIDE) {
      bool limb = bone >= FUL, head = bone == HEAD || bone == JAW; float top = back(p.x);
      s.tone = 0.04f - 0.56f * smooth(top - 0.85f, top, p.y) + g.big * 0.5f + (g.id - 0.5f) * 0.12f;
      if (!limb && !head) { s.tone -= 0.60f * bars(p, 4.4f, 5.2f) * smooth(top - 1.05f, top - 0.4f, p.y); s.tone += 0.28f * smooth(top - 0.8f, top - 1.2f, p.y); }
      if (g.id > 0.66f) s.bump += 0.016f * smooth(0.36f, 0.05f, g.f1); s.bump -= 0.004f * smooth(0.10f, 0.f, g.f2 - g.f1);
      if (bone == N1 || bone == N2 || bone == CHEST) s.bump += folds(p, {2.75f, 1.9f, p.z}, {1, 0.7f, 0}, 0.5f, 26, 0.03f); if (limb || bone == TRUNK) s.bump += folds(p, {0.66f, 1.9f, p.z}, {1, 0.3f, 0}, 0.34f, 26, 0.028f); if (limb) s.bump += folds(p, {2.3f, 1.5f, p.z}, {0.2f, 1, 0}, 0.26f, 30, 0.02f);
      if (bone >= T1 && bone <= T5) s.bump -= 0.010f * powf(0.5f + 0.5f * sinf(p.x * 18), 4.f);
      if (limb) { float was = s.tone - 0.60f * bars(p, 4.4f, 5.2f) * smooth(top - 1.05f, top - 0.4f, p.y); s.tone = mixf(-0.10f + g.big * 0.5f + (g.id - 0.5f) * 0.12f - 0.42f * smooth(1.0f, 0.2f, p.y), was, smooth(1.4f, 2.1f, p.y)); }
      if (!limb && !head && p.x > -0.3f && p.y < 1.24f + 0.26f * fbm(p * 4, 3) + max(0.f, p.x - 2.1f) * 0.62f) s.mat = BELLY;
      if (head) { V3 q = h.inv(p) * (1 / BIG); s.tone = 0.05f + g.big * 0.4f - 0.35f * smooth(0.02f, 0.2f, q.y) - 0.5f * smooth(0.10f, 0.03f, fabsf(q.y - 0.05f + (q.x - 0.3f) * 0.1f)) * smooth(0.0f, 0.15f, q.x) * smooth(0.95f, 0.6f, q.x); if (bone == JAW && q.y < -0.20f + 0.05f * g.big) s.mat = BELLY; if (fabsf(q.y + 0.155f + 0.02f * q.x) < 0.017f && q.x > 0.3f) s.mat = MOUTH; if (q.x > 0.70f && q.x < 0.88f && fabsf(q.y + 0.01f) < 0.035f) { s.tone -= 0.6f; s.bump -= 0.02f; } }
    } else if (mat == FRILL) s.tone = -0.35f + 0.5f * smooth(0.05f, 0.24f, p.y - back(p.x)) + (fbm(p * 5, 2) - 0.5f) * 0.6f; else if (mat == BEAK) s.tone = (fbm(p * 6, 2) - 0.5f) * 0.5f; else if (mat == HOOF) s.tone = 0.05f;
    return s; };
  return b;
}
}  // namespace edmo
