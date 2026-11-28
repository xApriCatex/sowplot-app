// Calendar dates as plain YYYY-MM-DD text in the gardener's own time zone, and frost dates as MM-DD (the same day
// every year). Sums are done on whole days at local noon, so a clock change never moves a date.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MON = MONTHS.map(m => m.slice(0, 3));

const pad = (n: number) => String(n).padStart(2, '0');

/** Today's date, local, as YYYY-MM-DD. */
export function today(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Days in a month (month 1-12). February counts 29 so a 29 Feb frost date can be typed; it is used as 28 in short years. */
export function daysIn(month: number, year = 2024): number {
  return new Date(year, month, 0).getDate();
}

/** A valid MM-DD (01-01 to 12-31, 02-29 allowed). */
export function okMonthDay(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{2}-\d{2}$/.test(v)) return false;
  const m = Number(v.slice(0, 2));
  const d = Number(v.slice(3));
  return m >= 1 && m <= 12 && d >= 1 && d <= daysIn(m);
}

export const monthDay = (month: number, day: number) => `${pad(month)}-${pad(day)}`;
export const partsOf = (md: string) => ({ month: Number(md.slice(0, 2)), day: Number(md.slice(3)) });

/** The MM-DD in a given year as YYYY-MM-DD (29 Feb becomes 28 Feb in a short year). */
export function inYear(md: string, year: number): string {
  const { month, day } = partsOf(md);
  return `${year}-${pad(month)}-${pad(Math.min(day, daysIn(month, year)))}`;
}

const noon = (iso: string) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)), 12);

/** A YYYY-MM-DD moved by whole days. */
export function addDays(iso: string, days: number): string {
  const d = noon(iso);
  d.setDate(d.getDate() + days);
  return today(d);
}

/** Whole days from a to b (b later is positive). */
export function daysBetween(a: string, b: string): number {
  return Math.round((noon(b).getTime() - noon(a).getTime()) / 86400000);
}

/** The Monday that starts the week a date is in (weeks run Monday to Sunday). */
export function weekStart(iso: string): string {
  const day = noon(iso).getDay(); // 0 Sunday
  return addDays(iso, -((day + 6) % 7));
}

/** Dates in the phone's own language and order ("15 Apr" in the UK, "Apr 15" in the US), Gregorian, falling back to
 * English month names where the phone gives no date formats. */
function fmt(d: Date, o: Intl.DateTimeFormatOptions, fallback: string): string {
  try { return new Intl.DateTimeFormat(undefined, { ...o, calendar: 'gregory', numberingSystem: 'latn' }).format(d); } catch { return fallback; }
}

/** "15 Apr" / "Apr 15" or, with the year, "15 Apr 2027" / "Apr 15, 2027". */
export function short(iso: string, withYear = false): string {
  const m = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const s = `${MON[m - 1]} ${day}`;
  return fmt(noon(iso), withYear ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' },
    withYear ? `${s}, ${iso.slice(0, 4)}` : s);
}

/** "15 April" / "April 15" for an MM-DD. */
export function longMonthDay(md: string): string {
  const { month, day } = partsOf(md);
  return fmt(new Date(2024, month - 1, day, 12), { month: 'long', day: 'numeric' }, `${MONTHS[month - 1]} ${day}`);
}

/** The two frost dates of the season whose spring is in `season`. In the southern hemisphere the last frost is in
 * spring (say October) and the first autumn frost falls in the next calendar year. */
export function frostsOf(season: number, last: string | null, first: string | null): { last: string | null; first: string | null } {
  return {
    last: last ? inYear(last, season) : null,
    first: first ? inYear(first, last && first < last ? season + 1 : season) : null,
  };
}

/**
 * The season being planned: the year whose spring is coming, or under way. It moves on the day after the first
 * autumn frost; with no first frost date set, 200 days after the last frost (1 November for a mid-April last frost);
 * with neither, on 1 November.
 */
export function seasonOf(todayIso: string, last: string | null, first: string | null): number {
  const y = Number(todayIso.slice(0, 4));
  for (const s of [y - 1, y]) if (todayIso <= seasonEnd(s, last, first)) return s;
  return y + 1;
}

/** The last day of a season: its first autumn frost, or 200 days after the last frost, or 31 October. */
export function seasonEnd(season: number, last: string | null, first: string | null): string {
  const f = frostsOf(season, last, first);
  return f.first ?? (f.last ? addDays(f.last, 200) : `${season}-10-31`);
}
