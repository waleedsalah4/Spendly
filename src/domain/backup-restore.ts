import { BACKUP_TABLES, type BackupTableName, type BackupTables } from './backup';

/**
 * Pure validation for restoring a backup (plan §5.13 / milestone 8.2).
 *
 * The database owns the real column list (`PRAGMA table_info`), so a schema
 * migration cannot silently drift from the backup format. This module only
 * checks that every row matches those columns and value types before the
 * service opens the replace transaction.
 */

export interface BackupColumnSpec {
  name: string;
  /** Declared SQLite type, e.g. `INTEGER` or `TEXT`. */
  type: string;
  notNull: boolean;
  primaryKey: boolean;
}

export type BackupTableSpecs = Record<BackupTableName, BackupColumnSpec[]>;

export type BackupTableCounts = Record<BackupTableName, number>;

/** Per-table outcome of a merge: rows inserted vs rows already present by key. */
export interface BackupMergeCounts {
  added: BackupTableCounts;
  skipped: BackupTableCounts;
}

export interface BackupDataIssue {
  table: BackupTableName;
  /** Zero-based row index inside the table. */
  row: number;
  /** Column name, or an empty string for a row-level problem. */
  column: string;
}

export type BackupDataValidation = { ok: true } | { ok: false; issue: BackupDataIssue };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidValue(value: unknown, column: BackupColumnSpec): boolean {
  if (value === null) {
    // `INTEGER PRIMARY KEY` reports notnull = 0 in SQLite but cannot be null.
    return !column.notNull && !column.primaryKey;
  }

  if (column.primaryKey && column.type.includes('INT')) {
    return typeof value === 'number' && Number.isInteger(value) && value > 0;
  }

  if (column.type.includes('INT')) {
    return typeof value === 'number' && Number.isInteger(value);
  }

  if (column.type.includes('TEXT')) {
    return typeof value === 'string';
  }

  return typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value));
}

function issue(table: BackupTableName, row: number, column: string): BackupDataValidation {
  return { ok: false, issue: { table, row, column } };
}

/**
 * Require every table to contain exactly the current columns (no missing or
 * extra keys) and values that fit the declared column types. This rejects
 * hand-edited or truncated files before the database is touched.
 */
export function validateBackupTables(
  tables: BackupTables,
  specs: BackupTableSpecs,
): BackupDataValidation {
  for (const table of BACKUP_TABLES) {
    const columns = specs[table];
    const rows: unknown[] = tables[table];

    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      if (!isRecord(row)) return issue(table, index, '');

      const keys = new Set(Object.keys(row));
      if (keys.size !== columns.length) return issue(table, index, '');

      for (const column of columns) {
        if (!keys.has(column.name)) return issue(table, index, column.name);
        if (!isValidValue(row[column.name], column)) return issue(table, index, column.name);
      }
    }
  }

  return { ok: true };
}
