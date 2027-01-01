import type { PaintJob } from '../art/paint.worker';

type Ask = PaintJob extends infer J ? (J extends { ask: number } ? Omit<J, 'ask'> : never) : never;

/** Two background painters, so drawing new art never freezes the screen. Cells and scenery do not queue behind each other. */
export class Painter {
  private n = 0;
  private readonly waiting = new Map<number, (v: unknown) => void>();
  private readonly scenery = this.start();
  private readonly cells = this.start();
  pendingCells = 0;
  private start(): Worker {
    const w = new Worker(new URL('../art/paint.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ ask: number; value: unknown }>) => {
      this.waiting.get(e.data.ask)?.(e.data.value);
      this.waiting.delete(e.data.ask);
    };
    return w;
  }
  ask<T>(job: Ask): Promise<T> {
    const ask = ++this.n;
    const cell = job.job === 'cell' || job.job === 'creature' || job.job === 'thing';
    if (cell) this.pendingCells++;
    return new Promise<T>((ok) => {
      this.waiting.set(ask, (v) => { if (cell) this.pendingCells--; ok(v as T); });
      (cell ? this.cells : this.scenery).postMessage({ ...job, ask });
    });
  }
}
