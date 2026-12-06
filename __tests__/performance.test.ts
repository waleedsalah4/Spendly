import { describe, expect, it } from '@jest/globals';

import { addDaysIso } from '@/domain/dates';
import { buildPerformanceEntries, PERFORMANCE_SEED_DAYS } from '@/domain/performance';

const END_DATE = '2026-12-06';
const OPTIONS = {
  count: 100,
  endDate: END_DATE,
  expenseCategoryIds: [1, 2, 3],
  incomeCategoryIds: [9, 10],
} as const;

describe('buildPerformanceEntries', () => {
  it('is deterministic and returns the requested count', () => {
    const first = buildPerformanceEntries(OPTIONS);
    const second = buildPerformanceEntries(OPTIONS);

    expect(first).toHaveLength(100);
    expect(first).toEqual(second);
  });

  it('spreads valid, non-future dates across the two-year window', () => {
    const entries = buildPerformanceEntries(OPTIONS);
    const oldest = addDaysIso(END_DATE, -(PERFORMANCE_SEED_DAYS - 1));

    for (const entry of entries) {
      expect(entry.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.date <= END_DATE).toBe(true);
      expect(entry.date >= oldest).toBe(true);
    }
  });

  it('mixes income every twentieth row and keeps amounts positive integers', () => {
    const entries = buildPerformanceEntries(OPTIONS);

    for (const [index, entry] of entries.entries()) {
      const isIncome = (index + 1) % 20 === 0;
      expect(entry.kind).toBe(isIncome ? 'income' : 'expense');
      expect(Number.isInteger(entry.amountMinor)).toBe(true);
      expect(entry.amountMinor).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
    }
  });

  it('uses the supplied category ids and adds notes for search coverage', () => {
    const entries = buildPerformanceEntries(OPTIONS);

    for (const entry of entries) {
      const allowed =
        entry.kind === 'income' ? OPTIONS.incomeCategoryIds : OPTIONS.expenseCategoryIds;
      expect(entry.categoryId).not.toBeNull();
      expect(allowed).toContain(entry.categoryId);
    }

    expect(entries[0]?.note).toBe('قهوة مع صديق');
    expect(entries[1]?.note).toBeNull();
    expect(entries[11]?.note).toBe('performance seed note');
    expect(entries.filter((entry) => entry.note !== null).length).toBeGreaterThan(0);
  });

  it('returns an empty list for a non-positive count', () => {
    expect(buildPerformanceEntries({ ...OPTIONS, count: 0 })).toEqual([]);
    expect(buildPerformanceEntries({ ...OPTIONS, count: -1 })).toEqual([]);
  });
});
