/**
 * The line to the Android shell (android/app/src/main/java/app/livingworld/MainActivity.kt).
 * In a plain browser, used only for quick checks, there is no shell and every call answers "no".
 */
interface Line { postMessage(m: string): void; onmessage: ((e: { data: string }) => void) | null }
const line = (window as unknown as { lwNative?: Line }).lwNative;
export const inApp = !!line;

export interface Insets { top: number; bottom: number; keys: number }
interface Events { back: object; pause: object; resume: object; progress: { p: number }; insets: { insets: Insets } }
const hears = new Map<string, (m: never) => void>();
const waits = new Map<number, { ok: (v: never) => void; no: (e: Error) => void }>();
let n = 0;

if (line) line.onmessage = (e) => {
  const m = JSON.parse(e.data) as { id?: number; event?: string; error?: string };
  if (m.event) { hears.get(m.event)?.(m as never); return; }
  const w = waits.get(m.id!);
  waits.delete(m.id!);
  if (m.error) w?.no(new Error(m.error)); else w?.ok(m as never);
};
export const on = <K extends keyof Events>(name: K, f: (m: Events[K]) => void): void => { hears.set(name, f); };
export const say = (cmd: string, more: object = {}): void => line?.postMessage(JSON.stringify({ cmd, ...more }));
export const ask = <T>(cmd: string, more: object = {}): Promise<T> => new Promise<T>((ok, no) => {
  if (!line) { no(new Error('not in the app')); return; }
  const id = ++n;
  waits.set(id, { ok: ok as never, no });
  say(cmd, { id, ...more });
});
/** A light touch in the hand. */
export const haptic = (kind: 'tap' | 'tick' | 'good' | 'bad' = 'tap'): void => { if (line) say('haptic', { kind }); else if (kind === 'tap') navigator.vibrate?.(8); };
export interface Hello { api: number; app: string; insets: Insets; trial: boolean; reverted: string | null }
export const hello = (): Promise<Hello> => ask<Hello>('hello');
