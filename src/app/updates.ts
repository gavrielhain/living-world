import type { Release } from '../changelog';

declare const __BUILD__: string;
export const BUILD: string = __BUILD__;
export interface RemoteVersion { version: string; build: string; releases: Release[] }

let registration: ServiceWorkerRegistration | undefined;

export async function startWorker(): Promise<void> {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  try {
    registration = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' });
  } catch (e) { console.warn('no service worker', e); }
}

/** Asks the site itself, never a cache. Null when offline or already current. */
export async function findUpdate(): Promise<RemoteVersion | null> {
  const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
  if (!r.ok) throw new Error('version check failed');
  const v = (await r.json()) as RemoteVersion;
  return v.build && v.build !== BUILD ? v : null;
}

const until = <T>(p: Promise<T>, ms: number): Promise<T> => Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

/** Bring in the new version, then reload into it. The caller has already saved and backed up. */
export async function applyUpdate(): Promise<void> {
  if (!registration) { location.reload(); return; }
  const reg = registration;
  const switched = new Promise<void>((ok) => navigator.serviceWorker.addEventListener('controllerchange', () => ok(), { once: true }));
  await until(reg.update(), 30000);
  const fresh = reg.installing ?? reg.waiting; // the newest one, if an older one is still waiting
  if (!fresh) throw new Error('nothing to install');
  await until(new Promise<void>((ok, no) => {
    const look = (): void => { if (fresh.state === 'installed' || fresh.state === 'activated') ok(); else if (fresh.state === 'redundant') no(new Error('install failed')); };
    fresh.addEventListener('statechange', look);
    look();
  }), 90000);
  fresh.postMessage('skip');
  await until(switched, 15000);
  location.reload();
}

/** Clears downloaded files only. Worlds live in IndexedDB and are not touched. */
export async function repair(): Promise<void> {
  const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
  const here = new URL('./', location.href).href;
  await Promise.all(regs.filter((r) => r.scope.startsWith(here)).map((r) => r.unregister()));
  if ('caches' in window) for (const k of await caches.keys()) if (k.startsWith('lw-')) await caches.delete(k);
  location.replace(`./?fresh=${Date.now()}`);
}
