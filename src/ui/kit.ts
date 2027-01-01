import { haptic } from '../app/native';
import { Bitmap } from '../art/bitmap';
import { css, R, type RampName } from '../art/palette';
import { drawLine, measure, ROWS, wrap } from '../text/font';
import { ICONS, type IconName } from './icons';

/** Small pixel UI toolkit. One CSS pixel inside #ui equals one art pixel; #ui itself is scaled by a whole number. */
export const LINE = 14;

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: (Node | null | undefined)[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) if (k) e.append(k);
  return e;
};

export const toCanvas = (b: Bitmap): HTMLCanvasElement => {
  const c = el('canvas');
  c.width = b.w;
  c.height = b.h;
  c.getContext('2d')!.putImageData(new ImageData(b.toRGBA(), b.w, b.h), 0, 0);
  c.style.width = `${b.w}px`;
  c.style.height = `${b.h}px`;
  return c;
};

export type Tone = 'body' | 'title' | 'soft' | 'warm' | 'good' | 'bad' | 'dark';
const TONES: Record<Tone, [string, string | null]> = {
  body: [css('haze', 7), css('basalt', 0)],
  title: [css('ember', 6), css('ember', 1)],
  soft: [css('basalt', 6), css('basalt', 0)],
  warm: [css('coral', 6), css('basalt', 0)],
  good: [css('mint', 6), css('basalt', 0)],
  bad: [css('coral', 5), css('basalt', 0)],
  dark: [css('basalt', 0), null],
};

export class Text {
  readonly el = el('canvas', 'text');
  private shown = '';
  constructor(text: string, readonly tone: Tone = 'body', private readonly width = 0, private readonly center = false) {
    this.set(text);
  }
  set(text: string): void {
    if (text === this.shown) return;
    this.shown = text;
    const lines = this.width ? wrap(text, this.width) : text.split('\n');
    const w = (this.width || Math.max(1, ...lines.map((l) => measure(l)))) + 1;
    const h = (lines.length - 1) * LINE + ROWS + 1;
    this.el.width = w;
    this.el.height = h;
    this.el.style.width = `${w}px`;
    this.el.style.height = `${h}px`;
    this.el.setAttribute('role', 'text');
    this.el.setAttribute('aria-label', text);
    const g = this.el.getContext('2d')!;
    const [ink, shade] = TONES[this.tone];
    lines.forEach((l, i) => {
      const right = this.center ? Math.floor((w - 1 + measure(l)) / 2) : w - 1;
      if (shade) { g.fillStyle = shade; drawLine(l, right, i * LINE + 1, (x, y) => g.fillRect(x, y, 1, 1)); }
      g.fillStyle = ink;
      drawLine(l, right, i * LINE, (x, y) => {
        if (this.tone === 'title') g.fillStyle = y - i * LINE < 5 ? css('ember', 7) : css('ember', 6);
        g.fillRect(x, y, 1, 1);
      });
    });
  }
}
export const text = (t: string, tone: Tone = 'body', width = 0, center = false): HTMLCanvasElement => new Text(t, tone, width, center).el;

/** An icon is a hand-drawn mask, then lit from the upper left like everything else. */
export function icon(name: IconName, ramp: RampName = 'haze'): HTMLCanvasElement {
  const rows = ICONS[name];
  const w = rows[0]!.length, h = rows.length;
  const b = new Bitmap(w + 2, h + 2);
  const on = (x: number, y: number): string => rows[y]?.[x] ?? '.';
  for (let y = -1; y <= h; y++)
    for (let x = -1; x <= w; x++) {
      const c = on(x, y);
      if (c === '.') {
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, d]) => on(x + a!, y + d!) !== '.')) b.set(x + 1, y + 1, R.basalt, 0);
        continue;
      }
      const lit = on(x - 1, y) === '.' || on(x, y - 1) === '.';
      const dim = on(x + 1, y) === '.' || on(x, y + 1) === '.';
      const base = c === '#' ? (lit ? 7 : dim ? 4 : 6) : c === 'o' ? (lit ? 5 : dim ? 2 : 4) : c === '*' ? 7 : 3;
      const r = c === 'o' ? R.ember : c === '*' ? R.mint : c === '~' ? R.abyss : R[ramp];
      b.set(x + 1, y + 1, r, c === '*' ? (lit ? 6 : 4) : c === '~' ? (lit ? 6 : 4) : base);
    }
  return toCanvas(b);
}

/** Nine-slice frames drawn pixel by pixel: carved stone, a brass lip, coral studs in the corners. */
function frameBitmap(kind: 'card' | 'button' | 'pressed' | 'hot' | 'bar'): Bitmap {
  const S = 24;
  const b = new Bitmap(S, S);
  const card = kind === 'card' || kind === 'bar';
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const e = Math.min(x, y, S - 1 - x, S - 1 - y);
      const corner = Math.min(x, S - 1 - x) + Math.min(y, S - 1 - y);
      if (corner < (card ? 3 : 2)) continue;
      const lit = (x < y ? x : y) === e && (x <= S / 2 || y <= S / 2) && !(S - 1 - x === e || S - 1 - y === e);
      if (card) {
        const edge = corner < 5 ? 0 : e;
        if (edge === 0 || corner === 3) b.set(x, y, R.basalt, 0);
        else if (edge === 1) b.set(x, y, R.ochre, lit ? 5 : 2);
        else if (edge === 2) b.set(x, y, R.ochre, lit ? 3 : 1);
        else if (edge === 3) b.set(x, y, R.basalt, 0);
        else if (kind === 'bar' || e < 8) b.set(x, y, R.basalt, 1); // the middle of a card is left open for its woven ground
      } else {
        const hot = kind === 'hot';
        const ramp = hot ? R.ember : R.basalt;
        const down = kind === 'pressed';
        if (e === 0) b.set(x, y, R.basalt, 0);
        else if (e === 1) b.set(x, y, hot ? R.ember : R.ochre, lit !== down ? (hot ? 6 : 4) : hot ? 2 : 1);
        else if (y >= S - 4 && !down) b.set(x, y, ramp, hot ? 2 : 1);
        else b.set(x, y, ramp, down ? 1 : hot ? 3 : 2);
      }
    }
  if (kind === 'card')
    for (const [cx, cy] of [[4, 4], [S - 5, 4], [4, S - 5], [S - 5, S - 5]] as const)
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
        const q = Math.abs(x) + Math.abs(y);
        if (q === 2 || (q === 3 && false)) b.set(cx + x, cy + y, R.basalt, 0);
        if (q < 2) b.set(cx + x, cy + y, R.coral, x + y < 0 ? 6 : x + y > 0 ? 3 : 5);
      }
  return b;
}

/** Woven ground of the cards: a faint lattice, almost not there. */
function groundBitmap(): Bitmap {
  const b = new Bitmap(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) b.set(x, y, R.basalt, 1);
  for (const [x, y] of [[0, 0], [8, 8]] as const) { b.set(x, y, R.basalt, 2); for (const [a, d] of [[2, 2], [14, 2], [2, 14], [14, 14]] as const) b.set((x + a) % 16, (y + d) % 16, R.violet, 1); }
  return b;
}
/** The end of a carved line, and the stone set in its middle. */
function gemBitmap(): Bitmap {
  const b = new Bitmap(31, 7);
  for (let x = 0; x < 31; x++) { const d = Math.abs(x - 15); if (d > 4) { b.set(x, 3, R.ochre, d > 12 ? 1 : d > 8 ? 2 : 3); b.set(x, 4, R.basalt, 0); } }
  for (const s of [-1, 1]) { b.set(15 + s * 6, 2, R.ochre, 4); b.set(15 + s * 6, 4, R.ochre, 2); b.set(15 + s * 10, 3, R.ember, 5); }
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const q = Math.abs(x) + Math.abs(y); if (q <= 3) b.set(15 + x, 3 + y, q === 3 ? R.basalt : R.coral, q === 3 ? 0 : x + y < 0 ? 6 : x + y > 0 ? 3 : 5); }
  return b;
}
/** A switch with a real knob: lit on the side where it is on. */
export function toggle(label: string, on: boolean, act: () => void): HTMLButtonElement {
  const W = 34, H = 16, b = new Bitmap(W, H), kx = on ? 9 : W - 10;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot(Math.max(0, 7.5 - x, x - (W - 8.5)), y - 7.5);
    if (d > 7.9) continue;
    if (d > 6.9) { b.set(x, y, R.basalt, 0); continue; }
    if (d > 5.9) { b.set(x, y, R.ochre, y < 7 ? 2 : 4); continue; }
    b.set(x, y, on ? R.mint : R.basalt, on ? (y < 5 ? 2 : (x + y) % 2 && y < 7 ? 2 : 3) : y < 4 ? 0 : 1);
  }
  const mark = on ? W - 12 : 11;
  for (let y = -2; y <= 2; y++) { if (on) b.set(mark, 7 + y, R.mint, 6); else for (const x of [-2, 2]) b.set(mark + (Math.abs(y) === 2 ? 0 : x), 7 + y, R.basalt, 3); }
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
    const d = Math.hypot(x, y), l = (-x * 0.55 - y * 0.85) / 6;
    if (d > 6.4) continue;
    b.set(kx + x, 7 + y, d > 5.4 ? R.basalt : on ? R.ember : R.stone, d > 5.4 ? 0 : Math.max(2, Math.min(7, Math.round(4.6 + l * 2.6 - (d < 2 ? 0.8 : 0)))));
  }
  const e = el('button', 'toggle', toCanvas(b));
  e.setAttribute('role', 'switch');
  e.setAttribute('aria-checked', String(on));
  e.setAttribute('aria-label', label);
  e.addEventListener('click', () => { haptic('tick'); act(); });
  return e;
}
/** A heading inside a card: a small icon and a warm line. */
export const heading = (name: IconName, t: string, width = 0): HTMLElement => el('div', 'heading', icon(name), text(t, 'warm', width));
/** A fact with its own icon. */
export const fact = (name: IconName, t: string): HTMLElement => el('div', 'fact', icon(name), text(t, 'soft'));

export function installFrames(root: HTMLElement): void {
  root.style.setProperty('--ground', `url(${toCanvas(groundBitmap()).toDataURL()})`);
  root.style.setProperty('--gem', `url(${toCanvas(gemBitmap()).toDataURL()})`);
  for (const k of ['card', 'button', 'pressed', 'hot', 'bar'] as const) root.style.setProperty(`--${k}`, `url(${toCanvas(frameBitmap(k)).toDataURL()})`);
}

export function button(opts: { icon?: IconName; ramp?: RampName; label?: string; aria?: string; hot?: boolean; tone?: Tone; onTap: () => void }): HTMLButtonElement {
  const b = el('button', `btn${opts.hot ? ' hot' : ''}${opts.label ? '' : ' square'}`);
  if (opts.icon) b.append(icon(opts.icon, opts.ramp));
  if (opts.label) b.append(text(opts.label, opts.tone ?? 'body'));
  b.setAttribute('aria-label', opts.aria ?? opts.label ?? '');
  b.addEventListener('click', () => { haptic(); opts.onTap(); });
  return b;
}
