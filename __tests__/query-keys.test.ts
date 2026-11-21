import { describe, expect, it } from '@jest/globals';

import { queryKeys } from '@/lib/query-keys';

const NOVEMBER = { start: '2026-11-01', end: '2026-11-30' };
const OCTOBER = { start: '2026-10-01', end: '2026-10-31' };

describe('queryKeys.transactions', () => {
  it('shares one prefix so a single invalidation clears every transaction read', () => {
    const keys = [
      queryKeys.transactions.totals(NOVEMBER),
      queryKeys.transactions.breakdown(NOVEMBER),
      queryKeys.transactions.day('2026-11-18'),
    ];

    for (const key of keys) {
      expect(key[0]).toBe(queryKeys.transactions.all[0]);
    }
  });

  it('separates different periods and days', () => {
    expect(queryKeys.transactions.totals(NOVEMBER)).not.toEqual(
      queryKeys.transactions.totals(OCTOBER),
    );
    expect(queryKeys.transactions.day('2026-11-18')).not.toEqual(
      queryKeys.transactions.day('2026-11-19'),
    );
  });

  it('does not collide across query shapes', () => {
    expect(queryKeys.transactions.totals(NOVEMBER)).not.toEqual(
      queryKeys.transactions.breakdown(NOVEMBER),
    );
  });
});
