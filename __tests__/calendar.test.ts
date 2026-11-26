import { describe, expect, it } from '@jest/globals';

import {
  buildMonthGrid,
  currentCalendarMonth,
  getCalendarMonthPeriod,
  orderWeekdayLabels,
  shiftCalendarMonth,
} from '@/domain/calendar';

const NOVEMBER_2026 = { year: 2026, monthIndex: 10 };
const LABELS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

describe('getCalendarMonthPeriod', () => {
  it('returns the whole Gregorian month', () => {
    expect(getCalendarMonthPeriod(NOVEMBER_2026)).toEqual({
      start: '2026-11-01',
      end: '2026-11-30',
    });
  });

  it('handles February in leap and non-leap years', () => {
    expect(getCalendarMonthPeriod({ year: 2027, monthIndex: 1 })).toEqual({
      start: '2027-02-01',
      end: '2027-02-28',
    });
    expect(getCalendarMonthPeriod({ year: 2028, monthIndex: 1 })).toEqual({
      start: '2028-02-01',
      end: '2028-02-29',
    });
  });
});

describe('shiftCalendarMonth', () => {
  it('rolls over the year in both directions', () => {
    expect(shiftCalendarMonth({ year: 2026, monthIndex: 11 }, 1)).toEqual({
      year: 2027,
      monthIndex: 0,
    });
    expect(shiftCalendarMonth({ year: 2026, monthIndex: 0 }, -1)).toEqual({
      year: 2025,
      monthIndex: 11,
    });
  });

  it('moves by more than one month', () => {
    expect(shiftCalendarMonth({ year: 2026, monthIndex: 10 }, -13)).toEqual({
      year: 2025,
      monthIndex: 9,
    });
  });
});

describe('currentCalendarMonth', () => {
  it('uses the local year and month of the given date', () => {
    expect(currentCalendarMonth(new Date(2026, 10, 15))).toEqual({
      year: 2026,
      monthIndex: 10,
    });
  });
});

describe('buildMonthGrid', () => {
  it('starts the week on Saturday and pads both ends to full rows', () => {
    const cells = buildMonthGrid(NOVEMBER_2026, 6);

    expect(cells).toHaveLength(35);
    expect(cells[0]).toEqual({ date: null, day: null });
    expect(cells[1]).toEqual({ date: '2026-11-01', day: 1 });
    expect(cells[30]).toEqual({ date: '2026-11-30', day: 30 });
    expect(cells.slice(31)).toEqual([
      { date: null, day: null },
      { date: null, day: null },
      { date: null, day: null },
      { date: null, day: null },
    ]);
  });

  it('starts the week on Sunday with no leading blank', () => {
    const cells = buildMonthGrid(NOVEMBER_2026, 0);

    expect(cells[0]).toEqual({ date: '2026-11-01', day: 1 });
    expect(cells).toHaveLength(35);
    expect(cells.filter((cell) => cell.day !== null)).toHaveLength(30);
  });

  it('starts the week on Monday with six leading blanks', () => {
    const cells = buildMonthGrid(NOVEMBER_2026, 1);

    expect(cells).toHaveLength(42);
    expect(cells.slice(0, 6)).toEqual(Array.from({ length: 6 }, () => ({ date: null, day: null })));
    expect(cells[6]).toEqual({ date: '2026-11-01', day: 1 });
    expect(cells.filter((cell) => cell.day !== null)).toHaveLength(30);
  });

  it('always returns whole weeks of seven cells', () => {
    for (let weekStartDay = 0; weekStartDay < 7; weekStartDay += 1) {
      expect(buildMonthGrid(NOVEMBER_2026, weekStartDay).length % 7).toBe(0);
    }
  });
});

describe('orderWeekdayLabels', () => {
  it('puts the configured start day first without losing labels', () => {
    expect(orderWeekdayLabels(LABELS, 6)).toEqual([
      'sat',
      'sun',
      'mon',
      'tue',
      'wed',
      'thu',
      'fri',
    ]);
    expect(orderWeekdayLabels(LABELS, 1)).toEqual([
      'mon',
      'tue',
      'wed',
      'thu',
      'fri',
      'sat',
      'sun',
    ]);
  });

  it('keeps Sunday first for weekStartDay 0', () => {
    expect(orderWeekdayLabels(LABELS, 0)).toEqual(LABELS);
  });
});
