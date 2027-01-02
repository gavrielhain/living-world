// Mammuthus primigenius, a grown male. 3.1 m at the shoulder. Facts: docs/facts/ice-age.md
// A high domed head, a dip at the neck, a hump over the shoulders, a back that falls to the tail; tiny ears, a short tail, tusks that go down, out, up and in; long hair that hangs from flanks and belly.
#pragma once
#include "fur.h"
namespace mammoth {
enum Bone { TRUNK, CHEST, N1, HEAD, JAW, T1, T2, FUL, FLL, FHL, FUR, FLR, FHR, HUL, HLL, HAL, HFL, HUR, HLR, HAR, HFR, NO1, NO2, NO3, NO4, NO5, TUSK, BONES };
const V3 HIP{0, 1.95f, 0.38f}, KNEE{0.16f, 1.08f, 0.44f}, ANKLE{-0.04f, 0.42f, 0.43f}, TOE{0.06f, 0.10f, 0.43f};
const V3 SHO{1.62f, 2.02f, 0.42f}, ELB{1.42f, 1.26f, 0.48f}, WRI{1.58f, 0.62f, 0.46f}, HAND{1.60f, 0.10f, 0.46f};
const V3 NECK{1.82f, 2.45f, 0}, SKULL{2.30f, 2.58f, 0}, JAWAT{2.48f, 2.28f, 0};
const V3 NOSE[6] = {{2.98f, 2.26f, 0}, {3.07f, 1.90f, 0}, {3.09f, 1.50f, 0}, {3.06f, 1.10f, 0}, {3.04f, 0.72f, 0}, {3.12f, 0.36f, 0}};
const V3 TAIL[3] = {{-0.78f, 2.02f, 0}, {-0.95f, 1.66f, 0}, {-0.98f, 1.22f, 0}};
inline float back(float x) { if (x > 1.25f) return 3.08f - 0.55f * (x - 1.25f) * (x - 1.25f); float t = clampf((1.25f - x) / 2.0f, 0, 1); return 3.08f - 0.95f * powf(t, 1.35f); }
inline Body build() {
  Body b; b.bones = BONES;
  b.ball(TRUNK, HIDE, {0.35f, 1.82f, 0}, {1.02f, 0.80f, 0.74f}, 0.1f); b.ball(TRUNK, HIDE, {-0.22f, 1.72f, 0}, {0.66f, 0.66f, 0.62f}, 0.25f); b.ball(CHEST, HIDE, {1.28f, 1.98f, 0}, {0.82f, 0.96f, 0.74f}, 0.3f); b.ball(CHEST, HIDE, {1.22f, 2.72f, 0}, {0.52f, 0.36f, 0.30f}, 0.35f); b.ball(TRUNK, HIDE, {0.5f, 1.38f, 0}, {1.05f, 0.42f, 0.62f}, 0.2f);
  b.cone(N1, HIDE, {1.72f, 2.28f, 0}, 0.60f, {2.28f, 2.50f, 0}, 0.46f, 0.25f);
  // the head: a high narrow dome, a straight face, deep sockets of the tusks
  b.ball(HEAD, HIDE, {2.38f, 2.86f, 0}, {0.47f, 0.50f, 0.41f}, 0.14f, rotZ(0.10f)); b.ball(HEAD, FRILL, {2.34f, 3.18f, 0}, {0.31f, 0.20f, 0.28f}, 0.14f); b.cone(HEAD, HIDE, {2.50f, 2.70f, 0}, 0.40f, {2.92f, 2.26f, 0}, 0.25f, 0.14f); b.ball(HEAD, HIDE, {2.42f, 2.46f, 0}, {0.34f, 0.30f, 0.36f}, 0.12f);
  for (int s : {1, -1}) { b.cone(HEAD, HIDE, {2.62f, 2.50f, 0.18f * s}, 0.17f, {2.94f, 2.06f, 0.23f * s}, 0.145f, 0.08f); b.ball(HEAD, HIDE, {2.68f, 2.76f, 0.285f * s}, {0.13f, 0.06f, 0.06f}, 0.04f, rotZ(-0.4f)); b.ball(HEAD, EYE, {2.70f, 2.67f, 0.318f * s}, {0.056f, 0.052f, 0.036f}, 0.004f); b.ball(HEAD, FRILL, {2.14f, 2.60f, 0.47f * s}, {0.17f, 0.29f, 0.05f}, 0.02f, rotY(0.5f * s) * rotZ(0.25f)); }
  b.cone(JAW, BELLY, {2.48f, 2.20f, 0}, 0.20f, {2.80f, 1.94f, 0}, 0.10f, 0.05f);
  for (int i = 0; i < 5; i++) b.cone(NO1 + i, HIDE, NOSE[i], 0.215f - 0.030f * i, NOSE[i + 1], 0.185f - 0.030f * i, 0.05f).stiff = 9; b.ball(NO5, BEAK, {3.15f, 0.30f, 0}, {0.085f, 0.075f, 0.075f}, 0.03f);
  for (int s : {1, -1}) { const V3 P[7] = {{2.90f, 2.10f, 0.22f}, {3.12f, 1.66f, 0.34f}, {3.48f, 1.34f, 0.52f}, {3.94f, 1.28f, 0.68f}, {4.32f, 1.50f, 0.72f}, {4.50f, 1.86f, 0.62f}, {4.48f, 2.20f, 0.44f}}; auto at = [&](float u) { int i = min(5, (int)u); float t = u - i; V3 a = P[max(0, i - 1)], q = P[i], r = P[i + 1], d = P[min(6, i + 2)]; V3 v = q * 2 + (r - a) * t + (a * 2 - q * 5 + r * 4 - d) * (t * t) + (q * 3 - a - r * 3 + d) * (t * t * t); return V3{v.x * 0.5f, v.y * 0.5f, v.z * 0.5f * s}; }; const int N = 24; for (int i = 0; i < N; i++) { float u = i / (float)N, v = (i + 1) / (float)N; b.cone(TUSK, HORN, at(u * 6), 0.125f - 0.095f * powf(u, 1.6f), at(v * 6), 0.125f - 0.095f * powf(v, 1.6f), 0.01f); } }
  b.cone(T1, HIDE, TAIL[0], 0.12f, TAIL[1], 0.075f, 0.1f); b.cone(T2, FRILL, TAIL[1], 0.085f, TAIL[2], 0.03f, 0.05f);
  for (int s : {1, -1}) {
    int h = s > 0 ? HUL : HUR, f = s > 0 ? FUL : FUR; auto S = [&](V3 v) { return V3{v.x, v.y, v.z * s}; };
    b.ball(h, HIDE, S({-0.02f, 1.60f, 0.40f}), {0.47f, 0.66f, 0.30f}, 0.14f, rotZ(0.1f)); b.cone(h, HIDE, S({0.02f, 1.45f, 0.42f}), 0.33f, S(KNEE), 0.25f, 0.1f); b.cone(h + 1, HIDE, S(KNEE), 0.25f, S(ANKLE), 0.20f, 0.1f); b.cone(h + 2, HIDE, S(ANKLE), 0.205f, S({0.02f, 0.14f, 0.43f}), 0.225f, 0.06f); b.cone(h + 3, HIDE, S({0.05f, 0.12f, 0.43f}), 0.19f, S({0.11f, 0.11f, 0.43f}), 0.18f, 0.04f);
    b.ball(CHEST, HIDE, S({1.52f, 2.10f, 0.50f}), {0.36f, 0.66f, 0.24f}, 0.14f, rotZ(0.25f)); b.cone(f, HIDE, S({1.58f, 1.72f, 0.46f}), 0.33f, S(ELB), 0.265f, 0.12f); b.cone(f + 1, HIDE, S(ELB), 0.265f, S(WRI), 0.20f, 0.1f); b.cone(f + 2, HIDE, S(WRI), 0.205f, S({1.61f, 0.14f, 0.46f}), 0.225f, 0.06f);
    for (int i = -1; i < 2; i++) { b.ball(h + 3, HOOF, S({0.255f - abs(i) * 0.05f, 0.07f, 0.43f + i * 0.115f}), {0.055f, 0.055f, 0.058f}, 0.01f); b.ball(f + 2, HOOF, S({1.825f - abs(i) * 0.05f, 0.07f, 0.46f + i * 0.115f}), {0.055f, 0.055f, 0.058f}, 0.01f); }
    // long hair: two rows hang from the flanks, longest under the belly; more on legs, throat and chin
    for (int i = 0; i < 46; i++) { float u = (i + 0.7f * rnd(i, s + 2)) / 46.f, x = -0.74f + 2.52f * u; int bone = x > 0.85f ? CHEST : TRUNK; float side = 0.58f - 0.16f * powf(fabsf(u - 0.5f) * 2, 2.4f), clump = 0.5f + 0.5f * sinf(u * 31 + s + 2 * sinf(u * 9)), y0 = 1.50f + 0.26f * rnd(i, s + 4), y1 = 1.02f - 0.20f * sinf(u * PI) - 0.20f * clump - 0.10f * rnd(i, s); lock(b, bone, BELLY, S({x + 0.05f, y0, side - 0.03f + 0.05f * (y0 - 1.5f)}), S({x - 0.10f + 0.10f * (clump - 0.5f), y1, side - 0.07f}), 0.095f, 0.12f); }
    for (int i = 0; i < 20; i++) { float x = -0.62f + 2.5f * rnd(i, s + 20), y = 1.72f + 0.42f * rnd(i, s + 21); lock(b, x > 0.85f ? CHEST : TRUNK, HIDE, S({x + 0.06f, y, 0.66f - 0.10f * fabsf(x - 0.7f)}), S({x - 0.10f, y - 0.46f, 0.70f - 0.10f * fabsf(x - 0.7f)}), 0.075f, 0.10f); }
    for (int i = 0; i < 7; i++) { float a = i * 0.9f; lock(b, h, HIDE, S({0.05f + 0.24f * cosf(a), 1.05f, 0.43f + 0.2f * sinf(a)}), S({0.02f + 0.24f * cosf(a), 0.62f - 0.1f * rnd(i, 5), 0.43f + 0.2f * sinf(a)}), 0.07f); lock(b, f, HIDE, S({1.50f + 0.24f * cosf(a), 1.20f, 0.47f + 0.2f * sinf(a)}), S({1.50f + 0.25f * cosf(a), 0.74f - 0.1f * rnd(i, 6), 0.47f + 0.2f * sinf(a)}), 0.07f); }
    for (int i = 0; i < 9; i++) lock(b, N1, BELLY, S({1.78f + i * 0.065f, 2.02f + i * 0.02f, 0.30f - i * 0.014f}), S({1.80f + i * 0.06f, 1.44f + 0.03f * i - 0.16f * rnd(i, 8), 0.24f - i * 0.01f}), 0.08f);
    for (int i = 0; i < 5; i++) lock(b, HEAD, FRILL, S({2.30f + i * 0.06f, 3.40f - i * 0.04f, 0.10f + 0.02f * i}), S({2.44f + i * 0.07f, 3.12f - i * 0.05f - 0.1f * rnd(i, 9), 0.25f + 0.02f * i}), 0.065f);
    for (int i = 0; i < 4; i++) lock(b, HEAD, HIDE, S({2.30f + i * 0.09f, 2.42f, 0.33f}), S({2.30f + i * 0.10f, 1.98f - 0.1f * rnd(i, 11), 0.27f}), 0.075f);
  }
  for (int i = 0; i < 6; i++) lock(b, JAW, BELLY, {2.56f + i * 0.045f, 2.10f - i * 0.03f, (i % 2 - 0.5f) * 0.14f}, {2.54f + i * 0.045f, 1.66f - 0.12f * rnd(i, 12), (i % 2 - 0.5f) * 0.12f}, 0.06f);
  for (int i = 0; i < 4; i++) lock(b, T2, FRILL, {-0.97f + i * 0.02f, 1.34f, (i % 2 - 0.5f) * 0.05f}, {-1.0f + i * 0.03f, 0.92f, (i % 2 - 0.5f) * 0.08f}, 0.045f);
  for (Prim& p : b.prims) if (p.stiff == 16) p.stiff = p.bone == HEAD || p.bone == JAW ? 34 : 18;
  b.skin = [](V3 p, int mat, int bone) {
    Skin s; float big = fbm(p * 1.3f + V3{5, 1, 3}, 3) - 0.5f; bool limb = bone >= FUL && bone <= HFR, nose = bone >= NO1 && bone <= NO5;
    if (mat == HIDE || mat == BELLY || mat == FRILL) {
      V3 lie = limb ? V3{0.05f, -1, 0} : bone == HEAD ? V3{0.7f, -0.8f, 0} : nose ? V3{1, 0, 0.3f} : V3{-0.55f, -1, 0}; float h = hair(p, lie, nose ? 16 : 11, nose ? 0.5f : 0.13f); s.tone = h * 1.25f + big * 0.55f; s.bump = h * (nose ? 0.02f : 0.075f);
      if (mat == HIDE && !nose && !limb && bone != HEAD) s.tone += -0.22f * smooth(back(p.x) - 0.75f, back(p.x) - 0.1f, p.y) + 0.26f * smooth(2.1f, 1.5f, p.y); if (limb) s.tone -= 0.30f * smooth(0.95f, 0.35f, p.y); if (nose) s.tone -= 0.10f; if (bone == HEAD) s.tone += 0.14f * smooth(2.95f, 2.5f, p.y);
      if (mat == BELLY) s.tone += 0.12f - 0.30f * smooth(1.35f, 0.85f, p.y); if (limb && p.y < 0.13f) s.mat = HOOF, s.tone = -0.2f;
    } else if (mat == HORN) s.tone = 0.10f + 0.35f * (fbm(V3{p.x * 2.2f, p.y * 2.2f, p.z * 9}, 2) - 0.5f) - 0.35f * smooth(3.25f, 2.95f, p.x); else if (mat == HOOF) s.tone = 0.25f;
    return s; };
  return b;
}
}  // namespace mammoth
