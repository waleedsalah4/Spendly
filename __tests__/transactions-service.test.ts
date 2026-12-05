import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import { countActiveCategories } from '@/services/categories';
import {
  countAllTransactions,
  readCategoryBreakdown,
  readDailyTotals,
  readDayEntries,
  readPeriodEntries,
  readPeriodTotals,
  readRecentDescriptions,
  readTransaction,
} from '@/services/transactions';

type Params = unknown[];

/**
 * Records the SQL calls and returns canned rows. The repositories are thin, so
 * this covers the mapping layer (snake_case rows → view models, null sums) that
 * screens depend on, without a native SQLite build in Jest.
 */
class FakeDatabase {
  readonly calls: { sql: string; params: Params }[] = [];

  constructor(
    private readonly firstResult: unknown,
    private readonly allResult: unknown[],
  ) {}

  async getFirstAsync(sql: string, ...params: Params): Promise<unknown> {
    this.calls.push({ sql, params });
    return this.firstResult;
  }

  async getAllAsync(sql: string, ...params: Params): Promise<unknown[]> {
    this.calls.push({ sql, params });
    return this.allResult;
  }

  async runAsync(sql: string, ...params: Params): Promise<{ changes: number }> {
    this.calls.push({ sql, params });
    return { changes: 1 };
  }
}

function setup(firstResult: unknown = null, allResult: unknown[] = []) {
  const fake = new FakeDatabase(firstResult, allResult);
  return { fake, db: fake as unknown as SQLiteDatabase };
}

const NOVEMBER = { start: '2026-11-01', end: '2026-11-30' };

describe('readPeriodTotals', () => {
  it('maps the SQL row and passes the inclusive period bounds', async () => {
    const { fake, db } = setup({ expense_minor: 12500, income_minor: 500000, count: 3 });

    await expect(readPeriodTotals(db, NOVEMBER)).resolves.toEqual({
      expenseMinor: 12500,
      incomeMinor: 500000,
      count: 3,
    });
    expect(fake.calls[0]?.params).toEqual(['2026-11-01', '2026-11-30']);
  });

  it('turns empty sums and a missing row into zeros', async () => {
    const empty = setup({ expense_minor: null, income_minor: null, count: 0 });
    await expect(readPeriodTotals(empty.db, NOVEMBER)).resolves.toEqual({
      expenseMinor: 0,
      incomeMinor: 0,
      count: 0,
    });

    const missing = setup(null);
    await expect(readPeriodTotals(missing.db, NOVEMBER)).resolves.toEqual({
      expenseMinor: 0,
      incomeMinor: 0,
      count: 0,
    });
  });
});

describe('readDailyTotals', () => {
  it('maps grouped rows, defaults empty sums to zero, and queries the range once', async () => {
    const { fake, db } = setup(null, [
      { date: '2026-11-03', expense_minor: 45000, income_minor: 0, count: 2 },
      { date: '2026-11-04', expense_minor: null, income_minor: 500000, count: 1 },
    ]);

    await expect(readDailyTotals(db, NOVEMBER)).resolves.toEqual([
      { date: '2026-11-03', expenseMinor: 45000, incomeMinor: 0, count: 2 },
      { date: '2026-11-04', expenseMinor: 0, incomeMinor: 500000, count: 1 },
    ]);

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]?.sql).toContain('GROUP BY date');
    expect(fake.calls[0]?.params).toEqual(['2026-11-01', '2026-11-30']);
  });

  it('returns an empty list when the month has no entries', async () => {
    const { db } = setup(null, []);
    await expect(readDailyTotals(db, NOVEMBER)).resolves.toEqual([]);
  });
});

describe('readDayEntries', () => {
  it('maps rows to view models and queries by the local date', async () => {
    const { fake, db } = setup(null, [
      {
        id: 7,
        kind: 'expense',
        amount_minor: 3500,
        date: '2026-11-18',
        description: 'Coffee',
        category_id: 4,
        category_name: 'Coffee',
        category_color: '#b45309',
        recurring_id: 3,
      },
      {
        id: 8,
        kind: 'income',
        amount_minor: 1500000,
        date: '2026-11-18',
        description: 'Salary',
        category_id: null,
        category_name: null,
        category_color: null,
      },
    ]);

    await expect(readDayEntries(db, '2026-11-18')).resolves.toEqual([
      {
        id: 7,
        kind: 'expense',
        amountMinor: 3500,
        date: '2026-11-18',
        description: 'Coffee',
        categoryId: 4,
        categoryName: 'Coffee',
        categoryColor: '#b45309',
        recurringId: 3,
      },
      {
        id: 8,
        kind: 'income',
        amountMinor: 1500000,
        date: '2026-11-18',
        description: 'Salary',
        categoryId: null,
        categoryName: null,
        categoryColor: null,
        recurringId: null,
      },
    ]);
    expect(fake.calls[0]?.params).toEqual(['2026-11-18', '2026-11-18']);
  });
});

describe('readPeriodEntries', () => {
  it('maps rows and queries the inclusive range', async () => {
    const { fake, db } = setup(null, [
      {
        id: 9,
        kind: 'expense',
        amount_minor: 2500,
        date: '2026-11-20',
        description: 'Lunch',
        category_id: 2,
        category_name: 'Food',
        category_color: '#0f766e',
      },
    ]);

    await expect(
      readPeriodEntries(db, { start: '2026-11-01', end: '2026-11-30' }),
    ).resolves.toEqual([
      {
        id: 9,
        kind: 'expense',
        amountMinor: 2500,
        date: '2026-11-20',
        description: 'Lunch',
        categoryId: 2,
        categoryName: 'Food',
        categoryColor: '#0f766e',
        recurringId: null,
      },
    ]);
    expect(fake.calls[0]?.params).toEqual(['2026-11-01', '2026-11-30']);
  });

  it('returns an empty list for a range without entries', async () => {
    const { db } = setup(null, []);
    await expect(
      readPeriodEntries(db, { start: '2026-01-01', end: '2026-01-31' }),
    ).resolves.toEqual([]);
  });
});

describe('readTransaction', () => {
  it('maps every editable field and queries by id', async () => {
    const { fake, db } = setup({
      id: 7,
      kind: 'income',
      amount_minor: 250000,
      date: '2026-11-18',
      description: 'Freelance',
      note: 'Invoice 12',
      category_id: 4,
      recurring_id: 12,
    });

    await expect(readTransaction(db, 7)).resolves.toEqual({
      id: 7,
      kind: 'income',
      amountMinor: 250000,
      date: '2026-11-18',
      description: 'Freelance',
      note: 'Invoice 12',
      categoryId: 4,
      recurringId: 12,
      tagIds: [],
    });
    expect(fake.calls[0]?.params).toEqual([7]);
  });

  it('includes the linked tag ids for the edit form', async () => {
    const { fake, db } = setup(
      {
        id: 7,
        kind: 'expense',
        amount_minor: 1000,
        date: '2026-11-18',
        description: 'Coffee',
        note: null,
        category_id: null,
      },
      [{ tag_id: 2 }, { tag_id: 5 }],
    );

    await expect(readTransaction(db, 7)).resolves.toMatchObject({ id: 7, tagIds: [2, 5] });
    expect(fake.calls[1]?.sql).toContain('FROM transaction_tags');
    expect(fake.calls[1]?.params).toEqual([7]);
  });

  it('returns null when the entry no longer exists', async () => {
    const { db } = setup(null);
    await expect(readTransaction(db, 7)).resolves.toBeNull();
  });

  it('rejects a malformed id without querying', async () => {
    const { fake, db } = setup(null);
    await expect(readTransaction(db, 0)).resolves.toBeNull();
    expect(fake.calls).toHaveLength(0);
  });
});

describe('readRecentDescriptions', () => {
  it('queries a bounded recent window and maps active, archived, and missing categories', async () => {
    const { fake, db } = setup(null, [
      {
        description: 'Coffee',
        kind: 'expense',
        category_id: 4,
        category_name: 'Coffee',
        category_color: '#b45309',
        category_archived: 0,
      },
      {
        description: 'Old habit',
        kind: 'expense',
        category_id: 9,
        category_name: 'Archived category',
        category_color: '#000000',
        category_archived: 1,
      },
      {
        description: 'Salary',
        kind: 'income',
        category_id: null,
        category_name: null,
        category_color: null,
        category_archived: null,
      },
    ]);

    await expect(readRecentDescriptions(db, 5)).resolves.toEqual([
      {
        description: 'Coffee',
        kind: 'expense',
        categoryId: 4,
        categoryName: 'Coffee',
        categoryColor: '#b45309',
      },
      {
        description: 'Old habit',
        kind: 'expense',
        categoryId: null,
        categoryName: null,
        categoryColor: null,
      },
      {
        description: 'Salary',
        kind: 'income',
        categoryId: null,
        categoryName: null,
        categoryColor: null,
      },
    ]);

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]?.sql).toContain('TRIM(t.description) <>');
    expect(fake.calls[0]?.sql).toContain('ORDER BY t.date DESC, t.id DESC');
    expect(fake.calls[0]?.params).toEqual([200]);
  });
});

describe('readCategoryBreakdown', () => {
  it('maps the grouped rows, the child flag, and a null sum to zero', async () => {
    const { fake, db } = setup(null, [
      {
        category_id: 1,
        category_name: 'Food and Drinks',
        category_color: '#f59e0b',
        total_minor: 40000,
        has_children: 1,
      },
      {
        category_id: null,
        category_name: null,
        category_color: null,
        total_minor: null,
        has_children: 0,
      },
    ]);

    await expect(readCategoryBreakdown(db, NOVEMBER)).resolves.toEqual([
      {
        categoryId: 1,
        name: 'Food and Drinks',
        color: '#f59e0b',
        totalMinor: 40000,
        hasChildren: true,
      },
      { categoryId: null, name: null, color: null, totalMinor: 0, hasChildren: false },
    ]);
    expect(fake.calls[0]?.sql).toContain('has_children');
    expect(fake.calls[0]?.params).toEqual(['2026-11-01', '2026-11-30']);
  });

  it('scopes the drill-down to the parent and its direct children', async () => {
    const { fake, db } = setup(null, [
      {
        category_id: 4,
        category_name: 'Coffee',
        category_color: '#b45309',
        total_minor: 30000,
        has_children: 0,
      },
      {
        category_id: 1,
        category_name: 'Food and Drinks',
        category_color: '#f59e0b',
        total_minor: 10000,
        has_children: 0,
      },
    ]);

    await expect(readCategoryBreakdown(db, NOVEMBER, 1)).resolves.toEqual([
      {
        categoryId: 4,
        name: 'Coffee',
        color: '#b45309',
        totalMinor: 30000,
        hasChildren: false,
      },
      {
        categoryId: 1,
        name: 'Food and Drinks',
        color: '#f59e0b',
        totalMinor: 10000,
        hasChildren: false,
      },
    ]);

    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]?.sql).toContain('c.id = ? OR c.parent_id = ?');
    expect(fake.calls[0]?.params).toEqual(['2026-11-01', '2026-11-30', 1, 1]);
  });
});

describe('countActiveCategories', () => {
  it('returns the count and excludes archived rows in SQL', async () => {
    const { fake, db } = setup({ count: 7 });

    await expect(countActiveCategories(db)).resolves.toBe(7);
    expect(fake.calls[0]?.sql).toContain('archived = 0');
  });

  it('returns zero when the table is empty', async () => {
    const { db } = setup({ count: 0 });
    await expect(countActiveCategories(db)).resolves.toBe(0);
  });
});

describe('countAllTransactions', () => {
  it('returns the row count and defaults a missing row to zero', async () => {
    const counted = setup({ count: 12 });
    await expect(countAllTransactions(counted.db)).resolves.toBe(12);
    expect(counted.fake.calls[0]?.sql).toContain('COUNT(*)');

    const empty = setup(null);
    await expect(countAllTransactions(empty.db)).resolves.toBe(0);
  });
});
