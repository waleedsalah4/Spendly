import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  createRecurringRule,
  deleteRecurringRule,
  readRecurringRule,
  readRecurringRules,
  RECURRING_ERROR_KEYS,
  setRecurringRuleActive,
  updateRecurringRule,
} from '@/services/recurring';

type FakeKind = 'expense' | 'income';
type FakeFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface FakeRule {
  id: number;
  kind: FakeKind;
  amountMinor: number;
  description: string;
  categoryId: number | null;
  frequency: FakeFrequency;
  interval: number;
  startDate: string;
  endDate: string | null;
  lastGenerated: string | null;
  active: boolean;
}

interface FakeCategory {
  kind: FakeKind;
  name: string;
  color: string;
}

const CATEGORIES = new Map<number, FakeCategory>([
  [1, { kind: 'expense', name: 'Housing', color: '#111111' }],
  [2, { kind: 'income', name: 'Salary', color: '#222222' }],
]);

function dbRow(rule: FakeRule) {
  const category = rule.categoryId === null ? undefined : CATEGORIES.get(rule.categoryId);

  return {
    id: rule.id,
    kind: rule.kind,
    amount_minor: rule.amountMinor,
    description: rule.description,
    category_id: rule.categoryId,
    category_name: category?.name ?? null,
    category_color: category?.color ?? null,
    frequency: rule.frequency,
    interval: rule.interval,
    start_date: rule.startDate,
    end_date: rule.endDate,
    last_generated: rule.lastGenerated,
    active: rule.active ? 1 : 0,
  };
}

class FakeRecurringDatabase {
  readonly calls: { sql: string; params: unknown[] }[] = [];
  readonly rules: FakeRule[];
  failWrites = false;
  private nextId: number;

  constructor(rules: FakeRule[] = []) {
    this.rules = rules;
    this.nextId = Math.max(0, ...rules.map((rule) => rule.id)) + 1;
  }

  async getAllAsync(sql: string, ...params: unknown[]): Promise<unknown[]> {
    this.calls.push({ sql, params });
    if (/FROM recurring_rules r/.test(sql)) {
      return this.rules.map(dbRow);
    }
    throw new Error(`Unexpected query: ${sql}`);
  }

  async getFirstAsync(sql: string, ...params: unknown[]): Promise<unknown> {
    this.calls.push({ sql, params });

    if (/FROM categories WHERE id = \?/.test(sql)) {
      const category = CATEGORIES.get(params[0] as number);
      return category ? { kind: category.kind } : null;
    }

    if (/FROM recurring_rules r/.test(sql) && /WHERE r\.id = \?/.test(sql)) {
      const rule = this.rules.find((row) => row.id === params[0]);
      return rule ? dbRow(rule) : null;
    }

    throw new Error(`Unexpected query: ${sql}`);
  }

  async runAsync(
    sql: string,
    ...params: unknown[]
  ): Promise<{ changes: number; lastInsertRowId: number }> {
    this.calls.push({ sql, params });
    if (this.failWrites) throw new Error('disk I/O error');

    if (/^INSERT INTO recurring_rules/.test(sql)) {
      const id = this.nextId++;
      this.rules.push({
        id,
        kind: params[0] as FakeKind,
        amountMinor: params[1] as number,
        description: params[2] as string,
        categoryId: params[3] as number | null,
        frequency: params[4] as FakeFrequency,
        interval: params[5] as number,
        startDate: params[6] as string,
        endDate: params[7] as string | null,
        lastGenerated: null,
        active: params[8] === 1,
      });
      return { changes: 1, lastInsertRowId: id };
    }

    if (/^UPDATE recurring_rules\s+SET kind/.test(sql)) {
      const rule = this.rules.find((row) => row.id === params[9]);
      if (!rule) return { changes: 0, lastInsertRowId: 0 };

      Object.assign(rule, {
        kind: params[0],
        amountMinor: params[1],
        description: params[2],
        categoryId: params[3],
        frequency: params[4],
        interval: params[5],
        startDate: params[6],
        endDate: params[7],
        active: params[8] === 1,
      });
      return { changes: 1, lastInsertRowId: 0 };
    }

    if (/^UPDATE recurring_rules SET active/.test(sql)) {
      const rule = this.rules.find((row) => row.id === params[1]);
      if (!rule) return { changes: 0, lastInsertRowId: 0 };
      rule.active = params[0] === 1;
      return { changes: 1, lastInsertRowId: 0 };
    }

    if (/^UPDATE recurring_rules SET last_generated/.test(sql)) {
      const rule = this.rules.find((row) => row.id === params[1]);
      if (!rule) return { changes: 0, lastInsertRowId: 0 };
      rule.lastGenerated = params[0] as string;
      return { changes: 1, lastInsertRowId: 0 };
    }

    if (/^DELETE FROM recurring_rules WHERE id/.test(sql)) {
      const index = this.rules.findIndex((row) => row.id === params[0]);
      if (index === -1) return { changes: 0, lastInsertRowId: 0 };
      this.rules.splice(index, 1);
      return { changes: 1, lastInsertRowId: 0 };
    }

    throw new Error(`Unexpected statement: ${sql}`);
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    await task();
  }

  get inserts() {
    return this.calls.filter((call) => /^INSERT INTO recurring_rules/.test(call.sql));
  }

  get updates() {
    return this.calls.filter((call) => /^UPDATE recurring_rules/.test(call.sql));
  }
}

function setup(rules: FakeRule[] = []) {
  const fake = new FakeRecurringDatabase(rules);
  return { fake, db: fake as unknown as SQLiteDatabase };
}

const VALID = {
  kind: 'expense' as const,
  amountMinor: 2500,
  description: 'Rent',
  categoryId: 1,
  frequency: 'monthly' as const,
  interval: 1,
  startDate: '2026-12-01',
  endDate: null,
  active: true,
};

const RULE: FakeRule = {
  id: 7,
  kind: 'expense',
  amountMinor: 2500,
  description: 'Rent',
  categoryId: 1,
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-12-01',
  endDate: null,
  lastGenerated: '2026-12-01',
  active: true,
};

describe('readRecurringRules', () => {
  it('maps rules with their category and keeps active rules first', async () => {
    const { fake, db } = setup([RULE]);

    await expect(readRecurringRules(db)).resolves.toEqual([
      {
        id: 7,
        kind: 'expense',
        amountMinor: 2500,
        description: 'Rent',
        categoryId: 1,
        categoryName: 'Housing',
        categoryColor: '#111111',
        frequency: 'monthly',
        interval: 1,
        startDate: '2026-12-01',
        endDate: null,
        lastGenerated: '2026-12-01',
        active: true,
      },
    ]);
    expect(fake.calls[0]?.sql).toContain('ORDER BY r.active DESC, r.start_date ASC, r.id ASC');
  });
});

describe('readRecurringRule', () => {
  it('returns one mapped rule', async () => {
    const { db } = setup([RULE]);

    const rule = await readRecurringRule(db, 7);

    expect(rule?.categoryName).toBe('Housing');
    expect(rule?.active).toBe(true);
  });

  it('returns null for an unknown id and never queries a malformed one', async () => {
    const { fake, db } = setup([RULE]);

    await expect(readRecurringRule(db, 99)).resolves.toBeNull();
    const callsAfterUnknown = fake.calls.length;

    for (const id of [0, -1, 1.5, Number.NaN]) {
      await expect(readRecurringRule(db, id)).resolves.toBeNull();
    }
    expect(fake.calls).toHaveLength(callsAfterUnknown);
  });
});

describe('createRecurringRule', () => {
  it('applies the defaults and inserts the rule', async () => {
    const { fake, db } = setup();

    await expect(
      createRecurringRule(db, {
        kind: 'expense',
        amountMinor: 1200,
        frequency: 'daily',
        startDate: '2026-12-01',
      }),
    ).resolves.toEqual({ ok: true, data: { id: 1 } });

    expect(fake.inserts[0]?.params).toEqual([
      'expense',
      1200,
      '',
      null,
      'daily',
      1,
      '2026-12-01',
      null,
      1,
    ]);
  });

  it('inserts every provided field', async () => {
    const { fake, db } = setup();

    await expect(createRecurringRule(db, VALID)).resolves.toEqual({
      ok: true,
      data: { id: 1 },
    });

    expect(fake.inserts[0]?.params).toEqual([
      'expense',
      2500,
      'Rent',
      1,
      'monthly',
      1,
      '2026-12-01',
      null,
      1,
    ]);
  });

  it('rejects invalid fields with their stable message keys', async () => {
    const cases: { patch: Record<string, unknown>; field: string; key: string }[] = [
      { patch: { kind: 'transfer' }, field: 'kind', key: RECURRING_ERROR_KEYS.kind },
      { patch: { amountMinor: 0 }, field: 'amountMinor', key: RECURRING_ERROR_KEYS.amountPositive },
      {
        patch: { amountMinor: -500 },
        field: 'amountMinor',
        key: RECURRING_ERROR_KEYS.amountPositive,
      },
      { patch: { amountMinor: 12.5 }, field: 'amountMinor', key: RECURRING_ERROR_KEYS.amount },
      { patch: { startDate: '2026-02-30' }, field: 'startDate', key: RECURRING_ERROR_KEYS.date },
      {
        patch: { startDate: '01/12/2026' },
        field: 'startDate',
        key: RECURRING_ERROR_KEYS.dateFormat,
      },
      {
        patch: { endDate: '2026-11-30' },
        field: 'endDate',
        key: RECURRING_ERROR_KEYS.endDateOrder,
      },
      { patch: { frequency: 'hourly' }, field: 'frequency', key: RECURRING_ERROR_KEYS.frequency },
      { patch: { interval: 0 }, field: 'interval', key: RECURRING_ERROR_KEYS.interval },
      { patch: { categoryId: 0 }, field: 'categoryId', key: RECURRING_ERROR_KEYS.category },
    ];

    for (const { patch, field, key } of cases) {
      const { fake, db } = setup();
      const result = await createRecurringRule(db, { ...VALID, ...patch });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0]).toEqual({ field, messageKey: key });
      }
      expect(fake.inserts).toHaveLength(0);
    }
  });

  it('requires an existing category of the same kind', async () => {
    const missing = setup();
    await expect(createRecurringRule(missing.db, { ...VALID, categoryId: 99 })).resolves.toEqual({
      ok: false,
      errors: [{ field: 'categoryId', messageKey: RECURRING_ERROR_KEYS.categoryNotFound }],
    });

    const mismatch = setup();
    await expect(createRecurringRule(mismatch.db, { ...VALID, categoryId: 2 })).resolves.toEqual({
      ok: false,
      errors: [{ field: 'categoryId', messageKey: RECURRING_ERROR_KEYS.categoryKindMismatch }],
    });
  });

  it('maps a database failure to one typed unexpected error', async () => {
    const { fake, db } = setup();
    fake.failWrites = true;

    await expect(createRecurringRule(db, VALID)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: RECURRING_ERROR_KEYS.unexpected }],
    });
  });
});

describe('updateRecurringRule', () => {
  it('replaces the editable fields and leaves last_generated alone', async () => {
    const { fake, db } = setup([RULE]);

    await expect(
      updateRecurringRule(db, 7, { ...VALID, description: 'Rent 2027', active: false }),
    ).resolves.toEqual({ ok: true, data: { id: 7 } });

    expect(fake.updates[0]?.sql).not.toContain('last_generated');
    expect(fake.rules[0]?.description).toBe('Rent 2027');
    expect(fake.rules[0]?.active).toBe(false);
    expect(fake.rules[0]?.lastGenerated).toBe('2026-12-01');
  });

  it('reports an invalid or unknown id as a typed error', async () => {
    const invalid = setup([RULE]);
    await expect(updateRecurringRule(invalid.db, 0, VALID)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'id', messageKey: RECURRING_ERROR_KEYS.id }],
    });

    const missing = setup([RULE]);
    await expect(updateRecurringRule(missing.db, 99, VALID)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'id', messageKey: RECURRING_ERROR_KEYS.notFound }],
    });
    expect(missing.fake.updates).toHaveLength(0);
  });

  it('advances the cursor past a paused period when it is re-enabled', async () => {
    const paused: FakeRule = {
      ...RULE,
      active: false,
      startDate: '2026-01-31',
      lastGenerated: '2026-01-31',
    };
    const { fake, db } = setup([paused]);

    await expect(
      updateRecurringRule(
        db,
        7,
        { ...VALID, startDate: '2026-01-31', active: true },
        '2026-04-15',
      ),
    ).resolves.toEqual({ ok: true, data: { id: 7 } });

    expect(fake.rules[0]?.active).toBe(true);
    expect(fake.rules[0]?.lastGenerated).toBe('2026-03-31');
    expect(fake.updates[fake.updates.length - 1]?.sql).toContain('last_generated');
  });

  it('keeps today due when a paused rule is re-enabled on an occurrence', async () => {
    const paused: FakeRule = {
      ...RULE,
      active: false,
      startDate: '2026-01-31',
      lastGenerated: '2026-01-31',
    };
    const { fake, db } = setup([paused]);

    await updateRecurringRule(
      db,
      7,
      { ...VALID, startDate: '2026-01-31', active: true },
      '2026-03-31',
    );

    // The generator may still create 2026-03-31; only earlier dates are consumed.
    expect(fake.rules[0]?.lastGenerated).toBe('2026-02-28');
  });
});

describe('setRecurringRuleActive', () => {
  it('toggles only the active flag', async () => {
    const { fake, db } = setup([RULE]);

    await expect(setRecurringRuleActive(db, 7, false)).resolves.toEqual({
      ok: true,
      data: { id: 7 },
    });

    expect(fake.updates[0]?.sql).toContain('SET active = ?');
    expect(fake.updates).toHaveLength(1);
    expect(fake.rules[0]?.active).toBe(false);
  });

  it('advances the cursor when re-enabling a paused rule', async () => {
    const paused: FakeRule = {
      ...RULE,
      active: false,
      startDate: '2026-01-31',
      lastGenerated: '2026-01-31',
    };
    const { fake, db } = setup([paused]);

    await expect(setRecurringRuleActive(db, 7, true, '2026-04-15')).resolves.toEqual({
      ok: true,
      data: { id: 7 },
    });

    expect(fake.rules[0]?.active).toBe(true);
    expect(fake.rules[0]?.lastGenerated).toBe('2026-03-31');
  });

  it('rejects a non-boolean flag and unknown rules', async () => {
    const invalid = setup([RULE]);
    await expect(setRecurringRuleActive(invalid.db, 7, 'yes')).resolves.toEqual({
      ok: false,
      errors: [{ field: 'active', messageKey: RECURRING_ERROR_KEYS.invalid }],
    });

    const missing = setup([RULE]);
    await expect(setRecurringRuleActive(missing.db, 99, false)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'id', messageKey: RECURRING_ERROR_KEYS.notFound }],
    });
  });
});

describe('deleteRecurringRule', () => {
  it('deletes an existing rule', async () => {
    const { db } = setup([RULE]);

    await expect(deleteRecurringRule(db, 7)).resolves.toEqual({
      ok: true,
      data: { id: 7 },
    });
  });

  it('reports an unknown or malformed id', async () => {
    const missing = setup([RULE]);
    await expect(deleteRecurringRule(missing.db, 99)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'id', messageKey: RECURRING_ERROR_KEYS.notFound }],
    });

    const invalid = setup([RULE]);
    await expect(deleteRecurringRule(invalid.db, 0)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'id', messageKey: RECURRING_ERROR_KEYS.id }],
    });
  });
});
