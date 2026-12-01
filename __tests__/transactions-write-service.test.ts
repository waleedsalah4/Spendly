import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  createTransaction,
  deleteTransaction,
  TRANSACTION_ERROR_KEYS,
  transactionMessageKeyFor,
  updateTransaction,
  type TransactionInput,
} from '@/services/transactions';

type Kind = 'expense' | 'income';
type Params = unknown[];

const VALID: TransactionInput = {
  kind: 'expense',
  amountMinor: 3500,
  date: '2026-11-21',
  description: 'Coffee',
  note: null,
  categoryId: 4,
  tagIds: [],
};

/**
 * In-memory stand-in for the statements the write service uses. Categories are
 * a lookup table, tags are a small id set, and transaction ids track whether an
 * UPDATE/DELETE matched.
 */
class FakeWriteDatabase {
  readonly calls: { sql: string; params: Params }[] = [];
  readonly categories = new Map<number, Kind>();
  readonly transactionIds = new Set<number>();
  readonly tagIds = new Set<number>([2, 3]);
  /** Simulates a SQLite failure at one step of a write use case. */
  failure: 'category' | 'insert' | 'update' | 'delete' | 'tagLink' | null = null;
  private nextId = 1;

  async getFirstAsync(sql: string, ...params: Params): Promise<unknown> {
    this.calls.push({ sql, params });
    if (this.failure === 'category') throw new Error('database is locked');
    if (!/FROM categories/.test(sql)) throw new Error(`Unexpected query: ${sql}`);
    const kind = this.categories.get(params[0] as number);
    return kind ? { kind } : null;
  }

  async getAllAsync(sql: string, ...params: Params): Promise<unknown[]> {
    this.calls.push({ sql, params });

    if (/FROM tags WHERE id IN/.test(sql)) {
      const ids = Array.isArray(params[0]) ? (params[0] as number[]) : [];
      return ids.filter((id) => this.tagIds.has(id)).map((id) => ({ id }));
    }

    throw new Error(`Unexpected query: ${sql}`);
  }

  /** The service owns the atomic scope; Jest does not need real rollback. */
  async withTransactionAsync(task: () => Promise<void>): Promise<void> {
    await task();
  }

  async runAsync(
    sql: string,
    ...params: Params
  ): Promise<{ changes: number; lastInsertRowId: number }> {
    this.calls.push({ sql, params });

    if (this.failure === 'insert' && /^INSERT INTO transactions/.test(sql)) {
      throw new Error('disk I/O error');
    }
    if (this.failure === 'update' && /^UPDATE transactions/.test(sql)) {
      throw new Error('database is locked');
    }
    if (this.failure === 'delete' && /^DELETE FROM transactions WHERE id/.test(sql)) {
      throw new Error('disk I/O error');
    }
    if (this.failure === 'tagLink' && /^INSERT INTO transaction_tags/.test(sql)) {
      throw new Error('disk I/O error');
    }

    if (/^INSERT INTO transactions/.test(sql)) {
      const id = this.nextId++;
      this.transactionIds.add(id);
      return { changes: 1, lastInsertRowId: id };
    }

    if (/^UPDATE transactions/.test(sql)) {
      const id = params[params.length - 1] as number;
      return { changes: this.transactionIds.has(id) ? 1 : 0, lastInsertRowId: 0 };
    }

    if (/^DELETE FROM transactions WHERE id/.test(sql)) {
      const id = params[0] as number;
      const existed = this.transactionIds.delete(id);
      return { changes: existed ? 1 : 0, lastInsertRowId: 0 };
    }

    if (/^(INSERT INTO transaction_tags|DELETE FROM transaction_tags)/.test(sql)) {
      return { changes: 1, lastInsertRowId: 0 };
    }

    throw new Error(`Unexpected statement: ${sql}`);
  }

  get writes() {
    return this.calls.filter((call) => /^(INSERT|UPDATE|DELETE)/.test(call.sql));
  }
}

function setup(categories: Record<number, Kind> = { 4: 'expense' }) {
  const fake = new FakeWriteDatabase();
  for (const [id, kind] of Object.entries(categories)) {
    fake.categories.set(Number(id), kind);
  }
  return { fake, db: fake as unknown as SQLiteDatabase };
}

describe('createTransaction', () => {
  it('inserts a validated entry and returns its generated id', async () => {
    const { fake, db } = setup();

    const result = await createTransaction(db, VALID);

    expect(result).toEqual({ ok: true, data: { id: 1 } });
    const [insert] = fake.writes;
    expect(insert?.sql).toContain('INSERT INTO transactions');
    expect(insert?.params.slice(0, 6)).toEqual(['expense', 3500, '2026-11-21', 'Coffee', null, 4]);
    expect(insert?.params[6]).toEqual(expect.any(String));
    expect(insert?.params[7]).toBe(insert?.params[6]);
  });

  it('applies the documented defaults for optional fields', async () => {
    const { fake, db } = setup();

    await expect(
      createTransaction(db, {
        kind: 'income',
        amountMinor: 500000,
        date: '2026-11-01',
      }),
    ).resolves.toEqual({ ok: true, data: { id: 1 } });

    const [insert] = fake.writes;
    expect(insert?.params.slice(3, 6)).toEqual(['', null, null]);
  });

  it('accepts an entry without a category', async () => {
    const { fake, db } = setup();
    const result = await createTransaction(db, { ...VALID, categoryId: null });

    expect(result.ok).toBe(true);
    expect(fake.calls.some((call) => /FROM categories/.test(call.sql))).toBe(false);
  });

  it('rejects a zero, negative, fractional, or non-numeric amount', async () => {
    for (const amountMinor of [0, -100, 12.5, '3500', Number.NaN]) {
      const { fake, db } = setup();
      const result = await createTransaction(db, { ...VALID, amountMinor });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.errors[0]?.field).toBe('amountMinor');
        expect(result.errors[0]?.messageKey).toBe(
          typeof amountMinor === 'number' && amountMinor <= 0
            ? TRANSACTION_ERROR_KEYS.amountPositive
            : TRANSACTION_ERROR_KEYS.amount,
        );
      }
      expect(fake.writes).toHaveLength(0);
    }
  });

  it('rejects malformed or impossible local dates', async () => {
    for (const date of ['2026-2-3', '2026-02-30', '2026-13-01', '2026-11-21T00:00:00Z', '']) {
      const { fake, db } = setup();
      const result = await createTransaction(db, { ...VALID, date });

      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors[0]?.field).toBe('date');
      expect(fake.writes).toHaveLength(0);
    }
  });

  it('accepts a real leap day', async () => {
    const { db } = setup();
    await expect(createTransaction(db, { ...VALID, date: '2024-02-29' })).resolves.toMatchObject({
      ok: true,
    });
  });

  it('rejects an unknown kind', async () => {
    const { fake, db } = setup();
    const result = await createTransaction(db, { ...VALID, kind: 'transfer' });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'kind', messageKey: TRANSACTION_ERROR_KEYS.kind }],
    });
    expect(fake.writes).toHaveLength(0);
  });

  it('rejects a category whose kind does not match the transaction', async () => {
    const { fake, db } = setup({ 9: 'income' });
    const result = await createTransaction(db, { ...VALID, categoryId: 9 });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'categoryId', messageKey: TRANSACTION_ERROR_KEYS.categoryKindMismatch }],
    });
    expect(fake.writes).toHaveLength(0);
  });

  it('rejects a category that does not exist', async () => {
    const { fake, db } = setup();
    const result = await createTransaction(db, { ...VALID, categoryId: 99 });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'categoryId', messageKey: TRANSACTION_ERROR_KEYS.categoryNotFound }],
    });
    expect(fake.writes).toHaveLength(0);
  });

  it('maps a failed insert to one typed unexpected error', async () => {
    const { fake, db } = setup();
    fake.failure = 'insert';

    await expect(createTransaction(db, VALID)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TRANSACTION_ERROR_KEYS.unexpected }],
    });
  });

  it('maps a failed category lookup to the same typed error', async () => {
    const { db, fake } = setup();
    fake.failure = 'category';

    await expect(createTransaction(db, VALID)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TRANSACTION_ERROR_KEYS.unexpected }],
    });
  });
});

describe('updateTransaction', () => {
  it('replaces the editable fields and stamps updated_at', async () => {
    const { fake, db } = setup();
    fake.transactionIds.add(5);

    const result = await updateTransaction(db, 5, {
      ...VALID,
      amountMinor: 4200,
      description: 'Lunch',
    });

    expect(result).toEqual({ ok: true, data: { id: 5 } });
    const [update] = fake.writes;
    expect(update?.sql).not.toContain('group_id');
    expect(update?.sql).not.toContain('recurring_id');
    expect(update?.sql).not.toContain('created_at');
    expect(update?.params.slice(0, 6)).toEqual(['expense', 4200, '2026-11-21', 'Lunch', null, 4]);
    expect(update?.params[6]).toEqual(expect.any(String));
    expect(update?.params[7]).toBe(5);
  });

  it('reports a missing transaction as not found', async () => {
    const { db } = setup();
    const result = await updateTransaction(db, 404, VALID);

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'id', messageKey: TRANSACTION_ERROR_KEYS.notFound }],
    });
  });

  it('rejects an invalid id before touching the database', async () => {
    for (const id of [0, -1, 1.5, '5']) {
      const { fake, db } = setup();
      const result = await updateTransaction(db, id, VALID);

      expect(result).toEqual({
        ok: false,
        errors: [{ field: 'id', messageKey: TRANSACTION_ERROR_KEYS.id }],
      });
      expect(fake.calls).toHaveLength(0);
    }
  });

  it('rejects invalid input without writing', async () => {
    const { fake, db } = setup();
    fake.transactionIds.add(5);

    const result = await updateTransaction(db, 5, { ...VALID, amountMinor: 0 });

    expect(result.ok).toBe(false);
    expect(fake.writes).toHaveLength(0);
  });

  it('maps a failed update to one typed unexpected error', async () => {
    const { fake, db } = setup();
    fake.transactionIds.add(5);
    fake.failure = 'update';

    await expect(updateTransaction(db, 5, VALID)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TRANSACTION_ERROR_KEYS.unexpected }],
    });
  });
});

describe('tag links', () => {
  it('links the selected tags when creating an entry', async () => {
    const { fake, db } = setup();

    await expect(createTransaction(db, { ...VALID, tagIds: [2, 3] })).resolves.toEqual({
      ok: true,
      data: { id: 1 },
    });

    const links = fake.writes.filter((call) => /^INSERT INTO transaction_tags/.test(call.sql));
    expect(links.map((call) => call.params)).toEqual([
      [1, 2],
      [1, 3],
    ]);
  });

  it('dedupes tag ids and skips the tag read when none are selected', async () => {
    const linked = setup();
    await createTransaction(linked.db, { ...VALID, tagIds: [2, 2, 3] });

    const links = linked.fake.writes.filter((call) =>
      /^INSERT INTO transaction_tags/.test(call.sql),
    );
    expect(links.map((call) => call.params[1])).toEqual([2, 3]);

    const none = setup();
    await createTransaction(none.db, VALID);
    expect(none.fake.calls.some((call) => /FROM tags WHERE id IN/.test(call.sql))).toBe(false);
  });

  it('rejects an unknown tag id without writing', async () => {
    const { fake, db } = setup();

    await expect(createTransaction(db, { ...VALID, tagIds: [2, 99] })).resolves.toEqual({
      ok: false,
      errors: [{ field: 'tagIds', messageKey: TRANSACTION_ERROR_KEYS.tagNotFound }],
    });
    expect(fake.writes).toHaveLength(0);
  });

  it('replaces the links on update and clears them when none are selected', async () => {
    const replaced = setup();
    replaced.fake.transactionIds.add(5);
    await updateTransaction(replaced.db, 5, { ...VALID, tagIds: [3] });

    const deletes = replaced.fake.writes.filter((call) =>
      /^DELETE FROM transaction_tags/.test(call.sql),
    );
    const inserts = replaced.fake.writes.filter((call) =>
      /^INSERT INTO transaction_tags/.test(call.sql),
    );
    expect(deletes[0]?.params).toEqual([5]);
    expect(inserts.map((call) => call.params)).toEqual([[5, 3]]);

    const cleared = setup();
    cleared.fake.transactionIds.add(5);
    await updateTransaction(cleared.db, 5, VALID);

    expect(
      cleared.fake.writes.some((call) => /^DELETE FROM transaction_tags/.test(call.sql)),
    ).toBe(true);
    expect(
      cleared.fake.writes.some((call) => /^INSERT INTO transaction_tags/.test(call.sql)),
    ).toBe(false);
  });

  it('maps a failed tag-link insert to one typed unexpected error', async () => {
    const { fake, db } = setup();
    fake.failure = 'tagLink';

    await expect(createTransaction(db, { ...VALID, tagIds: [2] })).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TRANSACTION_ERROR_KEYS.unexpected }],
    });
  });
});

describe('deleteTransaction', () => {
  it('deletes the matching row', async () => {
    const { fake, db } = setup();
    fake.transactionIds.add(7);

    await expect(deleteTransaction(db, 7)).resolves.toEqual({ ok: true, data: { id: 7 } });
    expect(fake.writes[0]?.params).toEqual([7]);
    expect(fake.transactionIds.has(7)).toBe(false);
  });

  it('reports a missing transaction as not found', async () => {
    const { db } = setup();
    const result = await deleteTransaction(db, 8);

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'id', messageKey: TRANSACTION_ERROR_KEYS.notFound }],
    });
  });

  it('rejects an invalid id before touching the database', async () => {
    const { fake, db } = setup();
    const result = await deleteTransaction(db, 0);

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'id', messageKey: TRANSACTION_ERROR_KEYS.id }],
    });
    expect(fake.calls).toHaveLength(0);
  });

  it('maps a failed delete to one typed unexpected error', async () => {
    const { fake, db } = setup();
    fake.transactionIds.add(7);
    fake.failure = 'delete';

    await expect(deleteTransaction(db, 7)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: TRANSACTION_ERROR_KEYS.unexpected }],
    });
  });
});

describe('transactionMessageKeyFor', () => {
  it('maps fields and zod codes to the service message keys', () => {
    expect(transactionMessageKeyFor('amountMinor', 'too_small')).toBe(
      TRANSACTION_ERROR_KEYS.amountPositive,
    );
    expect(transactionMessageKeyFor('amountMinor', 'invalid_type')).toBe(
      TRANSACTION_ERROR_KEYS.amount,
    );
    expect(transactionMessageKeyFor('date', 'invalid_format')).toBe(
      TRANSACTION_ERROR_KEYS.dateFormat,
    );
    expect(transactionMessageKeyFor('date', 'custom')).toBe(TRANSACTION_ERROR_KEYS.date);
    expect(transactionMessageKeyFor('kind', 'invalid_value')).toBe(TRANSACTION_ERROR_KEYS.kind);
    expect(transactionMessageKeyFor('categoryId', 'invalid_type')).toBe(
      TRANSACTION_ERROR_KEYS.category,
    );
    expect(transactionMessageKeyFor('unknown', 'invalid_type')).toBe(
      TRANSACTION_ERROR_KEYS.invalid,
    );
  });
});
