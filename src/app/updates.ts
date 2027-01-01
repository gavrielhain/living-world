import type { Release } from '../changelog';
import { ask, inApp, say } from './native';

declare const __BUILD__: string;
export const BUILD: string = __BUILD__;
export interface WorldUpdate { version: string; build: string; size: number; releases: Release[]; bad: boolean }
export interface AppUpdate { version: string; size: number }
export interface Updates { world?: WorldUpdate; app?: AppUpdate }

/** The shell asks the project's release page. Throws when offline. */
export const findUpdates = (): Promise<Updates> => (inApp ? ask<Updates>('check') : Promise.resolve({}));
/** Downloads, checks and switches. The page is then reloaded by the shell, and brought back if the new version fails. */
export const updateWorld = (): Promise<void> => ask('updateWorld');
/** Downloads the new APK and opens Android's installer. permission=false: the phone must first allow it. */
export const updateApp = (): Promise<{ ok?: boolean; permission?: boolean }> => ask('updateApp');
export const allowInstall = (): Promise<{ allowed: boolean }> => ask('allowInstall');
/** Fresh files only. Worlds live in IndexedDB and are not touched. */
export async function repair(): Promise<void> { if (inApp) await ask('repair'); else location.reload(); }
/** Tells the shell that this version works, so it is kept. */
export const started = (): void => say('started');
export const failed = (why: string): void => say('failed', { why });
