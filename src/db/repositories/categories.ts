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

/** An archived category plus its parent name for the archived list. */
export interface ArchivedCategoryRow extends CategoryRow {
  parentName: string | null;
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

interface ArchivedCategoryDbRow extends CategoryDbRow {
  parent_name: string | null;
}

function mapCategory(row: CategoryDbRow): CategoryRow {
  return {
    id: row.id,
    name: row.name,
    parentId: row.parent_id,
    kind: row.kind,
    color: row.color,
    icon: row.icon,
    sortOrder: row.sort_order,
    archived: row.archived === 1,
  };
}

function mapArchivedCategory(row: ArchivedCategoryDbRow): ArchivedCategoryRow {
  return { ...mapCategory(row), parentName: row.parent_name };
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
  return rows.map(mapCategory);
}

/** One active category, or null when it does not exist or was archived. */
export async function getCategoryById(
  db: SQLiteDatabase,
  categoryId: number,
): Promise<CategoryRow | null> {
  const row = await db.getFirstAsync<CategoryDbRow>(
    'SELECT id, name, parent_id, kind, color, icon, sort_order, archived FROM categories WHERE id = ? AND archived = 0',
    categoryId,
  );
  return row ? mapCategory(row) : null;
}

/** One archived category plus its parent name, or null when it is not archived. */
export async function getArchivedCategoryById(
  db: SQLiteDatabase,
  categoryId: number,
): Promise<ArchivedCategoryRow | null> {
  const row = await db.getFirstAsync<ArchivedCategoryDbRow>(
    `SELECT c.id, c.name, c.parent_id, c.kind, c.color, c.icon, c.sort_order, c.archived,
            p.name AS parent_name
     FROM categories c
     LEFT JOIN categories p ON p.id = c.parent_id
     WHERE c.id = ? AND c.archived = 1`,
    categoryId,
  );
  return row ? mapArchivedCategory(row) : null;
}

/** All archived categories, newest-independent but ordered by kind and name. */
export async function listArchivedCategories(db: SQLiteDatabase): Promise<ArchivedCategoryRow[]> {
  const rows = await db.getAllAsync<ArchivedCategoryDbRow>(
    `SELECT c.id, c.name, c.parent_id, c.kind, c.color, c.icon, c.sort_order, c.archived,
            p.name AS parent_name
     FROM categories c
     LEFT JOIN categories p ON p.id = c.parent_id
     WHERE c.archived = 1
     ORDER BY c.kind, c.sort_order, c.name`,
  );
  return rows.map(mapArchivedCategory);
}

/** Active subcategories of a category; used before moving/archiving a parent. */
export async function countCategoryChildren(
  db: SQLiteDatabase,
  categoryId: number,
): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM categories WHERE parent_id = ? AND archived = 0',
    categoryId,
  );
  return row?.count ?? 0;
}

/** Next sibling position for a category that moved to a different parent. */
export async function getNextCategorySortOrder(
  db: SQLiteDatabase,
  kind: 'expense' | 'income',
  parentId: number | null,
): Promise<number> {
  const row = await db.getFirstAsync<{ next: number }>(
    `SELECT COALESCE(MAX(sort_order), -1) + 1 AS next
     FROM categories
     WHERE kind = ? AND parent_id IS ? AND archived = 0`,
    kind,
    parentId,
  );
  return row?.next ?? 0;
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

/**
 * Update the editable fields of one category. `sortOrder` is only supplied when
 * the category moved to a new parent; otherwise the existing order is kept.
 * Returns the number of matched rows (0 means the category is gone/archived).
 */
export async function updateCategory(
  db: SQLiteDatabase,
  categoryId: number,
  input: CategoryWriteInput,
  sortOrder: number | null,
): Promise<number> {
  const result = await db.runAsync(
    `UPDATE categories
     SET name = ?, parent_id = ?, color = ?, sort_order = COALESCE(?, sort_order)
     WHERE id = ? AND archived = 0`,
    input.name,
    input.parentId,
    input.color,
    sortOrder,
    categoryId,
  );
  return result.changes;
}

/**
 * Soft-delete a category and, when it is a parent, its subcategories. Entries
 * keep their `category_id`, so history and totals stay intact; the picker and
 * Settings counts only read active rows.
 */
export async function archiveCategory(db: SQLiteDatabase, categoryId: number): Promise<number> {
  let changes = 0;

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'UPDATE categories SET archived = 1 WHERE parent_id = ? AND archived = 0',
      categoryId,
    );
    const result = await db.runAsync(
      'UPDATE categories SET archived = 1 WHERE id = ? AND archived = 0',
      categoryId,
    );
    changes = result.changes;
  });

  return changes;
}

/**
 * Undo an archive. Restoring a parent restores its subcategories; restoring a
 * subcategory also restores an archived parent so the active tree stays valid.
 */
export async function restoreCategory(db: SQLiteDatabase, categoryId: number): Promise<number> {
  let changes = 0;

  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ parent_id: number | null }>(
      'SELECT parent_id FROM categories WHERE id = ? AND archived = 1',
      categoryId,
    );
    if (!row) return;

    if (row.parent_id !== null) {
      await db.runAsync(
        'UPDATE categories SET archived = 0 WHERE id = ? AND archived = 1',
        row.parent_id,
      );
    }

    await db.runAsync(
      'UPDATE categories SET archived = 0 WHERE parent_id = ? AND archived = 1',
      categoryId,
    );
    const result = await db.runAsync(
      'UPDATE categories SET archived = 0 WHERE id = ? AND archived = 1',
      categoryId,
    );
    changes = result.changes;
  });

  return changes;
}
