/** The maps of the past: 720 x 360 heights each, read from one file, and the road of 117 known places through time. */
export const MW = 720, MH = 360, FW = 72, FH = 36;
export interface Land { ma: number; /** red: height, green: how dry the winds leave it, blue: how far from a shore, alpha: a sheet of ice of the last ice age */ px: Uint8Array }
/** 2: measured and published. 1: old pieces of crust are known, their shores are a guess. 0: a picture of an idea. */
export type Sure = 0 | 1 | 2;
export const metres = (v: number): number => (v >= 128 ? ((v - 128) / 127) ** 2 * 6000 : -(((127 - v) / 127) ** 2) * 6500);
export class Maps {
  private readonly kept = new Map<number, Promise<Land>>();
  private constructor(private readonly file: ArrayBuffer, private readonly base: number, readonly list: [number, number, number, Sure][], readonly t: number[], readonly names: string[], private readonly road: (number | null)[][]) { this.worker.onmessage = (e: MessageEvent<{ id: number; ma: number; px?: Uint8Array; error?: string }>) => { const { id, ma, px, error } = e.data, w = this.waiting.get(id); this.waiting.delete(id); if (px) w?.ok({ ma, px }); else w?.no(new Error(error)); }; }
  static async open(root = 'planet/'): Promise<Maps> {
    const [b, p] = await Promise.all([fetch(root + 'maps.bin').then((r) => r.arrayBuffer()), fetch(root + 'places.json').then((r) => r.json() as Promise<{ t: number[]; p: [string, (number | null)[]][] }>)]), n = new DataView(b).getUint32(0, true);
    return new Maps(b, 4 + n, JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), p.t, p.p.map((q) => q[0]), p.p.map((q) => q[1]));
  }
  /** The two maps around this moment, and how far between them it lies. */
  around(ma: number): { a: number; b: number; f: number; sure: Sure } { const L = this.list; let i = 0; while (i < L.length - 2 && L[i + 1]![0] <= ma) i++; const a = L[i]!, b = L[i + 1]!; return { a: i, b: i + 1, f: Math.max(0, Math.min(1, (ma - a[0]) / (b[0] - a[0]))), sure: Math.min(a[3], b[3]) as Sure }; }
  at(i: number): Promise<Land> {
    let q = this.kept.get(i); if (q) { this.kept.delete(i); this.kept.set(i, q); return q; }
    const [ma, from, len] = this.list[i]!; q = this.ask(new Uint8Array(this.file, this.base + from, len).slice(), ma);
    this.kept.set(i, q); if (this.kept.size > 14) this.kept.delete(this.kept.keys().next().value!); return q;
  }
  // the winds are worked out on another thread, so that a journey in time never stutters
  private readonly worker = new Worker(new URL('./winds.ts', import.meta.url), { type: 'module' }); private readonly waiting = new Map<number, { ok: (l: Land) => void; no: (e: Error) => void }>(); private ids = 0;
  private ask(bytes: Uint8Array, ma: number): Promise<Land> { const id = ++this.ids, p = new Promise<Land>((ok, no) => this.waiting.set(id, { ok, no })); this.worker.postMessage({ id, ma, bytes }, [bytes.buffer]); return p; }
  /** Where a place that we know today lay then; undefined when nobody knows. */
  place(i: number, ma: number): [number, number] | undefined {
    const T = this.t, r = this.road[i]!; let k = 0; while (k < T.length - 2 && T[k + 1]! <= ma) k++; const f = Math.max(0, (ma - T[k]!) / (T[k + 1]! - T[k]!)); if (f > 1) return undefined; const a = r[k * 2], b = r[k * 2 + 1], c = r[k * 2 + 2], d = r[k * 2 + 3];
    if (a == null || b == null) return undefined; if (f === 0) return [a, b]; if (c == null || d == null) return f < 0.5 ? [a, b] : undefined; const p = ball(a, b), q = ball(c, d), v = norm([0, 1, 2].map((j) => p[j]! * (1 - f) + q[j]! * f) as V3); return flat(v);
  }
  /** Which of the known places is nearest to this spot at that time, and how far it is in kilometres. */
  nearest(lon: number, lat: number, ma: number): { name: string; i: number; km: number } | undefined { const p = ball(lon, lat); let best: { name: string; i: number; km: number } | undefined; this.names.forEach((name, i) => { const q = this.place(i, ma); if (!q) return; const km = Math.acos(Math.min(1, dot(p, ball(...q)))) * 6371; if (!best || km < best.km) best = { name, i, km }; }); return best; }
  /** How the ground moves from map a to map b, in steps of the map, on a coarse net: taken from the known places around. */
  flow(a: number, b: number): Float32Array {
    const out = new Float32Array(FW * FH * 2), ta = this.list[a]![0], tb = this.list[b]![0]; if (ta >= 1800 || (ta < 550) !== (tb < 550)) return out; const P: [V3, V3][] = []; this.names.forEach((_, i) => { const p = this.place(i, ta), q = this.place(i, tb); if (p && q) P.push([ball(...p), ball(...q)]); });
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const lon = ((x + 0.5) / FW) * 360 - 180, lat = 90 - ((y + 0.5) / FH) * 180, c = ball(lon, lat); let w = 1e-6; const v: V3 = [0, 0, 0]; for (const [p, q] of P) { const d = 1 - dot(c, p), k = 1 / (d * d + 2e-5); w += k; for (let j = 0; j < 3; j++) v[j]! += (q[j]! - p[j]!) * k; } const m = flat(norm([c[0] + v[0] / w, c[1] + v[1] / w, c[2] + v[2] / w])); let dx = m[0] - lon; if (dx > 180) dx -= 360; if (dx < -180) dx += 360; out[(y * FW + x) * 2] = Math.max(-40, Math.min(40, dx)) / 360; out[(y * FW + x) * 2 + 1] = (lat - m[1]) / 180; }
    return out;
  }
}
export type V3 = [number, number, number];
export const ball = (lon: number, lat: number): V3 => { const a = (lon * Math.PI) / 180, b = (lat * Math.PI) / 180; return [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)]; };
export const flat = (v: V3): [number, number] => [(Math.atan2(v[0], v[2]) * 180) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, v[1]))) * 180) / Math.PI];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
