// Tyrannosaurus rex, adult. 12.3 m long, 3.7 m high at the hips. Facts: docs/facts/tyrannosaurus.md
// A deep chest and a heavy level tail balance over the hips; a skull of 1.45 m, wide behind and narrow in front, eyes that look ahead; lips over the teeth; two small strong fingers.
#pragma once
#include "skin.h"
namespace rex {
enum Bone { TRUNK, CHEST, N1, N2, HEAD, JAW, T1, T2, T3, T4, T5, AUL, ALL, AUR, ALR, HUL, HLL, HAL, HFL, HUR, HLR, HAR, HFR, BONES };
const V3 HIP{0, 3.02f, 0.42f}, KNEE{0.74f, 2.02f, 0.58f}, ANKLE{-0.14f, 1.10f, 0.50f}, TOE{0.24f, 0.20f, 0.50f};
const V3 NA{2.62f, 3.10f, 0}, NB{3.12f, 3.52f, 0}, SKULL{3.55f, 3.90f, 0}; constexpr float NOD = -0.10f, GAPE = 0.50f;
const V3 TAIL[6] = {{-0.55f, 3.22f, 0}, {-1.65f, 3.16f, 0}, {-3.0f, 3.02f, 0}, {-4.4f, 2.94f, 0}, {-5.8f, 2.98f, 0}, {-7.2f, 3.12f, 0}};
const V3 SHO{2.30f, 2.42f, 0.56f}, ELB{2.08f, 2.06f, 0.66f};
constexpr float BIG = 1.16f;
inline M34 H() { return move(SKULL) * rotZ(NOD); }
const V3 HINGE{0.10f, -0.20f, 0};
inline V3 jawAt() { return H()(HINGE * BIG); }
inline Body build() {
  Body b; b.bones = BONES;
  b.ball(TRUNK, HIDE, {0.95f, 2.86f, 0}, {1.30f, 0.84f, 0.66f}, 0.1f); b.ball(TRUNK, HIDE, {0.05f, 3.18f, 0}, {0.95f, 0.60f, 0.47f}, 0.3f);
  b.ball(CHEST, HIDE, {1.88f, 2.78f, 0}, {0.92f, 0.86f, 0.66f}, 0.35f); b.ball(CHEST, HIDE, {2.30f, 2.52f, 0}, {0.52f, 0.56f, 0.44f}, 0.3f);
  b.cone(TRUNK, HIDE, {-0.5f, 3.52f, 0}, 0.20f, {0.9f, 3.60f, 0}, 0.20f, 0.3f); b.cone(CHEST, HIDE, {0.9f, 3.60f, 0}, 0.20f, {2.4f, 3.36f, 0}, 0.26f, 0.3f);
  b.cone(TRUNK, HIDE, {0.55f, 2.20f, 0}, 0.16f, {-0.25f, 2.48f, 0}, 0.14f, 0.3f); // the pubic boot under the belly
  b.cone(N1, HIDE, {2.30f, 3.00f, 0}, 0.60f, NB, 0.50f, 0.35f); b.cone(N2, HIDE, NB, 0.50f, {3.60f, 3.88f, 0}, 0.38f, 0.25f); b.cone(N1, HIDE, {2.2f, 2.55f, 0}, 0.36f, {3.25f, 3.30f, 0}, 0.34f, 0.3f);
  const float R[6] = {0.64f, 0.53f, 0.385f, 0.255f, 0.14f, 0.035f}; for (int i = 0; i < 5; i++) { b.cone(T1 + i, HIDE, TAIL[i], R[i], TAIL[i + 1], R[i + 1], i ? 0.12f : 0.4f); }
  b.cone(TRUNK, HIDE, {-0.2f, 2.72f, 0}, 0.40f, {-1.6f, 2.98f, 0}, 0.34f, 0.3f); // the muscle that pulls the leg back
  for (int s : {1, -1}) {
    int h = s > 0 ? HUL : HUR, a = s > 0 ? AUL : AUR; auto S = [&](V3 v) { return V3{v.x, v.y, v.z * s}; };
    b.ball(CHEST, HIDE, S({2.05f, 2.84f, 0.52f}), {0.24f, 0.50f, 0.16f}, 0.15f, rotZ(0.55f));
    b.ball(h, HIDE, S({0.18f, 2.72f, 0.50f}), {0.64f, 0.90f, 0.36f}, 0.12f, rotZ(0.56f)); b.ball(h, HIDE, S({0.52f, 2.48f, 0.60f}), {0.34f, 0.64f, 0.27f}, 0.08f, rotZ(0.50f)); b.cone(h, HIDE, S({-0.28f, 2.84f, 0.42f}), 0.34f, S({0.42f, 2.06f, 0.54f}), 0.24f, 0.12f);
    b.cone(h + 1, HIDE, S(KNEE), 0.29f, S(ANKLE), 0.175f, 0.08f); b.ball(h + 1, HIDE, S({0.34f, 1.76f, 0.57f}), {0.30f, 0.50f, 0.26f}, 0.10f, rotZ(-0.78f));
    b.cone(h + 2, HIDE, S(ANKLE), 0.19f, S(TOE), 0.19f, 0.06f); b.cone(h + 2, HIDE, S({-0.10f, 0.92f, 0.34f}), 0.06f, S({-0.02f, 0.66f, 0.30f}), 0.05f, 0.03f); b.cone(h + 2, HOOF, S({-0.02f, 0.66f, 0.30f}), 0.045f, S({0.06f, 0.54f, 0.28f}), 0.012f, 0.01f);
    for (int i = -1; i < 2; i++) { float yaw = i * 0.34f, L = i ? 0.44f : 0.56f; V3 d{cosf(yaw), 0, sinf(yaw) * 1.f}, o{0.22f, 0.15f, 0.50f + i * 0.07f}; auto Q = [&](float u, float y) { return S({o.x + d.x * u, y, o.z + d.z * u}); }; b.cone(h + 3, HIDE, Q(0, 0.16f), 0.150f, Q(L * 0.6f, 0.13f), 0.120f, 0.06f); b.cone(h + 3, HIDE, Q(L * 0.6f, 0.12f), 0.120f, Q(L, 0.10f), 0.095f, 0.03f); b.cone(h + 3, HOOF, Q(L + 0.03f, 0.13f), 0.065f, Q(L + 0.24f, 0.03f), 0.014f, 0.015f); }
    b.cone(a, HIDE, S(SHO), 0.16f, S(ELB), 0.105f, 0.10f); b.cone(a + 1, HIDE, S(ELB), 0.10f, S({2.34f, 1.96f, 0.62f}), 0.07f, 0.05f); for (int i : {0, 1}) { V3 w{2.34f, 1.95f, 0.60f + i * 0.07f}, e{2.48f, 1.87f - i * 0.02f, 0.58f + i * 0.12f}, c{2.56f, 1.77f, 0.57f + i * 0.13f}; b.cone(a + 1, HIDE, S(w), 0.045f, S(e), 0.036f, 0.02f); b.cone(a + 1, HOOF, S(e), 0.034f, S(c), 0.010f, 0.01f); }
  }
  // ---- head: x along the face, y up
  const M34 h = H(), A = rotZ(NOD); auto P = [&](float x, float y, float z) { return h(V3{x, y, z} * BIG); };
  const size_t first = b.prims.size();
  b.ball(HEAD, HIDE, P(0.24f, 0.06f, 0), {0.42f, 0.37f, 0.34f}, 0.14f, A); // skull behind the eyes
  b.ball(HEAD, HIDE, P(0.84f, 0.07f, 0), {0.64f, 0.285f, 0.205f}, 0.12f, A * rotZ(-0.07f)); b.ball(HEAD, HIDE, P(0.90f, -0.09f, 0), {0.60f, 0.185f, 0.235f}, 0.06f, A * rotZ(0.02f)); // snout, upper lip
  b.ball(HEAD, HIDE, P(1.29f, 0.00f, 0), {0.20f, 0.235f, 0.165f}, 0.08f, A);
  for (int i = 0; i < 5; i++) b.ball(HEAD, HIDE, P(0.66f + i * 0.15f, 0.325f - i * 0.026f, 0), {0.085f, 0.055f, 0.075f}, 0.03f, A); // rough nose ridge
  for (int s : {1, -1}) {
    b.ball(HEAD, HIDE, P(0.14f, -0.06f, 0.26f * s), {0.27f, 0.32f, 0.15f}, 0.08f, A * rotZ(-0.2f)); // jaw muscle
    b.ball(HEAD, HIDE, P(0.50f, 0.325f, 0.195f * s), {0.17f, 0.085f, 0.085f}, 0.04f, A * rotZ(0.25f)); b.ball(HEAD, HIDE, P(0.28f, 0.30f, 0.25f * s), {0.13f, 0.08f, 0.07f}, 0.04f, A); // brow, behind it the second boss
    b.ball(HEAD, EYE, P(0.45f, 0.195f, 0.262f * s), {0.062f, 0.058f, 0.045f}, 0.004f, A * rotY(-0.5f * s));
    for (int i = 0; i < 10; i++) { float u = i / 9.f, x = 0.62f + 0.80f * u, z = (0.165f - 0.10f * u * u * u) * s, L = 0.10f + 0.085f * sinf(PI * min(1.f, u * 1.15f + 0.1f)); b.cone(HEAD, HORN, P(x, -0.17f, z), 0.034f, P(x - 0.025f, -0.20f - L, z * 0.98f), 0.010f, 0.005f); }
  }
  // ---- the lower jaw, sculpted open
  const M34 J = h * about(HINGE * BIG, rotZ(-GAPE)); auto Q = [&](float x, float y, float z) { return J(V3{x, y, z} * BIG); }; const M34 JA = rotZ(NOD - GAPE);
  b.ball(JAW, HIDE, Q(0.34f, -0.32f, 0), {0.42f, 0.20f, 0.26f}, 0.03f, JA); b.cone(JAW, HIDE, Q(0.45f, -0.35f, 0.07f), 0.155f, Q(1.24f, -0.35f, 0.03f), 0.125f, 0.05f); b.cone(JAW, HIDE, Q(0.45f, -0.35f, -0.07f), 0.155f, Q(1.24f, -0.35f, -0.03f), 0.125f, 0.05f);
  b.ball(JAW, TONGUE, Q(0.72f, -0.225f, 0), {0.34f, 0.045f, 0.085f}, 0.01f, JA);
  for (int s : {1, -1}) for (int i = 0; i < 8; i++) { float u = i / 7.f, x = 0.62f + 0.66f * u, z = (0.135f - 0.075f * u * u) * s; b.cone(JAW, HORN, Q(x, -0.25f, z), 0.028f, Q(x - 0.015f, -0.165f + 0.02f * sinf(u * 9), z), 0.008f, 0.004f); }
  b.ball(HEAD, MOUTH, P(0.34f, -0.24f, 0), {0.20f, 0.17f, 0.215f}, 0.02f, A); // the back of the mouth
  for (size_t i = first; i < b.prims.size(); i++) { Prim& p = b.prims[i]; if (p.kind == BALL) p.b = p.b * BIG; else { p.ra *= BIG; p.rb *= BIG; } }
  b.skin = [h, J](V3 p, int mat, int bone) {
    Skin s; Grain g = grain(p, 6.2f);
    if (mat == HIDE) {
      bool leg = bone >= HUL, arm = bone >= AUL && bone < HUL, head = bone == HEAD || bone == JAW; float mid = bone >= T1 && bone <= T5 ? 3.0f : 2.75f;
      s.tone = -0.10f - 0.62f * smooth(mid - 0.5f, mid + 0.55f, p.y) + g.big * 0.5f + (g.id - 0.5f) * 0.12f;
      if (!leg && !head && !arm) { s.tone -= 0.55f * bars(p, 3.1f, 4.6f) * smooth(mid - 0.45f, mid + 0.25f, p.y); s.tone += 0.30f * smooth(mid - 0.1f, mid - 0.7f, p.y); }
      if (g.id > 0.72f) s.bump += 0.020f * smooth(0.34f, 0.05f, g.f1); s.bump -= 0.005f * smooth(0.10f, 0.f, g.f2 - g.f1);
      if (bone == N1 || bone == N2 || bone == CHEST) s.bump += folds(p, {2.85f, 3.0f, p.z}, {1, 0.9f, 0}, 0.55f, 24, 0.035f);
      if (leg || bone == TRUNK) s.bump += folds(p, {0.85f, 2.5f, p.z}, {1, -0.4f, 0}, 0.36f, 24, 0.03f) + folds(p, {-0.1f, 1.05f, p.z}, {0.3f, 1, 0}, 0.24f, 32, 0.018f);
      if (bone >= T1 && bone <= T5) s.bump -= 0.014f * powf(0.5f + 0.5f * sinf(p.x * 15), 4.f);
      if (leg) { float up = smooth(1.9f, 2.75f, p.y), was = s.tone - 0.55f * bars(p, 3.1f, 4.6f) * smooth(mid - 0.45f, mid + 0.25f, p.y); s.tone = -0.15f + g.big * 0.5f + (g.id - 0.5f) * 0.12f - 0.40f * smooth(1.0f, 0.3f, p.y) - 0.4f * bars({p.y * 1.2f, p.x, p.z}, 5, 3) * smooth(2.9f, 2.2f, p.y) * smooth(0.9f, 1.4f, p.y); s.tone = mixf(s.tone, was, up); if (p.y < 1.0f) s.bump -= 0.010f * powf(0.5f + 0.5f * sinf((p.y + p.x * 0.5f) * 46), 4.f); }
      if (!leg && !head && !arm && p.y < 2.14f + 0.26f * fbm(p * 4, 3) && p.x > -0.1f) s.mat = BELLY;
      if (head) { V3 q = (bone == JAW ? J.inv(p) : h.inv(p)) * (1 / BIG); s.tone = -0.14f + g.big * 0.5f + (g.id - 0.5f) * 0.14f - 0.45f * smooth(0.05f, 0.3f, q.y);
        if (bone == HEAD) { float dx = q.x - 0.50f, dy = q.y - 0.335f; if (fabsf(q.z) > 0.10f && dx * dx * 0.4f + dy * dy < 0.0062f) s.mat = FRILL; if (q.x > 1.34f && q.x < 1.43f && q.y > 0.02f && q.y < 0.10f && fabsf(q.z) > 0.05f) { s.tone -= 0.9f; s.bump -= 0.03f; } s.tone -= 0.5f * smooth(0.12f, 0.02f, fabsf(q.x - 0.42f + q.y * 0.5f)) * smooth(0.14f, 0.0f, q.y); if (q.y < -0.205f && fabsf(q.z) < 0.17f && q.x > 0.3f) s.mat = MOUTH; }
        else { if (q.y > -0.275f && fabsf(q.z) < 0.115f && q.x > 0.3f) s.mat = MOUTH; else if (q.y < -0.40f) s.mat = BELLY; }
        s.bump += 0.012f * smooth(0.5f, 0.9f, g.id) * smooth(0.3f, 0.05f, g.f1); }
    } else if (mat == HORN) s.tone = 0.25f; else if (mat == MOUTH) s.tone = 0.1f; else if (mat == HOOF) s.tone = 0.1f;
    return s; };
  return b;
}
}  // namespace rex
