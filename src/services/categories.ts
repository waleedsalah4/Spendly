import type { SQLiteDatabase } from 'expo-sqlite';

import { countCategories } from '@/db/repositories/categories';

/**
 * Read use cases for categories (plan §4.3). The category picker in milestone 2
 * and the Settings counts both come through here.
 */

export async function countActiveCategories(db: SQLiteDatabase): Promise<number> {
  return countCategories(db);
}
