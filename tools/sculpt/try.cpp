// Quick looks while sculpting: try <yaw degrees> <scale> <act> <t> out.ppm  (a plain evening light, for the eye only)
#include "triceratops.h"
#include "preview.h"
int main(int c, char** v) {
  Body b = trike::build(); Camera cam; cam.scale = atof(v[2]); FINE = cam.scale < 20 ? 0.5f : 1; std::string act = v[3]; int n = atoi(v[4]), up = atoi(v[5]); vector<Art> as; int W = 0, H = 0, oy = 0, ox = 0, dn = 0, rt = 0;
  vector<float> yaws; { char* s = strtok(v[1], ","); while (s) { yaws.push_back(atof(s) * PI / 180); s = strtok(nullptr, ","); } }
  for (float yaw : yaws) for (int i = 0; i < n; i++) { float t = i / (float)n; as.push_back(draw(b, trike::pose(act == "walk" ? trike::walk(t) : act == "graze" ? trike::graze(t) : act == "drink" ? trike::drink(t) : trike::idle(t)), yaw, cam, weightOf)); Art& a = as.back(); ox = max(ox, a.ox); oy = max(oy, a.oy); rt = max(rt, a.w - a.ox); dn = max(dn, a.h - a.oy); }
  W = ox + rt + 4; H = oy + dn + 4; int cols = min((int)as.size(), atoi(v[6])), rows = (as.size() + cols - 1) / cols; vector<uint8_t> o(W * cols * H * rows * up * up * 3);
  V3 L = norm({0.62f, 0.52f, 0.60f});
  for (int y = 0; y < H * rows * up; y++) for (int x = 0; x < W * cols * up; x++) { int X = x / up, Y = y / up, k = Y / H * cols + X / W, col = 0x6f6a86; if (k < (int)as.size()) { const Art& a = as[k]; int u = X % W - ox + a.ox - 2, w = Y % H - oy + a.oy - 2; if (w > a.oy) col = 0x5a5068; if (u >= 0 && w >= 0 && u < a.w && w < a.h && a.at(u, w).mat) col = shade(a.at(u, w), L); } size_t i = ((size_t)y * W * cols * up + x) * 3; o[i] = col >> 16; o[i + 1] = col >> 8; o[i + 2] = col; }
  savePng(v[7], W * cols * up, H * rows * up, 3, o); printf("%d x %d each\n", W, H);
}
