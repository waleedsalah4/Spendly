import type { SQLiteDatabase } from 'expo-sqlite';

import { getCurrentLocale } from '@/lib/i18n';
import { migrate } from './migrations';
import { seedDefaultCategories } from './seed';

export const DATABASE_NAME = 'spendly.db';

/**
 * Runs for every cold start before any screen renders: bring the schema up to
 * date, then seed default categories on a fresh install in the active language.
 */
export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await migrate(db);
  await seedDefaultCategories(db, getCurrentLocale());
}
