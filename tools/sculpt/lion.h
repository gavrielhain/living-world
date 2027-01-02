// Panthera spelaea, a grown male. 1.2 m at the shoulder, 2.1 m without the tail. Facts: docs/facts/ice-age.md
// Like the lions drawn at Chauvet: no mane, a deep chest, a heavy jaw, round ears, a long tail with a tuft; a thick pale winter coat.
#pragma once
#include "fur.h"
namespace lion {
using namespace quad;
const Limbs L{{0, 0.92f, 0.135f}, {0.23f, 0.64f, 0.18f}, {-0.20f, 0.30f, 0.155f}, {-0.05f, 0.05f, 0.155f}, {1.00f, 0.80f, 0.135f}, {0.82f, 0.56f, 0.165f}, {0.92f, 0.20f, 0.15f}, {0.99f, 0.05f, 0.15f}};
const V3 NA{1.06f, 0.98f, 0}, NB{1.24f, 1.06f, 0}, SKULL{1.40f, 1.12f, 0}; constexpr float NOD = -0.20f, BIG = 1.42f;
const V3 TAIL[5] = {{-0.26f, 0.94f, 0}, {-0.46f, 0.72f, 0}, {-0.60f, 0.48f, 0}, {-0.80f, 0.34f, 0}, {-1.02f, 0.38f, 0}};
inline M34 H() { return move(SKULL) * rotZ(NOD); }
inline V3 jawAt() { return H()(V3{0.07f, -0.07f, 0} * BIG); }
inline float back(float x) { float d = (x - 0.94f) / 0.22f; return 1.075f - 0.03f * sinf((x + 0.2f) * 2.6f) + 0.07f * expf(-d * d); }
inline Body build() {
  Body b; b.bones = BONES;
  b.ball(TRUNK, HIDE, {0.34f, 0.775f, 0}, {0.60f, 0.285f, 0.230f}, 0.06f); b.ball(TRUNK, HIDE, {-0.06f, 0.86f, 0}, {0.29f, 0.225f, 0.195f}, 0.12f); b.ball(CHEST, HIDE, {0.80f, 0.785f, 0}, {0.38f, 0.335f, 0.250f}, 0.12f); b.ball(CHEST, HIDE, {0.92f, 1.01f, 0}, {0.22f, 0.13f, 0.11f}, 0.10f); b.ball(CHEST, HIDE, {1.05f, 0.80f, 0}, {0.18f, 0.25f, 0.18f}, 0.1f);
  b.cone(N1, HIDE, {1.00f, 0.93f, 0}, 0.235f, {1.24f, 1.04f, 0}, 0.200f, 0.1f); b.cone(N2, HIDE, {1.22f, 1.03f, 0}, 0.200f, {1.42f, 1.10f, 0}, 0.165f, 0.08f);
  const M34 h = H(), A = rotZ(NOD); auto P = [&](float x, float y, float z) { return h(V3{x, y, z} * BIG); }; const size_t first = b.prims.size();
  b.ball(HEAD, HIDE, P(0.05f, 0.04f, 0), {0.155f, 0.125f, 0.120f}, 0.05f, A); b.ball(HEAD, HIDE, P(0.14f, 0.045f, 0), {0.12f, 0.085f, 0.085f}, 0.04f, A * rotZ(-0.25f)); b.cone(HEAD, HIDE, P(0.15f, 0.005f, 0), 0.090f, P(0.265f, -0.018f, 0), 0.068f, 0.04f); b.ball(HEAD, BEAK, P(0.322f, 0.020f, 0), {0.024f, 0.022f, 0.036f}, 0.012f, A);
  for (int s : {1, -1}) { b.ball(HEAD, HIDE, P(0.10f, -0.03f, 0.075f * s), {0.11f, 0.075f, 0.055f}, 0.04f, A); b.ball(HEAD, BELLY, P(0.275f, -0.035f, 0.035f * s), {0.062f, 0.044f, 0.040f}, 0.02f, A); b.ball(HEAD, HIDE, P(0.185f, 0.078f, 0.060f * s), {0.045f, 0.018f, 0.022f}, 0.012f, A); b.ball(HEAD, EYE, P(0.195f, 0.055f, 0.073f * s), {0.024f, 0.021f, 0.016f}, 0.003f, A);
    b.ball(HEAD, HIDE, P(-0.015f, 0.150f, 0.095f * s), {0.030f, 0.050f, 0.052f}, 0.02f, A * rotX(0.35f * s)); b.ball(HEAD, FRILL, P(0.012f, 0.155f, 0.100f * s), {0.014f, 0.032f, 0.032f}, 0.006f, A * rotX(0.35f * s)); b.cone(HEAD, HORN, P(0.285f, -0.055f, 0.030f * s), 0.013f, P(0.285f, -0.118f, 0.030f * s), 0.004f, 0.004f); }
  b.cone(JAW, HIDE, P(0.07f, -0.085f, 0), 0.070f, P(0.24f, -0.095f, 0), 0.043f, 0.02f); b.ball(JAW, BELLY, P(0.275f, -0.095f, 0), {0.045f, 0.030f, 0.036f}, 0.02f, A);
  for (size_t i = first; i < b.prims.size(); i++) { Prim& p = b.prims[i]; if (p.kind == BALL) p.b = p.b * BIG; else { p.ra *= BIG; p.rb *= BIG; } }
  for (int i = 0; i < 4; i++) b.cone(min((int)T1 + i, (int)T3), HIDE, TAIL[i], 0.058f - 0.007f * i, TAIL[i + 1], 0.051f - 0.007f * i, 0.03f); for (int i = 0; i < 5; i++) lock(b, T3, FRILL, TAIL[4] + V3{-0.01f, 0, 0}, TAIL[4] + V3{-0.15f, 0.02f + (i - 2) * 0.022f, (i % 2 - 0.5f) * 0.04f}, 0.030f);
  for (int s : {1, -1}) {
    int q = s > 0 ? HUL : HUR, f = s > 0 ? FUL : FUR; auto S = [&](V3 v) { return V3{v.x, v.y, v.z * s}; };
    b.ball(q, HIDE, S({0.05f, 0.80f, 0.135f}), {0.235f, 0.285f, 0.115f}, 0.07f, rotZ(0.6f)); b.cone(q, HIDE, S({0.10f, 0.76f, 0.15f}), 0.135f, S(L.KNEE), 0.098f, 0.06f); b.cone(q + 1, HIDE, S(L.KNEE), 0.094f, S(L.ANKLE), 0.052f, 0.05f); b.ball(q + 1, HIDE, S({0.08f, 0.53f, 0.17f}), {0.075f, 0.13f, 0.05f}, 0.05f, rotZ(-0.9f)); b.cone(q + 2, HIDE, S(L.ANKLE), 0.054f, S({-0.09f, 0.08f, 0.155f}), 0.058f, 0.03f); b.ball(q + 3, HIDE, S({-0.01f, 0.055f, 0.155f}), {0.115f, 0.060f, 0.085f}, 0.03f);
    b.ball(CHEST, HIDE, S({0.92f, 0.86f, 0.150f}), {0.17f, 0.28f, 0.100f}, 0.07f, rotZ(0.3f)); b.cone(f, HIDE, S({0.97f, 0.74f, 0.15f}), 0.140f, S(L.ELB), 0.100f, 0.07f); b.cone(f + 1, HIDE, S(L.ELB), 0.098f, S(L.WRI), 0.069f, 0.04f); b.cone(f + 2, HIDE, S(L.WRI), 0.070f, S({0.95f, 0.07f, 0.15f}), 0.068f, 0.03f); b.ball(f + 3, HIDE, S({1.02f, 0.055f, 0.15f}), {0.125f, 0.064f, 0.096f}, 0.03f);
    for (int i = -1; i < 2; i++) { b.ball(q + 3, HIDE, S({0.075f - abs(i) * 0.02f, 0.042f, 0.155f + i * 0.042f}), {0.034f, 0.036f, 0.022f}, 0.008f); b.ball(f + 3, HIDE, S({1.105f - abs(i) * 0.02f, 0.042f, 0.15f + i * 0.046f}), {0.036f, 0.038f, 0.024f}, 0.008f); }
    for (int i = 0; i < 8; i++) lock(b, i < 5 ? N1 : N2, BELLY, S({1.04f + i * 0.040f, 0.86f + i * 0.020f, 0.07f}), S({1.00f + i * 0.042f, 0.73f + i * 0.022f - 0.03f * rnd(i, s), 0.05f}), 0.034f); for (int i = 0; i < 5; i++) lock(b, HEAD, HIDE, P(0.02f + 0.015f * i, -0.05f, 0.10f * s), P(-0.04f + 0.02f * i, -0.15f, 0.115f * s), 0.032f);
  }
  for (Prim& p : b.prims) if (p.stiff == 16) p.stiff = p.bone == HEAD || p.bone == JAW ? 90 : 38;
  b.skin = [h](V3 p, int mat, int bone) {
    Skin s; float big = fbm(p * 3.1f + V3{3, 2, 1}, 3) - 0.5f; bool limb = bone >= FUL && bone <= HFR, head = bone == HEAD || bone == JAW;
    if (mat == HIDE || mat == BELLY || mat == FRILL) {
      float q = hair(p, limb ? V3{0.05f, -1, 0} : head ? V3{-1, 0.3f, 0} : V3{-1, -0.45f, 0}, 42); s.tone = q * 0.95f + big * 0.45f; s.bump = q * 0.016f; float top = back(p.x);
      if (mat == HIDE && bone <= N2) { s.tone -= 0.30f * smooth(top - 0.16f, top, p.y); if (p.y < 0.60f + 0.04f * q - 0.06f * smooth(0.3f, 0.8f, p.x)) s.mat = BELLY; }
      if (limb) { if (fabsf(p.z) < 0.110f) s.mat = BELLY; s.tone += 0.05f; } if (bone >= T1 && bone <= T3 && mat == HIDE) s.tone -= 0.1f;
      if (head) { V3 k = h.inv(p) * (1 / BIG); if (k.y < -0.05f) s.mat = BELLY; if (fabsf(k.y - 0.030f) < 0.012f && k.x > 0.19f && k.x < 0.25f) s.tone -= 0.6f; if (fabsf(k.y + 0.064f) < 0.008f && k.x > 0.18f) s.mat = MOUTH; if (k.x > 0.27f && k.y > -0.045f && k.y < 0.0f && fabsf(k.z) > 0.03f) s.tone -= (fbm(p * 60, 1) > 0.6f ? 0.6f : 0); if (k.y > 0.10f && k.x < 0.1f) s.tone -= 0.12f; }
      if (limb && p.y < 0.03f) s.tone -= 0.5f;
    } else if (mat == BEAK) s.tone = -0.2f; else if (mat == HORN) s.tone = 0.3f;
    return s; };
  return b;
}
inline std::string js() { return jointsJson(joints(L, NA, NB, SKULL, jawAt(), TAIL[0], TAIL[1], TAIL[2], SKULL)); }
}  // namespace lion
