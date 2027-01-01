import { BAYER4, Bitmap, clamp, lerp, smooth } from './bitmap';
import { R, type RampName } from './palette';
import { Rng, noise2 } from '../sim/rng';

/** Genes that shape a single cell. All plain numbers so a genome can be saved. */
export interface CellGenome {
  seed: number;
  size: number; // 0.8..1.3 relative radius
  elong: number; // 1..1.7 length / width
  pear: number; // -0.3..0.6 tapering toward the tail
  wobble: number; // 0..1 softness of the membrane
  body: RampName;
  core: RampName;
  accent: RampName;
  flagella: number; // 0..3
  flagLen: number; // 1..2.4 in body radii
  pili: number; // 0..22 short hairs
  vesicles: number; // 1..5
  granules: number; // 2..9
  thick: number; // 0..1 membrane thickness
  slime?: number; // 0..1 soft coat around the body
  spore?: number; // 0..1 a sleeping seed inside
  form?: CellForm;
}
/** The plan of the walls. Every form is a different animal to the eye, even as a shadow. */
export type CellForm = 'drop' | 'rod' | 'amoeba' | 'spiral' | 'star' | 'spindle' | 'bell' | 'bean';

export const ANIMS = ['idle', 'move', 'eat', 'divide', 'sleep', 'fight', 'fear', 'die'] as const;
export type CellAnim = (typeof ANIMS)[number];
export const FRAMES: Record<CellAnim, number> = {
  idle: 8, move: 8, eat: 10, divide: 14, sleep: 8, fight: 8, fear: 6, die: 12,
};
/** Seconds one loop of each animation takes. */
export const ANIM_SECONDS: Record<CellAnim, number> = {
  idle: 1.5, move: 0.8, eat: 1.6, divide: 3.4, sleep: 2.8, fight: 0.8, fear: 0.5, die: 2.8,
};

export function firstCell(seed = 7): CellGenome {
  return {
    seed, size: 1, elong: 1.22, pear: 0.26, wobble: 0.55, body: 'mint', core: 'ember', accent: 'coral',
    flagella: 1, flagLen: 1.9, pili: 13, vesicles: 3, granules: 5, thick: 0.5,
  };
}

/** A close relative: small changes to a parent genome. Used by the art lab. */
export function varyCell(p: CellGenome, rng: Rng, amount = 1): CellGenome {
  const j = (v: number, d: number, a: number, b: number): number => clamp(v + rng.gauss() * d * amount, a, b);
  return {
    ...p,
    seed: rng.int(1, 1e9),
    size: j(p.size, 0.09, 0.8, 1.3),
    elong: j(p.elong, 0.14, 1, 1.7),
    pear: j(p.pear, 0.12, -0.3, 0.6),
    wobble: j(p.wobble, 0.15, 0.1, 1),
    flagLen: j(p.flagLen, 0.25, 1, 2.4),
    flagella: rng.chance(0.25 * amount) ? clamp(p.flagella + (rng.chance(0.6) ? 1 : -1), 0, 3) : p.flagella,
    pili: Math.round(j(p.pili, 3, 0, 22)),
    vesicles: Math.round(j(p.vesicles, 1, 1, 5)),
    granules: Math.round(j(p.granules, 1.5, 2, 9)),
    thick: j(p.thick, 0.2, 0, 1),
  };
}

interface Lobe { u: number; v: number; a: number; b: number }
interface Pose {
  lobes: Lobe[];
  blend: number;
  dent: number; // feeding cup depth 0..1
  spikes: number; // pili length multiplier
  tailAmp: number;
  tailWaves: number;
  tailPhase: number;
  corePulse: number; // glow of the core
  coreSplit: number; // 0..1
  dim: number; // shade offset of the whole body
  rupture: number; // 0..1 how far the membrane has opened
  meal: number; // -1 none, else 0..1 travel of the swallowed grain
  jitter: number;
  shiftU: number;
  shiftV: number;
  bend: number; // curve of the long axis
  curl: number; // how far a limp tail hangs to one side
}

const TAU = Math.PI * 2;

/** The acting: every animation is a set of poses with anticipation, stretch and follow-through. */
function pose(g: CellGenome, anim: CellAnim, f: number): Pose {
  const p = f; // 0..1 phase
  const s1 = Math.sin(p * TAU);
  const c1 = Math.cos(p * TAU);
  const a = Math.sqrt(g.elong);
  const b = 1 / Math.sqrt(g.elong);
  const base: Pose = {
    lobes: [{ u: 0, v: 0, a, b }], blend: 0.3, dent: 0, spikes: 1, tailAmp: 0.22, tailWaves: 1.15, tailPhase: p,
    corePulse: 0.5 + 0.5 * s1, coreSplit: 0, dim: 0, rupture: 0, meal: -1, jitter: 0, shiftU: 0, shiftV: 0, bend: 0.13 + 0.05 * c1, curl: 0,
  };
  const one = base.lobes[0]!;
  switch (anim) {
    case 'idle': // slow breath, tail trailing lazily
      one.a *= 1 + 0.035 * s1;
      one.b *= 1 - 0.035 * s1;
      base.shiftV = 0.05 * c1;
      base.curl = 0.22 * Math.sin(p * TAU - 0.9);
      break;
    case 'move': { // squash, then a long stretch forward on the power stroke
      const k = Math.sin(p * TAU) * 0.5 + 0.5;
      const e = k * k * (3 - 2 * k);
      one.a *= lerp(0.93, 1.16, e);
      one.b *= lerp(1.07, 0.89, e);
      base.shiftU = lerp(-0.08, 0.1, e);
      base.tailAmp = 0.36;
      base.bend = 0.16 * c1;
      base.tailWaves = 1.35;
      base.spikes = 0.75;
      break;
    }
    case 'eat': { // open a cup, close on the grain, swallow, settle
      const open = smooth(0, 0.32, p) * (1 - smooth(0.42, 0.62, p));
      base.dent = open;
      one.a *= 1 + 0.12 * open - 0.09 * smooth(0.6, 0.7, p) * (1 - smooth(0.7, 0.95, p));
      one.b *= 1 + 0.08 * smooth(0.6, 0.75, p) * (1 - smooth(0.75, 1, p));
      base.meal = p;
      base.shiftU = 0.1 * open;
      base.tailAmp = 0.12;
      break;
    }
    case 'divide': { // stretch, core pairs up, waist tightens, a last thread, two daughters
      const st = smooth(0.05, 0.45, p);
      const cut = smooth(0.4, 0.86, p);
      const apart = smooth(0.78, 1, p);
      const d = st * 0.8 + apart * 0.4;
      const r = lerp(1, 0.8, st);
      const la = lerp(a, 0.8, st) * lerp(1, r, 0.5);
      const lb = lerp(b, 0.76, st);
      const wob = 0.04 * Math.sin(p * TAU * 3) * apart;
      base.lobes = [
        { u: d, v: 0.05 * st, a: la + wob, b: lb - wob },
        { u: -d, v: -0.05 * st, a: la - wob, b: lb + wob },
      ];
      base.bend = 0.12 * (1 - st);
      base.blend = lerp(0.6 * smooth(0, 0.35, p), 0.03, cut);
      base.coreSplit = smooth(0.12, 0.6, p);
      base.corePulse = 0.75 + 0.25 * Math.sin(p * TAU * 4);
      base.tailAmp = 0.12 * (1 - st);
      break;
    }
    case 'sleep': // round, dim, one ember left glowing
      one.a = lerp(a, 0.95, 0.7) * (1 + 0.025 * s1);
      one.b = lerp(b, 0.95, 0.7) * (1 + 0.025 * s1);
      base.dim = -1.05;
      base.bend = 0.05;
      base.spikes = 0.35 + 0.12 * s1;
      // the motor is off: the tail hangs, and the water moves it
      base.tailAmp = 0.1;
      base.tailWaves = 0.8;
      base.curl = 1.3 + 0.5 * Math.sin(p * TAU - 1.1); // it curls up and lets go, like a cat's tail in a dream
      base.shiftV = 0.09 * Math.sin(p * TAU - 0.5);
      base.bend = 0.05 + 0.07 * Math.sin(p * TAU - 0.9);
      base.corePulse = 0.15 + 0.25 * (s1 * 0.5 + 0.5);
      break;
    case 'fight': { // coil back, then lunge with every hair standing
      const coil = Math.max(0, Math.sin(p * TAU));
      const lunge = Math.max(0, -Math.sin(p * TAU));
      one.a *= 1 - 0.14 * coil + 0.24 * lunge;
      one.b *= 1 + 0.12 * coil - 0.12 * lunge;
      base.shiftU = -0.14 * coil + 0.28 * lunge;
      base.spikes = 1.7 + 0.5 * lunge;
      base.corePulse = 1;
      base.tailAmp = 0.42;
      break;
    }
    case 'fear': // pressed small, trembling, pale
      one.a *= 0.85 + 0.03 * s1;
      one.b *= 0.98 - 0.03 * s1;
      base.jitter = 1;
      base.dim = 0.55;
      base.spikes = 0.45;
      base.shiftV = 0.05 * Math.sin(p * TAU * 2);
      base.tailAmp = 0.5;
      base.tailWaves = 1.8;
      base.corePulse = p % 0.34 < 0.17 ? 1 : 0.1;
      break;
    case 'die': { // swell, tear, spill, sink, a husk remains
      const swell = smooth(0, 0.22, p) * (1 - smooth(0.24, 0.42, p));
      const sag = smooth(0.3, 1, p);
      one.a *= 1 + 0.12 * swell + 0.1 * sag;
      one.b *= 1 + 0.12 * swell - 0.3 * sag;
      base.rupture = smooth(0.22, 1, p);
      base.dim = -1.9 * smooth(0.3, 1, p);
      base.corePulse = Math.max(0, 1 - p * 1.5);
      base.tailAmp = 0.16 * (1 - sag);
      base.curl = 1.1 * sag;
      base.spikes = 1 - 0.8 * sag;
      base.shiftV = 0.35 * sag;
      break;
    }
  }
  return base;
}

const LX = -0.62;
const LY = -0.78;

/** Canvas size (square) needed for a cell of a given pixel radius. */
export const cellBox = (radius: number): number => Math.ceil(radius * 6.4) | 1;

/**
 * Draw one frame. `heading` is in radians (0 = right). The light always comes
 * from the upper left, whatever way the cell faces.
 */
export function drawCell(g: CellGenome, anim: CellAnim, frame: number, heading: number, radius: number): Bitmap {
  const rad = radius * g.size;
  const S = cellBox(radius);
  const bm = new Bitmap(S, S);
  const c = (S - 1) / 2;
  const f = (((frame % FRAMES[anim]) + FRAMES[anim]) % FRAMES[anim]) / (anim === 'divide' || anim === 'die' || anim === 'eat' ? FRAMES[anim] - 1 : FRAMES[anim]);
  const P = pose(g, anim, f);
  const rng = Rng.from('cell' + g.seed);
  const co = Math.cos(heading);
  const si = Math.sin(heading);
  const body = R[g.body];
  const core = R[g.core];
  const accent = R[g.accent];
  const hero = rad >= 22;
  const tiny = rad < 9;
  const seedPhase = rng.next() * TAU;
  const h2 = rng.range(0, TAU);
  const h3 = rng.range(0, TAU);
  const h5 = rng.range(0, TAU);
  const tremble = P.jitter ? (frame % 2 ? 0.6 : -0.6) : 0;
  const ox = c + tremble;

  // body space (radii) -> pixels. Sag and sinking happen in world space, downward.
  const sink = anim === 'die' ? P.shiftV * rad : 0;
  const sv = anim === 'die' ? 0 : P.shiftV;
  const form = g.form ?? 'drop', points = 3 + ((g.seed >>> 3) % 4);
  const snake = form === 'spiral' ? 0.34 + 0.08 * Math.sin(f * TAU) : 0;
  const curve = (u: number): number => (snake && anim !== 'divide' ? snake * Math.sin(u * 3.4 + (anim === 'move' ? -f * TAU : 0.4)) : (P.bend + (form === 'bean' && anim !== 'divide' ? 0.42 : 0)) * (u * u - 0.45));
  const toPx = (u: number, v: number): [number, number] => {
    const uu = (u + P.shiftU) * rad;
    const vv = (v + sv + curve(clamp(u, -1.3, 1.6))) * rad;
    return [ox + uu * co - vv * si, c + uu * si + vv * co + sink];
  };

  const wob = g.wobble * (anim === 'sleep' ? 0.35 : 1);
  const lobeSdf = (l: Lobe, u: number, v: number): number => {
    const du = u - l.u;
    const dv = v - l.v;
    const taper = form === 'bell' ? 0.96 + 0.52 * clamp(du / l.a, -1, 0.8) : 1 + g.pear * 0.42 * clamp(du / l.a, -1, 1);
    const x = du / l.a;
    const y = dv / (l.b * taper);
    const th = Math.atan2(y, x);
    const grow = form === 'amoeba' ? 0.2 * Math.sin(3 * th + h3 + f * TAU) + 0.15 * Math.sin(5 * th + h5 - f * TAU) - 0.08 : form === 'star' ? 0.24 * Math.cos(points * th) - 0.1 : 0;
    const w = grow +
      wob *
      (0.055 * Math.sin(2 * th + h2 + f * TAU) +
        0.03 * Math.sin(3 * th + h3 - f * TAU) +
        0.018 * Math.sin(5 * th + h5 + f * TAU * 2));
    const ax = Math.abs(x), ay = Math.abs(y);
    const q = form === 'rod' || form === 'spiral' ? Math.pow(ax ** 4 + ay ** 4, 0.25) : form === 'spindle' ? Math.pow(ax ** 1.25 + ay ** 1.25, 0.8) : form === 'bell' && x > 0.72 ? Math.max(Math.hypot(0.72, y), x + 0.28) : Math.hypot(x, y);
    return (q - 1 - w) * Math.min(l.a, l.b * taper);
  };
  const sdf = (u: number, v: number): number => {
    let d = lobeSdf(P.lobes[0]!, u, v);
    if (P.lobes.length > 1) {
      const e = lobeSdf(P.lobes[1]!, u, v);
      const k = Math.max(0.001, P.blend);
      const h = clamp(0.5 + (0.5 * (e - d)) / k, 0, 1);
      d = lerp(e, d, h) - k * h * (1 - h);
    }
    if (P.dent > 0.01) {
      // the feeding cup: a bite taken out of the front, with lips that reach around
      const fx = P.lobes[0]!.a * (1.16 - 0.3 * P.dent);
      const r = 0.42 * P.dent + 0.02;
      const e = Math.hypot(u - fx, v * 0.9) - r;
      const lips = Math.min(
        Math.hypot(u - fx + 0.02, (v - r - 0.04) * 1.1) - 0.2 * P.dent,
        Math.hypot(u - fx + 0.02, (v + r + 0.04) * 1.1) - 0.2 * P.dent,
      );
      const k = 0.14;
      const h = clamp(0.5 + (0.5 * (lips - d)) / k, 0, 1);
      d = lerp(lips, d, h) - k * h * (1 - h);
      d = Math.max(d, -e);
    }
    return d;
  };

  const drawLine = (pts: [number, number][], r0: number, r1: number, ramp: number, lightS: number, darkS: number): void => {
    // distance to a polyline, lit on its upper-left flank
    let minX = S, minY = S, maxX = 0, maxY = 0;
    for (const [x, y] of pts) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    const n = pts.length - 1;
    for (let y = Math.max(0, Math.floor(minY - 3)); y <= Math.min(S - 1, maxY + 3); y++)
      for (let x = Math.max(0, Math.floor(minX - 3)); x <= Math.min(S - 1, maxX + 3); x++) {
        let best = 1e9, side = 0, at = 0;
        for (let i = 0; i < n; i++) {
          const [ax, ay] = pts[i]!;
          const [bx, by] = pts[i + 1]!;
          const dx = bx - ax, dy = by - ay;
          const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy + 1e-6), 0, 1);
          const qx = x - ax - dx * t, qy = y - ay - dy * t;
          const dd = Math.hypot(qx, qy);
          if (dd < best) { best = dd; side = qx * LX + qy * LY; at = (i + t) / n; }
        }
        const r = lerp(r0, r1, at);
        if (best <= r) bm.set(x, y, ramp, Math.round(r > 0.9 && side < -0.35 ? darkS : lightS - at * 1.1)); // line art uses whole steps: no dither
      }
  };

  // --- flagella, behind the body
  const nTail = anim === 'divide' ? 0 : g.flagella;
  const lead = P.lobes[0]!;
  const tail = (baseU: number, baseV: number, dirU: number, k: number, len: number, amp: number): void => {
    const pts: [number, number][] = [];
    const n = hero ? 30 : 16;
    const spread = (k - (Math.max(1, nTail) - 1) / 2) * 0.55;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const wave = Math.sin((t * P.tailWaves - P.tailPhase) * TAU + seedPhase + k * 1.3) * amp * Math.pow(t, 0.75);
      const hang = P.curl * (k % 2 ? -1 : 1);
      const th = hang * 1.9 * Math.pow(t, 1.35); // a relaxed tail bends more and more toward its tip
      const reach = t * len * (1 - amp * 0.35);
      const ru = hang ? (Math.sin(th) / (th || 1)) * reach : reach, rv = hang ? ((1 - Math.cos(th)) / (th || 1)) * reach : 0;
      pts.push(toPx(baseU + dirU * ru, baseV + wave + rv + spread * t));
    }
    const w = hero ? 1.75 : tiny ? 0.55 : 0.95;
    drawLine(pts, w, hero ? 0.62 : 0.55, body, 5.6 + P.dim, 2.2 + P.dim * 0.5);
  };
  for (let k = 0; k < nTail; k++) tail(-lead.a * 0.93, (k - (nTail - 1) / 2) * 0.3, -1, k, g.flagLen, P.tailAmp);
  if (anim === 'divide' && g.flagella) {
    const grow = smooth(0.55, 1, f);
    const l2 = P.lobes[1]!;
    tail(l2.u - l2.a * 0.93, l2.v, -1, 0, g.flagLen * lerp(0.95, 0.62, smooth(0, 0.5, f)), 0.2);
    if (grow > 0.05) tail(lead.u + lead.a * 0.93, lead.v, 1, 0, g.flagLen * 0.62 * grow, 0.2);
  }

  // --- a bell wears a crown of lashes around its mouth and stands on a thin stalk
  if (form === 'bell' && anim !== 'divide' && P.rupture < 0.4) {
    for (let i = 0; i < 9; i++) { const q = i / 8 - 0.5, beat = Math.sin(f * TAU * 2 - i * 0.9) * 0.16, v0 = q * 2.5 * lead.b * (P.spikes < 0.6 ? 0.4 : 1); drawLine([toPx(lead.a * 0.6, v0), toPx(lead.a * 0.72 + 0.42, v0 * 1.16 + beat)], hero ? 0.8 : 0.55, 0.5, accent, 5.6 + P.dim, 4 + P.dim); }
    const stalk: [number, number][] = []; for (let i = 0; i <= 12; i++) stalk.push(toPx(-lead.a * 0.85 - i * 0.1, Math.sin(i * 0.9 + f * TAU) * 0.1 * (i / 12))); drawLine(stalk, hero ? 1.5 : 0.8, hero ? 1 : 0.55, body, 5 + P.dim, 2.4 + P.dim);
  }
  // --- pili: short hairs that lean with the motion
  if (!tiny) {
    for (let i = 0; i < g.pili; i++) {
      const t0 = (i + 0.5) / g.pili;
      let th = t0 * TAU + rng.range(-0.14, 0.14);
      const L = (hero ? 0.2 : 0.24) * P.spikes * rng.range(0.7, 1.25);
      if (Math.cos(th) < -0.9 && g.flagella) th += 0.5; // leave room for the tail root
      const lobe = P.lobes.length > 1 && Math.cos(th) < 0 ? P.lobes[1]! : lead;
      const sway = Math.sin(f * TAU + i * 1.7) * 0.16 - (anim === 'move' ? 0.45 * Math.sign(Math.sin(th)) * -1 : 0);
      let lo = 0.4;
      let hi = 1.6;
      for (let k = 0; k < 9; k++) {
        const q = (lo + hi) / 2;
        if (sdf(lobe.u + Math.cos(th) * lobe.a * q, lobe.v + Math.sin(th) * lobe.b * q) < 0) lo = q;
        else hi = q;
      }
      const eu = lobe.u + Math.cos(th) * lobe.a * lo;
      const ev = lobe.v + Math.sin(th) * lobe.b * lo;
      if (P.dent > 0.2 && Math.abs(th % TAU) < 0.7) continue;
      const p0 = toPx(eu, ev);
      const p1 = toPx(eu + Math.cos(th + sway) * L, ev + Math.sin(th + sway) * L);
      drawLine([p0, p1], 0.55, 0.5, body, 4.3 + P.dim, 3 + P.dim);
      if (hero && L > 0.17) {
        const [tx, ty] = p1;
        bm.set(Math.round(tx), Math.round(ty), accent, 5.4 + P.dim);
      }
    }
  }

  // --- the body field, sampled once per pixel
  const D = new Float32Array(S * S);
  const U = new Float32Array(S * S);
  const V = new Float32Array(S * S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = (x - ox) / rad;
      const dy = (y - c - sink) / rad;
      const u = dx * co + dy * si - P.shiftU;
      const v = -dx * si + dy * co - sv - curve(clamp(u, -1.3, 1.6));
      const i = y * S + x;
      U[i] = u;
      V[i] = v;
      D[i] = -sdf(u, v) * rad;
    }
  const at = (x: number, y: number): number => D[clamp(y, 0, S - 1) * S + clamp(x, 0, S - 1)]!;
  const membrane = hero ? 1.6 + g.thick * 1.6 : 1.25;
  const inside = (x: number, y: number): boolean => at(x, y) > 0;

  // the coat of slime: a soft see-through shell, brightest where the light enters it
  const coat = (g.slime ?? 0) * (1 - P.rupture);
  if (coat > 0.1) {
    const wide = Math.max(1.6, rad * (0.07 + 0.17 * coat));
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const d = -D[y * S + x]!;
        if (d <= 0) continue;
        const edgeAt = wide * (0.86 + 0.28 * noise2(U[y * S + x]! * 3 + 7, V[y * S + x]! * 3 + f * 0.0, g.seed & 511) + 0.05 * Math.sin(f * TAU + U[y * S + x]! * 4));
        if (d > edgeAt) continue;
        const gx = at(x - 1, y) - at(x + 1, y), gy = at(x, y - 1) - at(x, y + 1);
        const lit = (gx * LX + gy * LY) / (Math.hypot(gx, gy) || 1);
        const rim = d > edgeAt - 1.05;
        if (rim) { if (lit > -0.55 || ((x + y) & 1) === 0) bm.set(x, y, body, 3.4 + lit * 2.1 + P.dim); }
        else if (BAYER4[(y & 3) * 4 + (x & 3)]! < 0.3 + 0.2 * lit) bm.set(x, y, body, 2.6 + lit + P.dim);
      }
  }

  // torn openings when dying
  const torn = (x: number, y: number): boolean => {
    if (P.rupture <= 0) return false;
    const n = noise2(x / (rad * 0.32) + 5, y / (rad * 0.32) + 9, g.seed & 0xffff);
    const topBias = clamp((c + sink - y) / rad, -0.6, 1) * 0.28;
    return n + topBias > 1.16 - P.rupture * 0.78;
  };

  const lag = -P.shiftU * 0.6;
  const cores = P.coreSplit > 0.02
    ? P.lobes.map((l) => ({ u: lerp(0, l.u, P.coreSplit), v: lerp(0, l.v, P.coreSplit) }))
    : [{ u: -0.08 * lead.a + P.shiftU * -0.4, v: 0.02 }];
  const coreR = P.coreSplit > 0.02 ? lerp(0.42, 0.33, P.coreSplit) : 0.42;

  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const d = D[i]!;
      if (d <= 0) continue;
      let gx = at(x - 1, y) - at(x + 1, y);
      let gy = at(x, y - 1) - at(x, y + 1);
      const gl = Math.hypot(gx, gy) || 1;
      gx /= gl;
      gy /= gl;
      const lit = gx * LX + gy * LY; // 1 = faces the light
      const t = clamp(d / (rad * 0.8), 0, 1);
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
      const isTorn = torn(x, y);
      if (isTorn && !edge) continue;
      if (isTorn && P.rupture > 0.55 && noise2(x * 0.9, y * 0.9, 3) > 0.62) continue;
      let ramp = body;
      let s: number;
      if (edge) {
        // selective outline: deep violet-green away from the light, open and bright toward it
        s = tiny ? 2 + lit * 2.2 : 1.35 + smooth(0, 1, lit) * 2.6;
      } else if (d < 1 + membrane) {
        s = 4.75 + lit * 1.55; // lipid ring catching the light
      } else if (hero && d < 2 + membrane) {
        s = 2.2 + lit * 0.5; // thin gap under the ring
      } else {
        // jelly: light enters upper left, pools at the lower right
        const fall = Math.pow(1 - t, 1.25);
        s = 2.75 - lit * fall * 1.9 + t * 0.35;
        if (lit < -0.35 && t < 0.42) s += 0.55;
        s += (noise2(U[i]! * 4 + 3, V[i]! * 4 + f * 0, g.seed & 1023) - 0.5) * 0.7;
      }
      // warm breath of the core: a lobed glow that melts into the jelly
      if (!edge && d > 1 + membrane) {
        let near = 9;
        let ku = 0;
        let kv = 0;
        for (const k of cores) {
          const du = U[i]! - k.u;
          const dv = V[i]! - k.v;
          const th = Math.atan2(dv, du);
          const lump = 1 + 0.09 * Math.sin(3 * th + seedPhase) + 0.05 * Math.sin(5 * th - seedPhase + f * TAU) + 0.07 * Math.sin(2 * th - f * TAU + h2);
          const q = Math.hypot(du, dv) / lump;
          if (q < near) {
            near = q;
            ku = k.u;
            kv = k.v;
          }
        }
        const glow = clamp(1 - near / (coreR * (1.62 + 0.3 * P.corePulse)), 0, 1);
        if (glow > 0.03) {
          const mix = (glow - 0.14) / 0.24;
          const hot = (glow - 0.52) / 0.34;
          const b = BAYER4[(y & 3) * 4 + (x & 3)]!;
          const [kx, ky] = toPx(ku, kv);
          const side = ((x - kx) * LX + (y - ky) * LY) / rad;
          s += glow * 1.6;
          if (mix > b) {
            ramp = accent;
            s = 3.25 + glow * 1.5 + 0.7 * P.corePulse * glow + side * 0.9;
            if (hot > b) {
              ramp = core;
              s = 3.9 + glow * 0.9 + 0.7 * P.corePulse * glow + side * 0.6;
            }
          }
        }
      }
      bm.set(x, y, ramp, clamp(s + P.dim * (edge ? 0.4 : 1), 0.4, 7));
    }

  const innerDot = (u: number, v: number, r: number, ramp: number, lo: number, hi: number): void => {
    const [px, py] = toPx(u, v);
    const X = Math.round(px);
    const Y = Math.round(py);
    const q = Math.ceil(r);
    for (let y = -q; y <= q; y++)
      for (let x = -q; x <= q; x++) {
        const dd = Math.hypot(x, y);
        if (dd > r + 0.25 || at(X + x, Y + y) < 1 + membrane || torn(X + x, Y + y)) continue;
        const l = (x * LX + y * LY) / (r + 0.5);
        bm.set(X + x, Y + y, ramp, clamp(lerp(lo, hi, clamp(0.5 + l * 0.9, 0, 1)) + P.dim, 0.5, 7));
      }
  };

  if (hero) {
    // folded inner membranes near the tail, and a dust of ribosomes
    for (const l of P.lobes)
      for (let k = 0; k < 2; k++) {
        const q = 0.8 - k * 0.13;
        const span = 0.62 - k * 0.13;
        for (let i = -40; i <= 40; i++) {
          const th = Math.PI + 0.35 + (i / 40) * span;
          const wavy = q + 0.018 * Math.sin(i * 0.5 + k * 2 + f * TAU);
          const [px, py] = toPx(l.u + Math.cos(th) * l.a * wavy + lag * 0.5, l.v + Math.sin(th) * l.b * wavy);
          const X = Math.round(px), Y = Math.round(py);
          if (at(X, Y) > 2.5 + membrane && !torn(X, Y) && bm.rampAt(X, Y) === body) bm.set(X, Y, body, Math.max(1, Math.round((k === 1 ? 3 : 4) + P.dim)));
        }
      }
    for (let i = 0; i < 30; i++) {
      const th = rng.range(0, TAU);
      const q = Math.sqrt(rng.next()) * 0.78;
      const l = P.lobes[P.lobes.length > 1 && Math.cos(th) < 0 ? 1 : 0]!;
      const [px, py] = toPx(l.u + Math.cos(th) * q * l.a, l.v + Math.sin(th) * q * l.b);
      const X = Math.round(px), Y = Math.round(py);
      if (at(X, Y) > 3 + membrane && !torn(X, Y) && bm.rampAt(X, Y) === body) bm.set(X, Y, body, i % 3 ? 5.1 + P.dim : 1.6);
    }
  }

  // --- organelles, sloshing a little behind the body
  const spots: { u: number; v: number; q: number }[] = [];
  for (let i = 0; i < 24 && spots.length < g.vesicles + g.granules; i++) {
    const th = rng.range(0, TAU);
    const q = rng.range(0.52, 0.74);
    const s = { u: Math.cos(th) * q, v: Math.sin(th) * q, q: rng.next() };
    if (spots.every((o) => Math.hypot(o.u - s.u, o.v - s.v) > 0.27)) spots.push(s);
  }
  if (!tiny && P.rupture < 0.75)
    spots.forEach((s, i) => {
      const l = P.lobes.length > 1 ? P.lobes[s.u > 0 ? 0 : 1]! : lead;
      const k = P.lobes.length > 1 ? 0.62 : 0.94;
      const u = l.u + s.u * l.a * k + lag + 0.03 * Math.sin(f * TAU + i);
      const v = l.v + s.v * l.b * k * (P.lobes.length > 1 ? 1.2 : 1) + 0.03 * Math.cos(f * TAU + i * 2);
      if (i < g.vesicles) innerDot(u, v, hero ? 2.4 + s.q * 1.5 : 1.1, body, 3.2, 6.6);
      else innerDot(u, v, hero ? 1.1 + s.q * 0.5 : 0.4, R.ochre, 3.2, 6.2);
    });

  // --- a sleeping seed: a small thick-walled room at the tail end, ready to be locked
  if ((g.spore ?? 0) > 0.1 && !tiny && P.rupture < 0.6) {
    const l = P.lobes[P.lobes.length - 1]!;
    const r = rad * (0.13 + 0.07 * g.spore!);
    innerDot(l.u - l.a * 0.52 + lag, l.v + 0.12, r + 1.2, R.basalt, 1, 2.4);
    innerDot(l.u - l.a * 0.52 + lag, l.v + 0.12, r, R.ochre, 2.6, 6.8);
  }

  // --- the core: a coiled thread of heredity
  const coil = (cu: number, cv: number, r: number, spin: number): void => {
    const n = hero ? 260 : 60;
    const plot = (i: number, front: boolean): void => {
      const t = (i / n) * TAU;
      const depth = Math.sin(3 * t + seedPhase + 1);
      if (front !== depth > 0) return;
      const q = r * (0.6 + 0.4 * Math.cos(3 * t + seedPhase));
      const [px, py] = toPx(cu + Math.cos(2 * t + spin) * q * 1.15, cv + Math.sin(2 * t + spin) * q * 0.95);
      const X = Math.round(px);
      const Y = Math.round(py);
      if (at(X, Y) < 1.5 + membrane || torn(X, Y)) return;
      const glow = P.corePulse * 0.8 + P.dim * 1.3;
      if (front) {
        bm.set(X, Y + 1, core, clamp(2.6 + glow, 1, 7));
        bm.set(X + 1, Y + 1, core, clamp(2.6 + glow, 1, 7));
      }
      const s = (front ? 6.1 : 4.7) + glow;
      bm.set(X, Y, core, clamp(s, 1.2, 7));
      if (front) bm.set(X + 1, Y, core, clamp(s - 0.9, 1.2, 7));
    };
    if (!hero) {
      // too small for a thread: a bright comma that turns as the cell breathes
      for (let i = 0; i <= 14; i++) {
        const t = -1.9 + (i / 14) * 2.7 + spin * 2;
        const [px, py] = toPx(cu + Math.cos(t) * r * 0.55, cv + Math.sin(t) * r * 0.55);
        if (at(px | 0, py | 0) > 2 && !torn(px | 0, py | 0)) bm.set(Math.round(px), Math.round(py), core, clamp(6.1 + P.corePulse + P.dim * 1.3, 1.5, 7));
      }
      return;
    }
    for (let i = 0; i < n; i++) plot(i, false);
    for (let i = 0; i < n; i++) plot(i, true);
  };
  if (tiny) for (const k of cores) innerDot(k.u, k.v, rad * 0.22, core, 4.2, 6.6);
  else for (const k of cores) coil(k.u, k.v, coreR * 0.86, Math.sin(f * TAU) * 0.18 + k.u * 0.6);

  // --- a grain of food, and the vacuole that carries it in
  if (P.meal >= 0) {
    const m = P.meal;
    const start = lead.a * 1.75;
    const cup = lead.a * 0.92;
    const u = m < 0.45 ? lerp(start, cup, smooth(0, 0.45, m)) : lerp(cup, lead.a * 0.5, smooth(0.5, 0.95, m));
    const [px, py] = toPx(u - P.shiftU * (m < 0.4 ? 1 : 0), 0);
    const fade = 1 - smooth(0.82, 1, m);
    const r = (hero ? 3.4 : 1.9) * (0.55 + 0.45 * fade);
    const q = Math.ceil(r + 2);
    for (let y = -q; y <= q; y++)
      for (let x = -q; x <= q; x++) {
        const dd = Math.hypot(x, y);
        const X = Math.round(px) + x;
        const Y = Math.round(py) + y;
        const l = (x * LX + y * LY) / r;
        if (dd <= r) bm.set(X, Y, R.ochre, clamp(4 + l * 2.4, 1.5, 7));
        else if (hero && m > 0.55 && dd <= r + 1.3 && at(X, Y) > 2) bm.set(X, Y, body, 5.6 + l * 0.6);
      }
  }

  // --- receptor studs around the mouth end and the motor ring of the tail
  if (hero && P.dent < 0.15 && P.rupture < 0.5) {
    for (const [k, l] of P.lobes.entries())
      for (const th of [-0.95, -0.42, 0.18, 0.75]) {
        const T = k ? Math.PI + th : th;
        let lo = 0.4, hi = 1.6;
        for (let n = 0; n < 9; n++) {
          const q = (lo + hi) / 2;
          if (sdf(l.u + Math.cos(T) * l.a * q, l.v + Math.sin(T) * l.b * q) < 0) lo = q;
          else hi = q;
        }
        const [px, py] = toPx(l.u + Math.cos(T) * l.a * (lo - 0.01), l.v + Math.sin(T) * l.b * (lo - 0.01));
        const X = Math.round(px), Y = Math.round(py);
        for (let y = -1; y <= 1; y++)
          for (let x = -1; x <= 1; x++) if (Math.abs(x) + Math.abs(y) < 2) bm.set(X + x, Y + y, accent, clamp(4.6 - (x + y) * 1.3 + P.dim, 1, 7));
      }
    if (g.flagella && anim !== 'divide') {
      const [px, py] = toPx(-lead.a * 0.98, 0);
      const X = Math.round(px), Y = Math.round(py);
      for (let y = -2; y <= 2; y++)
        for (let x = -2; x <= 2; x++) if (Math.hypot(x, y) < 2.3) bm.set(X + x, Y + y, R.ochre, clamp(3.9 - (x + y) * 0.9 + P.dim, 1, 7));
    }
  }

  // --- wet highlight, a hand-shaped comma near the light
  if (P.rupture < 0.3)
    for (const l of P.lobes) {
      // until the waist closes there is one body, so only one reflection
      if (P.lobes.length > 1 && P.blend > 0.3 && toPx(l.u, l.v)[0] * LX + toPx(l.u, l.v)[1] * LY < ox * LX + c * LY) continue;
      const comma = (th0: number, th1: number, q0: number, q1: number, s: number): void => {
        for (let y = 0; y < S; y++)
          for (let x = 0; x < S; x++) {
            const i = y * S + x;
            if (D[i]! < 1.5 + membrane) continue;
            const du = U[i]! - l.u;
            const dv = V[i]! - l.v;
            const X = (du * l.b * co - dv * l.a * si) / (l.a * l.b);
            const Y = (du * l.b * si + dv * l.a * co) / (l.a * l.b);
            const th = Math.atan2(Y, X);
            const q = Math.hypot(X, Y);
            const mid = (th0 + th1) / 2;
            const wide = 1 - Math.pow(Math.abs(th - mid) / (Math.abs(th1 - th0) / 2 + 1e-6), 2);
            if (th < th0 || th > th1 || wide <= 0) continue;
            const half = ((q1 - q0) / 2) * Math.sqrt(wide);
            if (Math.abs(q - (q0 + q1) / 2) <= half) bm.set(x, y, body, s + P.dim * 1.3);
          }
      };
      if (tiny) continue;
      comma(-2.62, -1.88, 0.62, 0.8, 7);
      if (hero) comma(-1.66, -1.48, 0.64, 0.74, 6.6);
    }

  // --- spilled contents drift out of a torn cell
  if (P.rupture > 0.02) {
    const n = hero ? 26 : 9;
    for (let i = 0; i < n; i++) {
      const born = rng.range(0, 0.5);
      const th = rng.range(-2.7, -0.45);
      const q = P.rupture - born;
      const kind = rng.next();
      const speed = rng.range(0.7, 1.7);
      if (q <= 0) continue;
      const x = c + Math.cos(th) * rad * (0.45 + q * speed) + Math.sin(q * 7 + i) * 1.5;
      const y = c + sink * 0.5 + Math.sin(th) * rad * (0.3 + q * speed * 0.9);
      const ramp = kind < 0.4 ? core : kind < 0.7 ? R.ochre : body;
      const s = 6.2 - q * 4;
      if (s < 1.6) continue;
      bm.set(Math.round(x), Math.round(y), ramp, s);
      if (hero && kind > 0.5 && q < 0.6) bm.set(Math.round(x) + 1, Math.round(y), ramp, s - 1.5);
    }
  }
  return bm;
}
