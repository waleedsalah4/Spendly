import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import { generateRecurringEntries, RECURRING_ERROR_KEYS } from '@/services/recurring';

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

function dbRow(rule: FakeRule) {
  return {
    id: rule.id,
    kind: rule.kind,
    amount_minor: rule.amountMinor,
    description: rule.description,
    category_id: rule.categoryId,
    category_name: null,
    category_color: null,
    frequency: rule.frequency,
    interval: rule.interval,
    start_date: rule.startDate,
    end_date: rule.endDate,
    last_generated: rule.lastGenerated,
    active: rule.active ? 1 : 0,
  };
}

class FakeGenerationDatabase {
  readonly calls: { sql: string; params: unknown[] }[] = [];
  readonly rules: FakeRule[];
  transactions = 0;
  failInsert = false;
  failCursor = false;
  private nextId = 1;

  constructor(rules: FakeRule[]) {
    this.rules = rules;
  }

  async getAllAsync(sql: string, ...params: unknown[]): Promise<unknown[]> {
    this.calls.push({ sql, params });
    if (/FROM recurring_rules r/.test(sql)) return this.rules.map(dbRow);
    throw new Error(`Unexpected query: ${sql}`);
  }

  async runAsync(
    sql: string,
    ...params: unknown[]
  ): Promise<{ changes: number; lastInsertRowId: number }> {
    this.calls.push({ sql, params });

    if (/^INSERT INTO transactions/.test(sql)) {
      if (this.failInsert) throw new Error('disk I/O error');
      return { changes: 1, lastInsertRowId: this.nextId++ };
    }

    if (/^UPDATE recurring_rules SET last_generated/.test(sql)) {
      if (this.failCursor) throw new Error('database is locked');
      const [date, id] = params as [string, number];
      const rule = this.rules.find((row) => row.id === id);
      if (!rule) return { changes: 0, lastInsertRowId: 0 };
      rule.lastGenerated = date;
      return { changes: 1, lastInsertRowId: 0 };
    }

    throw new Error(`Unexpected statement: ${sql}`);
  }

  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    this.transactions += 1;
    await task();
  }

  get inserts() {
    return this.calls.filter((call) => /^INSERT INTO transactions/.test(call.sql));
  }

  get cursorUpdates() {
    return this.calls.filter((call) => /^UPDATE recurring_rules SET last_generated/.test(call.sql));
  }
}

function setup(rules: FakeRule[]) {
  const fake = new FakeGenerationDatabase(rules);
  return { fake, db: fake as unknown as SQLiteDatabase };
}

function rule(overrides: Partial<FakeRule> = {}): FakeRule {
  return {
    id: 1,
    kind: 'expense',
    amountMinor: 500_000,
    description: 'Rent',
    categoryId: 4,
    frequency: 'monthly',
    interval: 1,
    startDate: '2026-01-31',
    endDate: null,
    lastGenerated: null,
    active: true,
    ...overrides,
  };
}

describe('generateRecurringEntries', () => {
  it('inserts every due entry with its rule link and advances the cursor', async () => {
    const { fake, db } = setup([rule()]);

    await expect(generateRecurringEntries(db, '2026-03-31')).resolves.toEqual({
      ok: true,
      data: { created: 3 },
    });

    expect(fake.transactions).toBe(1);
    expect(fake.inserts).toHaveLength(3);
    expect(fake.inserts[0]?.params.slice(0, 6)).toEqual([
      'expense',
      500_000,
      '2026-01-31',
      'Rent',
      null,
      4,
    ]);
    expect(fake.inserts[0]?.params[8]).toBe(1); // recurring_id
    expect(fake.inserts[2]?.params[2]).toBe('2026-03-31');
    expect(fake.inserts[0]?.params[6]).toEqual(expect.any(String));
    expect(fake.inserts[0]?.params[7]).toBe(fake.inserts[0]?.params[6]);
    expect(fake.cursorUpdates).toEqual([
      {
        sql: 'UPDATE recurring_rules SET last_generated = ? WHERE id = ?',
        params: ['2026-03-31', 1],
      },
    ]);
    expect(fake.rules[0]?.lastGenerated).toBe('2026-03-31');
  });

  it('is idempotent: a second run on the same date inserts nothing', async () => {
    const { fake, db } = setup([rule()]);

    await generateRecurringEntries(db, '2026-03-31');
    await expect(generateRecurringEntries(db, '2026-03-31')).resolves.toEqual({
      ok: true,
      data: { created: 0 },
    });

    expect(fake.inserts).toHaveLength(3);
    expect(fake.cursorUpdates).toHaveLength(1);
  });

  it('catches up a multi-year gap in one run', async () => {
    const { fake, db } = setup([rule({ startDate: '2024-01-31' })]);

    await expect(generateRecurringEntries(db, '2026-12-31')).resolves.toEqual({
      ok: true,
      data: { created: 36 },
    });

    expect(fake.inserts).toHaveLength(36);
    expect(fake.inserts[1]?.params[2]).toBe('2024-02-29'); // leap February
    expect(fake.inserts[35]?.params[2]).toBe('2026-12-31');
    expect(fake.rules[0]?.lastGenerated).toBe('2026-12-31');
  });

  it('skips an inactive rule and leaves its cursor alone', async () => {
    const { fake, db } = setup([rule({ active: false, lastGenerated: '2026-01-31' })]);

    await expect(generateRecurringEntries(db, '2026-12-31')).resolves.toEqual({
      ok: true,
      data: { created: 0 },
    });

    expect(fake.inserts).toHaveLength(0);
    expect(fake.cursorUpdates).toHaveLength(0);
    expect(fake.rules[0]?.lastGenerated).toBe('2026-01-31');
  });

  it('advances each rule to its own latest date and keeps same-day entries', async () => {
    const { fake, db } = setup([
      rule({ id: 1, description: 'Rent' }),
      rule({
        id: 2,
        description: 'Cleaning',
        frequency: 'weekly',
        startDate: '2026-02-01',
      }),
    ]);

    await expect(generateRecurringEntries(db, '2026-02-28')).resolves.toEqual({
      ok: true,
      data: { created: 6 },
    });

    expect(fake.cursorUpdates.map((call) => call.params)).toEqual([
      ['2026-02-28', 1],
      ['2026-02-22', 2],
    ]);
    expect(fake.inserts.map((call) => call.params[2])).toEqual([
      '2026-01-31',
      '2026-02-01',
      '2026-02-08',
      '2026-02-15',
      '2026-02-22',
      '2026-02-28',
    ]);
  });

  it('does nothing when no rule is due', async () => {
    const { fake, db } = setup([rule({ startDate: '2027-01-31' })]);

    await expect(generateRecurringEntries(db, '2026-12-31')).resolves.toEqual({
      ok: true,
      data: { created: 0 },
    });

    expect(fake.transactions).toBe(1);
    expect(fake.calls.filter((call) => !/SELECT/.test(call.sql))).toHaveLength(0);
  });

  it('rejects an invalid up-to date before opening a transaction', async () => {
    for (const date of ['2026-02-30', '01/12/2026', '']) {
      const { fake, db } = setup([rule()]);

      await expect(generateRecurringEntries(db, date)).resolves.toEqual({
        ok: false,
        errors: [{ field: 'upToDate', messageKey: RECURRING_ERROR_KEYS.date }],
      });
      expect(fake.transactions).toBe(0);
      expect(fake.inserts).toHaveLength(0);
    }
  });

  it('reports an insert failure as one typed unexpected error', async () => {
    const { fake, db } = setup([rule()]);
    fake.failInsert = true;

    await expect(generateRecurringEntries(db, '2026-03-31')).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: RECURRING_ERROR_KEYS.unexpected }],
    });
    expect(fake.rules[0]?.lastGenerated).toBeNull();
  });

  it('reports a cursor failure as one typed unexpected error', async () => {
    const { fake, db } = setup([rule()]);
    fake.failCursor = true;

    await expect(generateRecurringEntries(db, '2026-03-31')).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: RECURRING_ERROR_KEYS.unexpected }],
    });
    expect(fake.rules[0]?.lastGenerated).toBeNull();
  });
});
