/** Small vectors and bone matrices. A matrix is 12 numbers: three axes, then the shift. */
export type V = [number, number, number];
export type M = number[];
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a: V): number => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V): V => { const l = len(a); return l > 1e-9 ? mul(a, 1 / l) : [0, 1, 0]; };
export const mixV = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v), mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const ONE: M = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
export const dir = (m: M, v: V): V => [m[0]! * v[0] + m[3]! * v[1] + m[6]! * v[2], m[1]! * v[0] + m[4]! * v[1] + m[7]! * v[2], m[2]! * v[0] + m[5]! * v[1] + m[8]! * v[2]];
export const at = (m: M, v: V): V => { const d = dir(m, v); return [d[0] + m[9]!, d[1] + m[10]!, d[2] + m[11]!]; };
export const times = (a: M, b: M): M => { const o: M = []; for (let c = 0; c < 4; c++) { const x = b[c * 3]!, y = b[c * 3 + 1]!, z = b[c * 3 + 2]!; for (let r = 0; r < 3; r++) o.push(a[r]! * x + a[3 + r]! * y + a[6 + r]! * z + (c === 3 ? a[9 + r]! : 0)); } return o; };
/** Of a turn and a shift only. */
export const inverse = (m: M): M => { const o: M = [m[0]!, m[3]!, m[6]!, m[1]!, m[4]!, m[7]!, m[2]!, m[5]!, m[8]!, 0, 0, 0], t = dir(o, [-m[9]!, -m[10]!, -m[11]!]); o[9] = t[0]; o[10] = t[1]; o[11] = t[2]; return o; };
export const rotZ = (a: number): M => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0]; }; // nose up
export const rotY = (a: number): M => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c, 0, 0, 0]; }; // nose to its left
export const rotX = (a: number): M => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c, 0, 0, 0]; };
export const move = (v: V): M => [1, 0, 0, 0, 1, 0, 0, 0, 1, v[0], v[1], v[2]];
export const scale = (x: number, y: number, z: number): M => [x, 0, 0, 0, y, 0, 0, 0, z, 0, 0, 0];
export const about = (p: V, r: M): M => times(move(p), times(r, move([-p[0], -p[1], -p[2]])));
export const frame = (a: V, b: V, pole: V): M => { const x = norm(sub(b, a)), z = norm(cross(x, pole)), y = cross(z, x); return [...x, ...y, ...z, ...a]; };
/** The middle joint of a two-part limb. */
export function bend(a: V, c: V, l1: number, l2: number, pole: V): V { const d = sub(c, a), L = clamp(len(d), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.9995), u = norm(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = norm(sub(pole, mul(u, dot(pole, u)))); return add(add(a, mul(u, x)), mul(p, h)); }
