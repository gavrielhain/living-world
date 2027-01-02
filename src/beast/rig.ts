import { about, add, at, bend, clamp, dir, frame, inverse, len, mix, mixV, move, mul, ONE, rotX, rotY, rotZ, sub, times, type M, type V } from '../gfx/m34';
/** What a body can be asked to do, apart from its feet. Angles in radians, up and to its left are positive. */
export interface Stance {
  x: number; y: number; z: number; pitch: number; roll: number; sway: number; // the trunk
  chest: number; breath: number; neck: number; neckYaw: number; nod: number; turn: number; tilt: number; jaw: number; // the front end; neck and neckYaw are shared by all its parts
  tail: number; tailUp: number; tailWave: number; wave: number; // wave: where the sway of the tail is now
  arm: number; armOut: number; grip: number; // small arms, or wings
  fold: number; /** how much the legs hang on the body instead of standing: 0..1 */ limp: number; /** feet drawn in under the body when lying */ tuck: number;
}
export const REST: Stance = { x: 0, y: 0, z: 0, pitch: 0, roll: 0, sway: 0, chest: 0, breath: 0, neck: 0, neckYaw: 0, nod: 0, turn: 0, tilt: 0, jaw: 0, tail: 0, tailUp: 0, tailWave: 0, wave: 0, arm: 0, armOut: 0, grip: 0, fold: 0, limp: 0, tuck: 0 };
export const KEYS = Object.keys(REST) as (keyof Stance)[];
/** Where a foot is, in the animal's own space: shift from standing, turn of the sole, and how far the foot is folded. */
export interface Foot { x: number; y: number; z: number; yaw: number; curl: number }
export interface Leg { /** upper, lower, foot, toes (toes may be missing: -1) */ bones: [number, number, number, number]; /** names of its joints: hip, knee, ankle, ball of the foot; the left side */ joints: [string, string, string, string]; left: boolean; /** hangs on the chest */ fore: boolean; /** where the middle joint points */ pole: V; /** stands on its toes: how the toes give when the foot lifts */ toes?: number; lie?: V; /** how far its knees turn out when it lies */ sprawl?: number; /** how the foot turns to lie along the ground */ flat?: number }
export interface Rig { bones: number; hips: V; chestAt: V; trunk: number; chest: number; neck: [number, string][]; head: [number, string]; jaw: [number, string]; /** how wide the mouth was sculpted */ gape?: number; tail: [number, string][]; legs: Leg[]; tailSag?: number; /** a body that is not built like the others */ whole?: (j: Record<string, V>, s: Stance, feet: Foot[]) => M[]; extra?: undefined | ((m: M[], s: Stance, j: (n: string) => V) => void) }
const P: V = [0.3, 0, 1];
/** Every bone, from where it was at rest to where it is now. */
export function pose(r: Rig, J: Record<string, V>, s: Stance, feet: Foot[]): M[] {
  if (r.whole) return r.whole(J, s, feet); const m: M[] = Array.from({ length: r.bones }, () => ONE), j = (n: string): V => J[n]!;
  const T = times(move([s.x, s.y, s.z]), about(r.hips, times(rotY(s.sway), times(rotX(s.roll), rotZ(s.pitch))))); m[r.trunk] = T;
  const C = times(times(T, about(r.chestAt, rotZ(s.chest))), move([0, s.breath, 0])); m[r.chest] = C;
  let K = C; const n = r.neck.length; for (const [b, a] of r.neck) { K = times(K, about(j(a), times(rotY(s.neckYaw / n), rotZ(s.neck / n)))); m[b] = K; }
  m[r.head[0]] = times(K, about(j(r.head[1]), times(rotY(s.turn), times(rotZ(s.nod), rotX(s.tilt))))); m[r.jaw[0]] = times(m[r.head[0]]!, about(j(r.jaw[1]), rotZ((r.gape ?? 0) - s.jaw)));
  K = T; const q = r.tail.length; r.tail.forEach(([b, a], i) => { K = times(K, about(j(a), times(rotY(s.tail * 1.2 / q + s.tailWave * Math.sin(s.wave - i * 2.8 / q)), rotZ(-s.tailUp * (i ? 0.75 / (q - 1) : 0.5))))); m[b] = K; });
  r.legs.forEach((l, i) => {
    const f = feet[i]!, k = l.left ? 1 : -1, S = (v: V): V => [v[0], v[1], v[2] * k], [hip, knee, ankle, toe] = l.joints.map(j) as [V, V, V, V], from = l.fore ? C : T, h = at(from, S(hip));
    const lie = l.lie ?? [0.5, 0, 0.1], tk = s.tuck, off: V = [f.x + lie[0] * tk, f.y, f.z + lie[2] * k * tk];
    let F = times(move(off), about(S(toe), times(rotY(f.yaw), rotZ(-f.curl - s.fold * (l.flat ? 0 : 0.6) + (l.flat ?? 0) * tk)))); if (s.limp > 0) { const L = times(from, about(S(hip), rotZ(0.10 * (l.fore ? -1 : 1)))); F = blend(F, L, s.limp); }
    const an = at(F, S(ankle)), kn = bend(h, an, len(sub(knee, hip)), len(sub(ankle, knee)), dir(from, S(mixV(l.pole, [0.55, -0.1, 1.5], tk * 0.8 * (l.sprawl ?? 1))))), A = S(P), B = dir(from, A);
    m[l.bones[0]] = times(frame(h, kn, B), inverse(frame(S(hip), S(knee), A))); m[l.bones[1]] = times(frame(kn, an, B), inverse(frame(S(knee), S(ankle), A))); m[l.bones[2]] = F;
    if (l.bones[3] >= 0) { const c = f.curl + s.fold * 0.6; m[l.bones[3]] = times(F, about(S(toe), rotZ(c * (l.toes ?? 0.45)))); }
  });
  r.extra?.(m, s, j); return m;
}
function blend(a: M, b: M, t: number): M { const o = a.map((v, i) => mix(v, b[i]!, t)); let x: V = [o[0]!, o[1]!, o[2]!], y: V = [o[3]!, o[4]!, o[5]!]; const lx = len(x) || 1; x = mul(x, 1 / lx); const d = x[0] * y[0] + x[1] * y[1] + x[2] * y[2]; y = sub(y, mul(x, d)); y = mul(y, 1 / (len(y) || 1)); const z: V = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; return [...x, ...y, ...z, o[9]!, o[10]!, o[11]!]; }
export { add, clamp, mixV };
