import type { SQLiteDatabase } from 'expo-sqlite';

import {
  BACKUP_TABLES,
  type BackupRow,
  type BackupTableName,
  type BackupTables,
} from '@/domain/backup';

/**
 * Raw backup reads (plan §5.13 / milestone 8.1). Every table is selected with
 * `*` so a future migration's new columns are exported without a second list to
 * update, and rows are ordered deterministically so two backups of unchanged
 * data are identical.
 */

/** Deterministic order for tables without an `id` column. */
const BACKUP_ORDER_BY: Record<BackupTableName, string> = {
  categories: 'id',
  recurring_rules: 'id',
  transactions: 'id',
  tags: 'id',
  transaction_tags: 'transaction_id, tag_id',
  budgets: 'id',
  settings: 'key',
};

/**
 * Read every table inside one transaction so a concurrent write cannot leave
 * the document half-updated (for example tags without their transactions).
 */
export async function readBackupTables(db: SQLiteDatabase): Promise<BackupTables> {
  const holder: { tables: BackupTables | null } = { tables: null };

  await db.withTransactionAsync(async () => {
    const tables = {} as BackupTables;

    for (const table of BACKUP_TABLES) {
      tables[table] = await db.getAllAsync<BackupRow>(
        `SELECT * FROM ${table} ORDER BY ${BACKUP_ORDER_BY[table]}`,
      );
    }

    holder.tables = tables;
  });

  if (holder.tables === null) {
    throw new Error('Backup read finished without a snapshot.');
  }

  return holder.tables;
}
