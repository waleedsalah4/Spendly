import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import { searchCriteriaSchema, searchTransactions } from '@/services/search';

class FakeDatabase {
  readonly calls: { sql: string; params: unknown[] }[] = [];

  constructor(private readonly rows: unknown[] = []) {}

  /** Force the repository's row fallback; the JSON path is covered separately. */
  async getFirstAsync(): Promise<unknown> {
    throw new Error('JSON aggregate unavailable in the row fake');
  }

  async getAllAsync(sql: string, params?: unknown): Promise<unknown[]> {
    this.calls.push({ sql, params: Array.isArray(params) ? params : [] });
    return this.rows;
  }
}

class JsonDatabase {
  readonly calls: { sql: string; params: unknown[] }[] = [];

  constructor(private readonly data: string | null) {}

  async getFirstAsync(sql: string, params?: unknown): Promise<unknown> {
    this.calls.push({ sql, params: Array.isArray(params) ? params : [] });
    return this.data === null ? null : { data: this.data };
  }

  async getAllAsync(): Promise<unknown[]> {
    throw new Error('JSON path should not fall back');
  }
}

function setup(rows: unknown[] = []) {
  const fake = new FakeDatabase(rows);
  return { fake, db: fake as unknown as SQLiteDatabase };
}

const PERIOD = { start: '2026-12-01', end: '2026-12-31' };

const COFFEE_ROW = {
  id: 3,
  kind: 'expense',
  amount_minor: 2500,
  date: '2026-11-30',
  description: 'قهوة',
  note: null,
  category_id: 5,
  category_name: 'Coffee',
  category_color: '#0e7a63',
  recurring_id: 9,
  tags: 'morning\u001fwork',
};

describe('searchTransactions', () => {
  it('maps candidates, splitting tags and keeping the query order', async () => {
    const { fake, db } = setup([COFFEE_ROW]);

    const result = await searchTransactions(db, {});

    expect(result.items).toEqual([
      {
        id: 3,
        kind: 'expense',
        amountMinor: 2500,
        date: '2026-11-30',
        description: 'قهوة',
        note: null,
        categoryId: 5,
        categoryName: 'Coffee',
        categoryColor: '#0e7a63',
        recurringId: 9,
        tags: ['morning', 'work'],
      },
    ]);
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]?.sql).toContain('ORDER BY t.date DESC, t.created_at DESC, t.id DESC');
    expect(fake.calls[0]?.sql).toContain('GROUP_CONCAT(tag.name, char(31))');
  });

  it('maps the JSON aggregate path without row marshalling', async () => {
    const fake = new JsonDatabase(
      JSON.stringify([
        {
          id: 3,
          kind: 'expense',
          amountMinor: 2500,
          date: '2026-11-30',
          description: 'قهوة',
          note: null,
          categoryId: 5,
          categoryName: 'Coffee',
          categoryColor: '#0e7a63',
          recurringId: 9,
          tags: 'morning\u001fwork',
        },
      ]),
    );
    const db = fake as unknown as SQLiteDatabase;

    const result = await searchTransactions(db, { text: 'قهوه' });

    expect(result.items).toEqual([
      {
        id: 3,
        kind: 'expense',
        amountMinor: 2500,
        date: '2026-11-30',
        description: 'قهوة',
        note: null,
        categoryId: 5,
        categoryName: 'Coffee',
        categoryColor: '#0e7a63',
        recurringId: 9,
        tags: ['morning', 'work'],
      },
    ]);
    expect(result.totals).toEqual({ expenseMinor: 2500, incomeMinor: 0, count: 1 });
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]?.sql).toContain('json_group_array');
    expect(fake.calls[0]?.sql).toContain('ORDER BY t.date DESC');
  });

  it('keeps only text matches and totals just those entries', async () => {
    const { db } = setup([
      { ...COFFEE_ROW, id: 1, description: 'قهوة عربية', tags: null },
      { ...COFFEE_ROW, id: 2, description: 'Taxi', note: 'قهوة مع صديق', tags: null },
      { ...COFFEE_ROW, id: 3, description: 'Taxi', note: null, tags: 'قهوة' },
      {
        ...COFFEE_ROW,
        id: 4,
        kind: 'income',
        amount_minor: 9000,
        description: 'Taxi',
        note: null,
        tags: null,
      },
    ]);

    const result = await searchTransactions(db, { text: 'قهوه' });

    expect(result.items.map((item) => item.id)).toEqual([1, 2, 3]);
    expect(result.totals).toEqual({ expenseMinor: 7500, incomeMinor: 0, count: 3 });
  });

  it('passes every structural filter to SQL in a stable order', async () => {
    const { fake, db } = setup([]);

    await searchTransactions(db, {
      period: PERIOD,
      kind: 'income',
      categoryId: 4,
      minAmountMinor: 100,
      maxAmountMinor: 5000,
      tagIds: [2, 3],
    });

    const call = fake.calls[0];
    expect(call?.sql).toContain('t.date BETWEEN ? AND ?');
    expect(call?.sql).toContain('t.kind = ?');
    expect(call?.sql).toContain('(t.category_id = ? OR c.parent_id = ?)');
    expect(call?.sql).toContain('t.amount_minor >= ?');
    expect(call?.sql).toContain('t.amount_minor <= ?');
    expect(call?.sql).toContain('tt.tag_id IN (?, ?)');
    expect(call?.params).toEqual(['2026-12-01', '2026-12-31', 'income', 4, 4, 100, 5000, 2, 3]);
  });

  it('dedupes tag ids before building the SQL placeholders', async () => {
    const { fake, db } = setup([]);

    await searchTransactions(db, { tagIds: [2, 2, 3] });

    const call = fake.calls[0];
    expect(call?.sql).toContain('tt.tag_id IN (?, ?)');
    expect(call?.params).toEqual([2, 3]);
  });

  it('searches all history when no date or filter is given', async () => {
    const { fake, db } = setup([]);

    await searchTransactions(db, {});

    const call = fake.calls[0];
    expect(call?.sql).not.toContain('t.date BETWEEN');
    expect(call?.sql).not.toContain('t.kind =');
    expect(call?.sql).not.toContain('c.parent_id');
    expect(call?.sql).not.toContain('t.amount_minor >=');
    expect(call?.sql).not.toContain('t.amount_minor <=');
    expect(call?.sql).not.toContain('EXISTS (');
    expect(call?.params).toEqual([]);
  });

  it('returns empty items and zero totals when nothing matches', async () => {
    const { db } = setup([]);

    const result = await searchTransactions(db, { text: 'nothing' });

    expect(result).toEqual({
      items: [],
      totals: { expenseMinor: 0, incomeMinor: 0, count: 0 },
    });
  });
});

describe('searchCriteriaSchema', () => {
  it('trims the query text', () => {
    expect(searchCriteriaSchema.parse({ text: '  قهوة  ' }).text).toBe('قهوة');
  });

  it('accepts an empty criteria object', () => {
    expect(searchCriteriaSchema.safeParse({}).success).toBe(true);
  });

  it('rejects an unknown kind, a negative amount, and an impossible date', () => {
    expect(searchCriteriaSchema.safeParse({ kind: 'transfer' }).success).toBe(false);
    expect(searchCriteriaSchema.safeParse({ minAmountMinor: -1 }).success).toBe(false);
    expect(
      searchCriteriaSchema.safeParse({ period: { start: '2026-02-30', end: '2026-03-01' } })
        .success,
    ).toBe(false);
    expect(
      searchCriteriaSchema.safeParse({ period: { start: '2026-03-01', end: '2026-13-01' } })
        .success,
    ).toBe(false);
    expect(searchCriteriaSchema.safeParse({ tagIds: [0] }).success).toBe(false);
  });
});
