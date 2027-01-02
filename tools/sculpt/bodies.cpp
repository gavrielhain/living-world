// bodies <outdir> [name ...]   Writes the skin and joints of every species.
#include "mesh.h"
#include "triceratops.h"
#include "tyrannosaurus.h"
#include "edmontosaurus.h"
#include "ankylosaurus.h"
#include "quetzalcoatlus.h"
int main(int c, char** v) {
  std::string o = std::string(v[1]) + "/"; auto want = [&](const char* n) { if (c < 3) return true; for (int i = 2; i < c; i++) if (!strcmp(v[i], n)) return true; return false; };
  if (want("trike")) { using namespace trike; saveBody(o + "trike.body", build(), {{2.75f, 0.2f, -1.3f}, {5.6f, 3.9f, 1.3f}}, {{0.036f, 0.024f}, {0.075f, 0.05f}}, jointsJson({{"hip", HIP}, {"knee", KNEE}, {"ankle", ANKLE}, {"toe", TOE}, {"shoulder", SHO}, {"elbow", ELB}, {"wrist", WRI}, {"hand", HAND}, {"neck", NECKBASE}, {"skull", SKULL}, {"jaw", headRest()(V3{0.05f, -0.10f, 0})}, {"horn", headRest()(V3{0.46f, 0.30f, 0} * BIG)}, {"t0", {-0.35f, 2.2f, 0}}, {"t1", TAIL[1]}, {"t2", TAIL[2]}, {"t3", TAIL[3]}})); }
  if (want("rex")) { using namespace rex; saveBody(o + "rex.body", build(), {{3.25f, 2.6f, -0.7f}, {5.4f, 4.6f, 0.7f}}, {{0.044f, 0.021f}, {0.085f, 0.045f}}, jointsJson({{"hip", HIP}, {"knee", KNEE}, {"ankle", ANKLE}, {"toe", TOE}, {"n1", NA}, {"n2", NB}, {"skull", SKULL}, {"jaw", jawAt()}, {"t0", {-0.35f, 3.2f, 0}}, {"t1", TAIL[1]}, {"t2", TAIL[2]}, {"t3", TAIL[3]}, {"t4", TAIL[4]}, {"shoulder", SHO}, {"elbow", ELB}})); }
  if (want("edmo")) { using namespace edmo; saveBody(o + "edmo.body", build(), {{3.5f, 1.8f, -0.5f}, {5.2f, 3.3f, 0.5f}}, {{0.040f, 0.022f}, {0.080f, 0.045f}}, jointsJson({{"hip", HIP}, {"knee", KNEE}, {"ankle", ANKLE}, {"toe", TOE}, {"shoulder", SHO}, {"elbow", ELB}, {"wrist", WRI}, {"hand", HAND}, {"n1", NA}, {"n2", NB}, {"skull", SKULL}, {"jaw", jawAt()}, {"t0", {-0.35f, 2.4f, 0}}, {"t1", TAIL[1]}, {"t2", TAIL[2]}, {"t3", TAIL[3]}, {"t4", TAIL[4]}})); }
  if (want("anky")) { using namespace anky; saveBody(o + "anky.body", build(), {{2.95f, 0.5f, -0.8f}, {4.2f, 1.8f, 0.8f}}, {{0.034f, 0.022f}, {0.070f, 0.045f}}, jointsJson({{"hip", HIP}, {"knee", KNEE}, {"ankle", ANKLE}, {"toe", TOE}, {"shoulder", SHO}, {"elbow", ELB}, {"wrist", WRI}, {"hand", HAND}, {"neck", NECKBASE}, {"skull", SKULL}, {"jaw", jawAt()}, {"t0", {-0.4f, 1.22f, 0}}, {"t1", TAIL[1]}, {"t2", TAIL[2]}, {"t3", TAIL[3]}})); }
  if (want("quetz")) { using namespace quetz; saveBody(o + "quetz.body", build(), {{1.45f, 2.2f, -0.4f}, {3.9f, 4.5f, 0.4f}}, {{0.024f, 0.018f}, {0.050f, 0.036f}}, jointsJson({{"hip0", {0, 1.42f, 0}}, {"hip", HIP}, {"knee", KNEE}, {"ankle", ANKLE}, {"toe", TOE}, {"shoulder", SHO}, {"elbow", ELB}, {"wrist", WRI}, {"knuckle", KNU}, {"f1", F1}, {"f2", F2}, {"f3", F3}, {"n1", NA}, {"n2", NB}, {"n3", NC}, {"skull", SKULL}, {"jaw", jawAt()}}), wings); }
}
