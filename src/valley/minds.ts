import { KINDS } from '../beast/kinds';
import { clamp } from '../gfx/m34';
import { he, hunter, NATURE, small, type Beast } from './beast';
import { bank, WIDTH } from './land';
import { near as nearLine, turnTo, type Life } from './life';
/** What every animal wants next, and why. Called a few times a second; it changes its goal only for a reason. */
export function think(L: Life, b: Beast): void { if (hunter(b.kind)) rex(L, b); else if (NATURE[b.kind].flies) quetz(L, b); else eater(L, b); }
const age = (L: Life, b: Beast): number => (b.goal ? L.s.time - b.goal.since : 0);
const rest = (L: Life, b: Beast, why: string): void => L.set(b, 'rest', b.x, b.z, why, { there: true });
const mother = (L: Life, b: Beast): Beast | undefined => { const m = L.get(b.did.guardian ?? b.mother); return m && !m.dead ? m : undefined; };
const face = (from: { x: number; z: number }, to: { x: number; z: number }): number => Math.atan2(from.z - to.z, to.x - from.x);
/** The hunter, as those who fear him would say it. */
const foeName = (r: Beast): string => NATURE[r.kind].feared ?? 'הטורף';
const foeOf = (L: Life, b: Beast): string => { const r = L.get(b.danger?.who); return r ? foeName(r) : 'הטורף'; };
const alone = (L: Life, b: Beast): number => Math.min(99, ...L.mates(b).filter((o) => !small(o)).map((o) => L.far(o, b)));

/** A place from which the mouth reaches the river. */
function drink(L: Life, b: Beast, why: string): boolean {
  const m = L.reach(b); let best: [number, number, number] | undefined, cost = 1e9; for (let x = Math.max(9, b.x - 45); x < Math.min(WIDTH - 9, b.x + 45); x += 1.5) for (const s of [1, -1]) { const head = s > 0 ? -1.1 : Math.PI + 1.1, mx = x + Math.cos(head) * m, z = Math.min(bank(mx) + 0.15 - Math.sin(1.1) * m, bank(x) - 0.95 - 0.95 * b.size); if (L.land.hard(x).some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 1.6 || Math.hypot(t.x - mx, t.z - z - m * 0.8) < t.r + 0.8) || Math.abs(x - (b.did.nodrink ?? -99)) < 5 || taken(L, b, x, z)) continue; const c = L.far({ x, z }, b) + 4 * Math.abs(turnTo(b.head, head)); if (c < cost) { cost = c; best = [x, z, head]; } }
  if (!best) return false; L.set(b, 'drink', best[0], best[1], why, { head: best[2] }); return true;
}
function taken(L: Life, b: Beast, x: number, z: number): boolean { const r = 2.6 + 2.6 * b.size; return L.s.beasts.some((o) => { if (o === b || o.y > 1) return false; const [mx, mz] = L.mid(o); return Math.hypot(mx - x, (mz - z) * 1.2) < r + 2 * o.size || (!!o.goal && !o.goal.there && Math.hypot(o.goal.x - x, (o.goal.z - z) * 1.2) < r + 1.5 * o.size); }); }
function graze(L: Life, b: Beast, near: { x: number; z: number }, most: number): boolean {
  const m = L.reach(b); let worth = 0, pick: [number, number, number, number] | undefined; L.land.things.forEach((p, i) => { if (!p.food || p.food < 0.25 || b.did.nograze === i || Math.abs(p.x - b.x) > 70) return; for (const s of [1, -1]) { const head = s > 0 ? 0.12 : Math.PI - 0.12, x = p.x - s * m, z = p.z + Math.sin(0.12) * m * 0; if (L.ways.at(x, z) > 0.75 || L.ways.at(x + s * m * 0.5, z) > 0.9 || taken(L, b, x, z)) continue; const d = L.far({ x, z }, b), h = L.far(p, near); if (h > most) continue; const w = p.food / (6 + d + 4 * Math.abs(turnTo(b.head, head)) + 0.5 * h); if (w > worth) { worth = w; pick = [x, z, head, i]; } } });
  if (!pick) return false; L.set(b, 'graze', pick[0], pick[1], he(b, 'רעב, ויש שם צמחים נמוכים', 'רעבה, ויש שם צמחים נמוכים'), { head: pick[2], thing: pick[3] }); return true;
}

function eater(L: Life, b: Beast): void {
  const s = L.s, g = b.goal, foe = b.danger && s.time - b.danger.at < 20 ? L.get(b.danger.who) : undefined, mates = L.mates(b), mom = b.size < 0.6 ? mother(L, b) : undefined;
  if (foe && !foe.dead && b.fear > 0.22) { if (fright(L, b, foe)) return; if (L.far(foe, b) < 17 && !['chase', 'stalk'].includes(foe.goal?.what ?? '')) { if (g?.what === 'join' && g.who === foe.id && !g.there) return; const l = Math.max(1, L.far(foe, b)), way = b.x + ((b.x - foe.x) / l) * 22, p = L.ways.open(way < 10 || way > WIDTH - 10 ? b.x - ((b.x - foe.x) / l) * 30 : way, clamp(b.z + ((b.z - foe.z) / l) * 10, 3, 29)); L.set(b, 'join', p[0], p[1], he(b, `לא סומך על ${foeName(foe)}, ומתרחק ממנו לאט`, `לא סומכת על ${foeName(foe)}, ומתרחקת ממנו לאט`), { who: foe.id, run: 0.15 }); return; } }
  else if (g && ['flee', 'stand'].includes(g.what)) { if (g.what === 'flee' && foe && !foe.dead && L.far(foe, b) > 25) L.deed('escaped', b, foe); delete b.goal; b.act = 'idle'; rest(L, b, he(b, 'נרגע ובודק שהסכנה עברה', 'נרגעת ובודקת שהסכנה עברה')); b.goal!.since = s.time - 6; return; }
  if (b.size < 0.8 && b.did.grief && s.time - b.did.grief < 200) { const m = L.get(b.mother); if (m?.dead && !b.did.mourned && L.far(m, b) < 60) { if (g?.what !== 'mourn') { const p = L.ways.open(m.x + 4, m.z - 3); L.set(b, 'mourn', p[0], p[1], 'חוזר' + he(b, '', 'ת') + ' אל האם שלא קמה', { who: m.id, run: 0.2, head: face({ x: p[0], z: p[1] }, m) }); L.deed('mourned', b, m); return; } if (!g.there || age(L, b) < 45) return; b.did.mourned = 1; } const near = mates.filter((o) => !small(o) && !o.male).sort((p, q) => L.far(p, b) - L.far(q, b))[0] ?? mates.filter((o) => !small(o))[0]; if (near && !b.did.guardian) { b.did.guardian = near.id; L.deed('adopted', near, b); } }
  if (b.act === 'eat' && !small(b)) { const o = L.s.beasts.find((q) => q.kind !== b.kind && !NATURE[q.kind].meat && q.y < 1 && !q.dead && !b.did['met' + q.id] && L.far(q, b) < 11); if (o) { b.did['met' + o.id] = 1; L.deed('met', b, o); } }
  // what it does now is not finished
  if (g) switch (g.what) {
    case 'graze': { const p = L.land.things[g.thing!]; if (b.hunger > 0.05 && p?.food && p.food > 0.04 && b.thirst < 0.95 && age(L, b) < 150) return; if (g.there && b.hunger <= 0.05) b.did.meals = (b.did.meals ?? 0) + 1; break; }
    case 'drink': if (b.thirst > 0.03 && age(L, b) < 130) return; if (g.there) { b.did.drinks = (b.did.drinks ?? 0) + 1; for (const o of mates) if (o.goal?.what === 'drink' && o.goal.there && L.far(o, b) < 14 && !b.did['with' + o.id]) { b.did['with' + o.id] = 1; L.deed('together', b, o); break; } } break;
    case 'sleep': if (b.tired > 0.05 && b.thirst < 0.95) return; break;
    case 'guard': if (age(L, b) < 32) return; L.deed('guarded', b); break;
    case 'play': if (!g.there && age(L, b) < 14) return; if ((b.did.hops ?? 0) % 4 !== 3) { b.did.hops = (b.did.hops ?? 0) + 1; hop(L, b, mom ?? b); return; } b.did.hops = 0; b.did.played = s.time; break;
    case 'follow': { const m = L.get(g.who); if (m && !m.dead && L.far(m, b) > 7.5 && age(L, b) < 30) { if (age(L, b) > 3) { const [x, z] = beside(L, b, m); g.x = x; g.z = z; g.since = s.time; g.there = false; b.path = []; } return; } break; }
    case 'join': if (!g.there && age(L, b) < 70) return; break;
    case 'rest': if (age(L, b) < 8 + (b.id % 4) * 2) return; break;
    default: if (!g.there && age(L, b) < 60) return;
  }
  const c = mates.length ? { x: mates.reduce((a, o) => a + o.x, 0) / mates.length, z: mates.reduce((a, o) => a + o.z, 0) / mates.length } : b;
  if (mom && L.far(mom, b) > 10) { const [x, z] = beside(L, b, mom); if (L.far(mom, b) > 34 && !(b.did.strayed && s.time - b.did.strayed < 200)) { b.did.strayed = s.time; L.deed('strayed', b, mom); } L.set(b, 'follow', x, z, he(b, 'התרחק מאמו וממהר אליה', 'התרחקה מאמה וממהרת אליה'), { who: mom.id, run: L.far(mom, b) > 16 ? 0.5 : 0.15 }); return; }
  const drinking = mates.some((o) => o.goal?.what === 'drink');
  if (b.thirst > 0.66 || (b.thirst > 0.36 && drinking)) if (drink(L, b, b.thirst > 0.66 ? he(b, 'צמא, והולך אל הנהר', 'צמאה, והולכת אל הנהר') : he(b, 'העדר שותה, והוא מצטרף', 'העדר שותה, והיא מצטרפת'))) return;
  // the hunter stands between it and the herd: it does not walk towards him and back again, it waits on this side
  const barred = !mom && !!b.danger && s.time - b.danger.at < 45 && L.far(c, b) > 23 && nearLine(b.danger.x, b.danger.z, [b.x, b.z], [c.x, c.z]) < 20;
  if (!barred && !mom && mates.length && Math.min(L.far(c, b), alone(L, b) * 1.3) > 23) { const p = L.ways.open(c.x + Math.sign(b.x - c.x) * L.d.in(5, 11), c.z + L.d.in(-7, 7)); L.set(b, 'join', p[0], p[1], he(b, 'התרחק מהעדר וחוזר אליו', 'התרחקה מהעדר וחוזרת אליו'), { run: 0.12 }); return; }
  if (!small(b) && mates.filter((o) => !small(o)).length > 1 && b.hunger < 0.8 && !mates.some((o) => o.goal?.what === 'guard') && mates.some((o) => o.act === 'eat' || o.act === 'sleep' || o.act === 'drink') && L.d.next() < 0.5) { const from = b.danger ? face(b, b.danger) : face(c, b); L.set(b, 'guard', b.x, b.z, he(b, 'שומר על העדר בזמן שהאחרים אוכלים', 'שומרת על העדר בזמן שהאחרים אוכלים'), { there: true, head: from }); return; }
  if (mom && b.hunger < 0.6 && b.tired < 0.7 && b.fear < 0.1 && s.time - (b.did.played ?? -99) > 70 && L.d.next() < 0.6) { b.did.hops = 0; hop(L, b, mom); const p = mates.find((o) => o !== b && o.size < 0.6 && L.far(o, b) < 20); L.deed('played', b, p ?? mom); return; }
  if (b.tired > 0.74 && b.hunger < 0.85) { L.set(b, 'sleep', b.x, b.z, he(b, 'עייף, ונשכב לנוח ליד האחרים', 'עייפה, ונשכבה לנוח ליד האחרים'), { there: true }); return; }
  if (b.hunger > 0.28 && graze(L, b, barred ? b : mom ?? c, mom ? 15 : mates.length ? 38 : 90)) return;
  if (barred) { rest(L, b, he(b, `${foeOf(L, b)} בינו לבין העדר. מחכה שיתרחק`, `${foeOf(L, b)} בינה לבין העדר. מחכה שיתרחק`)); return; }
  rest(L, b, he(b, 'שבע. נח ומביט סביב', 'שבעה. נחה ומביטה סביב'));
}
function beside(L: Life, b: Beast, m: Beast): [number, number] { const a = b.id % 2 ? 1 : -1, x = m.x + Math.cos(m.head) * (m.goal?.there ? -1 : 2) + Math.sin(m.head) * 3.6 * a, z = m.z - Math.sin(m.head) * 2 + Math.cos(m.head) * 3.6 * a; return L.ways.open(x, z, 6); }
function hop(L: Life, b: Beast, m: Beast): void { const a = (b.did.hops ?? 0) * 1.9 + b.id, p = L.ways.open(m.x + Math.cos(a) * 7, m.z + Math.sin(a) * 4.5, 5); L.set(b, 'play', p[0], p[1], he(b, 'משחק: רץ סביב אמו', 'משחקת: רצה סביב אמה'), { run: 0.55, who: m.id }); }

/** Danger is near. Each kind has its own answer. */
function fright(L: Life, b: Beast, r: Beast): boolean {
  const d = L.far(r, b), hunts = r.goal?.what === 'chase' || r.goal?.what === 'stalk' || r.goal?.what === 'stand' || L.lead?.id === r.id; if (!hunts) return false;
  const N = NATURE[b.kind]; if (N.guards === 'alone' && !(small(b) && mother(L, b))) { // the weapon to the foe: the club behind, or the horn in front
    const head = N.tail ? face(r, b) : face(b, r); const [x, z] = L.arm(b); if (L.skin(x, z, r) < 2.0 && Math.abs(turnTo(b.head, head)) < 1.0 && b.goal?.what === 'stand') { L.swing(b, r); return true; }
    L.set(b, 'stand', b.x, b.z, `${he(b, 'מפנה', 'מפנה')} את ה${N.tail ? 'זנב' : 'קרן'} אל ${foeName(r)} ו${he(b, 'מזהיר', 'מזהירה')}`, { there: true, head, who: r.id }); return true;
  }
  if (N.guards === 'line' && !small(b) && b.hp > 0.35) { // the grown ones put their horns between danger and the young
    const kids = L.mates(b).filter((o) => small(o) && L.far(o, b) < 40).sort((p, q) => L.far(p, r) - L.far(q, r)), line = L.mates(b).filter((o) => !small(o) && o.hp > 0.35).concat(b).sort((p, q) => p.id - q.id), i = line.indexOf(b) - (line.length - 1) / 2, k = kids[0]; const [x, z] = L.arm(b);
    if (L.skin(x, z, r) < 2.0 && Math.abs(turnTo(b.head, face(b, r))) < 0.6) { L.swing(b, r); return true; }
    if (d > 34 && !k) return false; const a = k ?? b, l = Math.max(0.1, L.far(r, a)), ux = (r.x - a.x) / l, uz = (r.z - a.z) / l, gap = k ? Math.min(5.5, l * 0.5) : 0, p = L.ways.open(a.x + ux * gap - uz * i * 4, a.z + uz * gap + ux * i * 4, 5), there = !k || Math.hypot(p[0] - b.x, p[1] - b.z) < 3.5;
    L.set(b, 'stand', there ? b.x : p[0], there ? b.z : p[1], k ? he(b, `עומד בין הגורים לבין ${foeName(r)}`, `עומדת בין הגורים לבין ${foeName(r)}`) : `מפנה ${b.kind === 'trike' ? 'קרניים' : 'חטים'} אל ${foeName(r)}`, { there, head: face(b, r), who: r.id, run: 0.8 }); if (d < 16 && !b.did['stood' + r.id]) { b.did['stood' + r.id] = 1; L.deed('stood', b, r); } return true;
  }
  if (N.guards && small(b)) { const big = mother(L, b) ?? L.mates(b).filter((o) => !small(o)).sort((p, q) => L.far(p, b) - L.far(q, b))[0]; if (big && L.far(big, b) < 45) { const l = Math.max(1, L.far(r, big)), p = L.ways.open(big.x + ((big.x - r.x) / l) * 6.5, big.z + ((big.z - r.z) / l) * 6.5, 6); L.set(b, 'flee', p[0], p[1], he(b, 'מסתתר מאחורי המבוגרים', 'מסתתרת מאחורי המבוגרים'), { who: big.id, run: 1 }); return true; } }
  const g = b.goal; if (g?.what === 'flee' && L.s.time - g.since < 1.6 && !g.there) return true;
  if (b.wind <= 0.02 && d < 9 && b.size > 0.6) { const [x, z] = L.arm(b); if (L.skin(x, z, r) < 2.0) { L.swing(b, r); return true; } }
  // the herd runs one way
  const panic = L.mates(b).map((o) => o.goal).find((o) => o?.what === 'flee' && L.s.time - o.since < 5), left = b.x - 12, right = WIDTH - 12 - b.x; let way = Math.sign(b.x - r.x) || 1; if (way > 0 ? right < 18 : left < 18) way = -way; else if (panic && Math.sign(panic.x - b.x) !== way && Math.abs(r.x - b.x) < 9) way = Math.sign(panic.x - b.x) || way;
  const z = clamp(b.z + (b.z - r.z > 0 ? 1 : -1) * L.d.in(2, 9) * (Math.abs(b.x - r.x) < 10 ? 1.4 : 0.5), 3, 29), p = L.ways.open(clamp(b.x + way * L.d.in(28, 42), 8, WIDTH - 8), z); L.set(b, 'flee', p[0], p[1], he(b, `בורח מ${foeName(r)}`, `בורחת מ${foeName(r)}`), { who: r.id, run: d > 40 ? 0.5 : 1 }); return true;
}

// ---------------------------------------------------------------- Tyrannosaurus
function prey(L: Life, r: Beast): Beast | undefined {
  let best: Beast | undefined, top = 0.25; for (const b of L.alive) { const n = NATURE[b.kind]; if (n.meat || b.y > 1 || (n.hard && !small(b) && r.hunger < n.hard) || b.frozen > L.s.time) continue; const near = L.mates(b).filter((o) => !small(o) && L.far(o, b) < 13).length, worth = 1 + (b.size < 0.6 ? 1.1 : 0) + (1 - b.hp) * 2.2 + (L.mates(b).length && alone(L, b) > 14 ? 0.9 : 0) + (n.prey ?? 0) - near * (n.shield ?? 0.12) - L.far(b, r) / 55 - (r.did['fear' + b.id] ? 0.8 : 0) + r.hunger * 0.6; if (worth > top) { top = worth; best = b; } } return best;
}
function bite(L: Life, r: Beast, t: Beast): boolean { const [x, z] = L.arm(r); if (L.skin(x, z, t) < 1.1 && Math.abs(turnTo(r.head, face(r, t))) < 0.9) { L.swing(r, t); return true; } return false; }
function rex(L: Life, b: Beast): void {
  const s = L.s, g = b.goal, mom = b.size < 0.75 ? mother(L, b) : undefined, hit = b.danger && s.time - b.danger.at < 6 && b.fear > 0.6 ? L.get(b.danger.who) : undefined, food = s.beasts.filter((c) => c.dead && c.meat > 0.06 && b.did.nofeed !== c.id && L.far(c, b) < 95 && !L.alive.some((o) => NATURE[o.kind].guards && !small(o) && L.far(o, c) < 9)).sort((p, q) => L.far(p, b) - L.far(q, b))[0];
  const off = (from: Beast, why: string): void => { const way = Math.sign(b.x - from.x) || 1, to = b.x + way * 40, p = L.ways.open(to < 10 || to > WIDTH - 10 ? b.x - way * 45 : to, L.d.in(6, 26)); L.set(b, 'retreat', p[0], p[1], why, { run: b.fear > 0.6 ? 0.85 : 0.35, who: from.id }); b.did['fear' + from.id] = 1; b.tries = s.time + 75; };
  if (hit && g?.what !== 'retreat') { L.deed('driven', b, hit); off(hit, he(b, 'נפצע ומוותר על הציד', 'נפצעה ומוותרת על הציד')); b.fear = 0.2; return; }
  if (g) switch (g.what) {
    case 'retreat': if (!g.there && age(L, b) < 40) return; break;
    case 'stalk': case 'chase': {
      const t = L.get(g.who); if (!t || t.dead || t.y > 2) break; const d = L.far(t, b), guards = L.alive.filter((o) => NATURE[o.kind].guards === 'line' && !small(o) && o.goal?.what === 'stand' && L.far(o, b) < 11 && Math.abs(turnTo(o.head, face(o, b))) < 0.8);
      if (bite(L, b, t)) return;
      if (guards.length && !(guards.length === 1 && guards[0]!.hp < 0.5)) { const o = guards.sort((p, q) => L.far(p, b) - L.far(q, b))[0]!; L.set(b, 'stand', b.x, b.z, ((w) => he(b, `נעצר מול ה${w} ושואג`, `נעצרה מול ה${w} ושואגת`))(o.kind === 'trike' ? 'קרניים' : 'חטים'), { there: true, head: face(b, o), who: o.id }); b.act = 'call'; b.until = s.time + 1.5; L.onEvent('roar', b.x); L.deed('faced', b, o); return; }
      if (g.what === 'stalk') { if (d < 19 || (t.fear > 0.5 && d < 42)) { L.set(b, 'chase', t.x, t.z, he(b, 'רודף אחרי ' + label(t), 'רודפת אחרי ' + label(t)), { run: 1, who: t.id }); L.deed('chased', b, t); L.onEvent('roar', b.x); return; } if (age(L, b) > 75) { b.tries = s.time + 25; break; } }
      else if (b.wind <= 0.02 || (age(L, b) > 8 && d > 48)) { L.deed('gaveup', b, t); if (NATURE[t.kind].guards !== 'line') L.deed('escaped', t, b); b.tries = s.time + 55; rest(L, b, he(b, 'התעייף מהמרדף ומוותר. נושם בכבדות', 'התעייפה מהמרדף ומוותרת. נושמת בכבדות')); return; }
      const lead = g.what === 'chase' ? clamp(d / 9, 0, 1.6) : 0.6, x = t.x + Math.cos(t.head) * (t.v * lead + L.reach(t) * 0.3), z = t.z - Math.sin(t.head) * (t.v * lead + L.reach(t) * 0.3), old = g.since; if (s.time - b.planned > (d < 14 ? 0.28 : 0.7)) { g.x = x; g.z = z; g.there = false; b.path = []; g.since = old; } else if (g.there) g.there = false; return; }
    case 'stand': { const o = L.get(g.who); if (o && !o.dead) { const near = L.skin(...L.arm(b), o); if (near < 0.9 && b.hunger > 0.8 && L.d.next() < 0.2) { L.swing(b, o); return; } if (age(L, b) < 6.5) { b.goal!.head = face(b, o); return; } off(o, he(b, 'ויתר: המבוגרים עומדים צפופים', 'ויתרה: המבוגרים עומדים צפופים')); L.deed('gaveup', b, o); for (const a of L.alive) if (NATURE[a.kind].guards === 'line' && a.goal?.what === 'stand') { L.deed('held', a, b); break; } return; } break; }
    case 'feed': { const c = L.get(g.who); if (c && c.meat > 0.05 && b.hunger > 0.03 && age(L, b) < 200) return; if (b.hunger < 0.1) { b.tired = Math.max(b.tired, 0.9); b.did.meals = (b.did.meals ?? 0) + 1; } break; }
    case 'drink': if (b.thirst > 0.03 && age(L, b) < 110) return; break;
    case 'sleep': if ((b.tired > 0.05 || b.hp < 0.7) && !(b.hunger > 0.85 && b.hp > 0.5)) return; break;
    case 'rest': if (age(L, b) < 9 + (1 - b.wind) * 10) return; break;
    case 'follow': { const m = L.get(g.who); if (m && !m.dead && L.far(m, b) > 13 && age(L, b) < 40) { if (age(L, b) > 2.5) { const p = L.ways.open(m.x - Math.cos(m.head) * 10, m.z - 4); g.x = p[0]; g.z = p[1]; g.since = s.time; g.there = false; b.path = []; } return; } break; }
    default: if (!g.there && age(L, b) < 60) return;
  }
  if (food && b.hunger > 0.2 && feed(L, b, food, he(b, 'אוכל מהפגר', 'אוכלת מהפגר'))) return;
  const close = L.alive.filter((o) => NATURE[o.kind].guards && !small(o) && L.far(o, b) < 24).sort((p, q) => L.far(p, b) - L.far(q, b))[0]; if (b.hp < 0.55 && close) { off(close, he(b, 'פצוע, ומחפש מקום שקט', 'פצועה, ומחפשת מקום שקט')); return; }
  if (b.hp < 0.55 || (b.tired > 0.7 && b.hunger < 0.8)) { L.set(b, 'sleep', b.x, b.z, b.hp < 0.55 ? he(b, 'פצוע, ושוכב להחלים', 'פצועה, ושוכבת להחלים') : he(b, 'שבע ועייף. ישן', 'שבעה ועייפה. ישנה'), { there: true }); return; }
  if (mom) { const hunts = mom.goal?.what === 'stalk' || mom.goal?.what === 'chase', d = L.far(mom, b); if (d > (hunts ? 24 : 15)) { const p = L.ways.open(mom.x - Math.cos(mom.head) * 10, mom.z - 4); L.set(b, 'follow', p[0], p[1], hunts ? he(b, 'לומד לצוד: הולך אחרי אמו', 'לומדת לצוד: הולכת אחרי אמה') : he(b, 'הולך אחרי אמו', 'הולכת אחרי אמה'), { who: mom.id, run: d > 30 ? 0.6 : 0.15 }); return; } if (b.thirst > 0.6 && drink(L, b, he(b, 'צמא, והולך אל הנהר', 'צמאה, והולכת אל הנהר'))) return; rest(L, b, hunts ? he(b, 'מסתכל איך אמו צדה', 'מסתכלת איך אמה צדה') : he(b, 'נשאר ליד אמו', 'נשארת ליד אמה')); return; }
  if (b.thirst > 0.7 && drink(L, b, he(b, 'צמא, והולך אל הנהר', 'צמאה, והולכת אל הנהר'))) return;
  if (b.hunger > 0.5 && s.time > b.tries) { const t = prey(L, b); if (t) { const weak = t.size < 0.6 ? 'הגור קטן ואיטי' : t.hp < 0.7 ? 'הוא פצוע' : alone(L, t) > 14 && L.mates(t).length ? 'התרחק מהעדר' : 'הוא הקרוב ביותר'; L.set(b, 'stalk', t.x, t.z, `${he(b, 'מתגנב', 'מתגנבת')} אל ${label(t)}: ${t.male || t.size < 0.6 ? weak : weak.replace('הוא פצוע', 'היא פצועה').replace('התרחק', 'התרחקה').replace('הוא הקרוב', 'היא הקרובה')}`, { who: t.id }); L.deed('stalked', b, t, t.size < 0.6 ? 'small' : t.hp < 0.7 ? 'hurt' : alone(L, t) > 14 ? 'alone' : 'near'); return; } }
  if (L.d.next() < 0.5) { const p = L.ways.open(clamp(b.x + (L.d.next() < (b.x > WIDTH / 2 ? 0.7 : 0.3) ? -1 : 1) * L.d.in(25, 55), 12, WIDTH - 12), L.d.in(5, 27)); L.set(b, 'roam', p[0], p[1], b.hunger > 0.5 ? he(b, 'רעב. מחפש סימנים של טרף', 'רעבה. מחפשת סימנים של טרף') : he(b, 'סובב בשטח שלו', 'סובבת בשטח שלה')); } else rest(L, b, he(b, 'עומד ומקשיב לעמק', 'עומדת ומקשיבה לעמק'));
}
export const label = (t: Beast): string => `${t.name} ${t.size < 0.6 ? he(t, 'הקטן', 'הקטנה') : ''}`.trim();
function feed(L: Life, b: Beast, c: Beast, why: string): boolean {
  const m = L.reach(b), [cx, cz] = L.mid(c); let best: [number, number, number] | undefined, cost = 1e9; for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, x = cx + Math.cos(a) * (m + 0.4), z = cz + Math.sin(a) * (m + 0.4), head = Math.atan2(z - cz, cx - x); if (L.ways.at(x, z) >= 1) continue; const busy = L.s.beasts.some((o) => o !== b && o !== c && o.y < 1 && Math.hypot(o.x - x, o.z - z) < 4 * Math.max(o.size, b.size)); const q = Math.hypot(x - b.x, z - b.z) + Math.abs(Math.sin(a)) * 3 + (busy ? 40 : 0); if (q < cost) { cost = q; best = [x, z, head]; } }
  if (!best) return false; L.set(b, 'feed', best[0], best[1], why, { who: c.id, head: best[2], run: 0.1 }); if (!b.did['ate' + c.id]) { b.did['ate' + c.id] = 1; L.deed('fed', b, c); } return true;
}

// ---------------------------------------------------------------- the giant pterosaur
function quetz(L: Life, b: Beast): void {
  const s = L.s, g = b.goal, flying = b.y > 0.02, near = s.beasts.find((o) => !o.dead && o.y < 1 && !NATURE[o.kind].flies && o.size > 0.5 && L.far(o, b) < (hunter(o.kind) && o.act !== 'sleep' ? 15 : o.v > 3.5 ? 11 : 4.2)), food = s.beasts.find((c) => c.dead && c.meat > 0.03 && !s.beasts.some((o) => hunter(o.kind) && !o.dead && o.act !== 'sleep' && L.far(o, c) < 24)), W = WIDTH;
  const away = (why: string): void => { const to = b.x > W / 2 ? L.d.in(-10, 70) : L.d.in(W - 70, W + 10); L.launch(b, to, L.d.in(18, 48), why); };
  if (flying) {
    if (g?.what === 'land') return; if (g && !g.there && age(L, b) < 60) { if (!(b.hunger > 0.5 && age(L, b) > 12)) return; }
    if (b.hunger > 0.42 || b.tired > 0.8 || b.thirst > 0.8) { const at = food ? L.mid(food) : undefined; for (let i = 0; i < 14; i++) { const way = Math.cos(b.head) > 0 ? 1 : -1, x = at ? at[0] + L.d.in(-9, 9) : clamp(b.x + way * L.d.in(38, 75), 12, W - 12), p = L.ways.open(x, at ? at[1] + L.d.in(-6, 2) : bank(x) - L.d.in(3, 8)); if (L.far({ x: p[0], z: p[1] }, b) < 32 || s.beasts.some((o) => o !== b && o.y < 1 && !o.dead && Math.hypot(o.x - p[0], o.z - p[1]) < (hunter(o.kind) ? 26 : 8))) continue; L.set(b, 'land', p[0], p[1], at ? he(b, 'ראה פגר ויורד אליו', 'ראתה פגר ויורדת אליו') : he(b, 'יורד לגדה לחפש דגים ולטאות', 'יורדת לגדה לחפש דגים ולטאות')); return; } }
    if (!g || g.there || age(L, b) > 60) { const to = Math.cos(b.head) > 0 === b.x < W - 30 ? (b.x < W - 30 ? L.d.in(b.x + 50, W + 15) : L.d.in(-10, b.x - 60)) : b.x > 30 ? L.d.in(-15, b.x - 50) : L.d.in(b.x + 60, W); L.set(b, 'fly', to, L.d.in(16, 50), he(b, 'דואה על האוויר החם ומחפש מזון מלמעלה', 'דואה על האוויר החם ומחפשת מזון מלמעלה'), { run: 1 }); } return;
  }
  if (near && (b.wind > 0.2 || hunter(near.kind))) { away(hunter(near.kind) ? he(b, `${foeName(near)} קרוב מדי. ממריא`, `${foeName(near)} קרוב מדי. ממריאה`) : he(b, 'נבהל ממי שעבר קרוב, וממריא', 'נבהלה ממי שעבר קרוב, וממריאה')); L.deed('fled', b, near); return; }
  if (g) { if (g.what === 'feed') { const c = L.get(g.who); if (c && c.meat > 0.02 && b.hunger > 0.03 && age(L, b) < 90) return; } else if (g.what === 'peck') { if (age(L, b) < (g.there ? 16 : 24) && b.hunger > 0.02) return; } else if (g.what === 'rest') { if (age(L, b) < 7) return; } else if (!g.there && age(L, b) < 30) return; }
  if (food && b.hunger > 0.15 && L.far(food, b) < 40 && feed(L, b, food, he(b, 'תולש מהפגר לפני שהגדולים יחזרו', 'תולשת מהפגר לפני שהגדולים יחזרו'))) return;
  if (b.hunger > 0.12 || b.thirst > 0.5) { for (let i = 0; i < 8; i++) { const x = clamp(b.x + L.d.in(-14, 14), 8, W - 8), z = bank(x) - L.reach(b) * 0.75 - L.d.in(0.2, 3.5), p = L.ways.open(x, z, 4); if (taken(L, b, p[0], p[1])) continue; L.set(b, 'peck', p[0], p[1], he(b, 'צועד לאט על הגדה ומחפש משהו קטן לבלוע', 'צועדת לאט על הגדה ומחפשת משהו קטן לבלוע'), { head: -L.d.in(0.7, 1.3) }); return; } }
  if (b.tired > 0.5 && !(g?.what === 'rest')) { rest(L, b, he(b, 'נח על הגדה', 'נחה על הגדה')); b.tired = Math.max(0, b.tired - 0.3); return; }
  away(he(b, 'שבע, וחוזר אל האוויר', 'שבעה, וחוזרת אל האוויר')); void KINDS; void NATURE;
}
