// Paints contact sheets of creatures straight to PNG. Bundle with rolldown, then: node X.mjs out.png scale mode [args]
import { deflateSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { unpackWorld } from '../src/app/save';
import { World } from '../src/sim/world';
import { Reporter } from '../src/sim/report';
import { THING_FRAMES, drawThing, type Thing } from '../src/art/life/village';
import { cellBox, drawCell } from '../src/art/cell';
import { cellLook } from '../src/life/micro';
import { Bitmap } from '../src/art/bitmap';
import { R } from '../src/art/palette';
import { ACT_FRAMES, boxOf, drawCreature, lookOf, type Act } from '../src/art/life/creature';
import { genomeOf, mutate, planOf, valid, type Genome, type Trait } from '../src/sim/traits';

export function png(b: Bitmap, scale: number, file: string): void {
  const px = b.toRGBA(), W = b.w * scale, H = b.h * scale, raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (Math.floor(y / scale) * b.w + Math.floor(x / scale)) * 4, o = y * (W * 3 + 1) + 1 + x * 3; raw[o] = px[i]!; raw[o + 1] = px[i + 1]!; raw[o + 2] = px[i + 2]!; }
  const T2 = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (d: Buffer): number => { let c = 0xffffffff; for (const v of d) c = T2[(c ^ v) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t: string, d: Buffer): Buffer => { const q = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(q)); return Buffer.concat([l, q, c]); };
  const h = Buffer.alloc(13); h.writeUInt32BE(W, 0); h.writeUInt32BE(H, 4); h[8] = 8; h[9] = 2;
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
const c0 = { core: 2, stick: 2, jobs: 3 };
const soft = { ...c0, gut: 1, axis: 2, muscle: 2, nerves: 1 };
export const SAMPLES: Record<string, Partial<Record<Trait, number>>> = {
  ball: { core: 2, stick: 2, jobs: 2, light: 3, pigment: 1, float: 2, tail: 1, size: 4 }, chain: { core: 2, stick: 2, soup: 3, float: 2, size: 3 }, film: { stick: 1, light: 4, pigment: 1, root: 1, size: 3 },
  sponge: { ...c0, filter: 3, root: 1, size: 5 }, polyp: { ...c0, gut: 1, hunt: 2, arms: 2, root: 1, size: 5 }, coral: { ...c0, gut: 1, hunt: 2, arms: 2, root: 1, shell: 2, size: 6 }, jelly: { ...c0, gut: 1, hunt: 2, arms: 2, poison: 2, float: 2, muscle: 1, size: 6 },
  weed: { ...c0, light: 4, pigment: 1, root: 1, leaf: 2, stem: 1, size: 6 }, kelp: { ...c0, light: 4, pigment: 3, root: 2, leaf: 2, stem: 3, pipes: 1, size: 8 }, worm: { ...soft, scav: 2, smell: 1, eyes: 1, segments: 2, size: 6 }, snail: { ...soft, graze: 2, shell: 2, eyes: 2, smell: 2, size: 6 },
  squid: { ...soft, hunt: 3, arms: 3, eyes: 4, brain: 2, nerves: 2, fins: 2, size: 7, muscle: 3 }, ammon: { ...soft, hunt: 3, arms: 3, eyes: 3, shell: 3, size: 7 }, trilobite: { ...soft, scav: 2, plates: 2, legs: 2, eyes: 3, segments: 2, size: 6 }, crab: { ...soft, scav: 2, plates: 3, legs: 3, eyes: 2, jaws: 2, arms: 2, size: 6 },
  handfish: { ...soft, jobs: 4, hunt: 3, fins: 2, spine: 1, eyes: 3, jaws: 2, muscle: 3, nerves: 3, brain: 2, arms: 2, hands: 2, size: 7 },
  fish: { ...soft, jobs: 4, hunt: 3, fins: 2, spine: 1, eyes: 3, jaws: 2, muscle: 3, nerves: 2, float: 1, size: 7 }, armfish: { ...soft, jobs: 4, hunt: 4, fins: 2, spine: 1, eyes: 2, jaws: 4, plates: 3, muscle: 3, nerves: 2, size: 8 },
  wader: { ...soft, jobs: 4, hunt: 3, fins: 2, spine: 1, eyes: 3, jaws: 2, muscle: 3, nerves: 2, skin: 1, lungs: 1, size: 7 }, strider: { ...soft, hunt: 3, arms: 3, eyes: 4, nerves: 2, fins: 1, skin: 1, lungs: 1, size: 7, muscle: 3 },
  moss: { ...c0, light: 4, pigment: 1, root: 1, skin: 2, spore: 2, size: 4 }, fern: { ...c0, light: 4, pigment: 1, root: 2, skin: 2, leaf: 2, stem: 2, pipes: 1, size: 7 }, tree: { ...c0, jobs: 4, light: 5, pigment: 1, root: 3, skin: 2, leaf: 3, stem: 4, pipes: 2, size: 10 }, flower: { ...c0, jobs: 4, light: 5, pigment: 1, root: 3, skin: 2, leaf: 3, stem: 2, pipes: 2, sex: 1, flower: 2, size: 7 },
  bug: { ...soft, graze: 2, plates: 2, legs: 3, lungs: 1, skin: 1, eyes: 3, segments: 2, size: 5 }, dragon: { ...soft, hunt: 3, plates: 2, legs: 3, lungs: 2, skin: 1, eyes: 5, segments: 2, wings: 2, size: 5 }, beast: { ...soft, jobs: 4, gut: 2, muscle: 3, graze: 3, legs: 3, lungs: 2, skin: 2, spine: 2, eyes: 3, nerves: 2, brain: 2, ears: 2, size: 8 }, hunter: { ...soft, jobs: 4, gut: 2, muscle: 4, hunt: 4, legs: 4, lungs: 3, skin: 2, spine: 2, eyes: 4, nerves: 2, brain: 3, jaws: 3, ears: 2, fur: 1, size: 8 },
  flyer: { ...soft, jobs: 4, muscle: 3, hunt: 2, legs: 2, lungs: 3, skin: 2, spine: 1, eyes: 4, nerves: 2, brain: 2, wings: 3, fur: 1, size: 7 }, folk: { ...soft, jobs: 4, gut: 2, muscle: 3, hunt: 2, graze: 1, legs: 3, lungs: 3, skin: 2, spine: 2, eyes: 4, nerves: 3, brain: 5, memory: 2, herd: 3, ears: 2, voice: 2, hands: 2, tools: 2, speech: 1, fur: 1, size: 9 },
};
const [out, sc, mode, ...rest] = process.argv.slice(2);
const sheet = (cells: { g: Genome; id: number; act?: Act; f?: number }[], cols: number, L: number, pad = 0.72): Bitmap => {
  const box = Math.round(boxOf(L) * pad), rows = Math.ceil(cells.length / cols), b = new Bitmap(cols * box, rows * box);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) b.set(x, y, R.abyss, 2.2 + ((Math.floor(x / box) + Math.floor(y / box)) % 2) * 0.35);
  cells.forEach((c, i) => { const act = c.act ?? 'move', d = drawCreature(lookOf(c.g, c.id), act, (c.f ?? 1) / ACT_FRAMES[act], 1, 0, L), o = Math.round((box - d.w) / 2); const cut = new Bitmap(box, box); cut.blit(d, o, o); b.blit(cut, (i % cols) * box, Math.floor(i / cols) * box); });
  return b;
};
/** Variation around a sample: what a few million years do to a family. */
const vary = (n: string, i: number): Genome => { let g = gen(n, { hue: (i * 5) % 12, pattern: i % 6, tone: 1 + (i % 2) }), z = i * 97 + 5; const roll = (): number => { z = (z * 1103515245 + 12345) & 0x7fffffff; return z / 0x7fffffff; }; const plan = planOf(g); for (let k = 0; k < 14; k++) { const m = mutate(g, roll); if (m && planOf(m.genome) === plan) g = m.genome; } return g; };
const gen = (n: string, extra = {}): Genome => { const g = genomeOf({ ...SAMPLES[n]!, ...extra }); if (!valid(g)) console.log('invalid', n); return g; };
if (mode === 'plans') png(sheet(Object.keys(SAMPLES).map((n, i) => ({ g: gen(n, { hue: (i * 5) % 12, pattern: i % 6, tone: 1 + (i % 2) }), id: 100 + i })), Number(rest[1] ?? 7), Number(rest[0] ?? 48)), Number(sc), out!);
if (mode === 'many') png(sheet(Array.from({ length: Number(rest[2] ?? 24) }, (_, i) => ({ g: vary(rest[0]!, i), id: 7 + i * 13 })), 6, Number(rest[1] ?? 48)), Number(sc), out!);
if (mode === 'acts') png(sheet((['idle', 'move', 'eat', 'fight', 'fear', 'sleep', 'die'] as Act[]).flatMap((act) => Array.from({ length: 8 }, (_, f) => ({ g: gen(rest[0]!, { hue: 1, pattern: 1, tone: 2 }), id: Number(rest[2] ?? 11), act, f: f % ACT_FRAMES[act] }))), 8, Number(rest[1] ?? 40)), Number(sc), out!);
/** Real species of a saved world: node X.mjs out.png scale world file.world L count */
if (mode === 'world') {
  const o = await unpackWorld(new Blob([readFileSync(rest[0]!)])), w = new World((o.save as { world: never }).world, o.terrain), rep = new Reporter(w), L = Number(rest[1] ?? 40), n = Number(rest[2] ?? 48), cols = Number(rest[3] ?? 8);
  const list = [...w.bio.s.species].filter((q) => q.total > 0.05).sort((a, b) => b.total - a.total).slice(0, n), box = Math.round(boxOf(L) * 0.72), b = new Bitmap(cols * box, Math.ceil(list.length / cols) * box);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) b.set(x, y, R.abyss, 2.2 + ((Math.floor(x / box) + Math.floor(y / box)) % 2) * 0.35);
  list.forEach((sp, i) => { const k = rep.of(sp), r = Math.round(L * 0.3), d = k.plan === 'cell' ? drawCell(cellLook(k.genome, k.id), 'move', 2, -0.4, r) : drawCreature(lookOf(k.genome, k.id, k.root), 'move', 0.1, 1, 0, L), cut = new Bitmap(box, box), q = Math.round((box - (k.plan === 'cell' ? cellBox(r) : d.w)) / 2); cut.blit(d, q, q); b.blit(cut, (i % cols) * box, Math.floor(i / cols) * box); });
  console.log(list.map((q) => `${rep.of(q).many} (${rep.of(q).plan})`).join(' | '));
  png(b, Number(sc), out!);
}
/** Everything a village is made of: node X.mjs out.png scale things L */
if (mode === 'things') {
  const L = Number(rest[0] ?? 64), list: [Thing, number, boolean, number, boolean][] = [];
  for (const wet of [false, true]) { for (let st = 0; st < 5; st++) list.push(['hut', st, wet, 0, st % 2 === 0]); for (const t of ['hearth', 'hearth', 'pots', 'field', 'boat', 'mark', 'rack'] as Thing[]) list.push([t, list.length % 5, wet, list.length % THING_FRAMES[t], t !== 'hearth' || list.at(-1)![0] !== 'hearth']); }
  const box = Math.ceil(L * 1.5) + 8, b = new Bitmap(6 * box, Math.ceil(list.length / 6) * box);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) b.set(x, y, R.abyss, 2.2 + ((Math.floor(x / box) + Math.floor(y / box)) % 2) * 0.35);
  list.forEach(([what, style, wet, f, lit], i) => b.blit(drawThing({ what, style, wet, f, lit, seed: i + 3, L }), (i % 6) * box, Math.floor(i / 6) * box));
  png(b, Number(sc), out!);
}
