import { describe, expect, it } from '@jest/globals';

import { addDaysIso, parseIsoDate } from '@/domain/dates';
import {
  getMonthPeriod,
  getPeriodDays,
  getWeekPeriod,
  getEffectiveStartDay,
  getWeekDays,
} from '@/domain/periods';

describe('getEffectiveStartDay', () => {
  it('clamps to the length of short months', () => {
    expect(getEffectiveStartDay(2026, 1, 31)).toBe(28); // February 2026
    expect(getEffectiveStartDay(2024, 1, 31)).toBe(29); // leap February
    expect(getEffectiveStartDay(2026, 3, 31)).toBe(30); // April
  });
});

describe('getMonthPeriod', () => {
  it('uses the calendar month when the start day is 1', () => {
    expect(getMonthPeriod(new Date(2026, 10, 10), 1)).toEqual({
      start: '2026-11-01',
      end: '2026-11-30',
    });
  });

  it('respects a custom month start day', () => {
    expect(getMonthPeriod(new Date(2026, 10, 10), 25)).toEqual({
      start: '2026-10-25',
      end: '2026-11-24',
    });
    expect(getMonthPeriod(new Date(2026, 10, 25), 25)).toEqual({
      start: '2026-11-25',
      end: '2026-12-24',
    });
  });

  it('clamps a late start day in February', () => {
    expect(getMonthPeriod(new Date(2026, 1, 15), 31)).toEqual({
      start: '2026-01-31',
      end: '2026-02-27',
    });
  });

  it('handles the year boundary', () => {
    expect(getMonthPeriod(new Date(2026, 0, 3), 25)).toEqual({
      start: '2025-12-25',
      end: '2026-01-24',
    });
  });

  it('moves to the adjacent custom month from the boundary days', () => {
    const november = { start: '2026-10-25', end: '2026-11-24' };

    expect(getMonthPeriod(parseIsoDate(addDaysIso(november.end, 1)), 25)).toEqual({
      start: '2026-11-25',
      end: '2026-12-24',
    });
    expect(getMonthPeriod(parseIsoDate(addDaysIso(november.start, -1)), 25)).toEqual({
      start: '2026-09-25',
      end: '2026-10-24',
    });
  });
});

describe('getWeekPeriod', () => {
  const wednesday = new Date(2026, 10, 18); // 2026-11-18

  it('starts on Sunday by default', () => {
    expect(getWeekPeriod(wednesday, 0)).toEqual({
      start: '2026-11-15',
      end: '2026-11-21',
    });
  });

  it('starts on Saturday when configured', () => {
    expect(getWeekPeriod(wednesday, 6)).toEqual({
      start: '2026-11-14',
      end: '2026-11-20',
    });
  });
});

describe('getPeriodDays', () => {
  it('returns every day of a custom month, including the cross-month boundary', () => {
    const days = getPeriodDays({ start: '2026-10-25', end: '2026-11-24' });

    expect(days).toHaveLength(31);
    expect(days[0]).toEqual({ date: '2026-10-25', day: 25, weekdayIndex: 0 });
    expect(days[6]).toEqual({ date: '2026-10-31', day: 31, weekdayIndex: 6 });
    expect(days[7]).toEqual({ date: '2026-11-01', day: 1, weekdayIndex: 0 });
    expect(days[30]).toEqual({ date: '2026-11-24', day: 24, weekdayIndex: 2 });
  });

  it('returns a single day for a one-day period', () => {
    expect(getPeriodDays({ start: '2026-11-18', end: '2026-11-18' })).toEqual([
      { date: '2026-11-18', day: 18, weekdayIndex: 3 },
    ]);
  });

  it('returns an empty list for a reversed period', () => {
    expect(getPeriodDays({ start: '2026-11-19', end: '2026-11-18' })).toEqual([]);
  });
});

describe('getWeekDays', () => {
  it('returns the seven days of a Saturday-started week in reading order', () => {
    const days = getWeekDays(getWeekPeriod(new Date(2026, 10, 26), 6));

    expect(days.map((day) => day.date)).toEqual([
      '2026-11-21',
      '2026-11-22',
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
    ]);
    expect(days[0].weekdayIndex).toBe(6); // Saturday
    expect(days[1].weekdayIndex).toBe(0); // Sunday
    expect(days[6].weekdayIndex).toBe(5); // Friday
  });

  it('crosses a month boundary without skipping a day', () => {
    const days = getWeekDays({ start: '2026-11-28', end: '2026-12-04' });

    expect(days).toHaveLength(7);
    expect(days[0]).toEqual({ date: '2026-11-28', weekdayIndex: 6 });
    expect(days[3]).toEqual({ date: '2026-12-01', weekdayIndex: 2 });
    expect(days[6]).toEqual({ date: '2026-12-04', weekdayIndex: 5 });
  });

  it('crosses a year boundary without skipping a day', () => {
    const period = getWeekPeriod(new Date(2026, 11, 31), 6); // 2026-12-31 is a Thursday

    expect(period).toEqual({ start: '2026-12-26', end: '2027-01-01' });
    expect(getWeekDays(period).map((day) => day.date)).toEqual([
      '2026-12-26',
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
    ]);
  });

  it('ignores the period end and always returns a full week from its start', () => {
    const days = getWeekDays({ start: '2026-11-15', end: '2026-11-15' });

    expect(days.map((day) => day.date)).toEqual([
      '2026-11-15',
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
      '2026-11-19',
      '2026-11-20',
      '2026-11-21',
    ]);
  });
});
