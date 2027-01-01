/** Every colour in the world. One row per material (the numbers of tools/sculpt/mats.h), eight steps from shadow to sunlight; hue moves from violet shade to golden light. */
const ROWS: string[] = [
  '',
  /* hide   */ '1f1a2a 36293a 4f3a43 6b4f4a 8a6953 a9855f c9a673 e9cb92',
  /* belly  */ '2b2230 4a3840 6b524d 8d705c af9071 cdb088 e4cda3 f6e6c2',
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
/** The colours of this moment: eight tones wide, one row per material, one block of rows per step of haze. */
export function table(m: Mood): Uint8Array {
  const out = new Uint8Array(TONES * MATS * FOGS * 4);
  for (let f = 0; f < FOGS; f++) for (let i = 1; i < ROWS.length; i++) ROWS[i]!.split(' ').forEach((h, t) => {
    const c = rgb(h), k = t / 7, a = [0, 0.16, 0.34, 0.5, 0.66, 0.8][f]!, o = ((f * MATS + i) * TONES + t) * 4;
    for (let j = 0; j < 3; j++) { const lit = Math.min(255, c[j]! * (m.shade[j]! * (1 - k) + m.sun[j]! * k)); out[o + j] = Math.round(lit * (1 - a) + m.fog[j]! * a * (0.62 + 0.5 * k)) > 255 ? 255 : Math.round(lit * (1 - a) + m.fog[j]! * a * (0.62 + 0.5 * k)); }
    out[o + 3] = 255;
  });
  return out;
}
