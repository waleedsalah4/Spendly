import type { SQLiteDatabase } from 'expo-sqlite';

export interface CategoryRow {
  id: number;
  name: string;
  parentId: number | null;
  kind: 'expense' | 'income';
  color: string;
  icon: string | null;
  sortOrder: number;
  archived: boolean;
}

/** A validated category about to be written. The service owns validation. */
export interface CategoryWriteInput {
  name: string;
  parentId: number | null;
  kind: 'expense' | 'income';
  color: string;
}

/** The parent fields a category write needs to check. */
export interface CategoryParentInfo {
  id: number;
  parentId: number | null;
  kind: 'expense' | 'income';
}

interface CategoryDbRow {
  id: number;
  name: string;
  parent_id: number | null;
  kind: 'expense' | 'income';
  color: string;
  icon: string | null;
  sort_order: number;
  archived: number;
}

export async function countCategories(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM categories WHERE archived = 0',
  );
  return row?.count ?? 0;
}

/** The category's kind, or null when no such category exists. */
export async function getCategoryKind(
  db: SQLiteDatabase,
  categoryId: number,
): Promise<'expense' | 'income' | null> {
  const row = await db.getFirstAsync<{ kind: 'expense' | 'income' }>(
    'SELECT kind FROM categories WHERE id = ?',
    categoryId,
  );
  return row?.kind ?? null;
}

export async function listCategories(db: SQLiteDatabase): Promise<CategoryRow[]> {
  const rows = await db.getAllAsync<CategoryDbRow>(
    'SELECT id, name, parent_id, kind, color, icon, sort_order, archived FROM categories WHERE archived = 0 ORDER BY sort_order, name',
  );
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    parentId: row.parent_id,
    kind: row.kind,
    color: row.color,
    icon: row.icon,
    sortOrder: row.sort_order,
    archived: row.archived === 1,
  }));
}

/**
 * Parent lookup for a category write. Archived categories are not valid
 * parents, so they are reported as missing.
 */
export async function getCategoryParentInfo(
  db: SQLiteDatabase,
  categoryId: number,
): Promise<CategoryParentInfo | null> {
  const row = await db.getFirstAsync<{
    id: number;
    parent_id: number | null;
    kind: 'expense' | 'income';
  }>('SELECT id, parent_id, kind FROM categories WHERE id = ? AND archived = 0', categoryId);

  return row ? { id: row.id, parentId: row.parent_id, kind: row.kind } : null;
}

/**
 * Insert a category and return its generated id. `sort_order` is the next slot
 * among siblings, computed in SQL so two quick creates cannot both take the
 * same position.
 */
export async function insertCategory(
  db: SQLiteDatabase,
  input: CategoryWriteInput,
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO categories (name, parent_id, kind, color, sort_order)
     VALUES (?, ?, ?, ?, (
       SELECT COALESCE(MAX(sort_order), -1) + 1
       FROM categories
       WHERE kind = ? AND parent_id IS ?
     ))`,
    input.name,
    input.parentId,
    input.kind,
    input.color,
    input.kind,
    input.parentId,
  );
  return result.lastInsertRowId;
}
