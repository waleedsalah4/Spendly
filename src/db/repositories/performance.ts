import type { SQLiteDatabase } from 'expo-sqlite';

import type { PerformanceSeedEntry } from '@/domain/performance';

/**
 * SQL for the development-only performance dataset (phase 9.5a). Prepared once
 * and reused for every row, so seeding 10,000 entries does not recompile the
 * insert statement 10,000 times.
 */

export interface PerformanceInserter {
  insert: (entry: PerformanceSeedEntry, marker: string, now: string) => Promise<void>;
  finalize: () => Promise<void>;
}

export async function createPerformanceInserter(db: SQLiteDatabase): Promise<PerformanceInserter> {
  const statement = await db.prepareAsync(
    `INSERT INTO transactions
       (kind, amount_minor, date, description, note, category_id, group_id,
        recurring_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
  );

  return {
    insert: async (entry, marker, now) => {
      await statement.executeAsync([
        entry.kind,
        entry.amountMinor,
        entry.date,
        entry.description,
        entry.note,
        entry.categoryId,
        marker,
        now,
        now,
      ]);
    },
    finalize: () => statement.finalizeAsync(),
  };
}

export async function deletePerformanceEntries(
  db: SQLiteDatabase,
  marker: string,
): Promise<number> {
  const result = await db.runAsync('DELETE FROM transactions WHERE group_id = ?', marker);
  return result.changes;
}

export async function countPerformanceEntries(db: SQLiteDatabase, marker: string): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM transactions WHERE group_id = ?',
    marker,
  );
  return row?.count ?? 0;
}
