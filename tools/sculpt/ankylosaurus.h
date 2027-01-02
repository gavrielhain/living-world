// Ankylosaurus magniventris, adult. 7.6 m long, about 1.7 m high, 2 m wide. Facts: docs/facts/ankylosaurus.md
// Low and very wide, rows of keeled plates, two half rings on the neck, a broad triangular head with four horns, a stiff tail with a club of bone.
#pragma once
#include "skin.h"
namespace anky {
enum Bone { TRUNK, CHEST, NECK, HEAD, JAW, T1, T2, T3, T4, FUL, FLL, FHL, FUR, FLR, FHR, HUL, HLL, HAL, HFL, HUR, HLR, HAR, HFR, BONES };
const V3 HIP{0, 1.22f, 0.58f}, KNEE{0.38f, 0.80f, 0.80f}, ANKLE{-0.10f, 0.38f, 0.74f}, TOE{0.10f, 0.11f, 0.74f};
const V3 SHO{2.28f, 1.04f, 0.58f}, ELB{1.98f, 0.66f, 0.92f}, WRI{2.20f, 0.27f, 0.78f}, HAND{2.32f, 0.09f, 0.78f};
const V3 NECKBASE{2.62f, 1.12f, 0}, SKULL{3.14f, 1.14f, 0}; constexpr float NOD = -0.22f;
const V3 TAIL[5] = {{-0.6f, 1.22f, 0}, {-1.35f, 1.04f, 0}, {-2.1f, 0.86f, 0}, {-2.9f, 0.74f, 0}, {-3.62f, 0.70f, 0}};
inline M34 H() { return move(SKULL) * rotZ(NOD); }
inline V3 jawAt() { return H()(V3{0.04f, -0.12f, 0}); }
inline Body build() {
  Body b; b.bones = BONES;
  b.ball(TRUNK, HIDE, {0.95f, 1.12f, 0}, {1.50f, 0.60f, 1.00f}, 0.1f); b.ball(TRUNK, HIDE, {0.0f, 1.20f, 0}, {0.92f, 0.50f, 0.84f}, 0.3f); b.ball(CHEST, HIDE, {2.02f, 1.10f, 0}, {0.72f, 0.52f, 0.72f}, 0.3f); b.ball(TRUNK, HIDE, {1.0f, 0.80f, 0}, {1.15f, 0.34f, 0.72f}, 0.25f);
  b.cone(NECK, HIDE, {2.35f, 1.12f, 0}, 0.44f, {3.05f, 1.10f, 0}, 0.30f, 0.25f);
  const float R[5] = {0.48f, 0.32f, 0.20f, 0.135f, 0.125f}; for (int i = 0; i < 4; i++) b.cone(T1 + i, HIDE, TAIL[i], R[i], TAIL[i + 1], R[i + 1], i ? 0.10f : 0.4f);
  for (int s : {1, -1}) {
    int f = s > 0 ? FUL : FUR, h = s > 0 ? HUL : HUR; auto S = [&](V3 v) { return V3{v.x, v.y, v.z * s}; };
    b.ball(h, HIDE, S({0.10f, 1.06f, 0.66f}), {0.46f, 0.48f, 0.28f}, 0.14f, rotZ(0.5f)); b.cone(h, HIDE, S({-0.15f, 1.08f, 0.64f}), 0.28f, S(KNEE), 0.21f, 0.10f); b.cone(h + 1, HIDE, S(KNEE), 0.215f, S(ANKLE), 0.155f, 0.08f); b.cone(h + 2, HIDE, S(ANKLE), 0.165f, S({0.0f, 0.16f, 0.74f}), 0.185f, 0.06f); b.ball(h + 3, HIDE, S({0.05f, 0.11f, 0.74f}), {0.25f, 0.12f, 0.22f}, 0.08f);
    for (int i = -1; i < 2; i++) b.ball(h + 3, HOOF, S({0.27f - abs(i) * 0.04f, 0.065f, 0.74f + i * 0.14f}), {0.085f, 0.066f, 0.062f}, 0.01f);
    b.cone(f, HIDE, S({2.22f, 1.06f, 0.58f}), 0.30f, S(ELB), 0.20f, 0.12f); b.cone(f + 1, HIDE, S(ELB), 0.195f, S(WRI), 0.145f, 0.07f); b.cone(f + 2, HIDE, S(WRI), 0.15f, S({2.28f, 0.14f, 0.78f}), 0.165f, 0.05f); b.ball(f + 2, HIDE, S({2.29f, 0.10f, 0.78f}), {0.20f, 0.10f, 0.20f}, 0.06f); for (int i = -2; i < 3; i++) b.ball(f + 2, HOOF, S({2.47f - i * i * 0.02f, 0.055f, 0.78f + i * 0.085f}), {0.062f, 0.055f, 0.042f}, 0.01f);
  }
  const M34 h = H(), A = rotZ(NOD); auto P = [&](float x, float y, float z) { return h(V3{x, y, z}); };
  b.ball(HEAD, HIDE, P(0.14f, 0.04f, 0), {0.34f, 0.205f, 0.36f}, 0.10f, A); b.ball(HEAD, HIDE, P(0.44f, 0.00f, 0), {0.31f, 0.175f, 0.255f}, 0.10f, A * rotZ(-0.14f)); b.ball(HEAD, BEAK, P(0.68f, -0.085f, 0), {0.115f, 0.085f, 0.20f}, 0.04f, A);
  for (int s : {1, -1}) { b.cone(HEAD, HORN, P(-0.04f, 0.13f, 0.27f * s), 0.125f, P(-0.24f, 0.21f, 0.50f * s), 0.020f, 0.05f); b.cone(HEAD, HORN, P(0.10f, -0.08f, 0.29f * s), 0.115f, P(-0.05f, -0.16f, 0.52f * s), 0.020f, 0.05f); b.ball(HEAD, HIDE, P(0.28f, 0.115f, 0.215f * s), {0.11f, 0.065f, 0.075f}, 0.04f, A); b.ball(HEAD, EYE, P(0.32f, 0.045f, 0.275f * s), {0.045f, 0.042f, 0.035f}, 0.004f, A); }
  b.cone(JAW, HIDE, P(0.06f, -0.15f, 0), 0.14f, P(0.50f, -0.165f, 0), 0.11f, 0.03f); b.ball(JAW, BEAK, P(0.62f, -0.17f, 0), {0.11f, 0.05f, 0.15f}, 0.03f, A);
  // ---- armour: plates with a keel, each laid on the skin where it belongs
  Body bare = b; auto plate = [&](int bone, V3 from, V3 dir, float lx, float lz, float tall, float back = 0.25f) { V3 at, n; if (!touch(bare, from, dir, at, n)) return; M34 F = facing(at, n, {1, 0, 0}); b.ball(bone, FRILL, at - n * 0.01f, {lx, tall * 0.42f, lz}, 0.015f, F); b.cone(bone, FRILL, at + F.dir({lx * 0.62f, 0.0f, 0}), lz * 0.30f, at + F.dir({-lx * back * 2, tall, 0}), 0.016f, 0.05f); };
  for (int i = 0; i < 7; i++) { float x = -0.70f + i * 0.50f; int bone = x > 1.65f ? CHEST : TRUNK; float big = 1 - 0.25f * fabsf(i - 3.f) / 3; for (int s : {1, -1}) { plate(bone, {x, 3, 0.20f * s}, {0, -1, 0}, 0.185f * big, 0.13f, 0.10f); plate(bone, {x + 0.24f, 3, 0.58f * s}, {0, -1, 0}, 0.225f * big, 0.18f * big, 0.16f); plate(bone, {x, 2.05f, 2.15f * s}, norm(V3{0, -0.58f, -1.f * s}), 0.235f * big, 0.17f * big, 0.20f); plate(bone, {x + 0.24f, 1.20f, 2.4f * s}, norm(V3{0, -0.08f, -1.f * s}), 0.215f * big, 0.14f, 0.30f * big, 0.55f); } }
  for (int r : {0, 1}) { float x = 2.50f + r * 0.30f; for (int i = 0; i < 6; i++) { float a = (i - 2.5f) * 0.50f; V3 d{0, cosf(a), sinf(a)}; plate(NECK, V3{x, 1.12f, 0} + d * 1.6f, d * -1, 0.14f, 0.125f - r * 0.02f, 0.15f); } }
  for (int i = 0; i < 6; i++) { float x = -0.95f - i * 0.36f; int bone = x < TAIL[2].x ? T3 : x < TAIL[1].x ? T2 : T1; float k = 1 - i * 0.09f; for (int s : {1, -1}) { plate(bone, {x, 2.4f, 0.13f * s}, {0, -1, 0}, 0.11f * k, 0.075f * k, 0.085f * k); plate(bone, {x, TAIL[0].y - 0.1f - i * 0.085f, 1.4f * s}, {0, 0, -1.f * s}, 0.14f * k, 0.085f * k, 0.18f * k, 0.5f); } }
  for (int s : {1, -1}) b.ball(T4, HORN, {-3.60f, 0.72f, 0.19f * s}, {0.30f, 0.185f, 0.225f}, 0.06f); b.ball(T4, HORN, {-3.86f, 0.72f, 0}, {0.15f, 0.14f, 0.19f}, 0.06f); // the club: two great knobs and two small behind
  b.skin = [h](V3 p, int mat, int bone) {
    Skin s; Grain g = grain(p, 8.5f);
    if (mat == HIDE) {
      bool limb = bone >= FUL; s.tone = 0.02f - 0.40f * smooth(0.95f, 1.6f, p.y) + g.big * 0.6f + (g.id - 0.5f) * 0.16f; if (g.id > 0.40f) s.bump += 0.024f * smooth(0.42f, 0.05f, g.f1) * (limb ? 0.4f : 1); s.bump -= 0.006f * smooth(0.10f, 0.f, g.f2 - g.f1);
      if (!limb && bone < T1) s.tone -= 0.4f * bars(p, 3.2f, 4) * smooth(0.9f, 1.3f, p.y); if (limb) { s.tone = -0.15f + g.big * 0.5f - 0.35f * smooth(0.5f, 0.1f, p.y); s.bump += folds(p, {2.1f, 0.85f, p.z}, {0.3f, 1, 0}, 0.25f, 34, 0.02f) + folds(p, {0.3f, 0.95f, p.z}, {0.8f, 1, 0}, 0.25f, 34, 0.02f); }
      if (!limb && bone != HEAD && p.y < 0.66f + 0.24f * fbm(p * 4, 3) && p.x > -0.3f) s.mat = BELLY;
      if (bone == HEAD) { V3 q = h.inv(p); float f1, f2, id; cells(p * 9.f, f1, f2, id); s.tone = 0.25f + (id - 0.5f) * 0.4f - 0.5f * smooth(0.10f, 0.02f, f2 - f1); s.bump = 0.014f * smooth(0.0f, 0.12f, f2 - f1); if (q.x > 0.56f && q.x < 0.65f && fabsf(q.z) > 0.12f && q.y > -0.03f && q.y < 0.04f) s.tone -= 1; if (q.y < -0.10f && q.y > -0.14f && q.x > 0.25f) s.mat = MOUTH; } if (bone == JAW) s.mat = BELLY;
    } else if (mat == FRILL) s.tone = -0.42f + (fbm(p * 3, 2) - 0.5f) * 0.8f; else if (mat == HORN) s.tone = (fbm(p * 7, 3) - 0.5f) * 1.1f + (bone == T4 ? -0.35f : 0.1f), s.bump = bone == T4 ? 0.02f * fbm(p * 9, 2) : 0; else if (mat == BEAK) s.tone = (fbm(p * 6, 2) - 0.5f) * 0.5f;
    return s; };
  return b;
}
}  // namespace anky
