/** Newest first. Shown inside the app when an update is found. */
export interface Release { version: string; date: string; notes: string[] }
export const RELEASES: Release[] = [
  {
    version: '0.1.0', date: '2026-12-31',
    notes: ['כוכב לכת חי: ים, יבשות, אקלים, הרי געש ועננים', 'צלילה מהחלל עד תא אחד', 'גן הארובות: הסביבה הראשונה', 'שמירה אוטומטית, כמה עולמות, גיבוי לקובץ ועדכונים מתוך האפליקציה'],
  },
];
export const VERSION = RELEASES[0]!.version;
