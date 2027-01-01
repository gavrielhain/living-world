// Materials: the number is the row of the palette. Keep in step with src/gfx/palette.ts.
#pragma once
enum Mat { NONE, HIDE, BELLY, FRILL, HORN, BEAK, EYE, HOOF, MOUTH, BARK, LEAF, LEAF2, NEEDLE, PALM, FERN, STONE, MUD, SAND, MOSS, CLOUD, HAZE, DEADWOOD, TONGUE, LEAF3 };
inline float weightOf(int m) { return m == EYE ? 3.2f : m == HORN ? 1.35f : m == MOUTH ? 1.1f : 1.f; }
