import { describe, expect, it } from '@jest/globals';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  CATEGORY_ERROR_KEYS,
  archiveCategory,
  restoreCategory,
  updateCategory,
  type CategoryInput,
} from '@/services/categories';

type Kind = 'expense' | 'income';

interface Row {
  id: number;
  name: string;
  parentId: number | null;
  kind: Kind;
  color: string;
  sortOrder: number;
  archived: boolean;
}

const INPUT: CategoryInput = {
  name: 'Coffee',
  kind: 'expense',
  parentId: 1,
  color: '#3b82f6',
};

class FakeManageDatabase {
  readonly rows = new Map<number, Row>();
  failure: 'read' | 'children' | 'update' | 'archive' | 'restore' | null = null;
  nextSort = 5;

  private dbRow(row: Row) {
    return {
      id: row.id,
      name: row.name,
      parent_id: row.parentId,
      kind: row.kind,
      color: row.color,
      icon: null,
      sort_order: row.sortOrder,
      archived: row.archived ? 1 : 0,
    };
  }

  async getFirstAsync(sql: string, ...params: unknown[]): Promise<unknown> {
    if (this.failure === 'read' && sql.includes('SELECT id, name, parent_id')) {
      throw new Error('database is locked');
    }
    if (this.failure === 'children' && sql.includes('COUNT(*) AS count')) {
      throw new Error('database is locked');
    }

    if (sql.includes('SELECT parent_id FROM categories')) {
      const row = this.rows.get(Number(params[0]));
      return row && row.archived ? { parent_id: row.parentId } : null;
    }

    if (sql.includes('p.name AS parent_name')) {
      const row = this.rows.get(Number(params[0]));
      if (!row || !row.archived) return null;
      const parent = row.parentId === null ? null : this.rows.get(row.parentId);
      return { ...this.dbRow(row), parent_name: parent?.name ?? null };
    }

    if (sql.includes('COUNT(*) AS count')) {
      let count = 0;
      for (const row of this.rows.values()) {
        if (row.parentId === params[0] && !row.archived) count += 1;
      }
      return { count };
    }

    if (sql.includes('COALESCE(MAX(sort_order)')) {
      return { next: this.nextSort };
    }

    const row = this.rows.get(Number(params[0]));
    if (!row || row.archived) return null;

    if (sql.includes('SELECT id, name, parent_id')) return this.dbRow(row);
    if (sql.includes('SELECT id, parent_id, kind')) {
      return { id: row.id, parent_id: row.parentId, kind: row.kind };
    }

    throw new Error(`Unexpected query: ${sql}`);
  }

  async runAsync(
    sql: string,
    ...params: unknown[]
  ): Promise<{ changes: number; lastInsertRowId: number }> {
    if (this.failure === 'update' && sql.includes('SET name = ?')) {
      throw new Error('disk I/O error');
    }
    if (this.failure === 'archive' && sql.includes('SET archived = 1')) {
      throw new Error('disk I/O error');
    }
    if (this.failure === 'restore' && sql.includes('SET archived = 0')) {
      throw new Error('disk I/O error');
    }

    if (sql.includes('SET name = ?')) {
      const row = this.rows.get(Number(params[4]));
      if (!row || row.archived) return { changes: 0, lastInsertRowId: 0 };

      row.name = String(params[0]);
      row.parentId = params[1] as number | null;
      row.color = String(params[2]);
      if (params[3] !== null) row.sortOrder = Number(params[3]);
      return { changes: 1, lastInsertRowId: 0 };
    }

    if (sql.includes('SET archived = 1 WHERE parent_id = ?')) {
      let changes = 0;
      for (const row of this.rows.values()) {
        if (row.parentId === params[0] && !row.archived) {
          row.archived = true;
          changes += 1;
        }
      }
      return { changes, lastInsertRowId: 0 };
    }

    if (sql.includes('SET archived = 1 WHERE id = ?')) {
      const row = this.rows.get(Number(params[0]));
      if (!row || row.archived) return { changes: 0, lastInsertRowId: 0 };
      row.archived = true;
      return { changes: 1, lastInsertRowId: 0 };
    }

    if (sql.includes('SET archived = 0 WHERE parent_id = ?')) {
      let changes = 0;
      for (const row of this.rows.values()) {
        if (row.parentId === params[0] && row.archived) {
          row.archived = false;
          changes += 1;
        }
      }
      return { changes, lastInsertRowId: 0 };
    }

    if (sql.includes('SET archived = 0 WHERE id = ?')) {
      const row = this.rows.get(Number(params[0]));
      if (!row || !row.archived) return { changes: 0, lastInsertRowId: 0 };
      row.archived = false;
      return { changes: 1, lastInsertRowId: 0 };
    }

    throw new Error(`Unexpected statement: ${sql}`);
  }

  async withTransactionAsync<T>(task: () => Promise<T>): Promise<T> {
    return task();
  }
}

function setup(
  rows: Array<{ id: number; parentId: number | null; kind?: Kind; archived?: boolean }> = [],
) {
  const fake = new FakeManageDatabase();
  for (const input of rows) {
    fake.rows.set(input.id, {
      id: input.id,
      name: `Category ${input.id}`,
      parentId: input.parentId,
      kind: input.kind ?? 'expense',
      color: '#118b70',
      sortOrder: input.id,
      archived: input.archived ?? false,
    });
  }
  return { fake, db: fake as unknown as SQLiteDatabase };
}

describe('updateCategory', () => {
  it('updates name, colour and parent, and keeps the sort order when the parent is unchanged', async () => {
    const { fake, db } = setup([{ id: 1, parentId: null }]);
    fake.rows.set(2, {
      id: 2,
      name: 'Old',
      parentId: 1,
      kind: 'expense',
      color: '#000000',
      sortOrder: 3,
      archived: false,
    });

    const result = await updateCategory(db, 2, { ...INPUT, name: '  Coffee  ' });

    expect(result).toEqual({ ok: true, data: { id: 2 } });
    expect(fake.rows.get(2)).toMatchObject({
      name: 'Coffee',
      parentId: 1,
      color: '#3b82f6',
      sortOrder: 3,
    });
  });

  it('moves a category under a new parent and takes the next sibling position', async () => {
    const { fake, db } = setup([
      { id: 1, parentId: null },
      { id: 3, parentId: null },
    ]);

    const result = await updateCategory(db, 3, { ...INPUT, parentId: 1 });

    expect(result).toEqual({ ok: true, data: { id: 3 } });
    expect(fake.rows.get(3)).toMatchObject({ parentId: 1, sortOrder: 5 });
  });

  it('rejects a category as its own parent', async () => {
    const { db } = setup([{ id: 1, parentId: null }]);

    const result = await updateCategory(db, 1, { ...INPUT, parentId: 1 });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'parentId', messageKey: CATEGORY_ERROR_KEYS.parentSelf }],
    });
  });

  it('rejects making a parent with children into a subcategory', async () => {
    const { db } = setup([
      { id: 1, parentId: null },
      { id: 2, parentId: 1 },
      { id: 3, parentId: null },
    ]);

    const result = await updateCategory(db, 1, { ...INPUT, parentId: 3 });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'parentId', messageKey: CATEGORY_ERROR_KEYS.parentChildren }],
    });
  });

  it('rejects a kind change', async () => {
    const { db } = setup([{ id: 1, parentId: null }]);

    const result = await updateCategory(db, 1, { ...INPUT, parentId: null, kind: 'income' });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'kind', messageKey: CATEGORY_ERROR_KEYS.kind }],
    });
  });

  it('rejects a parent of the other kind', async () => {
    const { db } = setup([
      { id: 1, parentId: null, kind: 'income' },
      { id: 2, parentId: null },
    ]);

    const result = await updateCategory(db, 2, { ...INPUT, parentId: 1 });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'parentId', messageKey: CATEGORY_ERROR_KEYS.parentKind }],
    });
  });

  it('reports a missing category', async () => {
    const { db } = setup();

    const result = await updateCategory(db, 99, INPUT);

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.notFound }],
    });
  });

  it('maps a failed read to the unexpected error', async () => {
    const { fake, db } = setup([{ id: 1, parentId: null }]);
    fake.failure = 'read';

    await expect(updateCategory(db, 1, { ...INPUT, parentId: null })).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.unexpected }],
    });
  });

  it('maps a failed update to the unexpected error', async () => {
    const { fake, db } = setup([{ id: 1, parentId: null }]);
    fake.failure = 'update';

    await expect(updateCategory(db, 1, { ...INPUT, parentId: null })).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.unexpected }],
    });
  });
});

describe('archiveCategory', () => {
  it('archives a parent and its subcategories, leaving other categories active', async () => {
    const { fake, db } = setup([
      { id: 1, parentId: null },
      { id: 2, parentId: 1 },
      { id: 3, parentId: null },
    ]);

    const result = await archiveCategory(db, 1);

    expect(result).toEqual({ ok: true, data: { id: 1 } });
    expect(fake.rows.get(1)?.archived).toBe(true);
    expect(fake.rows.get(2)?.archived).toBe(true);
    expect(fake.rows.get(3)?.archived).toBe(false);
  });

  it('reports a missing category', async () => {
    const { db } = setup();

    const result = await archiveCategory(db, 99);

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.notFound }],
    });
  });

  it('maps a failed archive to the unexpected error', async () => {
    const { fake, db } = setup([{ id: 1, parentId: null }]);
    fake.failure = 'archive';

    await expect(archiveCategory(db, 1)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.unexpected }],
    });
  });
});

describe('restoreCategory', () => {
  it('restores a parent and its subcategories', async () => {
    const { fake, db } = setup([
      { id: 1, parentId: null, archived: true },
      { id: 2, parentId: 1, archived: true },
      { id: 3, parentId: null },
    ]);

    const result = await restoreCategory(db, 1);

    expect(result).toEqual({ ok: true, data: { id: 1 } });
    expect(fake.rows.get(1)?.archived).toBe(false);
    expect(fake.rows.get(2)?.archived).toBe(false);
    expect(fake.rows.get(3)?.archived).toBe(false);
  });

  it('restores an archived parent when restoring its subcategory', async () => {
    const { fake, db } = setup([
      { id: 1, parentId: null, archived: true },
      { id: 2, parentId: 1, archived: true },
    ]);

    const result = await restoreCategory(db, 2);

    expect(result).toEqual({ ok: true, data: { id: 2 } });
    expect(fake.rows.get(1)?.archived).toBe(false);
    expect(fake.rows.get(2)?.archived).toBe(false);
  });

  it('reports a category that is not archived', async () => {
    const { db } = setup([{ id: 1, parentId: null }]);

    const result = await restoreCategory(db, 1);

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.notFound }],
    });
  });

  it('maps a failed restore to the unexpected error', async () => {
    const { fake, db } = setup([{ id: 1, parentId: null, archived: true }]);
    fake.failure = 'restore';

    await expect(restoreCategory(db, 1)).resolves.toEqual({
      ok: false,
      errors: [{ field: 'form', messageKey: CATEGORY_ERROR_KEYS.unexpected }],
    });
  });
});
