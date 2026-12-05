import { describe, expect, it } from '@jest/globals';

import { queryKeys } from '@/lib/query-keys';

const NOVEMBER = { start: '2026-11-01', end: '2026-11-30' };
const OCTOBER = { start: '2026-10-01', end: '2026-10-31' };

describe('queryKeys.transactions', () => {
  it('shares one prefix so a single invalidation clears every transaction read', () => {
    const keys = [
      queryKeys.transactions.totals(NOVEMBER),
      queryKeys.transactions.dailyTotals(NOVEMBER),
      queryKeys.transactions.breakdown(NOVEMBER),
      queryKeys.transactions.day('2026-11-18'),
      queryKeys.transactions.periodEntries(NOVEMBER),
      queryKeys.transactions.detail(7),
      queryKeys.transactions.recentDescriptions,
      queryKeys.transactions.search({ text: 'coffee' }),
    ];

    for (const key of keys) {
      expect(key[0]).toBe(queryKeys.transactions.all[0]);
    }
  });

  it('separates parent-scoped breakdowns while staying under the transactions prefix', () => {
    const topLevel = queryKeys.transactions.breakdown(NOVEMBER);
    const food = queryKeys.transactions.breakdown(NOVEMBER, 1);
    const coffee = queryKeys.transactions.breakdown(NOVEMBER, 4);

    expect(food[0]).toBe(queryKeys.transactions.all[0]);
    expect(food).not.toEqual(topLevel);
    expect(food).not.toEqual(coffee);
  });

  it('separates different periods and days', () => {
    expect(queryKeys.transactions.totals(NOVEMBER)).not.toEqual(
      queryKeys.transactions.totals(OCTOBER),
    );
    expect(queryKeys.transactions.dailyTotals(NOVEMBER)).not.toEqual(
      queryKeys.transactions.dailyTotals(OCTOBER),
    );
    expect(queryKeys.transactions.day('2026-11-18')).not.toEqual(
      queryKeys.transactions.day('2026-11-19'),
    );
    expect(queryKeys.transactions.periodEntries(NOVEMBER)).not.toEqual(
      queryKeys.transactions.periodEntries(OCTOBER),
    );
    expect(queryKeys.transactions.detail(7)).not.toEqual(queryKeys.transactions.detail(8));
  });

  it('does not collide across query shapes', () => {
    expect(queryKeys.transactions.totals(NOVEMBER)).not.toEqual(
      queryKeys.transactions.breakdown(NOVEMBER),
    );
    expect(queryKeys.transactions.dailyTotals(NOVEMBER)).not.toEqual(
      queryKeys.transactions.totals(NOVEMBER),
    );
    expect(queryKeys.transactions.periodEntries(NOVEMBER)).not.toEqual(
      queryKeys.transactions.day('2026-11-18'),
    );
    expect(queryKeys.transactions.periodEntries(NOVEMBER)).not.toEqual(
      queryKeys.transactions.breakdown(NOVEMBER),
    );
    expect(queryKeys.transactions.detail(7)).not.toEqual(queryKeys.transactions.day('2026-11-18'));
  });

  it('separates search criteria while staying under the transactions prefix', () => {
    const coffee = queryKeys.transactions.search({ text: 'coffee' });
    const coffeeNovember = queryKeys.transactions.search({ text: 'coffee', period: NOVEMBER });

    expect(coffee[0]).toBe(queryKeys.transactions.all[0]);
    expect(coffee).not.toEqual(coffeeNovember);
    expect(queryKeys.transactions.search({ text: 'coffee' })).toEqual(coffee);
  });
});

describe('queryKeys.categories', () => {
  it('shares one prefix and separates the two kinds', () => {
    expect(queryKeys.categories.list('expense')[0]).toBe(queryKeys.categories.all[0]);
    expect(queryKeys.categories.list('expense')).not.toEqual(queryKeys.categories.list('income'));
  });

  it('keeps detail reads under the same prefix and separate by id', () => {
    expect(queryKeys.categories.detail(1)[0]).toBe(queryKeys.categories.all[0]);
    expect(queryKeys.categories.detail(1)).not.toEqual(queryKeys.categories.detail(2));
  });

  it('keeps archived reads under the same prefix and separate by id', () => {
    expect(queryKeys.categories.archived[0]).toBe(queryKeys.categories.all[0]);
    expect(queryKeys.categories.archivedDetail(1)[0]).toBe(queryKeys.categories.all[0]);
    expect(queryKeys.categories.archivedDetail(1)).not.toEqual(
      queryKeys.categories.archivedDetail(2),
    );
  });
});

describe('queryKeys.tags', () => {
  it('keeps every tag read under one invalidatable prefix', () => {
    expect(queryKeys.tags.list[0]).toBe(queryKeys.tags.all[0]);
    expect(queryKeys.tags.usage[0]).toBe(queryKeys.tags.all[0]);
    expect(queryKeys.tags.detail(1)[0]).toBe(queryKeys.tags.all[0]);
    expect(queryKeys.tags.detail(1)).not.toEqual(queryKeys.tags.detail(2));
  });
});

describe('queryKeys.recurring', () => {
  it('keeps every rule read under one invalidatable prefix', () => {
    expect(queryKeys.recurring.list[0]).toBe(queryKeys.recurring.all[0]);
    expect(queryKeys.recurring.detail(1)[0]).toBe(queryKeys.recurring.all[0]);
    expect(queryKeys.recurring.detail(1)).not.toEqual(queryKeys.recurring.detail(2));
  });
});

describe('queryKeys.budgets', () => {
  it('keeps active budgets under one prefix and separates day/settings shapes', () => {
    const current = queryKeys.budgets.active('2026-12-02', 1, 6, 80);

    expect(current[0]).toBe(queryKeys.budgets.all[0]);
    expect(current).not.toEqual(queryKeys.budgets.active('2026-12-03', 1, 6, 80));
    expect(current).not.toEqual(queryKeys.budgets.active('2026-12-02', 25, 6, 80));
    expect(current).not.toEqual(queryKeys.budgets.active('2026-12-02', 1, 0, 80));
    expect(current).not.toEqual(queryKeys.budgets.active('2026-12-02', 1, 6, 90));
    expect(queryKeys.budgets.active('2026-12-02', 1, 6, 80)).toEqual(current);
    expect(queryKeys.budgets.detail(1)[0]).toBe(queryKeys.budgets.all[0]);
    expect(queryKeys.budgets.detail(1)).not.toEqual(queryKeys.budgets.detail(2));
  });
});
