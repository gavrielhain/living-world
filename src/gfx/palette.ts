/** Every colour in the world. One row per material (the numbers of tools/sculpt/mats.h), eight steps from shadow to sunlight; hue moves from violet shade to golden light. */
const ROWS: string[] = [
  '',
  /* hide   */ '1d192d 32283f 4b3b4e 69555a 8a7365 ab9176 cdb28a f0d4a0',
  /* belly  */ '211c2e 3a303e 584a50 7d6c68 a4917f c8b395 e4d0ab f7e8c8',
  /* frill  */ '2a1626 4a2230 6e3236 94473b b86445 d58a58 eab278 f8d8a4',
  /* horn   */ '2c2430 4b3d42 6f5c56 93806c b6a587 d5c6a3 ecdfc0 fdf6dd',
  /* beak   */ '17131f 282030 3d3040 56454e 72605e 917d70 b29d86 d6c3a3',
  /* eye    */ '0c0810 0c0810 140c12 3a1d10 7a3c14 c77a22 ffd070 fff2c0',
  /* hoof   */ '17131f 282030 3d3040 56454e 72605e 917d70 b29d86 d6c3a3',
  /* mouth  */ '120a14 1c0f1a 2a1622 3a1e2a 4c2833 5e333c 704047 824e52',
  /* bark   */ '1a1422 2c202c 433038 5e4342 7c5a4c 9c765a bd956c ddb886',
  /* leaf   */ '0e1a26 15292d 1f3d33 2f5638 47723c 6a9144 98b352 cdd272',
  /* leaf2  */ '13182a 1b2a33 274036 3c5a39 5b763e 839447 b0b257 e0d079',
  /* needle */ '0b1724 10242c 173633 214c39 33653f 507f47 7a9c54 b0ba6c',
  /* palm   */ '121c28 1b2f32 294a3a 3f6640 5f8548 87a253 b3bf65 dfda88',
  /* fern   */ '101c22 182f2b 244a33 386639 56853f 7fa449 adc05a dadb80',
  /* stone  */ '1d1b2a 312d3c 48424d 625a5e 7f766f 9e9482 bfb398 e0d3b0',
  /* mud    */ '1c1522 30222c 493437 654842 83604e a37c5d c49d72 e3c08d',
  /* sand   */ '2a2030 46343e 66494a 896757 ab8767 caa87b e4c993 f7e6b4',
  /* moss   */ '10202a 1a3330 294c35 42683b 648544 8da351 b9c064 e2dc8a',
  /* cloud  */ '4a3a5c 6b4f72 946884 bd8489 dda18b f2c293 fde0a8 fff6cf',
  /* haze   */ '2c2a48 3c3a58 504c68 696078 867688 a68f95 c7aca0 e8cdae',
  /* dead   */ '211b28 362c38 504349 6e5f5c 8f7e71 b09f87 cfc0a0 ece0bd',
  /* tongue */ '3a1824 5c2834 823c42 a85551 c87262 df9278 efb394 fad4b4',
  /* leaf3  */ '1a1a22 2a2b2c 404235 5c5b3d 7e7845 a39850 c8b961 e8d981',
  /* water  */ '151a33 1d2745 2b3858 41496a 66607e 9a7c87 d9a07f ffd894',
  /* spark  */ 'ffe9ae ffe9ae fff0c4 fff0c4 fff6da fff6da fffbee ffffff',
];
export const MATS = 32, TONES = 8, FOGS = 6;
export type RGB = [number, number, number];
export const rgb = (h: string): RGB => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
/** What the light of an hour does to every colour. */
export interface Mood { sun: RGB; shade: RGB; fog: RGB; sky: string[] }
export const SUNSET: Mood = { sun: [1.06, 0.97, 0.86], shade: [0.98, 0.94, 1.08], fog: [226, 150, 118], sky: ['262650', '322c5e', '45346c', '5d3d76', '7a487b', '98557a', 'b76674', 'd17a6b', 'e59263', 'f2ab62', 'fac46c', 'fedb84', 'ffeba6', 'fff6cc'] };
/** The same valley under a heavy cloud. */
export const STORM: string[] = ['171a2c', '1b2034', '20273d', '262f46', '2d374e', '353f56', '3e485f', '485267', '535d70', '606979', '6f7684', '818690', '979a9f', 'b4b3b1'];
/** Colours of their own for a species: rows that differ from the common ones. Block 0 is Triceratops and everything that is not an animal. */
const VALLEY: Record<number, string>[] = [{},
  { 1: '140e1a 241824 382630 52363a 70503f 91694a b38c60 d8b583', 2: '1f1720 382832 563f40 7d5f50 a08062 c29f7c ddc398 f0dfba', 3: '200e18 3c1620 62222a 8c3430 b4503a d47a4c eca868 fcd896', 4: '3a2f38 5d4c4e 84705f ab957a cfba98 e8d9b8 f7efd6 fffbee' },
  { 1: '161e26 222c30 323f38 46523f 5d6547 7a7a4f 9c925c c9b674', 2: '1e2029 32373b 4c5049 6b6d58 8b886a aca37c cbbd92 e6d8b0', 3: '24141f 3c1f2a 5a2c32 7e3f3a a25a46 c4805a dfae7c f6dcaa', 5: '1a1620 2e2630 483c42 66564e 887460 ab9474 ceb890 ecdab4' },
  { 1: '1c1622 2e2530 44363a 5d4942 7a6150 9c7e60 c3a378 e8d09c', 2: '201a28 382e36 55484a 76655c 9a8773 bea88a dcc8a4 f2e4c4', 3: '221c28 3a303a 584a4c 77665e 978472 b8a487 d8c6a0 f2e4c0', 4: '241e26 3e343a 5c504e 7e6f64 a0907c c2b094 dfcfb0 f6ecd0' },
  { 1: '1a1620 302831 4c4044 6e5f5a 948272 b8a48a d8c6a2 f2e6c6', 2: '2a1822 42262b 623836 85503f a86c4d c48a5f d9a675 e8bf8d', 3: '2a1018 4c1c22 7c2e2a b04830 d86e3e ee9a58 fac484 ffe6b0', 5: '241c22 42343a 655250 8c7466 b39a7e d4bd98 ecdab2 faf0d0' },
  {}, {}, {}];
export const BURNT = 6, ICE = 7;
/** How a whole place is coloured: the light of its hour, its bad weather, what differs from the common rows, and the colours of its animals. */
export interface Paint { mood: Mood; storm: string[]; rows?: Record<number, string>; own: Record<number, string>[]; /** footprints: fresh, older, old; their lit rim in the shade, fresh, old */ steps: string[]; dust: [string, string] }
/** The steppe of the last ice age under a low cold sun: dry gold grass, old snow, blue shade. */
const STEPPE: Paint = {
  mood: { sun: [1.05, 1.00, 0.92], shade: [0.94, 0.97, 1.10], fog: [214, 196, 200], sky: ['3a5a92', '4568a0', '5278ad', '6088b8', '7099c2', '83aacb', '98b9d1', 'afc6d5', 'c5d0d5', 'd8d6d0', 'e8dbc8', 'f4e1bd', 'fcecc4', 'fffbe6'] },
  steps: ['5b4a45', '6f5c4e', '82705a', '4f4647', 'c9b184', 'ab9670'], dust: ['e6d8be', 'c3b49c'],
  storm: ['5a6478', '616c80', '697488', '727d90', '7c8698', '8690a0', '919aa8', '9ca4b0', 'a7aeb8', 'b2b8c0', 'bcc1c8', 'c6cad0', 'd0d3d7', 'dfe1e3'],
  rows: { 9: '191826 2c2934 47404a 655a5c 867770 a89786 cbb9a0 ece0c4', 10: '1a1e28 2f3034 4c4836 6f6540 948450 b8a564 d8c684 f2e6b0', 11: '1f1a28 3a2b32 5f4238 875c3e ab7a48 caa05c e2c482 f6e6b4', 12: '121c2c 1a2b38 264042 375549 4f6c54 6f8862 97a67a c8cca0', 14: '20202a 38342f 5a4e39 7e6c48 a28d5a c4ae74 e0cf98 f6ecc4', 15: '1f2233 363a4c 535766 727680 92949a b2b2b0 d0cdc4 f0ebdc', 16: '1f1d2a 352f38 524645 70604f 8f7c5f ad9a76 cbba94 e9dcb8', 17: '4a5878 62749a 7f93b6 9db0cc bac9dc d3dde8 e9edf0 fffdf4', 18: '23222a 3c3830 5e543a 837448 a8965a c9b674 e3d298 f8eec6', 19: '7f8fb0 98a6c0 b1bbcd c9cfd8 dedddc eee8dc faf3e0 fffdf2', 20: '4a5d86 5f7399 788aab 93a2bb aeb9ca c8ced6 e0dfdc f6eee0', 23: '211e28 3a302f 5c4a38 826a44 a68b56 c6ab70 e0ca94 f6e8c0', 24: '24385e 2f4870 3c5a82 4c6e94 6488a8 86a6bd b4c8d2 f4efe0' },
  own: [
    /* mammoth */ { 1: '15111d 251a24 3b2529 543430 714839 946249 bd8a63 e6bd8a', 2: '17121d 2a1e27 443031 624539 836048 a9825f cfab80 efd5aa', 3: '100d18 1a141f 2a1d26 3e2a2c 573b35 765243 9c7459 c8a07c', 4: '35303c 5a5154 857867 ae9d80 cfbf9c e7dab8 f6efd6 fffcf0', 5: '17131f 29222b 40363a 5b4d4a 79685f 99867a b9a798 dccdbb' },
    /* rhino   */ { 1: '1a151f 30242c 4e3a38 6e5442 91724f b39365 d3b787 f1dfb4', 2: '1b1722 33282e 54413a 786048 9d8159 bea173 dcc395 f4e6c2', 3: '120f1a 1f1822 30242b 463433 604840 7f6250 a38468 c9ae8a', 4: '17141f 2a2530 423b42 5f5654 7e736a a09484 c3b7a0 e6dcc2', 5: '1a1620 2e2830 473f44 635857 82756f a3958a c3b6a6 e2d7c4' },
    /* bison   */ { 1: '1a141d 2f2127 4c332e 6b4836 8d6443 af8658 d0ac7a efd6a8', 2: '1d1720 35272b 563f36 7a5b44 9f7d5a bf9f76 dbc19b f3e3c4', 3: '110e18 1c151e 2c2026 402d2d 5a4036 785843 9c7958 c6a47c', 4: '15131c 26232d 3b363e 544d50 736a66 968b80 bcb0a0 e2d8c6', 5: '100e16 1a1720 28232b 393239 4f474b 6c6262 8f8480 b8ada4' },
    /* deer    */ { 1: '1c1722 362a2f 5a463d 80674e a68a64 c6ab80 dfcaa2 f6ebcb', 2: '23202b 403b43 655c5c 8c8076 b1a492 d0c4ad e6dcc6 f9f3e2', 3: '14101a 221a22 36282b 4f3a36 6c5144 8c6c55 b08f70 d3b794', 4: '2a222a 483a3a 6c574b 91775f b39a77 cfb993 e5d5b2 f8efd6', 5: '120f18 1f1b24 302a33 463e44 615757 82766f a69a8c cabfae' },
    /* lion    */ { 1: '1e1923 392d32 5f4c42 866d55 ab906d cbb18a e4d0ac f9efd2', 2: '27252f 46434c 6c6868 928d86 b7b1a4 d6cfbf ebe5d6 fcf9ee', 3: '15111a 251d24 3b2e30 56443f 745f52 957d69 b89f84 d9c3a4', 4: '35303c 5a5154 857867 ae9d80 cfbf9c e7dab8 f6efd6 fffcf0', 5: '150f18 261a24 3d2a34 583e46 77575b 987574 b9978f d8bbae' },
    {}, {}, {}],
};
export const PAINTS = { valley: { mood: SUNSET, storm: STORM, own: VALLEY, steps: ['553c3b', '674b42', '76584a', '4a3538', 'a07d5e', '8a6953'], dust: ['c49d72', 'a37c5d'] }, steppe: STEPPE } satisfies Record<string, Paint>;
/** The colours of a place: eight tones wide; one row per material, one block of rows per step of haze, and all that again for every species. */
export function table(p: Paint): Uint8Array {
  const out = new Uint8Array(TONES * MATS * FOGS * 8 * 4), m = p.mood;
  for (let b = 0; b < 8; b++) for (let f = 0; f < FOGS; f++) for (let i = 1; i < ROWS.length; i++) (p.own[b]?.[i] ?? p.rows?.[i] ?? ROWS[i]!).split(' ').forEach((h, t) => {
    let c = rgb(h); const k = t / 7, g = c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15; if (b === BURNT) c = [g * 0.42 + 8, g * 0.34 + 6, g * 0.36 + 10]; else if (b === ICE) c = [g * 0.55 + 22 + 60 * k * k, g * 0.75 + 44 + 70 * k, g * 0.6 + 92 + 70 * k]; const a = [0, 0.16, 0.34, 0.5, 0.66, 0.8][f]!, o = (((b * FOGS + f) * MATS + i) * TONES + t) * 4;
    for (let j = 0; j < 3; j++) { const lit = Math.min(255, c[j]! * (m.shade[j]! * (1 - k) + m.sun[j]! * k)); out[o + j] = Math.min(255, Math.round(lit * (1 - a) + m.fog[j]! * a * (0.62 + 0.5 * k))); }
    out[o + 3] = 255;
  });
  return out;
}
