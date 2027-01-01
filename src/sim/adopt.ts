import { Biota, KINDS, SLOTS, type Species } from './biota';
import { heatOf } from './body';
import { MAXES, T, diff, genomeOf, valid, type Genome, type Trait } from './traits';
import { World } from './world';

/** Life as version 0.2 and 0.3 knew it: eighteen genes, and only in the sea. */
export interface OldStrain { id: number; parent: number; genome: number[]; born: number; cell: number; total: number; peak: number; spread: number; died: number; name: string }
export interface OldLife { next: number; strains: OldStrain[]; gone: OldStrain[]; pops: Float32Array[]; dead: Float32Array; total: number }
const OLD = ['size', 'shape', 'wall', 'heat', 'range', 'gas', 'soup', 'scav', 'tails', 'reach', 'hairs', 'slime', 'store', 'haste', 'copy', 'repair', 'spore', 'depth'] as const;
const HUES = [1, 0, 8, 0, 1, 11, 7, 4, 2];

/** The same cell in the new language of genes. */
export function translate(old: number[]): Genome {
  const o = Object.fromEntries(OLD.map((k, i) => [k, old[i] ?? 0])) as Record<(typeof OLD)[number], number>;
  const warm = 2 + o.heat * 9;
  let heat = 0;
  for (let k = 0; k <= MAXES[T.heat]!; k++) if (Math.abs(heatOf(k) - warm) < Math.abs(heatOf(heat) - warm)) heat = k;
  const want: Partial<Record<Trait, number>> = { size: Math.min(2, Math.round(o.size * 0.45)), wall: o.wall, heat, range: o.range, gas: o.gas, soup: o.soup, scav: o.scav, tail: o.tails, store: o.store, haste: o.haste, copy: o.copy, repair: Math.max(o.repair, o.slime > 1 ? 1 : 0), spore: o.spore, press: o.depth, hue: HUES[o.heat] ?? 1, tone: o.shape % 4 };
  const g = genomeOf(want).map((v, i) => Math.min(v, MAXES[i]!));
  return valid(g) ? g : genomeOf({ ...want, size: 1 }).map((v, i) => Math.min(v, MAXES[i]!));
}
/** An old world keeps its families, their names and where they live, and goes on by the new rules. */
export function adopt(w: World, old: OldLife): Biota {
  const n = w.g.n, s = Biota.empty(n), sea: number[] = [];
  for (let c = 0; c < n; c++) if (w.elev[c]! < 0) sea.push(c);
  const all = new Map([...old.gone, ...old.strains].map((q) => [q.id, q]));
  const one = (q: OldStrain, slot: number): Species => {
    const genome = translate(q.genome), up = all.get(q.parent), changes = up ? diff(translate(up.genome), genome) : [];
    return { id: q.id, slot, parent: up ? q.parent : 0, genome, type: genome, changes, why: 'cost', edits: [], born: q.born, cell: q.cell, total: 0, peak: q.peak, most: 0, spread: q.spread, died: q.died, name: q.name ? `אחד מ${q.name}|${q.name}` : '', note: 3 };
  };
  s.species = old.strains.slice(0, KINDS).map((q, i) => one(q, i));
  s.gone = old.gone.map((q) => one(q, -1));
  s.next = Math.max(old.next, ...[...all.keys()].map((k) => k + 1));
  const b = new Biota(w, s);
  sea.forEach((c, j) => {
    const here = s.species.map((sp, k) => ({ sp, m: old.pops[k]?.[j] ?? 0 })).filter((q) => q.m > 1e-6).sort((x, y) => y.m - x.m).slice(0, SLOTS);
    const sum = here.reduce((a, q) => a + q.m, 0), k = sum > 0 ? Math.min(3, 1.5 / sum) : 0;
    for (const q of here) b.put(c, q.sp.slot, q.m * k);
    s.dead[c] = Math.min(2, old.dead[j] ?? 0);
  });
  // a world whose life was nearly gone still gets its chance
  b.tally();
  if (!(s.total > 0)) return Biota.begin(w);
  return b;
}
