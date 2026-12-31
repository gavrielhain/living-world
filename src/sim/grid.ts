/** Geodesic grid: about 4,000 nearly equal cells covering the sphere, with neighbours. */
export interface Grid {
  n: number;
  pos: Float32Array; // xyz per cell, y = north
  near: Int32Array; // up to 6 neighbours per cell, -1 padded
}

export function buildGrid(freq = 20): Grid {
  const t = (1 + Math.sqrt(5)) / 2;
  const v = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t],
    [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ];
  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  const index = new Map<string, number>();
  const pos: number[] = [];
  const sets: Set<number>[] = [];
  const add = (x: number, y: number, z: number): number => {
    const l = Math.hypot(x, y, z);
    x /= l; y /= l; z /= l;
    const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
    let i = index.get(key);
    if (i === undefined) {
      i = pos.length / 3;
      pos.push(x, y, z);
      sets.push(new Set());
      index.set(key, i);
    }
    return i;
  };
  for (const [a, b, c] of faces) {
    const A = v[a!]!, B = v[b!]!, C = v[c!]!;
    const rows: number[][] = [];
    for (let i = 0; i <= freq; i++) {
      const row: number[] = [];
      for (let j = 0; j <= freq - i; j++) {
        const k = freq - i - j;
        row.push(add(A[0]! * k + B[0]! * j + C[0]! * i, A[1]! * k + B[1]! * j + C[1]! * i, A[2]! * k + B[2]! * j + C[2]! * i));
      }
      rows.push(row);
    }
    const link = (p: number, q: number): void => { sets[p]!.add(q); sets[q]!.add(p); };
    for (let i = 0; i < freq; i++)
      for (let j = 0; j < freq - i; j++) {
        const p = rows[i]![j]!, q = rows[i]![j + 1]!, r = rows[i + 1]![j]!;
        link(p, q); link(q, r); link(r, p);
      }
  }
  const n = sets.length;
  const near = new Int32Array(n * 6).fill(-1);
  sets.forEach((s, i) => [...s].forEach((q, j) => (near[i * 6 + j] = q)));
  return { n, pos: new Float32Array(pos), near };
}

export const toDir = (lat: number, lon: number): [number, number, number] => [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
export const latOf = (y: number): number => Math.asin(Math.max(-1, Math.min(1, y)));
export const lonOf = (x: number, z: number): number => Math.atan2(x, z);
