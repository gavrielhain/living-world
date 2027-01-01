/** Small helpers for correct Hebrew numbers and time. The full grammar engine arrives with the storyteller in stage 1. */
export const groupDigits = (n: number): string => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** "לפני 3.8 מיליארד שנה" */
export function yearsAgo(years: number): string {
  if (years < 0) return yearsAgo(-years).replace('לפני', 'בעוד');
  if (years === 0) return 'היום';
  if (years >= 1e9) return `לפני ${trim(years / 1e9)} מיליארד שנה`;
  if (years >= 1e6) return `לפני ${trim(years / 1e6)} מיליון שנה`;
  if (years >= 11000) return `לפני ${trim(years / 1000)} אלף שנה`;
  if (years === 1) return 'לפני שנה';
  if (years === 2) return 'לפני שנתיים';
  return `לפני ${groupDigits(years)} ${years <= 10 ? 'שנים' : 'שנה'}`;
}
const trim = (n: number): string => (n >= 100 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, ''));

export function partOfDay(hour: number): string {
  if (hour < 4.5) return 'לילה';
  if (hour < 6.5) return 'זריחה';
  if (hour < 11) return 'בוקר';
  if (hour < 14) return 'צהריים';
  if (hour < 17.5) return 'אחר הצהריים';
  if (hour < 19.5) return 'שקיעה';
  return 'לילה';
}

/** "לפני 3 דקות" for save times. */
export function sinceText(ms: number): string {
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'ממש עכשיו';
  if (m === 1) return 'לפני דקה';
  if (m === 2) return 'לפני שתי דקות';
  if (m < 60) return `לפני ${m} דקות`;
  const h = Math.floor(m / 60);
  if (h === 1) return 'לפני שעה';
  if (h === 2) return 'לפני שעתיים';
  if (h < 24) return `לפני ${h} שעות`;
  const d = Math.floor(h / 24);
  if (d === 1) return 'אתמול';
  if (d === 2) return 'שלשום';
  return `לפני ${d} ${d <= 10 ? 'ימים' : 'יום'}`;
}
