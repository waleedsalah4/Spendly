import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  CATEGORY_ERROR_KEYS,
  categoryMessageKeyFor,
  createCategory,
  type CategoryInput,
} from '@/services/categories';

type Kind = 'expense' | 'income';
type Params = unknown[];

const VALID: CategoryInput = {
  name: 'Coffee',
  kind: 'expense',
  parentId: 1,
  color: '#b45309',
};

/**
 * In-memory stand-in for the two statements the category write service uses.
 * Parents are a lookup table; inserts only need to return a generated id.
 */
class FakeCategoryDatabase {
  readonly calls: { sql: string; params: Params }[] = [];
  readonly categories = new Map<number, { parentId: number | null; kind: Kind }>();
  /** Simulates a SQLite failure at one step of the write use case. */
  failure: 'parent' | 'insert' | null = null;
  private nextId = 1;

  async getFirstAsync(sql: string, ...params: Params): Promise<unknown> {
    this.calls.push({ sql, params });
    if (this.failure === 'parent') throw new Error('database is locked');
    if (!/^SELECT .*FROM categories/.test(sql)) throw new Error(`Unexpected query: ${sql}`);

    const row = this.categories.get(params[0] as number);
    return row ? { id: params[0], parent_id: row.parentId, kind: row.kind } : null;
  }

  async runAsync(
    sql: string,
    ...params: Params
  ): Promise<{ changes: number; lastInsertRowId: number }> {
    this.calls.push({ sql, params });

    if (this.failure === 'insert' && /^INSERT INTO categories/.test(sql)) {
      throw new Error('disk I/O error');
    }
    if (/^INSERT INTO categories/.test(sql)) {
      const id = this.nextId++;
      return { changes: 1, lastInsertRowId: id };
    }

    throw new Error(`Unexpected statement: ${sql}`);
  }

  get writes() {
    return this.calls.filter((call) => /^(INSERT|UPDATE|DELETE)/.test(call.sql));
  }
}

function setup(categories: Record<number, { parentId: number | null; kind: Kind }> = {}) {
  const fake = new FakeCategoryDatabase();
  for (const [id, row] of Object.entries(categories)) {
    fake.categories.set(Number(id), row);
  }
  return { fake, db: fake as unknown as SQLiteDatabase };
}

describe('createCategory', () => {
  it('inserts a validated top-level category and normalizes its colour', async () => {
    const { fake, db } = setup();

    const result = await createCategory(db, {
      name: '  Travel  ',
      kind: 'expense',
      color: '#3B82F6',
    });

    expect(result).toEqual({ ok: true, data: { id: 1 } });
    const [insert] = fake.writes;
    expect(insert?.sql).toContain('INSERT INTO categories');
    expect(insert?.params.slice(0, 4)).toEqual(['Travel', null, 'expense', '#3b82f6']);
    expect(insert?.params.slice(4)).toEqual(['expense', null]);
  });

  it('inserts a child under a valid top-level parent', async () => {
    const { fake, db } = setup({ 1: { parentId: null, kind: 'expense' } });

    const result = await createCategory(db, VALID);

    expect(result).toEqual({ ok: true, data: { id: 1 } });
    expect(fake.calls[0]?.params).toEqual([1]);
    const [insert] = fake.writes;
    expect(insert?.params.slice(0, 2)).toEqual(['Coffee', 1]);
  });

  it('does not look up a parent for a top-level category', async () => {
    const { fake, db } = setup();

    await createCategory(db, { name: 'Travel', kind: 'expense', color: '#3b82f6' });

    expect(fake.calls.some((call) => /^SELECT/.test(call.sql))).toBe(false);
  });

  it('rejects an empty or whitespace-only name', async () => {
    for (const name of ['', '   ']) {
      const { fake, db } = setup();
      const result = await createCategory(db, { ...VALID, name });

      expect(result).toEqual({
        ok: false,
        errors: [{ field: 'name', messageKey: CATEGORY_ERROR_KEYS.name }],
      });
      expect(fake.writes).toHaveLength(0);
    }
  });

  it('rejects a name longer than 60 characters', async () => {
    const { fake, db } = setup();
    const result = await createCategory(db, { ...VALID, name: 'a'.repeat(61) });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'name', messageKey: CATEGORY_ERROR_KEYS.nameLength }],
    });
    expect(fake.writes).toHaveLength(0);
  });

  it('rejects invalid colours and kinds', async () => {
    for (const color of ['red', '#fff', '#12345g']) {
      const { fake, db } = setup();
      const result = await createCategory(db, { ...VALID, color });

      expect(result).toEqual({
        ok: false,
        errors: [{ field: 'color', messageKey: CATEGORY_ERROR_KEYS.color }],
      });
      expect(fake.writes).toHaveLength(0);
    }

    for (const kind of ['transfer', 'Expense']) {
      const { fake, db } = setup();
      const result = await createCategory(db, { ...VALID, kind });

      expect(result).toEqual({
        ok: false,
        errors: [{ field: 'kind', messageKey: CATEGORY_ERROR_KEYS.kind }],
      });
      expect(fake.writes).toHaveLength(0);
    }
  });

  it('rejects an invalid parent id before touching the database', async () => {
    for (const parentId of [0, -1, 1.5, '1']) {
      const { fake, db } = setup();
      const result = await createCategory(db, { ...VALID, parentId });

      expect(result).toEqual({
        ok: false,
        errors: [{ field: 'parentId', messageKey: CATEGORY_ERROR_KEYS.parent }],
      });
      expect(fake.calls).toHaveLength(0);
    }
  });

  it('reports a parent that does not exist', async () => {
    const { fake, db } = setup();

    const result = await createCategory(db, VALID);

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'parentId', messageKey: CATEGORY_ERROR_KEYS.parentNotFound }],
    });
    expect(fake.writes).toHaveLength(0);
  });

  it('rejects a parent of the other kind', async () => {
    const { fake, db } = setup({ 9: { parentId: null, kind: 'income' } });

    const result = await createCategory(db, { ...VALID, parentId: 9 });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'parentId', messageKey: CATEGORY_ERROR_KEYS.parentKind }],
    });
    expect(fake.writes).toHaveLength(0);
  });

  it('rejects a subcategory as a parent', async () => {
    const { fake, db } = setup({
      1: { parentId: null, kind: 'expense' },
      2: { parentId: 1, kind: 'expense' },
    });

    const result = await createCategory(db, { ...VALID, parentId: 2 });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'parentId', messageKey: CATEGORY_ERROR_KEYS.parentDepth }],
    });
    expect(fake.writes).toHaveLength(0);
  });

  it('maps a failed parent lookup to one typed unexpected error', async () => {
    const { fake, db } = setup({ 1: { parentId: null, kind: 'expense' } });
    fake.failure = 'parent';

    await expect(createCategory(db, VALID)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.unexpected }],
    });
  });

  it('maps a failed insert to one typed unexpected error', async () => {
    const { fake, db } = setup({ 1: { parentId: null, kind: 'expense' } });
    fake.failure = 'insert';

    await expect(createCategory(db, VALID)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.unexpected }],
    });
  });
});

describe('categoryMessageKeyFor', () => {
  it('maps fields and zod codes to the service message keys', () => {
    expect(categoryMessageKeyFor('name', 'too_big')).toBe(CATEGORY_ERROR_KEYS.nameLength);
    expect(categoryMessageKeyFor('name', 'too_small')).toBe(CATEGORY_ERROR_KEYS.name);
    expect(categoryMessageKeyFor('kind', 'invalid_value')).toBe(CATEGORY_ERROR_KEYS.kind);
    expect(categoryMessageKeyFor('parentId', 'invalid_type')).toBe(CATEGORY_ERROR_KEYS.parent);
    expect(categoryMessageKeyFor('color', 'invalid_format')).toBe(CATEGORY_ERROR_KEYS.color);
    expect(categoryMessageKeyFor('unknown', 'invalid_type')).toBe(CATEGORY_ERROR_KEYS.invalid);
  });
});
