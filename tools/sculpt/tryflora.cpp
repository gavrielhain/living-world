#include "flora.h"
#include "preview.h"
int main(int c, char** v) { float S = atof(v[1]); std::string w = v[2]; vector<Art> a;
  if (w == "trees") a = {broadleaf(S, 3, 17, 1, LEAF), broadleaf(S, 8, 14, 1.15f, LEAF2, 0.15f), broadleaf(S, 21, 20, 0.85f, LEAF3), conifer(S, 5, 27), conifer(S, 9, 22, 1.1f), palm(S, 4, 7)};
  else a = {fern(S, 2, 1.1f, 11), fern(S, 7, 0.7f, 8), herb(S, 3, 2.4f, 0.8f, LEAF2, 0.24f), herb(S, 5, 1.6f, 1.3f, LEAF, 0.3f), horsetails(S, 6, 1.6f, 1.2f, 26), rock(S, 2, {1.1f, 0.7f, 0.8f}), rock(S, 5, {0.5f, 0.35f, 0.4f}), logArt(S, 3, 5.5f, 0.36f), palm(S, 9, 0.5f)};
  sheet(a, atoi(v[3]), v[4]); }
