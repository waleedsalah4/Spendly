/**
 * Backup document format (plan §5.13 / milestone 8.1).
 *
 * A backup is a JSON document that carries every table plus the schema version
 * that wrote it. The format is deliberately independent of the database layer:
 * the repository reads raw rows, this module only defines and serialises the
 * envelope, and restore (8.2) validates it before touching the database.
 */

export const BACKUP_FORMAT = 'spendly-backup';

/**
 * Bumped only when the envelope changes in a way an older restore cannot read.
 * It is not the database schema version; `schemaVersion` carries that.
 */
export const BACKUP_FORMAT_VERSION = 1;

/** Every table in schema v1. Restore must cover the same list. */
export const BACKUP_TABLES = [
  'categories',
  'recurring_rules',
  'transactions',
  'tags',
  'transaction_tags',
  'budgets',
  'settings',
] as const;

export type BackupTableName = (typeof BACKUP_TABLES)[number];

/** One raw SQLite row, using the column names stored in the database. */
export type BackupRow = Record<string, string | number | null>;

export type BackupTables = Record<BackupTableName, BackupRow[]>;

export interface BackupDocument {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  /** The app's schema version at export time (plan §5.13). */
  schemaVersion: number;
  /** ISO-8601 timestamp of when the backup was created. */
  exportedAt: string;
  tables: BackupTables;
}

export interface BackupDocumentInput {
  schemaVersion: number;
  exportedAt: string;
  tables: BackupTables;
}

export function createBackupDocument(input: BackupDocumentInput): BackupDocument {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: input.schemaVersion,
    exportedAt: input.exportedAt,
    tables: input.tables,
  };
}

/** Pretty-printed JSON keeps a manually opened backup readable. */
export function serializeBackupDocument(document: BackupDocument): string {
  return JSON.stringify(document, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Parse a serialized backup and verify the envelope enough to round-trip it:
 * format marker, format version, schema version, timestamp, and every table
 * present as an array. Row-level validation and version compatibility belong
 * to the restore service (8.2); this returns null instead of throwing so the
 * UI can show one "not a Spendly backup" message.
 */
export function parseBackupDocument(json: string): BackupDocument | null {
  let value: unknown;
  try {
    value = JSON.parse(json) as unknown;
  } catch {
    return null;
  }

  if (!isRecord(value)) return null;
  if (value.format !== BACKUP_FORMAT) return null;
  if (value.formatVersion !== BACKUP_FORMAT_VERSION) return null;
  if (typeof value.schemaVersion !== 'number' || !Number.isInteger(value.schemaVersion))
    return null;
  if (typeof value.exportedAt !== 'string') return null;

  const tables = value.tables;
  if (!isRecord(tables)) return null;
  for (const table of BACKUP_TABLES) {
    if (!Array.isArray(tables[table])) return null;
  }

  return value as unknown as BackupDocument;
}
