# Art guide

Everything drawn in this project follows this page. Mood: **a glowing, magical young world**.

## Pixels
- One art pixel is always a whole number of screen pixels (4 on the Galaxy A35, a view of about 270x585). No blur, no fractional sizes, no rotation or scaling of finished sprites. While the camera travels between levels a scene may be scaled for a moment; at rest it is always 1:1.
- Creatures are redrawn for every size and heading, never enlarged.

## Palette (`src/art/palette.ts`)
12 ramps of 8 steps, 96 colours. Shadows drift to violet and indigo, lights drift to warm haze.

| Ramp | Used for |
|---|---|
| abyss | deep water, night, space |
| lagoon | shallow and iron-green water |
| ember | heat, lava, vents, cores, hot buttons |
| basalt | young rock, UI panels, main dark outline |
| stone | old rock, mountains |
| ochre | sulphur, desert, pyrite, brass frames |
| coral | microbial film, organelles, warnings |
| mint | membranes, living film, "good" |
| violet | far rock, gypsum, dusk |
| ice | ice, snow, oxygen-age clouds, highlights |
| haze | orange young sky and clouds, text |
| leaf | plants, once evolution makes them |

## Light
- One key light, upper left, always. Under water it is cool and comes from the surface.
- A second, warm light comes only from real sources in the scene (vents, lava, later fires and cities).
- Light moves shades along a ramp. It never adds a colour outside the palette: a last pass turns ramp + shade into one of the 96 colours.

## Shading, outlines, dithering
- Shade a creature as ONE body: one highlight, one shadow side, one rim. Parts never get their own light.
- Selective outline: dark on the shadow side, bright rim on the lit side, none where two parts of a body meet.
- 4x4 ordered dither only in the middle third between two steps, so most areas stay flat and clean. Line art, eyes and UI never dither.
- No plain circles, ellipses or rectangles as creatures or rocks. Rock is sculpted as a height field from many rough lumps, then lit.

## Depth
Four layers: far, middle, main, and a dark frame close to the lens. Far layers lose contrast and drift to the water's colour. Parallax 0.35 / 0.62 / 1 / 1.38.

## Animation
At least 4-8 frames for idle, move, eat, divide, sleep, fight, fear, die. Every action has preparation, action and recovery. Bodies have weight: they squash, lag and settle.

## Moods
| Place or era | Mood |
|---|---|
| Space, young era | black-violet sky, thick orange air, dark green seas |
| Oxygen rising | clouds turn white, rim turns blue, seas turn blue |
| Vent garden | dark water, glowing mouths, colour concentrated on the living crust |
| Inside the rock | violet caves, blue windows, gold seams, small warm lamps |
| Night | everything slides to abyss; only heat keeps its colour |
| Ice | pale plates, dark leads, long blue shadows |

New environments get a row here before they are drawn.

## Review loop
Render a sheet (`node tools/sheet.cjs`), look at it enlarged, score shape, colour, readability, animation and charm from 1 to 10, write down what is wrong, fix, repeat. At least 5 rounds, nothing below 8. Record the rounds in `docs/art/reviews.md`.
