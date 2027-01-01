import type { Agent, Stage } from '../../life/stage';
import { lifeTicks } from '../../life/stage';
import type { Chapter, Memory } from '../../life/mind';
import { hash2 } from '../../sim/rng';
import { span, word } from '../grammar';
import { nickname } from '../names';
import { BECAUSE, FEEL, LIFE, MEMORY, OPINION, SEE, TEMPER, THINK, VAGUE, WHEN, type State } from './mind-lines';
import { fill } from './words';

/** The inside of an animal in words: what it thinks now, what it remembers, who it is, and its whole life. */
export interface Sky { night: boolean; rain: boolean; sea: boolean }
const BOOK = [FEEL, FEEL, SEE, THINK];
const OF: Partial<Record<Agent['why'], State>> = {
  flee: 'flee', bunch: 'flee', shell: 'hidden', still: 'hidden', dig: 'hidden', stalk: 'stalk', ambush: 'stalk', chase: 'chase', eat: 'eat', graze: 'eat', crumb: 'eat', carcass: 'hungry', smell: 'hungry', seek: 'hungry', sift: 'drink', bask: 'drink', vent: 'drink', soup: 'drink',
  school: 'herd', court: 'court', mate: 'mate', split: 'birth', brood: 'birth', guard: 'parent', mother: 'child', rival: 'rival', nurse: 'parent', sleep: 'sleep', den: 'dusk', lost: 'lost', safe: 'safe', recall: 'recall', avoid: 'avoid', pal: 'pal', look: 'look', mourn: 'mourn', play: 'play', heard: 'heard', home: 'full', digest: 'full',
};
export function stateOf(a: Agent, sky: Sky, roll: number): State {
  if (a.energy < 0.16) return 'starving';
  if (a.why === 'lost' && a.about === a.k.id) return 'herd';
  if (a.why === 'nurse' && a.size < 0.8) return 'child';
  const s = OF[a.why] ?? 'idle', quiet = s === 'full' || s === 'idle' || s === 'herd' || s === 'drink';
  if (!quiet) return s;
  const hurt = a.mind?.mem.find((m) => m.what === 'hurt' && m.weight > 0.8);
  if (hurt && roll < 0.5) return 'hurt';
  if (sky.rain && !sky.sea && roll < 0.3) return 'rain';
  if (a.age > a.span * 0.82 && roll < 0.45) return 'old';
  if (a.kids && a.k.v('care') && roll < 0.3 && a.mind?.mem.some((m) => m.what === 'kid' && m.weight > 0.3)) return 'parent';
  return s === 'full' && a.energy < 0.55 ? 'idle' : roll > 0.8 ? 'idle' : s;
}
function marks(a: Agent, sky: Sky): Set<string> {
  const t = a.mind!.temper, s = new Set<string>();
  const put = (ok: boolean, k: string): void => { if (ok) s.add(k); };
  put(t.bold > 0.3, 'bold'); put(t.bold < -0.25, 'shy'); put(t.curious > 0.3, 'curious'); put(t.warm > 0.3, 'warm'); put(t.calm > 0.3, 'calm'); put(t.calm < -0.35, 'grumpy'); put(t.proud > 0.35, 'proud');
  put(sky.sea, 'sea'); put(!sky.sea, 'land'); put(!!a.air && a.k.mode === 'fly', 'air'); put(sky.night, 'night'); put(!sky.night && !sky.sea, 'lit'); put(a.k.v('herd') > 0, 'herd'); put(!a.sex, 'male');
  return s;
}
export const ago = (a: Agent, at: number, now: number): string => span(Math.max(60, (Math.max(0, now - at) / a.span) * lifeTicks(a.k)));
const split = (line: string): [string[], string] => { const m = /^#([\w+]+)\|(.*)$/s.exec(line); return m ? [m[1]!.split('+'), m[2]!] : [[], line]; };

/** What anyone thought lately: two heads next to each other do not think in chorus. */
const lately: string[] = [];
/** The memory or the side of its temper that made it do this, or nothing when anyone would have. */
export function becauseText(a: Agent, stage: Stage): string {
  const m = a.mind; if (!m || a.dead) return '';
  const o = stage.kinds.find((k) => k.id === a.about), t = m.temper, by = (what: string, other = 0): Memory | undefined => m.mem.filter((q) => q.what === what && (other ? q.other === other : q.who === a.about) && q.weight > 0.25).sort((x, y) => y.weight - x.weight)[0];
  let key = '', from: Memory | undefined;
  switch (a.why) {
    case 'flee': case 'still': case 'dig': case 'shell': case 'bunch': {
      const d = by('danger');
      key = (from = by('hurt')) ? 'hurt' : (from = by('escape')) && stage.time - from.at > 10 ? 'escape' : d?.from === 'saw' ? 'saw' : d?.from === 'told' ? 'told' : m.level > 1 && t.bold < -0.35 ? 'shy' : m.level > 1 && t.bold > 0.35 && a.why === 'flee' ? 'bold' : ''; break;
    }
    case 'recall': from = by('food'); key = from ? (from.from === 'told' ? 'foodTold' : 'food') : ''; break;
    case 'look': key = 'curious'; break;
    case 'pal': from = by('pal', a.other); key = from && from.times > 1 ? 'pal' : t.warm > 0.3 ? 'warm' : ''; break;
    case 'avoid': from = by('beaten', a.other); key = from ? 'beaten' : ''; break;
    case 'mourn': key = 'loss'; break;
  }
  if (!key) return '';
  const l = BECAUSE[key]!;
  return fill(l[a.id % l.length]!, { o: o?.name ?? '', ago: from ? ago(a, from.at, stage.time) : '', n: from ? word(from.times, 'f') : '' });
}
/** The thought it is busy with: it stays a while, and a new deed brings a new one. */
export function musing(a: Agent, stage: Stage, sky: Sky): string {
  const m = a.mind;
  if (!m || a.dead) return '';
  const age = m.now ? stage.time - m.now.at : 1e9;
  if (!m.now || age < 0 || (m.now.why !== a.why && age > 3) || age > 11) m.now = { text: thought(a, stage, sky, ++m.turn) || m.now?.text || '', why: a.why, at: stage.time };
  return m.now.text;
}
/** What goes through its head now. A sentence rests for a long time after it was thought. */
export function thought(a: Agent, stage: Stage, sky: Sky, turn: number): string {
  const m = a.mind;
  if (!m || a.dead) return '';
  const roll = hash2(a.id, turn, 71), st = stateOf(a, sky, roll), has = marks(a, sky), pool = BOOK[m.level]![st], o = a.about ? stage.kinds.find((k) => k.id === a.about) : undefined;
  const scary = m.mem.filter((q) => q.feel < 0 && q.who !== a.k.id).sort((x, y) => y.weight - x.weight)[0], fed = m.mem.find((q) => q.what === 'food');
  const who = st === 'rain' || st === 'sleep' || st === 'hurt' || st === 'parent' ? scary?.name : st === 'recall' ? fed?.name : o && o.id !== a.k.id ? o.name : undefined;
  const far = st === 'recall' && fed ? ago(a, fed.at, stage.time) : undefined;
  let best = -1, top = -1e9;
  pool.forEach((l, i) => {
    const [need, t] = split(l), key = Object.keys(BOOK[m.level]!).indexOf(st) * 100 + i, last = m.said.lastIndexOf(key);
    if (need.some((q) => !has.has(q)) || (t.includes('{o}') && !who) || (t.includes('{ago}') && !far)) return;
    const s = (last < 0 ? 3 : -3 * (last + 1) / m.said.length) + (need.length ? 1.2 : 0) + (t.includes('{') ? 0.5 : 0) + hash2(a.id * 31 + i, turn, 5) * 1.6 - (lately.includes(l) ? 4 * (lately.lastIndexOf(l) + 1) / lately.length : 0);
    if (s > top) { top = s; best = i; }
  });
  if (best < 0) return '';
  m.said.push(Object.keys(BOOK[m.level]!).indexOf(st) * 100 + best); if (m.said.length > 40) m.said.shift();
  lately.push(pool[best]!); if (lately.length > 60) lately.shift();
  return fill(split(pool[best]!)[1], { o: who ?? '', ago: far ?? '' });
}
const strong = (a: Agent): [string, number][] => Object.entries(a.mind!.temper).filter((q) => Math.abs(q[1]) > 0.28).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, a.mind!.level === 3 ? 3 : 2);
/** Who it is, in one line. Nerves alone have no character to speak of. */
export function temperText(a: Agent): string {
  if (!a.mind || a.mind.level < 2) return '';
  const all = strong(a);
  const say = all.map(([k, v], i) => { const l = TEMPER[k as keyof typeof TEMPER][v > 0 ? 0 : 1]; return l[Math.floor(hash2(a.id, i, 17) * l.length)]!; });
  return say.length ? (say.length === 1 ? say[0]! : `${say.slice(0, -1).join(', ')}, ${say[say.length - 1]!}`) : 'אופי שקט, בלי קצוות';
}
const join = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ו${/^[א-ת]/.test(l[l.length - 1]!) ? '' : '־'}${l[l.length - 1]!}`);
export interface Told { text: string; /** 0..1 */ clear: number; good: boolean }
export function memoryText(a: Agent, m: Memory, now: number): Told {
  const key = m.what === 'danger' && m.from !== 'self' ? (m.from === 'saw' ? 'dangerSaw' : 'dangerTold') : m.what === 'food' && m.from === 'told' ? 'foodTold' : m.what === 'mate' && a.sex ? 'mateF' : m.what;
  const many = m.times >= 3 && m.from === 'self' ? OPINION[m.what] : undefined, pool = m.weight < 0.25 && !many ? VAGUE : many ?? MEMORY[key]!;
  const self = m.who === a.k.id;
  return { text: fill(pool[Math.floor(hash2(a.id, m.who + m.other, 23) * pool.length)]!, { o: self ? 'אחד ממינו' : m.name || 'משהו', ago: ago(a, m.at, now), n: word(m.times, m.what === 'loss' ? 'm' : 'f') }).replace('אחד ממינו אחד', 'אחד ממינו').replace('אחד ממינו אחר', 'אחד ממינו'), clear: m.weight, good: m.feel > 0 };
}
/** The five strongest, as the card shows them. */
export const memories = (a: Agent, now: number): Told[] => (a.mind ? a.mind.recall(now, (m) => (a.mind!.mem.some((q) => q !== m && q.what === m.what && (q.who === m.who || m.what === 'kid') && q.weight > m.weight) ? 0 : 1)).map((m) => memoryText(a, m, now)) : []);

/** The whole life so far, one paragraph. Only what happened. */
export function lifeStory(a: Agent): string {
  const m = a.mind;
  if (!m) return '';
  const nick = a.name ?? nickname(a.id), used = new Set<string>(), out: string[] = [];
  const take = (pool: string[], salt: number, slots: Record<string, string> = {}): void => {
    const i = Math.floor(hash2(a.id, salt, 41) * pool.length);
    for (let j = 0; j < pool.length; j++) { const l = pool[(i + j) % pool.length]!; if (used.has(l)) continue; used.add(l); out.push(fill(l, { nick, ...slots }).replace(/,,/g, ',')); return; }
  };
  let small = false;
  const when = (q: number, salt: number): string => { const l = WHEN[q < 0.22 ? 'early' : q < 0.45 ? 'young' : q < 0.75 ? 'mid' : 'late'], i = Math.floor(hash2(a.id, salt, 43) * l.length); for (let j = 0; j < l.length; j++) { const t = l[(i + j) % l.length]!; if (!small && /קטן|שגדל|ראשונים/.test(t)) continue; if (!used.has(t)) { used.add(t); return t; } } return ['אחר כך', 'ועוד באותם ימים', 'אחרי זה', 'ושוב,', 'בהמשך'][salt % 5]!; };
  const all = (w: Chapter['what']): Chapter[] => m.life.filter((c) => c.what === w && (c.name !== a.k.name || w === 'loss' || w === 'pal')), odd = all('odd'), lost = all('loss'), run = all('escape').sort((x, y) => y.n - x.n), t = m.temper;
  const weight = (c: Chapter): number => ({ born: 9, come: 9, end: 9, hurt: 6, loss: 6, kid: 5, mate: 4.5, pal: 4, escape: 3 + Math.min(2, c.n * 0.2), win: 3, beaten: 3.2, odd: 3, meal: 2.5, old: 2, grown: 1, fed: 2.8, saved: 5.5 })[c.what];
  const keep = new Set([...m.life].sort((x, y) => weight(y) - weight(x)).slice(0, m.level === 1 ? 6 : 9));
  // what repeats is told once, and not more than two chases in one life
  for (const l of [odd.slice(1), lost.length > 2 ? lost.slice(1) : [], all('pal').slice(1), run.slice(2)]) for (const c of l) keep.delete(c);
  let seen = 0;
  // three ways into a life: in order, from the end, or from who it was
  const way = Math.floor(hash2(a.id, 7, 47) * 3), first = m.life[0]?.what, top0 = m.level > 1 ? strong(a)[0] : undefined;
  const door = way === 1 && a.dead && m.life.length > 3 ? LIFE.back : way === 2 && top0 ? LIFE[({ bold: ['boldIn', 'shyIn'], curious: ['curiousIn', 'dullIn'], warm: ['warmIn', 'coldIn'], calm: ['calmIn', 'tenseIn'], proud: ['proudIn', 'humbleIn'] } as const)[top0[0] as 'bold'][top0[1] > 0 ? 0 : 1]] : undefined;
  small = first === 'born';
  if (door) take(door, 94);
  m.life.forEach((c, i) => {
    if (c.what === 'grown' || c.what === 'kid' || c.what === 'mate') small = false;
    if ((c.what === 'born' || c.what === 'come') && door) { if (c.what === 'born') out.push('הוא נולד כאן.'); return; }
    if (!keep.has(c) || c.what === 'end' || (c.what === 'grown' && m.life[0]?.what === 'come')) return;
    const n = ++seen, self = c.name === a.k.name || !c.name;
    if ((c.what === 'hurt' || c.what === 'escape' || c.what === 'odd' || c.what === 'saved') && self) return;
    if (c.what === 'odd' && odd.length > 1) { take(LIFE.odds, i, { list: join(odd.slice(0, 3).map((q) => q.name)) }); return; }
    if (c.what === 'loss' && lost.length > 2) { take(LIFE.losses, i, { n: word(lost.length, 'm') }); return; }
    if (c.what === 'kid') { take(LIFE.kid, i, { when: when(c.q, n) }); if (a.kids > 1) take(LIFE.kids, i, { n: word(a.kids, 'm') }); return; }
    if (c.what === 'escape' && c.n > 2) { take(LIFE.escapes, i, { o: c.name, n: word(c.n, 'f') }); return; }
    const pool = c.what === 'meal' && self ? LIFE.mealBare : (LIFE as Record<string, string[]>)[c.what];
    if (pool) take(pool, i, { o: c.name, when: pool[0]!.includes('{when}') ? when(c.q, n) : '' });
  });
  const by = m.life.find((c) => c.what === 'end')?.name, eaten = a.dead && a.cause === 'eat' && by, known = eaten && m.life.some((c) => (c.what === 'hurt' || c.what === 'escape') && c.name === by), aged = a.dead && a.cause === 'old';
  if (!a.dead) { if (t.curious > 0.2 && odd.length > 1) take(LIFE.curiousOdd.slice(0, 1), 97); take(LIFE.now, 98); return out.join(' '); }
  take(known ? LIFE.oldFoe : eaten ? LIFE.endEat : a.cause === 'starve' ? LIFE.endStarve : LIFE.endOld, 99, { o: by ?? '' });
  // the last word belongs to who it was
  if (m.level > 1) {
    const t = { ...m.temper }, top = strong(a).map((q) => q[0]); for (const k of Object.keys(t) as (keyof typeof t)[]) if (!top.includes(k)) t[k] = 0;
    const last = aged && t.bold < -0.3 ? LIFE.shyOld : eaten && !known && t.bold < -0.3 ? LIFE.shyEaten : aged && t.bold > 0.3 ? LIFE.boldOld : eaten && !known && t.bold > 0.3 ? LIFE.boldEaten : lost.length > 1 && t.warm > 0.3 ? LIFE.warmLost : all('pal').length && t.warm < -0.2 ? LIFE.coldPal : odd.length > 1 && t.curious > 0.2 ? LIFE.curiousOdd : all('beaten').length && t.proud > 0.3 ? LIFE.proudBeaten : aged && t.calm > 0.4 ? LIFE.calmOld : undefined;
    if (last) take(last, 96); else if (a.kids > 1) take(LIFE.kidsLeft, 95, { kids: `${word(a.kids, 'm')} צאצאים`.replace('שניים', 'שני') });
  }
  return out.join(' ');
}
