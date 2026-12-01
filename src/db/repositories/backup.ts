import type { SQLiteDatabase } from 'expo-sqlite';

import {
  BACKUP_TABLES,
  type BackupRow,
  type BackupTableName,
  type BackupTables,
} from '@/domain/backup';
import type {
  BackupColumnSpec,
  BackupTableCounts,
  BackupTableSpecs,
} from '@/domain/backup-restore';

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
 * Children first so a replace never depends on deferred checks alone. The
 * transaction also sets `defer_foreign_keys` for self-referencing categories.
 */
const RESTORE_DELETE_ORDER: BackupTableName[] = [
  'transaction_tags',
  'transactions',
  'budgets',
  'recurring_rules',
  'tags',
  'categories',
  'settings',
];

interface TableInfoRow {
  cid: number;
  name: string;
  type: string;
  notnull: number;
  dflt_value: string | null;
  pk: number;
}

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

/**
 * Column metadata for every table. The live schema, not a hand-maintained
 * column list, decides what a restore accepts and inserts.
 */
export async function readTableColumnSpecs(db: SQLiteDatabase): Promise<BackupTableSpecs> {
  const specs = {} as BackupTableSpecs;

  for (const table of BACKUP_TABLES) {
    const rows = await db.getAllAsync<TableInfoRow>(`PRAGMA table_info(${table})`);
    specs[table] = rows.map((row): BackupColumnSpec => ({
      name: row.name,
      type: row.type.toUpperCase(),
      notNull: row.notnull === 1,
      primaryKey: row.pk > 0,
    }));
  }

  return specs;
}

/**
 * Replace every table with the backup rows in one transaction. Foreign keys are
 * deferred until commit so parent/child order inside a table cannot reject a
 * valid backup; any failure rolls the whole restore back (plan §5.13).
 */
export async function replaceAllBackupTables(
  db: SQLiteDatabase,
  tables: BackupTables,
  specs: BackupTableSpecs,
): Promise<BackupTableCounts> {
  const counts = {} as BackupTableCounts;

  await db.withTransactionAsync(async () => {
    await db.execAsync('PRAGMA defer_foreign_keys = ON');

    for (const table of RESTORE_DELETE_ORDER) {
      await db.runAsync(`DELETE FROM ${table}`);
    }

    for (const table of BACKUP_TABLES) {
      const columns = specs[table];
      const columnList = columns.map((column) => column.name).join(', ');
      const placeholders = columns.map(() => '?').join(', ');
      const sql = `INSERT INTO ${table} (${columnList}) VALUES (${placeholders})`;

      for (const row of tables[table]) {
        await db.runAsync(
          sql,
          columns.map((column) => row[column.name]),
        );
      }

      counts[table] = tables[table].length;
    }
  });

  return counts;
}
