import type { SQLiteDatabase } from 'expo-sqlite';

import { insertDemoData } from '@/db/demo';
import type { AppLanguage } from '@/domain/money';

/**
 * Developer tool for the temporary sample dataset (removed in milestone 2).
 * Feature hooks call this so they never import `@/db` directly (plan §4.3).
 */
export async function loadDemoEntries(db: SQLiteDatabase, language: AppLanguage): Promise<number> {
  return insertDemoData(db, language);
}
