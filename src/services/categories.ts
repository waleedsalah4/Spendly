import type { SQLiteDatabase } from 'expo-sqlite';

import { countCategories, listCategories } from '@/db/repositories/categories';
import type { CategoryKind, CategoryNode } from '@/domain/categories';

/**
 * Read use cases for categories (plan §4.3). The category picker in milestone 2
 * and the Settings counts both come through here.
 */

export async function countActiveCategories(db: SQLiteDatabase): Promise<number> {
  return countCategories(db);
}

/** Active categories of one kind, mapped to the UI-facing tree node. */
export async function readCategories(
  db: SQLiteDatabase,
  kind: CategoryKind,
): Promise<CategoryNode[]> {
  const rows = await listCategories(db);

  return rows
    .filter((row) => row.kind === kind)
    .map((row) => ({
      id: row.id,
      name: row.name,
      parentId: row.parentId,
      kind: row.kind,
      color: row.color,
      icon: row.icon,
      sortOrder: row.sortOrder,
    }));
}
