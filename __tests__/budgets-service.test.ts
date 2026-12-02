import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  BUDGET_ERROR_KEYS,
  createBudget,
  deleteBudget,
  readActiveBudgets,
  readBudget,
  updateBudget,
} from '@/services/budgets';
import ar from '@/messages/ar.json';
import en from '@/messages/en.json';

type FakeKind = 'expense' | 'income';
type FakeScope = 'overall' | 'category';
type FakePeriod = 'monthly' | 'weekly';

interface FakeBudget {
  id: number;
  scope: FakeScope;
  categoryId: number | null;
  period: FakePeriod;
  amountMinor: number;
  effectiveFrom: string;
}

interface FakeCategory {
  id: number;
  name: string;
  color: string;
  kind: FakeKind;
  parentId: number | null;
  archived: boolean;
}

interface FakeTransaction {
  kind: FakeKind;
  amountMinor: number;
  date: string;
  categoryId: number | null;
}

const CATEGORIES: FakeCategory[] = [
  { id: 1, name: 'Food', color: '#111111', kind: 'expense', parentId: null, archived: false },
  { id: 2, name: 'Groceries', color: '#222222', kind: 'expense', parentId: 1, archived: false },
  { id: 3, name: 'Coffee', color: '#333333', kind: 'expense', parentId: 1, archived: false },
  { id: 4, name: 'Transport', color: '#444444', kind: 'expense', parentId: null, archived: false },
  { id: 5, name: 'Salary', color: '#555555', kind: 'income', parentId: null, archived: false },
  { id: 6, name: 'Old', color: '#666666', kind: 'expense', parentId: null, archived: true },
];

const TRANSACTIONS: FakeTransaction[] = [
  { kind: 'expense', amountMinor: 200, date: '2026-10-30', categoryId: 1 },
  { kind: 'expense', amountMinor: 400, date: '2026-11-10', categoryId: 1 },
  { kind: 'expense', amountMinor: 100, date: '2026-11-29', categoryId: 3 },
  { kind: 'expense', amountMinor: 900, date: '2026-11-30', categoryId: 1 },
  { kind: 'expense', amountMinor: 300, date: '2026-12-01', categoryId: null },
  { kind: 'expense', amountMinor: 1000, date: '2026-12-02', categoryId: 2 },
  { kind: 'expense', amountMinor: 500, date: '2026-12-03', categoryId: 3 },
  { kind: 'expense', amountMinor: 700, date: '2026-12-04', categoryId: 4 },
  { kind: 'income', amountMinor: 5000, date: '2026-12-05', categoryId: 5 },
  { kind: 'expense', amountMinor: 100, date: '2026-12-15', categoryId: 4 },
];

class FakeBudgetsDatabase {
  readonly calls: { sql: string; params: unknown[] }[] = [];
  readonly budgets: FakeBudget[];
  readonly categories: FakeCategory[];
  readonly transactions: FakeTransaction[];
  failWrites = false;
  private nextId: number;

  constructor(
    budgets: FakeBudget[] = [],
    categories: FakeCategory[] = CATEGORIES,
    transactions: FakeTransaction[] = TRANSACTIONS,
  ) {
    this.budgets = budgets;
    this.categories = categories;
    this.transactions = transactions;
    this.nextId = Math.max(0, ...budgets.map((budget) => budget.id)) + 1;
  }

  private budgetRow(budget: FakeBudget) {
    const category =
      budget.categoryId === null
        ? undefined
        : this.categories.find((row) => row.id === budget.categoryId);

    return {
      id: budget.id,
      scope: budget.scope,
      category_id: budget.categoryId,
      category_name: category?.name ?? null,
      category_color: category?.color ?? null,
      period: budget.period,
      amount_minor: budget.amountMinor,
      effective_from: budget.effectiveFrom,
    };
  }

  private categoryParent(categoryId: number | null): number | null {
    if (categoryId === null) return null;
    return this.categories.find((row) => row.id === categoryId)?.parentId ?? null;
  }

  private spentBetween(start: string, end: string, categoryId: number | null): number {
    return this.transactions
      .filter((entry) => {
        if (entry.kind !== 'expense' || entry.date < start || entry.date > end) return false;
        if (categoryId === null) return true;
        return (
          entry.categoryId === categoryId || this.categoryParent(entry.categoryId) === categoryId
        );
      })
      .reduce((total, entry) => total + entry.amountMinor, 0);
  }

  async getAllAsync(sql: string, ...params: unknown[]): Promise<unknown[]> {
    this.calls.push({ sql, params });

    if (/FROM budgets b/.test(sql)) {
      return this.budgets.map((budget) => this.budgetRow(budget));
    }

    throw new Error(`Unexpected query: ${sql}`);
  }

  async getFirstAsync(sql: string, ...params: unknown[]): Promise<unknown> {
    this.calls.push({ sql, params });

    if (/FROM budgets b/.test(sql) && /WHERE b\.id = \?/.test(sql)) {
      const budget = this.budgets.find((row) => row.id === params[0]);
      return budget ? this.budgetRow(budget) : null;
    }

    if (/FROM categories WHERE id = \?/.test(sql)) {
      const category = this.categories.find(
        (row) => row.id === params[0] && (!/archived = 0/.test(sql) || !row.archived),
      );
      return category
        ? {
            id: category.id,
            name: category.name,
            parent_id: category.parentId,
            kind: category.kind,
            color: category.color,
            icon: null,
            sort_order: 0,
            archived: category.archived ? 1 : 0,
          }
        : null;
    }

    if (/FROM transactions t/.test(sql) && /JOIN categories/.test(sql)) {
      const [start, end, categoryId] = params as [string, string, number, number];
      return { total_minor: this.spentBetween(start, end, categoryId) };
    }

    if (/FROM transactions/.test(sql) && /AS total_minor/.test(sql)) {
      const [start, end] = params as [string, string];
      return { total_minor: this.spentBetween(start, end, null) };
    }

    throw new Error(`Unexpected query: ${sql}`);
  }

  async runAsync(
    sql: string,
    ...params: unknown[]
  ): Promise<{ changes: number; lastInsertRowId: number }> {
    this.calls.push({ sql, params });
    if (this.failWrites) throw new Error('disk I/O error');

    if (/^INSERT INTO budgets/.test(sql)) {
      const id = this.nextId++;
      const [scope, categoryId, period, amountMinor, effectiveFrom] = params as [
        FakeScope,
        number | null,
        FakePeriod,
        number,
        string,
      ];
      this.budgets.push({ id, scope, categoryId, period, amountMinor, effectiveFrom });
      return { changes: 1, lastInsertRowId: id };
    }

    if (/^UPDATE budgets/.test(sql)) {
      const [scope, categoryId, period, amountMinor, effectiveFrom, id] = params as [
        FakeScope,
        number | null,
        FakePeriod,
        number,
        string,
        number,
      ];
      const budget = this.budgets.find((row) => row.id === id);
      if (!budget) return { changes: 0, lastInsertRowId: 0 };

      Object.assign(budget, { scope, categoryId, period, amountMinor, effectiveFrom });
      return { changes: 1, lastInsertRowId: 0 };
    }

    if (/^DELETE FROM budgets WHERE id/.test(sql)) {
      const index = this.budgets.findIndex((row) => row.id === params[0]);
      if (index === -1) return { changes: 0, lastInsertRowId: 0 };
      this.budgets.splice(index, 1);
      return { changes: 1, lastInsertRowId: 0 };
    }

    throw new Error(`Unexpected statement: ${sql}`);
  }

  get inserts() {
    return this.calls.filter((call) => /^INSERT INTO budgets/.test(call.sql));
  }

  get updates() {
    return this.calls.filter((call) => /^UPDATE budgets/.test(call.sql));
  }
}

function setup(budgets: FakeBudget[] = []) {
  const fake = new FakeBudgetsDatabase(budgets);
  return { fake, db: fake as unknown as SQLiteDatabase };
}

const OVERALL: FakeBudget = {
  id: 1,
  scope: 'overall',
  categoryId: null,
  period: 'monthly',
  amountMinor: 2000,
  effectiveFrom: '2026-12-01',
};

const VALID = {
  scope: 'overall' as const,
  period: 'monthly' as const,
  amountMinor: 100000,
  effectiveFrom: '2026-12-01',
};

describe('readBudget', () => {
  it('returns one mapped row, including its category fields', async () => {
    const { db } = setup([
      { ...OVERALL, id: 1 },
      { ...OVERALL, id: 2, scope: 'category', categoryId: 1, amountMinor: 3000 },
    ]);

    await expect(readBudget(db, 2)).resolves.toMatchObject({
      id: 2,
      scope: 'category',
      categoryId: 1,
      categoryName: 'Food',
      categoryColor: '#111111',
      amountMinor: 3000,
    });
  });

  it('returns null for an unknown or malformed id without querying a malformed one', async () => {
    const { fake, db } = setup([OVERALL]);

    await expect(readBudget(db, 99)).resolves.toBeNull();
    const callsAfterUnknown = fake.calls.length;

    for (const id of [0, -1, 1.5, Number.NaN]) {
      await expect(readBudget(db, id)).resolves.toBeNull();
    }
    expect(fake.calls).toHaveLength(callsAfterUnknown);
  });
});

describe('readActiveBudgets', () => {
  it('returns the overall budget with its range, spending, and progress', async () => {
    const { fake, db } = setup([OVERALL]);

    const result = await readActiveBudgets(db, { referenceDate: '2026-12-02' });

    expect(result).toEqual([
      {
        id: 1,
        scope: 'overall',
        categoryId: null,
        categoryName: null,
        categoryColor: null,
        period: 'monthly',
        amountMinor: 2000,
        effectiveFrom: '2026-12-01',
        range: { start: '2026-12-01', end: '2026-12-31' },
        spentMinor: 2600,
        progress: {
          remainingMinor: -600,
          ratio: 1.3,
          percentage: 130,
          status: 'over',
        },
      },
    ]);
    expect(fake.calls.some((call) => /FROM transactions/.test(call.sql))).toBe(true);
  });

  it('includes subcategory spending in a parent budget and keeps categories ordered', async () => {
    const { fake, db } = setup([
      { ...OVERALL, id: 1, amountMinor: 5000 },
      { ...OVERALL, id: 2, scope: 'category', categoryId: 1, amountMinor: 3000 },
      { ...OVERALL, id: 3, scope: 'category', categoryId: 4, amountMinor: 1000 },
    ]);

    const result = await readActiveBudgets(db, { referenceDate: '2026-12-02' });

    expect(result.map((item) => [item.scope, item.categoryId])).toEqual([
      ['overall', null],
      ['category', 1],
      ['category', 4],
    ]);
    expect(result[0]?.spentMinor).toBe(2600);
    expect(result[1]).toMatchObject({
      categoryName: 'Food',
      categoryColor: '#111111',
      spentMinor: 1500,
      progress: { remainingMinor: 1500, percentage: 50, status: 'under' },
    });
    expect(result[2]).toMatchObject({
      categoryName: 'Transport',
      spentMinor: 800,
      progress: { remainingMinor: 200, percentage: 80, status: 'near' },
    });

    const categorySpend = fake.calls.find(
      (call) => /JOIN categories/.test(call.sql) && /FROM transactions t/.test(call.sql),
    );
    expect(categorySpend?.sql).toContain('(c.id = ? OR c.parent_id = ?)');
    expect(categorySpend?.params).toEqual(['2026-12-01', '2026-12-31', 1, 1]);
  });

  it('selects the latest snapshot on or before the reference day', async () => {
    const { db } = setup([
      { ...OVERALL, id: 1, amountMinor: 1000, effectiveFrom: '2026-01-01' },
      { ...OVERALL, id: 2, amountMinor: 3000, effectiveFrom: '2026-11-01' },
      { ...OVERALL, id: 3, amountMinor: 5000, effectiveFrom: '2026-12-15' },
    ]);

    const result = await readActiveBudgets(db, { referenceDate: '2026-12-02' });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: 2, amountMinor: 3000 });
  });

  it('ignores every future snapshot and returns nothing before the first budget', async () => {
    const future = setup([{ ...OVERALL, id: 1, amountMinor: 5000, effectiveFrom: '2026-12-15' }]);
    await expect(readActiveBudgets(future.db, { referenceDate: '2026-12-02' })).resolves.toEqual(
      [],
    );

    const beforeFirst = setup([
      { ...OVERALL, id: 1, amountMinor: 5000, effectiveFrom: '2027-01-01' },
    ]);
    await expect(
      readActiveBudgets(beforeFirst.db, { referenceDate: '2026-12-02' }),
    ).resolves.toEqual([]);
  });

  it('uses the higher id when two snapshots share an effective date', async () => {
    const { db } = setup([
      { ...OVERALL, id: 3, amountMinor: 1000, effectiveFrom: '2026-12-01' },
      { ...OVERALL, id: 7, amountMinor: 2000, effectiveFrom: '2026-12-01' },
    ]);

    const result = await readActiveBudgets(db, { referenceDate: '2026-12-02' });

    expect(result[0]?.id).toBe(7);
  });

  it('resolves a monthly category budget through a custom month start day', async () => {
    const { db } = setup([
      {
        ...OVERALL,
        id: 1,
        scope: 'category',
        categoryId: 1,
        amountMinor: 1000,
        effectiveFrom: '2026-10-25',
      },
    ]);

    const result = await readActiveBudgets(db, {
      referenceDate: '2026-11-10',
      monthStartDay: 25,
    });

    expect(result[0]).toMatchObject({
      range: { start: '2026-10-25', end: '2026-11-24' },
      spentMinor: 600,
      progress: { remainingMinor: 400, percentage: 60, status: 'under' },
    });
  });

  it('keeps a weekly and a monthly budget for the same category separate', async () => {
    const { db } = setup([
      {
        ...OVERALL,
        id: 1,
        scope: 'category',
        categoryId: 3,
        period: 'monthly',
        amountMinor: 1000,
        effectiveFrom: '2026-11-01',
      },
      {
        ...OVERALL,
        id: 2,
        scope: 'category',
        categoryId: 3,
        period: 'weekly',
        amountMinor: 500,
        effectiveFrom: '2026-11-01',
      },
    ]);

    const result = await readActiveBudgets(db, {
      referenceDate: '2026-12-02',
      weekStartDay: 6,
    });

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      period: 'monthly',
      range: { start: '2026-12-01', end: '2026-12-31' },
      spentMinor: 500,
      progress: { percentage: 50, status: 'under' },
    });
    expect(result[1]).toMatchObject({
      period: 'weekly',
      range: { start: '2026-11-28', end: '2026-12-04' },
      spentMinor: 600,
      progress: { remainingMinor: -100, percentage: 120, status: 'over' },
    });
  });

  it('honours a custom near-limit threshold', async () => {
    const { db } = setup([{ ...OVERALL, id: 1, amountMinor: 3000 }]);

    const result = await readActiveBudgets(db, {
      referenceDate: '2026-12-02',
      nearLimitPercent: 85,
    });

    // 2600 / 3000 = 86.67%, above 85 but below the budget.
    expect(result[0]?.progress).toMatchObject({ percentage: 86.67, status: 'near' });
  });

  it('rejects a malformed reference date instead of querying', async () => {
    const { fake, db } = setup([OVERALL]);

    await expect(readActiveBudgets(db, { referenceDate: '2026-02-30' })).rejects.toThrow(
      'Invalid budget reference date',
    );
    expect(fake.calls).toHaveLength(0);
  });
});

describe('createBudget', () => {
  it('applies the defaults and inserts an overall monthly budget', async () => {
    const { fake, db } = setup();

    await expect(createBudget(db, VALID)).resolves.toEqual({ ok: true, data: { id: 1 } });
    expect(fake.inserts[0]?.params).toEqual(['overall', null, 'monthly', 100000, '2026-12-01']);
  });

  it('inserts a weekly category budget', async () => {
    const { fake, db } = setup();

    await expect(
      createBudget(db, {
        ...VALID,
        scope: 'category',
        categoryId: 1,
        period: 'weekly',
      }),
    ).resolves.toEqual({ ok: true, data: { id: 1 } });
    expect(fake.inserts[0]?.params).toEqual(['category', 1, 'weekly', 100000, '2026-12-01']);
  });

  it('rejects invalid fields with their stable message keys', async () => {
    const cases: { patch: Record<string, unknown>; field: string; key: string }[] = [
      { patch: { scope: 'shared' }, field: 'scope', key: BUDGET_ERROR_KEYS.scope },
      { patch: { period: 'yearly' }, field: 'period', key: BUDGET_ERROR_KEYS.period },
      { patch: { amountMinor: 0 }, field: 'amountMinor', key: BUDGET_ERROR_KEYS.amountPositive },
      {
        patch: { amountMinor: -500 },
        field: 'amountMinor',
        key: BUDGET_ERROR_KEYS.amountPositive,
      },
      { patch: { amountMinor: 12.5 }, field: 'amountMinor', key: BUDGET_ERROR_KEYS.amount },
      {
        patch: { effectiveFrom: '2026-02-30' },
        field: 'effectiveFrom',
        key: BUDGET_ERROR_KEYS.date,
      },
      {
        patch: { effectiveFrom: '01/12/2026' },
        field: 'effectiveFrom',
        key: BUDGET_ERROR_KEYS.dateFormat,
      },
      { patch: { categoryId: 0 }, field: 'categoryId', key: BUDGET_ERROR_KEYS.category },
    ];

    for (const { patch, field, key } of cases) {
      const { fake, db } = setup();
      const result = await createBudget(db, { ...VALID, ...patch });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0]).toEqual({ field, messageKey: key });
      }
      expect(fake.inserts).toHaveLength(0);
    }
  });

  it('enforces the scope invariants', async () => {
    const overallWithCategory = setup();
    await expect(
      createBudget(overallWithCategory.db, { ...VALID, categoryId: 1 }),
    ).resolves.toEqual({
      ok: false,
      errors: [{ field: 'categoryId', messageKey: BUDGET_ERROR_KEYS.categoryNotAllowed }],
    });

    const weeklyOverall = setup();
    await expect(createBudget(weeklyOverall.db, { ...VALID, period: 'weekly' })).resolves.toEqual({
      ok: false,
      errors: [{ field: 'period', messageKey: BUDGET_ERROR_KEYS.overallPeriod }],
    });

    const categoryWithoutCategory = setup();
    await expect(
      createBudget(categoryWithoutCategory.db, { ...VALID, scope: 'category' }),
    ).resolves.toEqual({
      ok: false,
      errors: [{ field: 'categoryId', messageKey: BUDGET_ERROR_KEYS.categoryRequired }],
    });

    expect(overallWithCategory.fake.inserts).toHaveLength(0);
    expect(weeklyOverall.fake.inserts).toHaveLength(0);
    expect(categoryWithoutCategory.fake.inserts).toHaveLength(0);
  });

  it('only accepts an active expense category', async () => {
    const missing = setup();
    await expect(
      createBudget(missing.db, { ...VALID, scope: 'category', categoryId: 99 }),
    ).resolves.toEqual({
      ok: false,
      errors: [{ field: 'categoryId', messageKey: BUDGET_ERROR_KEYS.categoryNotFound }],
    });

    const archived = setup();
    await expect(
      createBudget(archived.db, { ...VALID, scope: 'category', categoryId: 6 }),
    ).resolves.toEqual({
      ok: false,
      errors: [{ field: 'categoryId', messageKey: BUDGET_ERROR_KEYS.categoryNotFound }],
    });

    const income = setup();
    await expect(
      createBudget(income.db, { ...VALID, scope: 'category', categoryId: 5 }),
    ).resolves.toEqual({
      ok: false,
      errors: [{ field: 'categoryId', messageKey: BUDGET_ERROR_KEYS.categoryKind }],
    });

    expect(missing.fake.inserts).toHaveLength(0);
    expect(archived.fake.inserts).toHaveLength(0);
    expect(income.fake.inserts).toHaveLength(0);
  });

  it('maps a database failure to one typed unexpected error', async () => {
    const { fake, db } = setup();
    fake.failWrites = true;

    await expect(createBudget(db, VALID)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: BUDGET_ERROR_KEYS.unexpected }],
    });
  });
});

describe('updateBudget', () => {
  it('replaces the row and leaves other snapshots alone', async () => {
    const { fake, db } = setup([
      OVERALL,
      { ...OVERALL, id: 2, amountMinor: 5000, effectiveFrom: '2026-12-15' },
    ]);

    await expect(
      updateBudget(db, 1, { ...VALID, amountMinor: 250000, effectiveFrom: '2026-12-01' }),
    ).resolves.toEqual({ ok: true, data: { id: 1 } });

    expect(fake.budgets[0]?.amountMinor).toBe(250000);
    expect(fake.budgets[1]?.amountMinor).toBe(5000);
    expect(fake.updates[0]?.sql).not.toContain('DELETE');
  });

  it('updates a category budget without changing its category or period', async () => {
    const categoryBudget: FakeBudget = {
      id: 2,
      scope: 'category',
      categoryId: 1,
      period: 'weekly',
      amountMinor: 3000,
      effectiveFrom: '2026-12-01',
    };
    const { fake, db } = setup([categoryBudget]);

    await expect(
      updateBudget(db, 2, {
        scope: 'category',
        categoryId: 1,
        period: 'weekly',
        amountMinor: 4000,
        effectiveFrom: '2026-12-01',
      }),
    ).resolves.toEqual({ ok: true, data: { id: 2 } });

    expect(fake.budgets[0]).toMatchObject({
      categoryId: 1,
      period: 'weekly',
      amountMinor: 4000,
    });
  });

  it('reports an invalid or unknown id as a typed error', async () => {
    const invalid = setup([OVERALL]);
    await expect(updateBudget(invalid.db, 0, VALID)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'id', messageKey: BUDGET_ERROR_KEYS.id }],
    });

    const missing = setup([OVERALL]);
    await expect(updateBudget(missing.db, 99, VALID)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'id', messageKey: BUDGET_ERROR_KEYS.notFound }],
    });
    expect(missing.fake.updates).toHaveLength(0);
  });

  it('re-validates the scope and category rules on update', async () => {
    const { fake, db } = setup([OVERALL]);

    await expect(
      updateBudget(db, 1, { ...VALID, scope: 'category', categoryId: 5 }),
    ).resolves.toEqual({
      ok: false,
      errors: [{ field: 'categoryId', messageKey: BUDGET_ERROR_KEYS.categoryKind }],
    });
    expect(fake.updates).toHaveLength(0);
  });
});

describe('deleteBudget', () => {
  it('deletes an existing budget', async () => {
    const { db, fake } = setup([OVERALL]);

    await expect(deleteBudget(db, 1)).resolves.toEqual({ ok: true, data: { id: 1 } });
    expect(fake.budgets).toHaveLength(0);
  });

  it('reports an unknown or malformed id', async () => {
    const missing = setup([OVERALL]);
    await expect(deleteBudget(missing.db, 99)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'id', messageKey: BUDGET_ERROR_KEYS.notFound }],
    });

    const invalid = setup([OVERALL]);
    await expect(deleteBudget(invalid.db, 0)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'id', messageKey: BUDGET_ERROR_KEYS.id }],
    });
  });

  it('maps a delete failure to one typed unexpected error', async () => {
    const { db, fake } = setup([OVERALL]);
    fake.failWrites = true;

    await expect(deleteBudget(db, 1)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: BUDGET_ERROR_KEYS.unexpected }],
    });
  });
});

function hasMessage(resource: unknown, key: string): boolean {
  let current: unknown = resource;
  for (const part of key.split('.')) {
    if (typeof current !== 'object' || current === null) return false;
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === 'string';
}

describe('budget error copy', () => {
  it('resolves every service message key in both resources', () => {
    for (const key of Object.values(BUDGET_ERROR_KEYS)) {
      expect({ key, en: hasMessage(en, key), ar: hasMessage(ar, key) }).toEqual({
        key,
        en: true,
        ar: true,
      });
    }
  });
});
