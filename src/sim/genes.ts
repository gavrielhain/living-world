/** Genes of the first age. Each has levels, a price, and a real effect in life.ts. Values are whole numbers, so every change can be traced. */
export const GENES = ['size', 'shape', 'wall', 'heat', 'range', 'gas', 'soup', 'scav', 'tails', 'reach', 'hairs', 'slime', 'store', 'haste', 'copy', 'repair', 'spore', 'depth'] as const;
export type Gene = (typeof GENES)[number];
export const G = Object.fromEntries(GENES.map((g, i) => [g, i])) as Record<Gene, number>;
export type Genome = number[];

export interface GeneInfo { max: number; cost: number; needs?: [Gene, number] }
/** cost: energy per level per day, in thousandths. */
export const INFO: Record<Gene, GeneInfo> = {
  size: { max: 5, cost: 8 },
  shape: { max: 4, cost: 3 },
  wall: { max: 5, cost: 8 },
  heat: { max: 8, cost: 0 },
  range: { max: 4, cost: 12 },
  gas: { max: 5, cost: 12 },
  soup: { max: 5, cost: 12 },
  scav: { max: 5, cost: 12 },
  tails: { max: 3, cost: 16 },
  reach: { max: 3, cost: 5, needs: ['tails', 1] },
  hairs: { max: 4, cost: 6 },
  slime: { max: 4, cost: 12 },
  store: { max: 4, cost: 7 },
  haste: { max: 4, cost: 9 },
  copy: { max: 4, cost: 7 },
  repair: { max: 4, cost: 9 },
  spore: { max: 3, cost: 9, needs: ['wall', 2] },
  depth: { max: 3, cost: 0 },
};

/** The first cell: born in hot rock, eats gas, holds on, and barely swims. */
export const FIRST: Genome = GENES.map((g) => ({ size: 2, shape: 1, wall: 1, heat: 6, range: 1, gas: 3, soup: 1, scav: 0, tails: 1, reach: 1, hairs: 3, slime: 0, store: 1, haste: 1, copy: 0, repair: 0, spore: 0, depth: 1 })[g]);

export const heatOf = (level: number): number => 2 + level * 9;

export interface Change { gene: Gene; from: number; to: number }
/** One step in one gene, sometimes two. Returns null when the change is not possible. */
export function mutate(g: Genome, roll: () => number): { genome: Genome; changes: Change[] } | null {
  const genome = [...g];
  const changes: Change[] = [];
  const n = roll() < 0.22 ? 2 : 1;
  for (let k = 0; k < n; k++) {
    const gene = GENES[Math.floor(roll() * GENES.length)]!;
    const i = G[gene], info = INFO[gene];
    const to = genome[i]! + (roll() < 0.55 ? 1 : -1);
    if (to < 0 || to > info.max || changes.some((c) => c.gene === gene)) continue;
    if (info.needs && to > 0 && genome[G[info.needs[0]]]! < info.needs[1]) continue;
    changes.push({ gene, from: genome[i]!, to });
    genome[i] = to;
  }
  if (genome[G.size]! < 0) return null;
  if (!genome[G.tails]) genome[G.reach] = 0;
  return changes.length ? { genome, changes } : null;
}
