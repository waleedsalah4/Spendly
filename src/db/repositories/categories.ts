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
