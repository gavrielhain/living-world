import type { Agent } from '../life/stage';
import { el, text } from '../ui/kit';

/** Words over heads. One conversation at a time: line after line, each above the one who says it. */
export class Bubbles {
  private queue: { a: Agent; text: string; box: HTMLElement; left: number; w: number }[] = [];
  private tail = '';
  private rest = 0;
  constructor(private readonly ui: HTMLElement, private readonly W: number, private readonly head: (a: Agent) => [number, number] | null, private readonly tap: (a: Agent) => void) {}
  get busy(): boolean { return this.queue.length > 0 || this.rest > 0; }
  /** Starts a conversation; returns how long it will take in seconds. */
  play(lines: { a: Agent; text: string }[], end = ''): number {
    this.clear(); this.tail = end;
    const width = Math.min(150, this.W - 60);
    this.queue = lines.map((l) => { const box = el('div', 'bubble', l.a.name ? text(l.a.name, 'warm') : null, text(l.text, 'body', width)); box.addEventListener('click', () => this.tap(l.a)); return { ...l, box, left: 1.5 + l.text.length * 0.062, w: 0 }; });
    return this.queue.reduce((s, q) => s + q.left, 0.6);
  }
  get last(): string { return this.tail; }
  clear(): void { for (const q of this.queue) q.box.remove(); this.queue = []; }
  update(dt: number, shown: boolean): void {
    if (this.rest > 0) this.rest -= dt;
    const q = this.queue[0]; if (!q) return;
    const at = shown ? this.head(q.a) : null;
    if (!at) { this.clear(); return; }
    if (!q.box.isConnected) { this.ui.append(q.box); q.w = q.box.offsetWidth; }
    const x = Math.round(Math.max(3, Math.min(this.W - q.w - 3, at[0] - q.w / 2))), y = Math.round(Math.max(44, at[1] - q.box.offsetHeight - 6));
    q.box.style.transform = `translate(${x}px,${y}px)`; q.box.style.setProperty('--tip', `${Math.round(Math.max(8, Math.min(q.w - 12, at[0] - x)))}px`);
    q.left -= dt;
    if (q.left <= 0) { q.box.remove(); this.queue.shift(); if (!this.queue.length) this.rest = 5; }
  }
}
