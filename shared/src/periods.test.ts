import { describe, expect, it } from 'vitest';
import {
  addDays,
  berlinDate,
  daysBetween,
  daysRemainingInclusive,
  formatDate,
  isValidDate,
  monthName,
  periodInfo,
  periodKeyOf,
  periodKeysBetween,
  periodLabel,
  periodOf,
  shiftPeriodKey,
  shortMonthName,
} from './periods';

describe('berlinDate', () => {
  it('maps instants to the Berlin calendar date (winter time, UTC+1)', () => {
    expect(berlinDate(new Date('2026-11-30T22:59:59Z'))).toBe('2026-11-30');
    expect(berlinDate(new Date('2026-11-30T23:00:00Z'))).toBe('2026-12-01');
  });

  it('handles the new year in Berlin before UTC', () => {
    expect(berlinDate(new Date('2026-12-31T22:59:59Z'))).toBe('2026-12-31');
    expect(berlinDate(new Date('2026-12-31T23:00:00Z'))).toBe('2027-01-01');
  });

  it('uses summer time (UTC+2) at month boundaries', () => {
    // 1 July 2026 00:00 in Berlin is 30 June 22:00 UTC
    expect(berlinDate(new Date('2026-06-30T21:59:59Z'))).toBe('2026-06-30');
    expect(berlinDate(new Date('2026-06-30T22:00:00Z'))).toBe('2026-07-01');
  });

  it('handles the DST switch days', () => {
    // Clocks go forward on 29 March 2026 at 02:00 -> 03:00
    expect(berlinDate(new Date('2026-03-28T23:30:00Z'))).toBe('2026-03-29');
    expect(berlinDate(new Date('2026-03-29T21:59:59Z'))).toBe('2026-03-29');
    expect(berlinDate(new Date('2026-03-29T22:00:00Z'))).toBe('2026-03-30');
    // Clocks go back on 25 October 2026 at 03:00 -> 02:00
    expect(berlinDate(new Date('2026-10-24T22:00:00Z'))).toBe('2026-10-25');
    expect(berlinDate(new Date('2026-10-25T22:59:59Z'))).toBe('2026-10-25');
    expect(berlinDate(new Date('2026-10-25T23:00:00Z'))).toBe('2026-10-26');
    // 1 November starts at 23:00 UTC on 31 October (already winter time)
    expect(berlinDate(new Date('2026-10-31T22:59:59Z'))).toBe('2026-10-31');
    expect(berlinDate(new Date('2026-10-31T23:00:00Z'))).toBe('2026-11-01');
  });
});

describe('date arithmetic', () => {
  it('validates calendar dates', () => {
    expect(isValidDate('2026-02-28')).toBe(true);
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('2028-02-29')).toBe(true);
    expect(isValidDate('2026-13-01')).toBe(false);
    expect(isValidDate('2026-1-01')).toBe(false);
    expect(isValidDate('')).toBe(false);
  });

  it('adds days across month, year and DST boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts days between dates independent of DST', () => {
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
    expect(daysBetween('2026-10-01', '2026-11-01')).toBe(31);
    expect(daysBetween('2026-01-01', '2027-01-01')).toBe(365);
    expect(daysBetween('2028-01-01', '2029-01-01')).toBe(366);
  });
});

describe('periods', () => {
  it('derives period keys', () => {
    expect(periodKeyOf('monthly', '2026-12-05')).toBe('2026-12');
    expect(periodKeyOf('yearly', '2026-12-05')).toBe('2026');
    expect(() => periodKeyOf('monthly', '2026-02-30')).toThrow(RangeError);
  });

  it('computes month ranges incl. leap years', () => {
    expect(periodInfo('monthly', '2026-02')).toEqual({
      type: 'monthly',
      key: '2026-02',
      start: '2026-02-01',
      end: '2026-02-28',
      days: 28,
    });
    expect(periodInfo('monthly', '2028-02').days).toBe(29);
    expect(periodInfo('monthly', '2026-03').days).toBe(31); // DST month still 31 days
    expect(periodInfo('monthly', '2026-10').days).toBe(31);
    expect(periodInfo('monthly', '2026-11').end).toBe('2026-11-30');
  });

  it('computes year ranges', () => {
    expect(periodInfo('yearly', '2026')).toMatchObject({
      start: '2026-01-01',
      end: '2026-12-31',
      days: 365,
    });
    expect(periodInfo('yearly', '2028').days).toBe(366);
    expect(periodInfo('yearly', '2100').days).toBe(365);
    expect(periodInfo('yearly', '2000').days).toBe(366);
  });

  it('rejects invalid keys', () => {
    expect(() => periodInfo('monthly', '2026-13')).toThrow(RangeError);
    expect(() => periodInfo('monthly', '2026')).toThrow(RangeError);
    expect(() => periodInfo('yearly', '2026-01')).toThrow(RangeError);
  });

  it('finds the period of a date', () => {
    expect(periodOf('monthly', '2026-12-31').key).toBe('2026-12');
    expect(periodOf('monthly', '2027-01-01').key).toBe('2027-01');
    expect(periodOf('yearly', '2027-01-01').key).toBe('2027');
  });

  it('shifts period keys across year boundaries', () => {
    expect(shiftPeriodKey('monthly', '2026-12', 1)).toBe('2027-01');
    expect(shiftPeriodKey('monthly', '2027-01', -1)).toBe('2026-12');
    expect(shiftPeriodKey('monthly', '2026-06', -18)).toBe('2024-12');
    expect(shiftPeriodKey('yearly', '2026', -1)).toBe('2025');
  });

  it('lists keys between two periods', () => {
    expect(periodKeysBetween('monthly', '2026-11', '2027-02')).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
      '2027-02',
    ]);
    expect(periodKeysBetween('monthly', '2027-02', '2026-11')).toEqual([]);
    expect(periodKeysBetween('yearly', '2025', '2026')).toEqual(['2025', '2026']);
  });

  it('counts remaining days including today', () => {
    expect(daysRemainingInclusive('monthly', '2026-12-01')).toBe(31);
    expect(daysRemainingInclusive('monthly', '2026-12-31')).toBe(1);
    expect(daysRemainingInclusive('monthly', '2026-03-29')).toBe(3);
    expect(daysRemainingInclusive('yearly', '2026-01-01')).toBe(365);
    expect(daysRemainingInclusive('yearly', '2026-12-31')).toBe(1);
  });
});

describe('labels', () => {
  it('formats German month names and dates', () => {
    expect(monthName('2026-11')).toBe('November');
    expect(monthName('2026-03')).toBe('März');
    expect(shortMonthName('2026-12')).toBe('Dez');
    expect(periodLabel('monthly', '2026-12')).toBe('Dezember 2026');
    expect(periodLabel('yearly', '2026')).toBe('2026');
    expect(formatDate('2026-12-03')).toBe('03.12.2026');
  });
});
