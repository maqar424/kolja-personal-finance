// Central period logic. All calendar logic happens in Europe/Berlin.
//
// Dates are plain calendar dates ('YYYY-MM-DD') without a time component, so
// daylight saving time only matters when converting an instant (Date) into the
// Berlin calendar date. All day arithmetic below uses UTC midnight internally,
// where every day has exactly 24 hours.

export const TIME_ZONE = 'Europe/Berlin';

export type PeriodType = 'monthly' | 'yearly';

/** 'YYYY-MM' for monthly periods, 'YYYY' for yearly periods. */
export type PeriodKey = string;

export interface PeriodInfo {
  type: PeriodType;
  key: PeriodKey;
  /** First day, inclusive, 'YYYY-MM-DD'. */
  start: string;
  /** Last day, inclusive, 'YYYY-MM-DD'. */
  end: string;
  /** Number of days in the period. */
  days: number;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;
const YEAR_RE = /^(\d{4})$/;
const DAY_MS = 86_400_000;

const berlinDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Calendar date in Berlin for the given instant, e.g. 2026-12-01T23:30Z -> '2026-12-02'. */
export function berlinDate(instant: Date = new Date()): string {
  const parts = berlinDateFormat.formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function pad(n: number, len = 2): string {
  return String(n).padStart(len, '0');
}

function toUtcMs(date: string): number {
  const m = DATE_RE.exec(date);
  if (!m) throw new RangeError(`Invalid date: ${date}`);
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function fromUtcMs(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** True for a real calendar date in the format 'YYYY-MM-DD'. */
export function isValidDate(date: string): boolean {
  const m = DATE_RE.exec(date);
  if (!m) return false;
  return fromUtcMs(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) === date;
}

/** Adds (or subtracts) whole days to a calendar date. */
export function addDays(date: string, days: number): string {
  return fromUtcMs(toUtcMs(date) + days * DAY_MS);
}

/** Number of days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / DAY_MS);
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Period key for a date: ('monthly', '2026-12-05') -> '2026-12', ('yearly', ...) -> '2026'. */
export function periodKeyOf(type: PeriodType, date: string): PeriodKey {
  if (!isValidDate(date)) throw new RangeError(`Invalid date: ${date}`);
  return type === 'monthly' ? date.slice(0, 7) : date.slice(0, 4);
}

export function isValidPeriodKey(type: PeriodType, key: string): boolean {
  if (type === 'yearly') return YEAR_RE.test(key);
  const m = MONTH_RE.exec(key);
  return !!m && Number(m[2]) >= 1 && Number(m[2]) <= 12;
}

/** Full period info for a period key. */
export function periodInfo(type: PeriodType, key: PeriodKey): PeriodInfo {
  if (!isValidPeriodKey(type, key)) throw new RangeError(`Invalid ${type} period key: ${key}`);
  if (type === 'yearly') {
    const year = Number(key);
    const start = `${key}-01-01`;
    const end = `${key}-12-31`;
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return { type, key, start, end, days: leap ? 366 : 365 };
  }
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7));
  const days = daysInMonth(year, month);
  return { type, key, start: `${key}-01`, end: `${key}-${pad(days)}`, days };
}

/** Period containing the given date. */
export function periodOf(type: PeriodType, date: string): PeriodInfo {
  return periodInfo(type, periodKeyOf(type, date));
}

/** Shifts a period key by n periods (negative = into the past). */
export function shiftPeriodKey(type: PeriodType, key: PeriodKey, n: number): PeriodKey {
  if (!isValidPeriodKey(type, key)) throw new RangeError(`Invalid ${type} period key: ${key}`);
  if (type === 'yearly') return pad(Number(key) + n, 4);
  const index = Number(key.slice(0, 4)) * 12 + (Number(key.slice(5, 7)) - 1) + n;
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1)}`;
}

/** Compares two keys of the same period type. Negative if a < b. */
export function comparePeriodKeys(a: PeriodKey, b: PeriodKey): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** All period keys from `from` to `to`, both inclusive. Empty if from > to. */
export function periodKeysBetween(type: PeriodType, from: PeriodKey, to: PeriodKey): PeriodKey[] {
  const keys: PeriodKey[] = [];
  for (let k = from; comparePeriodKeys(k, to) <= 0; k = shiftPeriodKey(type, k, 1)) {
    keys.push(k);
  }
  return keys;
}

/** Days left in the period including `date` itself (1 on the last day). */
export function daysRemainingInclusive(type: PeriodType, date: string): number {
  const p = periodOf(type, date);
  return daysBetween(date, p.end) + 1;
}

const monthNameFormat = new Intl.DateTimeFormat('de-DE', { month: 'long', timeZone: 'UTC' });
const monthYearFormat = new Intl.DateTimeFormat('de-DE', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const shortMonthFormat = new Intl.DateTimeFormat('de-DE', { month: 'short', timeZone: 'UTC' });
const dateFormat = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});

function monthStartUtc(key: PeriodKey): Date {
  return new Date(toUtcMs(`${key}-01`));
}

/** '2026-11' -> 'November' */
export function monthName(monthKey: PeriodKey): string {
  return monthNameFormat.format(monthStartUtc(monthKey));
}

/** '2026-11' -> 'Nov' (without trailing dot) */
export function shortMonthName(monthKey: PeriodKey): string {
  return shortMonthFormat.format(monthStartUtc(monthKey)).replace('.', '');
}

/** Human label of a period: '2026-11' -> 'November 2026', '2026' -> '2026'. */
export function periodLabel(type: PeriodType, key: PeriodKey): string {
  return type === 'yearly' ? key : monthYearFormat.format(monthStartUtc(key));
}

/** '2026-12-03' -> '03.12.2026' */
export function formatDate(date: string): string {
  return dateFormat.format(new Date(toUtcMs(date)));
}
