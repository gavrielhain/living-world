// Triceratops prorsus, adult. Metres. x forward, y up, z to its left. Facts and sources: docs/facts/triceratops.md
// 8.3 m long, hips 2.9 m high, the back highest over the hips, short heavy tail, solid frill, a head of 2.3 m,
// forelimbs under the shoulders with the elbow slightly out, three hooves in front and four behind.
#pragma once
#include "core.h"
#include "mats.h"

namespace trike {
enum Bone { TRUNK, CHEST, NECK, HEAD, JAW, T1, T2, T3, T4, FUL, FLL, FHL, FUR, FLR, FHR, HUL, HLL, HAL, HFL, HUR, HLR, HAR, HFR, HORNS, BONES };
constexpr float L = 8.3f;
// joints at rest (left side; the right is mirrored in z)
const V3 HIP{0, 2.15f, 0.44f}, KNEE{0.50f, 1.38f, 0.62f}, ANKLE{-0.16f, 0.62f, 0.56f}, TOE{0.14f, 0.13f, 0.56f};
const V3 SHO{2.28f, 1.62f, 0.50f}, ELB{1.96f, 1.05f, 0.80f}, WRI{2.20f, 0.42f, 0.68f}, HAND{2.34f, 0.12f, 0.72f};
const V3 SKULL{3.02f, 1.86f, 0}, NECKBASE{2.45f, 1.85f, 0};
const V3 TAIL[5] = {{-0.42f, 2.14f, 0}, {-1.15f, 1.84f, 0}, {-1.85f, 1.48f, 0}, {-2.5f, 1.14f, 0}, {-3.15f, 0.90f, 0}};
constexpr float NOD = -0.50f; // how far the head hangs at rest
inline V3 side(V3 v, int s) { return {v.x, v.y, v.z * s}; }
inline M34 headRest() { return move(SKULL) * rotZ(NOD); }
constexpr float BIG = 1.20f; // size of the head measures below

inline Body build() {
  Body b; b.bones = BONES;
  // ---- trunk: a wide barrel, deep in front of the hips, over a strong pelvis
  b.ball(TRUNK, HIDE, {1.22f, 1.74f, 0}, {1.28f, 0.88f, 0.84f}, 0.1f);
  b.ball(TRUNK, HIDE, {0.15f, 2.10f, 0}, {0.90f, 0.72f, 0.60f}, 0.35f);
  b.ball(TRUNK, HIDE, {1.30f, 1.30f, 0}, {1.05f, 0.50f, 0.66f}, 0.3f); // belly
  b.cone(TRUNK, HIDE, {-0.35f, 2.62f, 0}, 0.24f, {0.55f, 2.74f, 0}, 0.25f, 0.35f); // spine over the hips
  b.cone(TRUNK, HIDE, {0.55f, 2.74f, 0}, 0.25f, {1.7f, 2.50f, 0}, 0.25f, 0.35f);
  b.cone(CHEST, HIDE, {1.7f, 2.50f, 0}, 0.27f, {2.5f, 2.18f, 0}, 0.32f, 0.35f);
  b.ball(CHEST, HIDE, {2.12f, 1.55f, 0}, {0.68f, 0.84f, 0.62f}, 0.3f);
  b.ball(CHEST, HIDE, {2.45f, 1.20f, 0}, {0.42f, 0.42f, 0.40f}, 0.25f); // breast
  for (int s : {1, -1}) {
    b.ball(CHEST, HIDE, {2.02f, 1.95f, 0.60f * s}, {0.27f, 0.56f, 0.20f}, 0.16f, rotZ(0.42f)); // shoulder blade
    b.ball(TRUNK, HIDE, {0.05f, 2.42f, 0.36f * s}, {0.72f, 0.26f, 0.24f}, 0.12f, rotZ(0.05f)); // hip bone under the skin
  }
  // ---- neck, hidden under the shield
  b.cone(NECK, HIDE, {2.35f, 1.85f, 0}, 0.60f, {3.0f, 1.84f, 0}, 0.44f, 0.3f);
  // ---- tail: thick where the great leg muscle begins
  const float R[5] = {0.54f, 0.37f, 0.235f, 0.135f, 0.045f};
  for (int i = 0; i < 4; i++) b.cone(i == 0 ? T1 : T1 + i, HIDE, TAIL[i], R[i], TAIL[i + 1], R[i + 1], i ? 0.10f : 0.4f);
  // ---- limbs
  for (int s : {1, -1}) {
    const int f = s > 0 ? FUL : FUR, h = s > 0 ? HUL : HUR;
    auto S = [&](V3 v) { return side(v, s); };
    b.ball(h, HIDE, S({0.10f, 1.92f, 0.56f}), {0.60f, 0.78f, 0.34f}, 0.10f, rotZ(0.42f)); // thigh
    b.ball(h, HIDE, S({0.36f, 1.66f, 0.66f}), {0.34f, 0.52f, 0.25f}, 0.07f, rotZ(0.45f)); // its front muscle
    b.cone(h, HIDE, S({-0.22f, 1.95f, 0.50f}), 0.36f, S({0.22f, 1.38f, 0.58f}), 0.22f, 0.10f); // its rear muscle
    b.cone(h + 1, HIDE, S(KNEE), 0.275f, S(ANKLE), 0.175f, 0.08f);
    b.ball(h + 1, HIDE, S({0.16f, 1.10f, 0.61f}), {0.22f, 0.36f, 0.21f}, 0.10f, rotZ(-0.70f)); // calf
    b.cone(h + 2, HIDE, S(ANKLE), 0.185f, S({0.03f, 0.22f, 0.56f}), 0.215f, 0.06f);
    b.ball(h + 3, HIDE, S({0.06f, 0.14f, 0.56f}), {0.33f, 0.16f, 0.29f}, 0.10f);
    for (int i = 0; i < 4; i++) b.ball(h + 3, HOOF, S({0.33f - fabsf(i - 1.3f) * 0.055f, 0.08f, 0.56f + (i - 1.5f) * 0.145f}), {0.11f, 0.085f, 0.07f}, 0.01f);
    b.cone(f, HIDE, S({2.24f, 1.66f, 0.56f}), 0.35f, S(ELB), 0.25f, 0.10f);
    b.ball(f, HIDE, S({1.96f, 1.40f, 0.72f}), {0.24f, 0.40f, 0.19f}, 0.08f, rotZ(-0.25f)); // triceps
    b.cone(f + 1, HIDE, S(ELB), 0.235f, S(WRI), 0.165f, 0.07f);
    b.ball(f + 1, HIDE, S({2.08f, 0.86f, 0.78f}), {0.17f, 0.28f, 0.16f}, 0.08f, rotZ(0.25f));
    b.cone(f + 2, HIDE, S(WRI), 0.17f, S({2.28f, 0.17f, 0.71f}), 0.20f, 0.06f);
    b.ball(f + 2, HIDE, S({2.30f, 0.12f, 0.72f}), {0.24f, 0.12f, 0.24f}, 0.07f);
    for (int i = 0; i < 3; i++) b.ball(f + 2, HOOF, S({2.50f - i * 0.04f, 0.07f, 0.64f + i * 0.13f}), {0.09f, 0.075f, 0.065f}, 0.01f); // three hooves, turned a little outward
  }
  // ---- head, in its own axes: x along the face, y out of the forehead
  const M34 H = headRest(); auto h = [&](float x, float y, float z) { return H(V3{x, y, z} * BIG); }; const M34 A = rotZ(NOD);
  b.ball(HEAD, HIDE, h(0.20f, 0.02f, 0), V3{0.50f, 0.31f, 0.33f} * BIG, 0.16f, A);
  b.cone(HEAD, HIDE, h(0.35f, 0.02f, 0), BIG * 0.31f, h(0.98f, -0.06f, 0), BIG * 0.20f, 0.14f);
  b.ball(HEAD, HIDE, h(0.92f, 0.06f, 0), V3{0.36f, 0.20f, 0.15f} * BIG, 0.10f, A * rotZ(-0.12f)); // nose
  b.cone(HEAD, BEAK, h(1.14f, -0.02f, 0), BIG * 0.205f, h(1.34f, -0.20f, 0), BIG * 0.11f, 0.05f);
  b.cone(HEAD, BEAK, h(1.34f, -0.20f, 0), BIG * 0.11f, h(1.37f, -0.36f, 0), BIG * 0.03f, 0.05f); // the hook
  for (int s : {1, -1}) {
    b.ball(HEAD, HIDE, h(0.48f, -0.10f, 0.20f * s), V3{0.36f, 0.20f, 0.14f} * BIG, 0.08f, A * rotZ(-0.15f)); // cheek
    b.cone(HEAD, HIDE, h(0.20f, -0.10f, 0.30f * s), BIG * 0.13f, h(0.10f, -0.34f, 0.44f * s), BIG * 0.035f, 0.06f); // cheek spike
    b.ball(HEAD, HIDE, h(0.50f, 0.25f, 0.20f * s), V3{0.20f, 0.12f, 0.13f} * BIG, 0.06f, A); // brow
    b.ball(HEAD, EYE, h(0.56f, 0.12f, 0.268f * s), V3{0.062f, 0.058f, 0.05f} * BIG, 0.005f, A);
    b.cone(HORNS, HORN, h(0.46f, 0.30f, 0.20f * s), BIG * 0.145f, h(0.60f, 0.62f, 0.27f * s), BIG * 0.108f, 0.05f);
    b.cone(HORNS, HORN, h(0.60f, 0.62f, 0.27f * s), BIG * 0.108f, h(0.86f, 0.92f, 0.33f * s), BIG * 0.070f, 0.02f);
    b.cone(HORNS, HORN, h(0.86f, 0.92f, 0.33f * s), BIG * 0.070f, h(1.22f, 1.14f, 0.35f * s), BIG * 0.012f, 0.02f);
  }
  b.cone(HEAD, HORN, h(0.98f, 0.16f, 0), BIG * 0.115f, h(1.10f, 0.40f, 0), BIG * 0.035f, 0.05f); // nose horn
  b.cone(JAW, HIDE, h(0.10f, -0.22f, 0), BIG * 0.19f, h(0.98f, -0.29f, 0), BIG * 0.12f, 0.04f);
  b.cone(JAW, BEAK, h(1.00f, -0.28f, 0), BIG * 0.125f, h(1.24f, -0.31f, 0), BIG * 0.06f, 0.04f);
  // ---- the shield: a solid sheet of bone, saddle shaped, with little points along its rim
  const M34 F = H * move({0.06f, 0.16f, 0}) * rotZ(2.72f); // x: from the neck to the rim, y: its back, z: sideways
  b.sheet(HEAD, FRILL, F, 1.7f, [](V3 p) {
    float u = p.x - 0.36f, v = p.z, an = atan2f(v, u), r = sqrtf(u * u + v * v * 0.86f);
    float R = 0.80f + 0.06f * cosf(an * 2) + 0.055f * powf(fabsf(cosf(an * 8.5f)), 1.6f) * smooth(2.6f, 1.9f, fabsf(an));
    float bendy = 0.62f * v * v - 0.16f * u * u + 0.06f, th = mixf(0.085f, 0.045f, clampf(r / 0.9f, 0, 1)); // sides swept back, rim a little forward
    float a = fabsf(p.y - bendy) - th, e = r - R; return (min(max(a, e), 0.f) + sqrtf(max(a, 0.f) * max(a, 0.f) + max(e, 0.f) * max(e, 0.f))) * 0.62f - 0.012f;
  }, 0.10f);
  // ---- skin
  b.skin = [H, F](V3 p, int mat, int bone) {
    Skin s;
    if (mat == HIDE) {
      float big = fbm(p * 1.1f + V3{3, 1, 5}, 3) - 0.5f, f1, f2, id; cells(p * 5.2f, f1, f2, id);
      bool limb = bone >= FUL && bone < HORNS; float back = smooth(1.5f, 2.7f, p.y);
      s.tone = -0.62f * back + 0.12f + big * 0.5f + (id - 0.5f) * 0.14f * FINE;
      // dark saddle bars that break up the outline, soft and uneven
      if (!limb && bone != HEAD && bone != JAW) s.tone -= 0.62f * smooth(0.55f, 0.75f, 0.5f + 0.5f * sinf(p.x * 3.9f + fbm(p * 1.6f, 2) * 4.2f)) * smooth(1.35f, 2.0f, p.y); if (!limb && bone != HEAD && bone != JAW) s.tone += 0.30f * smooth(1.7f, 1.15f, p.y);
      // large scales with a raised middle, among small ones
      if (id > 0.70f) s.bump += 0.030f * smooth(0.34f, 0.05f, f1);
      s.bump -= 0.006f * smooth(0.10f, 0.0f, f2 - f1);
      // folds where the skin has to give
      auto fold = [&](V3 c, V3 dir, float wide, float n, float deep) { V3 q = p - c; float t = dot(q, norm(dir)), g = expf(-dot(q, q) / (wide * wide)); s.bump -= deep * g * powf(0.5f + 0.5f * sinf(t * n + fbm(p * 2.4f, 2) * 3), 3.f); };
      float az = fabsf(p.z); V3 m{p.x, p.y, az}; (void)m;
      if (bone == NECK || bone == CHEST) fold({2.75f, 1.5f, p.z}, {1, 0.35f, 0}, 0.55f, 26, 0.035f);
      if (bone == FUL || bone == FUR || bone == CHEST) fold({2.05f, 1.15f, p.z}, {0.3f, 1, 0}, 0.34f, 30, 0.030f);
      if (bone == HUL || bone == HUR || bone == TRUNK) fold({0.62f, 1.55f, p.z}, {1, 0.5f, 0}, 0.40f, 24, 0.035f);
      if (bone == HLL || bone == HLR || bone == HAL || bone == HAR) fold({-0.05f, 0.6f, p.z}, {0.2f, 1, 0}, 0.22f, 34, 0.018f);
      if (bone >= T1 && bone <= T4) s.bump -= 0.016f * powf(0.5f + 0.5f * sinf(p.x * 20), 4.f);
      if (!limb && bone != HEAD && p.y < 0.98f + 0.26f * fbm(p * 4, 3) && p.x > 0.1f && p.x < 2.7f) s.mat = BELLY;
      if (bone == HEAD || bone == JAW) { V3 q = H.inv(p) * (1 / BIG); s.tone = 0.05f + big * 0.5f - 0.35f * smooth(0.0f, 0.3f, q.y) + (id - 0.5f) * 0.14f * FINE;
        if (bone == HEAD && fabsf(q.x - 1.02f) < 0.085f && fabsf(q.y - 0.02f) < 0.06f) { s.tone -= 0.9f; s.bump -= 0.03f; } // nostril
        if (q.y > -0.255f && q.y < -0.19f && q.x > 0.35f) s.mat = MOUTH; }
      if (limb) { float was = s.tone - 0.62f * smooth(0.55f, 0.75f, 0.5f + 0.5f * sinf(p.x * 3.9f + fbm(p * 1.6f, 2) * 4.2f)) * smooth(1.35f, 2.0f, p.y); s.tone = mixf(-0.30f + big * 0.5f + (id - 0.5f) * 0.14f * FINE - 0.35f * smooth(0.6f, 0.1f, p.y), was, smooth(1.3f, 2.1f, p.y)); }
    } else if (mat == FRILL) {
      V3 q = F.inv(p); float u = q.x - 0.36f, r = sqrtf(u * u + q.z * q.z * 0.86f), an = atan2f(q.z, u), f1, f2, id; cells(p * 6.5f, f1, f2, id);
      float rim = smooth(0.66f, 0.76f, r), mid = smooth(0.30f, 0.05f, r);
      s.tone = 0.10f + (id - 0.5f) * 0.16f * FINE + 0.45f * rim - 0.45f * mid;
      // two dark marks with a pale ring, and dark rays between the points of the rim: a display no fossil can confirm
      float d = sqrtf((u - 0.22f) * (u - 0.22f) + (fabsf(q.z) - 0.40f) * (fabsf(q.z) - 0.40f));
      s.tone -= 1.1f * smooth(0.17f, 0.12f, d); s.tone += 0.35f * smooth(0.07f, 0.02f, fabsf(d - 0.22f));
      s.tone -= 0.6f * smooth(0.55f, 0.85f, 0.5f + 0.5f * cosf(an * 8.5f + PI)) * smooth(0.52f, 0.62f, r);
      s.bump -= 0.005f * FINE * smooth(0.10f, 0.f, f2 - f1); if (q.y > 0.62f * q.z * q.z) s.tone -= 0.25f;
    } else if (mat == HORN) { V3 q = H.inv(p) * (1 / BIG); float t = fabsf(q.z) > 0.1f ? (q.y - 0.3f) / 0.85f : (q.y - 0.16f) / 0.25f; s.tone = mixf(-0.25f, 0.55f, clampf(t, 0, 1)) - 0.9f * smooth(0.86f, 1.0f, t); s.bump = -0.006f * powf(0.5f + 0.5f * sinf(t * 40), 3.f); }
    else if (mat == BEAK) s.tone = (fbm(p * 5, 2) - 0.5f) * 0.5f;
    return s;
  };
  return b;
}

// ------------------------------------------------------------------ how it moves
/** Everything that a pose may ask for. Feet are given in the animal's own space; 0 means standing. */
struct Stance {
  V3 body{}; float pitch = 0, roll = 0, sway = 0; // trunk
  float chest = 0, neck = 0, neckYaw = 0, nod = 0, turn = 0, tilt = 0, jaw = 0, breath = 0; // front end
  float tail = 0, tailUp = 0, tailWave = 0, wavePhase = 0;
  V3 foot[4]{}; float curl[4]{}; // left hind, left fore, right hind, right fore: shift of the sole, and how far the foot is folded
};
inline Pose pose(const Stance& q) {
  Pose m(BONES); V3 hips{0, 2.1f, 0};
  M34 T = move(q.body) * about(hips, rotY(q.sway) * rotX(q.roll) * rotZ(q.pitch));
  // breathing: the ribs widen, drawn as a tiny lift of the chest
  m[TRUNK] = T; m[CHEST] = T * about({1.4f, 2.0f, 0}, rotZ(q.chest)) * move({0, q.breath, 0});
  M34 N = m[CHEST] * about(NECKBASE, rotY(q.neckYaw) * rotZ(q.neck)); m[NECK] = N;
  m[HEAD] = N * about(SKULL, rotY(q.turn) * rotZ(q.nod) * rotX(q.tilt));
  const M34 H = headRest(); V3 hinge = H(V3{0.05f, -0.10f, 0}); m[JAW] = m[HEAD] * about(hinge, rotZ(-q.jaw));
  M34 K = T; V3 at[4] = {{-0.35f, 2.2f, 0}, TAIL[1], TAIL[2], TAIL[3]};
  for (int i = 0; i < 4; i++) { K = K * about(at[i], rotY(q.tail * 0.3f + q.tailWave * sinf(q.wavePhase - i * 0.7f)) * rotZ(-q.tailUp * (i ? 0.25f : 0.5f))); m[T1 + i] = K; }
  for (int i = 0; i < 4; i++) {
    int s = i < 2 ? 1 : -1; bool hind = i % 2 == 0; auto S = [&](V3 v) { return side(v, s); };
    if (hind) {
      int u = s > 0 ? HUL : HUR; V3 hip = T(S(HIP)), toe = S(TOE) + q.foot[i]; M34 F = move(q.foot[i]) * about(S(TOE), rotZ(-q.curl[i])); V3 ank = F(S(ANKLE));
      (void)toe; V3 kn = bend(hip, ank, len(KNEE - HIP), len(ANKLE - KNEE), T.dir(S({1, 0.1f, 0.22f})));
      V3 P = S({0.3f, 0, 1}); V3 Pp = T.dir(P);
      m[u] = frame(hip, kn, Pp) * inverse(frame(S(HIP), S(KNEE), P)); m[u + 1] = frame(kn, ank, Pp) * inverse(frame(S(KNEE), S(ANKLE), P));
      m[u + 2] = F; m[u + 3] = move(q.foot[i]) * about(S({0.30f, 0.05f, 0.56f}), rotZ(-q.curl[i] * 0.55f)); if (q.curl[i] < 0.02f) m[u + 3] = F;
    } else {
      int u = s > 0 ? FUL : FUR; M34 C = m[CHEST]; V3 sh = C(S(SHO)); M34 F = move(q.foot[i]) * about(S(HAND), rotZ(-q.curl[i])); V3 wr = F(S(WRI));
      V3 el = bend(sh, wr, len(ELB - SHO), len(WRI - ELB), C.dir(S({-1, -0.1f, 0.75f}))); V3 P = S({0.3f, 0, 1}), Pp = C.dir(P);
      m[u] = frame(sh, el, Pp) * inverse(frame(S(SHO), S(ELB), P)); m[u + 1] = frame(el, wr, Pp) * inverse(frame(S(ELB), S(WRI), P)); m[u + 2] = F;
    }
  }
  return m;
}
/** One leg's part in a walk: planted while the ground passes under it, then lifted and carried forward. u in 0..1. */
inline void step(float u, float stride, float duty, float lift, float fold, V3& foot, float& curl) {
  u -= floorf(u); float reach = stride * duty;
  if (u < duty) { float t = u / duty; foot = {reach * (0.5f - t), 0, 0}; curl = 0.55f * fold * smooth(0.84f, 1.f, t); foot.y = 0.02f * smooth(0.9f, 1.f, t); }
  else { float t = (u - duty) / (1 - duty), e = t * t * (3 - 2 * t); foot = {reach * (e - 0.5f), lift * sinf(PI * powf(t, 0.8f)), 0}; curl = fold * (0.55f * (1 - t) + 1.1f * sinf(PI * t) * (1 - t * 0.5f)) * (1 - smooth(0.8f, 1, t)); }
}
constexpr float WALK_STRIDE = 2.5f;
inline Stance walk(float t) {
  Stance q; const float ph[4] = {0, 0.25f, 0.5f, 0.75f}; // left hind, left fore, right hind, right fore
  for (int i = 0; i < 4; i++) step(t - ph[i], WALK_STRIDE, 0.68f, i % 2 ? 0.24f : 0.20f, i % 2 ? 0.9f : 0.7f, q.foot[i], q.curl[i]);
  float w = t * 2 * PI; q.body = {0, -0.06f + 0.030f * cosf(2 * w + 0.6f), 0.05f * sinf(w + 0.5f)}; q.pitch = 0.014f * sinf(2 * w); q.roll = 0.025f * sinf(w + 0.4f); q.sway = 0.03f * cosf(w);
  q.chest = 0.016f * sinf(2 * w + 1.9f); q.nod = 0.05f * sinf(2 * w - 0.5f); q.neck = -0.03f + 0.03f * sinf(2 * w + 0.5f); q.turn = -0.035f * cosf(w); q.tailWave = 0.10f; q.wavePhase = w; q.tail = 0.02f; return q;
}
inline Stance idle(float t) { Stance q; float w = t * 2 * PI; q.breath = 0.018f * sinf(w); q.nod = 0.03f * sinf(w - 0.7f); q.neck = 0.015f * sinf(w - 0.3f); q.tailWave = 0.05f; q.wavePhase = w; q.turn = 0.05f * sinf(w); return q; }
/** Cropping low plants: the head goes down, tears with a pull, and chews. */
inline Stance graze(float t) { Stance q = idle(t); float w = t * 2 * PI, pull = smooth(0.05f, 0.15f, t) * smooth(0.34f, 0.2f, t); q.pitch = -0.035f; q.chest = -0.10f; q.neck = -0.36f + 0.05f * sinf(w) + 0.10f * pull; q.nod = -0.16f + 0.12f * pull; q.turn = 0.10f * sinf(w + 0.6f); q.tilt = 0.10f * pull; q.jaw = t < 0.08f ? 0.16f : 0.05f + 0.05f * sinf(w * 4); q.foot[1] = {0.22f, 0, 0.06f}; q.foot[3] = {-0.12f, 0, 0}; return q; }
/** Drinking: lower still, the forelegs apart. */
inline Stance drink(float t) { Stance q = idle(t); float w = t * 2 * PI; q.body = {0, -0.04f, 0}; q.pitch = -0.075f; q.chest = -0.14f; q.neck = -0.50f; q.nod = -0.10f + 0.03f * sinf(w * 2); q.jaw = 0.06f + 0.04f * sinf(w * 3); q.foot[1] = {0.20f, 0, 0.16f}; q.foot[3] = {0.12f, 0, -0.16f}; return q; }
/** From one stance to another. Feet go one after the other, each lifted on its way. */
inline Stance blend(const Stance& a, const Stance& b, float t) {
  Stance q; float e = smooth(0, 1, t); auto M = [&](float x, float y) { return mixf(x, y, e); };
  q.body = mix(a.body, b.body, e); q.pitch = M(a.pitch, b.pitch); q.roll = M(a.roll, b.roll); q.sway = M(a.sway, b.sway); q.chest = M(a.chest, b.chest); q.neck = M(a.neck, b.neck); q.neckYaw = M(a.neckYaw, b.neckYaw); q.nod = M(a.nod, b.nod); q.turn = M(a.turn, b.turn); q.tilt = M(a.tilt, b.tilt); q.jaw = M(a.jaw, b.jaw); q.breath = M(a.breath, b.breath); q.tail = M(a.tail, b.tail); q.tailUp = M(a.tailUp, b.tailUp); q.tailWave = M(a.tailWave, b.tailWave); q.wavePhase = a.wavePhase;
  const float at[4] = {0.0f, 0.22f, 0.44f, 0.62f}; for (int i = 0; i < 4; i++) { float u = clampf((t - at[i]) / 0.38f, 0, 1), v = smooth(0, 1, u); q.foot[i] = mix(a.foot[i], b.foot[i], v); float far = len(a.foot[i] - b.foot[i]); q.foot[i].y += min(0.16f, far * 0.35f) * sinf(PI * u); q.curl[i] = mixf(a.curl[i], b.curl[i], v) + min(0.4f, far) * sinf(PI * u); }
  return q;
}
}  // namespace trike
