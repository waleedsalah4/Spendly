import { describe, expect, it } from '@jest/globals';

import { getMonthPeriod, getWeekPeriod, getEffectiveStartDay } from '@/domain/periods';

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
