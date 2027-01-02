// bodies <outdir> [name ...]   Writes the skin and joints of every species.
#include "mesh.h"
#include "triceratops.h"
#include "tyrannosaurus.h"
#include "edmontosaurus.h"
#include "ankylosaurus.h"
#include "quetzalcoatlus.h"
#include "mammoth.h"
#include "rhino.h"
#include "bison.h"
#include "megaloceros.h"
#include "lion.h"
int main(int c, char** v) {
  std::string o = std::string(v[1]) + "/"; auto want = [&](const char* n) { if (c < 3) return true; for (int i = 2; i < c; i++) if (!strcmp(v[i], n)) return true; return false; };
  if (want("trike")) { using namespace trike; saveBody(o + "trike.body", build(), {{2.75f, 0.2f, -1.3f}, {5.6f, 3.9f, 1.3f}}, {{0.036f, 0.024f}, {0.075f, 0.05f}}, jointsJson({{"hip", HIP}, {"knee", KNEE}, {"ankle", ANKLE}, {"toe", TOE}, {"shoulder", SHO}, {"elbow", ELB}, {"wrist", WRI}, {"hand", HAND}, {"neck", NECKBASE}, {"skull", SKULL}, {"jaw", headRest()(V3{0.05f, -0.10f, 0})}, {"horn", headRest()(V3{0.46f, 0.30f, 0} * BIG)}, {"t0", {-0.35f, 2.2f, 0}}, {"t1", TAIL[1]}, {"t2", TAIL[2]}, {"t3", TAIL[3]}})); }
  if (want("rex")) { using namespace rex; saveBody(o + "rex.body", build(), {{3.25f, 2.6f, -0.7f}, {5.4f, 4.6f, 0.7f}}, {{0.044f, 0.021f}, {0.085f, 0.045f}}, jointsJson({{"hip", HIP}, {"knee", KNEE}, {"ankle", ANKLE}, {"toe", TOE}, {"n1", NA}, {"n2", NB}, {"skull", SKULL}, {"jaw", jawAt()}, {"t0", {-0.35f, 3.2f, 0}}, {"t1", TAIL[1]}, {"t2", TAIL[2]}, {"t3", TAIL[3]}, {"t4", TAIL[4]}, {"shoulder", SHO}, {"elbow", ELB}})); }
  if (want("edmo")) { using namespace edmo; saveBody(o + "edmo.body", build(), {{3.5f, 1.8f, -0.5f}, {5.2f, 3.3f, 0.5f}}, {{0.040f, 0.022f}, {0.080f, 0.045f}}, jointsJson({{"hip", HIP}, {"knee", KNEE}, {"ankle", ANKLE}, {"toe", TOE}, {"shoulder", SHO}, {"elbow", ELB}, {"wrist", WRI}, {"hand", HAND}, {"n1", NA}, {"n2", NB}, {"skull", SKULL}, {"jaw", jawAt()}, {"t0", {-0.35f, 2.4f, 0}}, {"t1", TAIL[1]}, {"t2", TAIL[2]}, {"t3", TAIL[3]}, {"t4", TAIL[4]}})); }
  if (want("anky")) { using namespace anky; saveBody(o + "anky.body", build(), {{2.95f, 0.5f, -0.8f}, {4.2f, 1.8f, 0.8f}}, {{0.034f, 0.022f}, {0.070f, 0.045f}}, jointsJson({{"hip", HIP}, {"knee", KNEE}, {"ankle", ANKLE}, {"toe", TOE}, {"shoulder", SHO}, {"elbow", ELB}, {"wrist", WRI}, {"hand", HAND}, {"neck", NECKBASE}, {"skull", SKULL}, {"jaw", jawAt()}, {"t0", {-0.4f, 1.22f, 0}}, {"t1", TAIL[1]}, {"t2", TAIL[2]}, {"t3", TAIL[3]}})); }
  if (want("quetz")) { using namespace quetz; saveBody(o + "quetz.body", build(), {{1.45f, 2.2f, -0.4f}, {3.9f, 4.5f, 0.4f}}, {{0.024f, 0.018f}, {0.050f, 0.036f}}, jointsJson({{"hip0", {0, 1.42f, 0}}, {"hip", HIP}, {"knee", KNEE}, {"ankle", ANKLE}, {"toe", TOE}, {"shoulder", SHO}, {"elbow", ELB}, {"wrist", WRI}, {"knuckle", KNU}, {"f1", F1}, {"f2", F2}, {"f3", F3}, {"n1", NA}, {"n2", NB}, {"n3", NC}, {"skull", SKULL}, {"jaw", jawAt()}}), wings); }
  if (want("mammoth")) { using namespace mammoth; saveBody(o + "mammoth.body", build(), {{1.95f, 1.6f, -0.85f}, {4.7f, 3.7f, 0.85f}}, {{0.034f, 0.021f}, {0.060f, 0.040f}}, jointsJson({{"hip", HIP}, {"knee", KNEE}, {"ankle", ANKLE}, {"toe", TOE}, {"shoulder", SHO}, {"elbow", ELB}, {"wrist", WRI}, {"hand", HAND}, {"neck", NECK}, {"skull", SKULL}, {"jaw", JAWAT}, {"t0", TAIL[0]}, {"t1", TAIL[1]}, {"nose0", NOSE[0]}, {"nose1", NOSE[1]}, {"nose2", NOSE[2]}, {"nose3", NOSE[3]}, {"nose4", NOSE[4]}, {"tusk", {2.90f, 2.10f, 0}}})); }
  if (want("rhino")) saveBody(o + "rhino.body", rhino::build(), {{1.75f, 0.2f, -0.35f}, {3.1f, 2.2f, 0.35f}}, {{0.022f, 0.014f}, {0.042f, 0.028f}}, rhino::js());
  if (want("bison")) saveBody(o + "bison.body", bison::build(), {{1.72f, 0.2f, -0.72f}, {2.85f, 2.0f, 0.72f}}, {{0.021f, 0.013f}, {0.040f, 0.026f}}, bison::js());
  if (want("mega")) saveBody(o + "mega.body", mega::build(), {{1.85f, 1.7f, -0.35f}, {2.75f, 2.5f, 0.35f}}, {{0.021f, 0.012f}, {0.038f, 0.024f}}, mega::js());
  if (want("lion")) saveBody(o + "lion.body", lion::build(), {{1.18f, 0.75f, -0.28f}, {2.0f, 1.55f, 0.28f}}, {{0.0135f, 0.0085f}, {0.026f, 0.016f}}, lion::js());
}
