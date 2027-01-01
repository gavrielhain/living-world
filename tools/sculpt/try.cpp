// Quick looks while sculpting: try <yaw degrees> <scale> <act> <t> out.ppm  (a plain evening light, for the eye only)
#include "triceratops.h"
static const int RAMP[][8] = {{0},
 {0x1f1a2a,0x36293a,0x4f3a43,0x6b4f4a,0x8a6953,0xa9855f,0xc9a673,0xe9cb92}, {0x2b2230,0x4a3840,0x6b524d,0x8d705c,0xaf9071,0xcdb088,0xe4cda3,0xf6e6c2},
 {0x2a1626,0x4a2230,0x6e3236,0x94473b,0xb86445,0xd58a58,0xeab278,0xf8d8a4}, {0x2c2430,0x4b3d42,0x6f5c56,0x93806c,0xb6a587,0xd5c6a3,0xecdfc0,0xfdf6dd},
 {0x17131f,0x282030,0x3d3040,0x56454e,0x72605e,0x917d70,0xb29d86,0xd6c3a3}, {0x0c0810,0x0c0810,0x140c12,0x3a1d10,0x7a3c14,0xc77a22,0xffd070,0xfff2c0}, {0x17131f,0x282030,0x3d3040,0x56454e,0x72605e,0x917d70,0xb29d86,0xd6c3a3}, {0x120a14,0x1c0f1a,0x2a1622,0x3a1e2a,0x4c2833,0x5e333c,0x704047,0x824e52}};
static int shade(const Px& p, V3 L) { V3 n{p.nx, p.ny, p.nz}; float d = dot(n, L), sky = 0.5f + 0.5f * n.y; float l = (0.14f + 0.20f * sky) * (0.35f + 0.65f * p.ao) + 0.72f * max(0.f, d) * smooth(0.25f, 0.75f, p.ao) + p.tone * 0.24f; int i = (int)clampf(l * 8.2f, 0, 7); return RAMP[p.mat][i]; }
int main(int c, char** v) {
  Body b = trike::build(); Camera cam; cam.scale = atof(v[2]); FINE = cam.scale < 20 ? 0.5f : 1; std::string act = v[3]; int n = atoi(v[4]), up = atoi(v[5]); vector<Art> as; int W = 0, H = 0, oy = 0, ox = 0, dn = 0, rt = 0;
  vector<float> yaws; { char* s = strtok(v[1], ","); while (s) { yaws.push_back(atof(s) * PI / 180); s = strtok(nullptr, ","); } }
  for (float yaw : yaws) for (int i = 0; i < n; i++) { float t = i / (float)n; as.push_back(draw(b, trike::pose(act == "walk" ? trike::walk(t) : trike::idle(t)), yaw, cam, weightOf)); Art& a = as.back(); ox = max(ox, a.ox); oy = max(oy, a.oy); rt = max(rt, a.w - a.ox); dn = max(dn, a.h - a.oy); }
  W = ox + rt + 4; H = oy + dn + 4; int cols = min((int)as.size(), atoi(v[6])), rows = (as.size() + cols - 1) / cols; vector<uint8_t> o(W * cols * H * rows * up * up * 3);
  V3 L = norm({0.62f, 0.52f, 0.60f});
  for (int y = 0; y < H * rows * up; y++) for (int x = 0; x < W * cols * up; x++) { int X = x / up, Y = y / up, k = Y / H * cols + X / W, col = 0x6f6a86; if (k < (int)as.size()) { const Art& a = as[k]; int u = X % W - ox + a.ox - 2, w = Y % H - oy + a.oy - 2; if (w > a.oy) col = 0x5a5068; if (u >= 0 && w >= 0 && u < a.w && w < a.h && a.at(u, w).mat) col = shade(a.at(u, w), L); } size_t i = ((size_t)y * W * cols * up + x) * 3; o[i] = col >> 16; o[i + 1] = col >> 8; o[i + 2] = col; }
  savePng(v[7], W * cols * up, H * rows * up, 3, o); printf("%d x %d each\n", W, H);
}
