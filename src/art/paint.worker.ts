import { drawCell, type CellAnim, type CellGenome } from './cell';
import { paintNear, paintScene } from './envs';
import { paintHabitat } from './habitats';
import { drawThing, type ThingJob } from './life/village';
import { paintCreature, type CreatureJob } from '../life/cast';
import type { Env, PaintedScene } from './vent-field';

export type PaintJob =
  | { ask: number; job: 'field' | 'pore'; env: Env; alive: number; seed: number }
  | { ask: number; job: 'hero'; env: Env; alive: number; seed: number; centres: [number, number][] }
  | { ask: number; job: 'creature'; c: CreatureJob }
  | { ask: number; job: 'thing'; t: ThingJob }
  | { ask: number; job: 'cell'; genome: CellGenome; anim: CellAnim; frame: number; heading: number; radius: number };

self.onmessage = (e: MessageEvent<PaintJob>) => {
  const m = e.data;
  const post = (value: unknown, move: Transferable[]): void => (self as unknown as Worker).postMessage({ ask: m.ask, value }, move);
  if (m.job === 'cell' || m.job === 'creature' || m.job === 'thing') {
    const b = m.job === 'creature' ? paintCreature(m.c) : m.job === 'thing' ? drawThing(m.t) : drawCell(m.genome, m.anim, m.frame, m.heading, m.radius);
    const px = b.pack();
    post({ w: b.w, h: b.h, px }, [px.buffer]);
    return;
  }
  let s: PaintedScene;
  if (m.job === 'hero') s = paintNear(m.env, m.seed, m.centres, m.alive);
  else if (m.job === 'field') s = paintHabitat(m.env, m.seed, m.alive);
  else s = paintScene(m.job, m.env, m.seed, m.alive);
  post(s, s.layers.map((l) => l.pixels.buffer as ArrayBuffer));
};
