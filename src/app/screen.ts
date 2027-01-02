import { icon, button, el, text } from '../ui/kit';
import type { IconName } from '../ui/icons';
/** The layer of cards and buttons above the picture: its size, one card at a time, short notices. */
export const ui = document.getElementById('ui')!;
export const screen = { /** screen pixels in one pixel of the cards */ S: 4, w: 270, h: 600, wide: false, /** width of text inside a card */ text: 236 };
/** Fits the cards to the phone, held either way. */
export function fit(): void {
  const dpr = devicePixelRatio || 1, W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr), S = Math.max(1, Math.round(Math.min(W, H) / 270)); Object.assign(screen, { S, w: Math.floor(W / S), h: Math.floor(H / S), wide: W > H }); screen.text = Math.min(270, screen.w) - 34;
  ui.style.width = `${screen.w}px`; ui.style.height = `${screen.h}px`; ui.style.transform = `scale(${S / dpr})`; ui.style.setProperty('--u', String(dpr / S)); ui.classList.toggle('wide', screen.wide);
}
let sheet: HTMLElement | undefined, name = '', onClose: (() => void) | undefined;
export const openName = (): string => name;
/** The card that is open, and how much of the picture it hides. */
export const openCard = (): HTMLElement | undefined => sheet;
export function closeSheet(fromBack = false): void { if (!sheet) return; sheet.remove(); sheet = undefined; name = ''; ui.classList.remove('open'); const f = onClose; onClose = undefined; f?.(); if (!fromBack && history.state?.sheet) history.back(); }
addEventListener('popstate', () => closeSheet(true));
const SEALS: Record<string, IconName> = { time: 'clock', roster: 'paw', worlds: 'worlds', settings: 'gear', notes: 'star', update: 'refresh', allow: 'phone', powers: 'bolt', create: 'egg', story: 'book', books: 'book', kind: 'eye', evening: 'night', archive: 'skip' };
/** Opens a card, in place of any other. `face` is a picture of its own for the seal. */
export function openSheet(id: string, title: string, kids: Node[], o: { face?: HTMLElement; closed?: () => void; low?: boolean } = {}): HTMLElement {
  const seal = o.face ?? (SEALS[id] ? el('div', 'seal', icon(SEALS[id]!)) : undefined), body = el('div', 'body', ...kids), next = el('div', `sheet${o.low ? ' low' : ''}`, el('div', 'head', seal, text(title, 'title', screen.text - (o.face ? 110 : seal ? 74 : 40)), button({ icon: 'close', aria: 'סגור', onTap: () => closeSheet() })), body), again = name === id, at = again ? sheet?.querySelector('.body')?.scrollTop ?? 0 : 0;
  const was = onClose; onClose = undefined; if (!again) { was?.(); hush(); } if (sheet) { next.style.animation = 'none'; sheet.replaceWith(next); } else { ui.append(next); history.pushState({ sheet: true }, ''); } onClose = o.closed; sheet = next; name = id; ui.classList.add('open'); if (at) body.scrollTop = at; return body;
}
let box: HTMLElement | undefined, timer = 0;
export const noticed = (): boolean => !!box?.isConnected;
export const hush = (): void => { box?.remove(); };
export function toast(t: string, action?: { label: string; onTap: () => void }, ms = 5200): void {
  box?.remove(); clearTimeout(timer); const b = el('div', 'toast', text(t, 'body', Math.min(screen.text - 14, 250), true)); if (action) b.append(button({ label: action.label, hot: true, onTap: () => { b.remove(); action.onTap(); } }));
  b.setAttribute('role', 'status'); b.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('button')) b.remove(); }); ui.append(b); box = b; timer = window.setTimeout(() => b.remove(), action ? ms + 2500 : ms);
}
export const confirmSheet = (title: string, body: string, yes: string, act: () => void): void => { openSheet('confirm', title, [text(body, 'body', screen.text), el('div', 'row', button({ label: yes, hot: true, onTap: () => { closeSheet(); act(); } }), button({ label: 'לא, חזרה', onTap: () => closeSheet() }))]); };
