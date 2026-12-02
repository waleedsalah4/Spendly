import { describe, expect, it } from '@jest/globals';

import {
  canUpdateBudgetInPlace,
  getBudgetPeriod,
  getBudgetProgress,
  getMonthBudgetReference,
} from '@/domain/budgets';

describe('getBudgetProgress', () => {
  it('is under while spending stays below the default 80% threshold', () => {
    expect(getBudgetProgress(5000, 0)).toEqual({
      remainingMinor: 5000,
      ratio: 0,
      percentage: 0,
      status: 'under',
    });

    expect(getBudgetProgress(5000, 3999)).toEqual({
      remainingMinor: 1001,
      ratio: 0.7998,
      percentage: 79.98,
      status: 'under',
    });
  });

  it('turns near exactly at the threshold', () => {
    expect(getBudgetProgress(5000, 4000)).toEqual({
      remainingMinor: 1000,
      ratio: 0.8,
      percentage: 80,
      status: 'near',
    });
  });

  it('stays near at exactly the budget and only turns over above it', () => {
    expect(getBudgetProgress(5000, 5000)).toEqual({
      remainingMinor: 0,
      ratio: 1,
      percentage: 100,
      status: 'near',
    });

    expect(getBudgetProgress(5000, 5001)).toEqual({
      remainingMinor: -1,
      ratio: 1.0002,
      percentage: 100.02,
      status: 'over',
    });
  });

  it('reports remaining as negative when the budget is exceeded', () => {
    expect(getBudgetProgress(10000, 12500)).toEqual({
      remainingMinor: -2500,
      ratio: 1.25,
      percentage: 125,
      status: 'over',
    });
  });

  it('accepts a custom threshold', () => {
    expect(getBudgetProgress(1000, 499, 50).status).toBe('under');
    expect(getBudgetProgress(1000, 500, 50).status).toBe('near');
    expect(getBudgetProgress(1000, 999, 100).status).toBe('under');
    expect(getBudgetProgress(1000, 1000, 100).status).toBe('near');
    expect(getBudgetProgress(1000, 1001, 100).status).toBe('over');
  });

  it('rounds the display percentage to two decimals', () => {
    expect(getBudgetProgress(10000, 3333).percentage).toBe(33.33);
    expect(getBudgetProgress(3, 1).percentage).toBe(33.33);
  });

  it('treats a non-positive budget defensively as no budget', () => {
    expect(getBudgetProgress(0, 0)).toMatchObject({ ratio: 0, percentage: 0, status: 'under' });
    expect(getBudgetProgress(0, 100)).toMatchObject({ ratio: 0, percentage: 0, status: 'over' });
  });
});

describe('canUpdateBudgetInPlace', () => {
  it('allows an unchanged future or today snapshot to be corrected', () => {
    expect(canUpdateBudgetInPlace('2026-12-02', '2026-12-02', '2026-12-02')).toBe(true);
    expect(canUpdateBudgetInPlace('2026-12-20', '2026-12-20', '2026-12-02')).toBe(true);
  });

  it('requires a new snapshot once the date is historical or the date changes', () => {
    expect(canUpdateBudgetInPlace('2026-12-01', '2026-12-01', '2026-12-02')).toBe(false);
    expect(canUpdateBudgetInPlace('2026-12-20', '2026-12-21', '2026-12-02')).toBe(false);
    expect(canUpdateBudgetInPlace('2026-12-01', '2026-12-02', '2026-12-02')).toBe(false);
  });
});

describe('getMonthBudgetReference', () => {
  const TODAY = '2026-11-15';

  it('evaluates a closed month at its last day', () => {
    expect(getMonthBudgetReference({ start: '2026-10-01', end: '2026-10-31' }, TODAY)).toEqual({
      referenceDate: '2026-10-31',
      isFuture: false,
    });
  });

  it('evaluates the current month today and hides future months', () => {
    expect(getMonthBudgetReference({ start: '2026-11-01', end: '2026-11-30' }, TODAY)).toEqual({
      referenceDate: TODAY,
      isFuture: false,
    });

    expect(getMonthBudgetReference({ start: '2026-12-01', end: '2026-12-31' }, TODAY)).toEqual({
      referenceDate: TODAY,
      isFuture: true,
    });
  });

  it('treats a month containing today as current at both boundaries', () => {
    expect(getMonthBudgetReference({ start: TODAY, end: '2026-11-30' }, TODAY)).toEqual({
      referenceDate: TODAY,
      isFuture: false,
    });
    expect(getMonthBudgetReference({ start: '2026-11-01', end: TODAY }, TODAY)).toEqual({
      referenceDate: TODAY,
      isFuture: false,
    });
  });
});

describe('getBudgetPeriod', () => {
  const november10 = new Date(2026, 10, 10); // 2026-11-10

  it('uses the calendar month for a monthly budget by default', () => {
    expect(getBudgetPeriod('monthly', november10)).toEqual({
      start: '2026-11-01',
      end: '2026-11-30',
    });
  });

  it('respects a custom month start day', () => {
    expect(getBudgetPeriod('monthly', november10, { monthStartDay: 25 })).toEqual({
      start: '2026-10-25',
      end: '2026-11-24',
    });
  });

  it('starts weeks on Sunday by default', () => {
    expect(getBudgetPeriod('weekly', new Date(2026, 10, 18))).toEqual({
      start: '2026-11-15',
      end: '2026-11-21',
    });
  });

  it('respects a custom week start day', () => {
    expect(getBudgetPeriod('weekly', new Date(2026, 10, 18), { weekStartDay: 6 })).toEqual({
      start: '2026-11-14',
      end: '2026-11-20',
    });
  });
});
