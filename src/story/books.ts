import * as HELL from './words';
import * as ICE from './words-ice';
import type { Line, Wish } from './words';
/** All that a life in one kind of place can be told with. */
export interface Book { AFTER: Line[]; BETWEEN: Line[]; BOOK: Record<string, string>; END: Record<string, Line[]>; FOE: Line[]; LINES: Record<string, Line[]>; OPEN: Line[]; OPENEND: Line[]; TITLES: Record<string, string[]>; WISHES: Wish[] }
/** What was written for the first valley, without what belongs to it alone, and with what was written for this place put first. */
function grow(base: Book, more: Partial<Book> & { BAN: RegExp }): Book {
  const ok = (t: string): boolean => !more.BAN.test(t), lines = (a: Line[], b: Line[] = []): Line[] => [...b, ...a.filter((l) => ok(l[0]))], keys = <T>(a: Record<string, T[]>, b: Record<string, T[]> = {}, f: (x: T) => boolean): Record<string, T[]> => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, [...(b[k] ?? []), ...(a[k] ?? []).filter(f)]]));
  return { AFTER: lines(base.AFTER, more.AFTER), BETWEEN: lines(base.BETWEEN, more.BETWEEN), FOE: lines(base.FOE, more.FOE), OPEN: lines(base.OPEN, more.OPEN), OPENEND: lines(base.OPENEND, more.OPENEND), LINES: keys(base.LINES, more.LINES, (l) => ok(l[0])), END: keys(base.END, more.END, (l) => ok(l[0])), TITLES: { ...keys(base.TITLES, {}, ok), ...more.TITLES }, WISHES: [...(more.WISHES ?? []), ...base.WISHES.filter((w) => [w.born, w.done, w.never, w.held].every(ok))], BOOK: { ...base.BOOK, ...more.BOOK } };
}
const BOOKS: Record<string, Book> = { hell: HELL, ice: grow(HELL, ICE) };
export const bookOf = (realm: string | undefined): Book => BOOKS[realm ?? 'hell'] ?? HELL;
