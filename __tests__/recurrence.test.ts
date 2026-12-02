import { describe, expect, it } from '@jest/globals';

import {
  getDueDates,
  nextOccurrence,
  occurrenceAt,
  type RecurrenceSpec,
} from '@/domain/recurrence';

function spec(overrides: Partial<RecurrenceSpec> = {}): RecurrenceSpec {
  return {
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-01-31',
    ...overrides,
  };
}

describe('occurrenceAt', () => {
  it('steps daily and weekly rules by their interval', () => {
    const daily = spec({ frequency: 'daily', interval: 3, startDate: '2026-12-01' });
    expect(occurrenceAt(daily, 0)).toBe('2026-12-01');
    expect(occurrenceAt(daily, 1)).toBe('2026-12-04');

    const weekly = spec({ frequency: 'weekly', interval: 2, startDate: '2026-12-01' });
    expect(occurrenceAt(weekly, 1)).toBe('2026-12-15');
    expect(occurrenceAt(weekly, 2)).toBe('2026-12-29');
  });

  it('clamps a monthly rule to short months and returns to the anchor day', () => {
    const monthly = spec();

    expect(occurrenceAt(monthly, 0)).toBe('2026-01-31');
    expect(occurrenceAt(monthly, 1)).toBe('2026-02-28');
    expect(occurrenceAt(monthly, 2)).toBe('2026-03-31');
    expect(occurrenceAt(monthly, 3)).toBe('2026-04-30');
    expect(occurrenceAt(monthly, 13)).toBe('2027-02-28');
  });

  it('keeps the anchor across a multi-month interval', () => {
    const everyTwoMonths = spec({ interval: 2 });

    expect(occurrenceAt(everyTwoMonths, 1)).toBe('2026-03-31');
    expect(occurrenceAt(everyTwoMonths, 2)).toBe('2026-05-31');
    expect(occurrenceAt(everyTwoMonths, 4)).toBe('2026-09-30');
  });

  it('clamps a leap-day yearly rule until the next leap year', () => {
    const yearly = spec({ frequency: 'yearly', startDate: '2024-02-29' });

    expect(occurrenceAt(yearly, 1)).toBe('2025-02-28');
    expect(occurrenceAt(yearly, 2)).toBe('2026-02-28');
    expect(occurrenceAt(yearly, 4)).toBe('2028-02-29');
  });

  it('treats a missing interval as every one step', () => {
    const daily = spec({ frequency: 'daily', interval: 0, startDate: '2026-12-01' });

    expect(occurrenceAt(daily, 1)).toBe('2026-12-02');
  });
});

describe('nextOccurrence', () => {
  it('starts at the start date when nothing was generated yet', () => {
    expect(nextOccurrence(spec(), null)).toBe('2026-01-31');
  });

  it('returns the first date strictly after the last generated one', () => {
    expect(nextOccurrence(spec(), '2026-02-28')).toBe('2026-03-31');
  });

  it('returns null once the rule has ended', () => {
    const ended = spec({ endDate: '2026-03-31' });

    expect(nextOccurrence(ended, '2026-03-31')).toBeNull();
  });
});

describe('getDueDates', () => {
  it('includes the start date and the up-to date', () => {
    expect(getDueDates(spec(), null, '2026-03-31')).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
    ]);
  });

  it('never returns the last generated date again', () => {
    expect(getDueDates(spec(), '2026-02-28', '2026-04-30')).toEqual(['2026-03-31', '2026-04-30']);
  });

  it('returns nothing when the up-to date is before the start date', () => {
    expect(getDueDates(spec(), null, '2026-01-30')).toEqual([]);
  });

  it('respects the rule end date', () => {
    expect(getDueDates(spec({ endDate: '2026-03-15' }), null, '2026-12-31')).toEqual([
      '2026-01-31',
      '2026-02-28',
    ]);
  });

  it('fills a long gap without skipping or duplicating dates', () => {
    const due = getDueDates(spec({ startDate: '2024-01-31' }), '2024-01-31', '2026-12-31');

    expect(due).toHaveLength(35); // Feb 2024 … Dec 2026, every month
    expect(due[0]).toBe('2024-02-29'); // leap February
    expect(due[1]).toBe('2024-03-31');
    expect(due[due.length - 1]).toBe('2026-12-31');
    expect(new Set(due).size).toBe(due.length);
  });

  it('steps weekly rules by their interval inside the range', () => {
    const biweekly = spec({ frequency: 'weekly', interval: 2, startDate: '2026-12-01' });

    expect(getDueDates(biweekly, '2026-12-01', '2026-12-31')).toEqual(['2026-12-15', '2026-12-29']);
  });
});
