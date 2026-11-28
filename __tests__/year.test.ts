import { describe, expect, it } from '@jest/globals';

import { getYearMonths, getYearPeriod, summarizeYearMonths, sumYearMonths } from '@/domain/year';

const day = (date: string, expenseMinor: number, incomeMinor = 0, count = 1) => ({
  date,
  expenseMinor,
  incomeMinor,
  count,
});

describe('getYearMonths', () => {
  it('returns twelve calendar months', () => {
    const months = getYearMonths(2026);
    expect(months).toHaveLength(12);
    expect(months[0]).toMatchObject({
      monthIndex: 0,
      date: '2026-01-01',
      period: { start: '2026-01-01', end: '2026-01-31' },
    });
    expect(months[11]).toMatchObject({
      monthIndex: 11,
      date: '2026-12-01',
      period: { start: '2026-12-01', end: '2026-12-31' },
    });
  });

  it('uses the leap day in February', () => {
    expect(getYearMonths(2024)[1].period).toEqual({
      start: '2024-02-01',
      end: '2024-02-29',
    });
  });
});

describe('getYearPeriod', () => {
  it('spans the calendar year', () => {
    expect(getYearPeriod(2026)).toEqual({ start: '2026-01-01', end: '2026-12-31' });
  });
});

describe('summarizeYearMonths', () => {
  it('buckets days into their month and keeps empty months at zero', () => {
    const summaries = summarizeYearMonths(getYearMonths(2026), [
      day('2026-01-03', 100, 500, 2),
      day('2026-01-20', 50, 0, 1),
      day('2026-12-31', 25, 0, 1),
    ]);

    expect(summaries[0]).toMatchObject({ expenseMinor: 150, incomeMinor: 500, count: 3 });
    expect(summaries[1]).toMatchObject({ expenseMinor: 0, incomeMinor: 0, count: 0 });
    expect(summaries[11]).toMatchObject({ expenseMinor: 25, incomeMinor: 0, count: 1 });
  });

  it('ignores days outside the year', () => {
    const summaries = summarizeYearMonths(getYearMonths(2026), [day('2025-12-31', 999)]);
    expect(sumYearMonths(summaries).expenseMinor).toBe(0);
  });
});

describe('sumYearMonths', () => {
  it('sums the month rows', () => {
    const summaries = summarizeYearMonths(getYearMonths(2026), [
      day('2026-03-01', 100, 200, 1),
      day('2026-04-01', 50, 10, 2),
    ]);

    expect(sumYearMonths(summaries)).toEqual({
      expenseMinor: 150,
      incomeMinor: 210,
      count: 3,
    });
  });
});
