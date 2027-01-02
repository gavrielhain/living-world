// Many minutes of the herd without drawing: are goals kept, do feet slide, does anyone walk through things, turn on the spot or get stuck?
import { Herd } from '../src/valley/herd';
import { bank, Dice, Land } from '../src/valley/land';
let bad = 0;
for (let seed = 1; seed <= 12; seed++) {
  const land = new Land(seed), herd = new Herd(land, new Dice(seed + 50)); for (const [x, z, h] of [[41, 12, 0.1], [53, 20, Math.PI - 0.2], [31, 22, -0.2]] as const) { land.clear(x, z); herd.add(x, z, h); }
  let turned = 0, goals = 0, flips = 0, inside = 0, touch = 0, wet = 0, spin = 0, jump = 0, longest = 0; const acts: Record<string, number> = {}, last = herd.all.map((a) => ({ g: a.goal, f: a.flip, x: a.x, z: a.z, h: a.head, p: a.phase, w: 0, act: a.act as string })); const MIN = 10, N = MIN * 60 * 30;
  for (let i = 0; i < N; i++) { herd.step(1 / 30); herd.all.forEach((a, k) => { const l = last[k]!; acts[a.act] = (acts[a.act] ?? 0) + 1; if (a.goal && a.goal !== l.g) goals++; if (a.flip !== l.f) flips++; const d = Math.hypot(a.x - l.x, a.z - l.z); turned += Math.abs(a.head - l.h); if (d > 0.06) jump++; if (a.act === 'walk' && l.act === 'walk' && Math.abs(d - (a.phase - l.p) * 2.5) > 1e-3) jump++; if (d < 1e-6 && Math.abs(a.head - l.h) > 1e-4) spin++;
    if (a.z > bank(a.x) - 1.2) wet++; for (const t of land.things) if (t.r > 0.45 && !t.food && (Math.hypot(t.x - a.x, t.z - a.z) < t.r + 0.6 || Math.hypot(t.x - a.x - 2 * Math.cos(a.head), t.z - a.z + 2 * Math.sin(a.head)) < t.r + 0.6)) { inside++; if (process.env.WHY && inside % 60 === 1) console.log('  ', t.name, t.r, 'hips', Math.hypot(t.x - a.x, t.z - a.z).toFixed(2), a.act, a.goal?.kind, (i / 30).toFixed(0) + 's', a.path.length, a.head.toFixed(2)); } for (const o of herd.all) if (o !== a && Math.hypot(o.mid[0] - a.mid[0], (o.mid[1] - a.mid[1]) * 1.4) < 3.2) touch++;
    l.w = a.act === 'walk' ? l.w + 1 / 30 : 0; longest = Math.max(longest, l.w); Object.assign(l, { g: a.goal, f: a.flip, x: a.x, z: a.z, h: a.head, p: a.phase, act: a.act }); }); }
  const tot = Object.values(acts).reduce((a, b) => a + b, 0); bad += inside + touch + jump + spin;
  console.log(`seed ${seed}: new goals/min per animal ${(goals / MIN / 3).toFixed(1)}, turning/min ${Math.round(turned * 57.3 / MIN / 3)}°, turned round/min ${(flips / MIN / 3).toFixed(2)}, inside things ${inside}, through each other ${touch}, slid ${jump}, spun ${spin}, in water ${wet}, longest walk ${longest.toFixed(0)}s | ${Object.entries(acts).map(([k, v]) => `${k} ${Math.round(v / tot * 100)}%`).join(' ')}`);
}
console.log(bad ? 'PROBLEMS ' + bad : 'clean');
