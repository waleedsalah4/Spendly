import type { SQLiteDatabase } from 'expo-sqlite';

import {
  BACKUP_TABLES,
  type BackupRow,
  type BackupTableName,
  type BackupTables,
} from '@/domain/backup';
import type {
  BackupColumnSpec,
  BackupMergeCounts,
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

interface TagRow {
  id: number;
  name: string;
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

function buildInsertSql(
  table: BackupTableName,
  columns: BackupColumnSpec[],
  skipConflicts: boolean,
): string {
  const columnList = columns.map((column) => column.name).join(', ');
  const placeholders = columns.map(() => '?').join(', ');
  const conflictClause = skipConflicts ? ' ON CONFLICT DO NOTHING' : '';
  return `INSERT INTO ${table} (${columnList}) VALUES (${placeholders})${conflictClause}`;
}

/**
 * Tags are matched by name because `tags.name` is unique while ids are only
 * local row numbers. A backup tag whose name already exists reuses the current
 * id; a new name reuses the backup id when it is free, or gets a fresh id when
 * the backup id is taken by a different tag. The returned map rewrites the
 * `transaction_tags.tag_id` values.
 */
async function mergeTagRows(
  db: SQLiteDatabase,
  rows: BackupRow[],
): Promise<{ added: number; skipped: number; tagIdMap: Map<number, number> }> {
  const current = await db.getAllAsync<TagRow>('SELECT id, name FROM tags');
  const idByName = new Map(current.map((row) => [row.name, row.id]));
  const usedIds = new Set(current.map((row) => row.id));
  const tagIdMap = new Map<number, number>();
  let added = 0;
  let skipped = 0;

  for (const row of rows) {
    const backupId = row.id as number;
    const name = row.name as string;
    const existingId = idByName.get(name);

    if (existingId !== undefined) {
      tagIdMap.set(backupId, existingId);
      skipped += 1;
      continue;
    }

    let targetId = backupId;
    if (usedIds.has(targetId)) {
      targetId = Math.max(0, ...Array.from(usedIds)) + 1;
    }

    await db.runAsync('INSERT INTO tags (id, name) VALUES (?, ?)', [targetId, name]);
    tagIdMap.set(backupId, targetId);
    idByName.set(name, targetId);
    usedIds.add(targetId);
    added += 1;
  }

  return { added, skipped, tagIdMap };
}

async function mergeTransactionTagRows(
  db: SQLiteDatabase,
  rows: BackupRow[],
  tagIdMap: Map<number, number>,
): Promise<{ added: number; skipped: number }> {
  let added = 0;

  for (const row of rows) {
    const tagId = tagIdMap.get(row.tag_id as number);
    if (tagId === undefined) {
      throw new Error('Backup tag link references a missing tag.');
    }

    const result = await db.runAsync(
      'INSERT INTO transaction_tags (transaction_id, tag_id) VALUES (?, ?) ON CONFLICT DO NOTHING',
      [row.transaction_id, tagId],
    );
    added += result.changes;
  }

  return { added, skipped: rows.length - added };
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
      const sql = buildInsertSql(table, columns, false);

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

/**
 * Add backup rows without removing or overwriting current rows. Rows whose
 * primary key already exists are skipped, so current data wins on every
 * conflict. Tags are matched by name (see `mergeTagRows`) and their join rows
 * are remapped, so a backup tag can reuse a current tag with a different id.
 */
export async function mergeBackupTables(
  db: SQLiteDatabase,
  tables: BackupTables,
  specs: BackupTableSpecs,
): Promise<BackupMergeCounts> {
  const added = {} as BackupTableCounts;
  const skipped = {} as BackupTableCounts;
  for (const table of BACKUP_TABLES) {
    added[table] = 0;
    skipped[table] = 0;
  }

  await db.withTransactionAsync(async () => {
    await db.execAsync('PRAGMA defer_foreign_keys = ON');
    let tagIdMap = new Map<number, number>();

    for (const table of BACKUP_TABLES) {
      if (table === 'tags') {
        const result = await mergeTagRows(db, tables.tags);
        added.tags = result.added;
        skipped.tags = result.skipped;
        tagIdMap = result.tagIdMap;
        continue;
      }

      if (table === 'transaction_tags') {
        const result = await mergeTransactionTagRows(db, tables.transaction_tags, tagIdMap);
        added.transaction_tags = result.added;
        skipped.transaction_tags = result.skipped;
        continue;
      }

      const columns = specs[table];
      const sql = buildInsertSql(table, columns, true);
      let inserted = 0;

      for (const row of tables[table]) {
        const result = await db.runAsync(
          sql,
          columns.map((column) => row[column.name]),
        );
        inserted += result.changes;
      }

      added[table] = inserted;
      skipped[table] = tables[table].length - inserted;
    }
  });

  return { added, skipped };
}
