import { drawCell, type CellAnim, type CellGenome } from './cell';
import { paintHero, paintPore } from './pore';
import { paintVentField, type PaintedScene } from './vent-field';

export type PaintJob =
  | { ask: number; job: 'field' | 'pore'; seed: number }
  | { ask: number; job: 'hero'; seed: number; centres: [number, number][] }
  | { ask: number; job: 'cell'; genome: CellGenome; anim: CellAnim; frame: number; heading: number; radius: number };

self.onmessage = (e: MessageEvent<PaintJob>) => {
  const m = e.data;
  const post = (value: unknown, move: Transferable[]): void => (self as unknown as Worker).postMessage({ ask: m.ask, value }, move);
  if (m.job === 'cell') {
    const b = drawCell(m.genome, m.anim, m.frame, m.heading, m.radius);
    const px = b.pack();
    post({ w: b.w, h: b.h, px }, [px.buffer]);
    return;
  }
  let s: PaintedScene;
  if (m.job === 'hero') s = paintHero(m.seed, m.centres);
  else s = m.job === 'field' ? paintVentField(m.seed) : paintPore(m.seed);
  post(s, s.layers.map((l) => l.pixels.buffer as ArrayBuffer));
};
