import type { SQLiteDatabase } from 'expo-sqlite';

import { SCHEMA_VERSION } from '@/db/migrations';
import {
  readBackupTables,
  readTableColumnSpecs,
  replaceAllBackupTables,
} from '@/db/repositories/backup';
import {
  createBackupDocument,
  parseBackupDocument,
  serializeBackupDocument,
  type BackupDocument,
} from '@/domain/backup';
import { validateBackupTables, type BackupTableCounts } from '@/domain/backup-restore';

/**
 * Data-safety use cases (plan §5.13 / milestones 8.1–8.2).
 *
 * Backup composes one consistent read of every table plus the schema version.
 * Restore validates the file and replaces every table in one transaction, so a
 * rejected or failed restore leaves the current data untouched. File handling
 * and the confirmation UI are 8.3.
 */

export type { BackupDocument, BackupTableCounts };

export interface BackupPayload {
  document: BackupDocument;
  /** The same document serialized as the `.json` file contents. */
  json: string;
}

/**
 * Build a complete backup. `exportedAt` is injectable so tests get a stable
 * timestamp; production callers omit it.
 */
export async function createBackup(
  db: SQLiteDatabase,
  exportedAt: Date = new Date(),
): Promise<BackupPayload> {
  const tables = await readBackupTables(db);

  const document = createBackupDocument({
    schemaVersion: SCHEMA_VERSION,
    exportedAt: exportedAt.toISOString(),
    tables,
  });

  return { document, json: serializeBackupDocument(document) };
}

/**
 * Message keys returned by restore. The service never returns translated text;
 * the UI resolves these through i18n (plan §4.3).
 */
export const BACKUP_ERROR_KEYS = {
  invalidFile: 'backup.errors.invalidFile',
  schemaMismatch: 'backup.errors.schemaMismatch',
  invalidData: 'backup.errors.invalidData',
  unexpected: 'backup.errors.unexpected',
} as const;

export interface BackupError {
  field: string;
  messageKey: string;
}

export type BackupRestoreResult =
  { ok: true; data: { counts: BackupTableCounts } } | { ok: false; errors: BackupError[] };

function restoreFailure(messageKey: string): BackupRestoreResult {
  return { ok: false, errors: [{ field: 'file', messageKey }] };
}

/**
 * Validate a serialized backup and replace the whole local dataset with it.
 *
 * The schema version must match this build exactly; older backups would need a
 * migration path and newer ones may contain columns this build does not know.
 * Row validation runs before the transaction, and the replace itself is one
 * transaction, so invalid data or a failed insert cannot partially overwrite
 * the current dataset.
 */
export async function restoreBackup(
  db: SQLiteDatabase,
  json: unknown,
): Promise<BackupRestoreResult> {
  if (typeof json !== 'string' || json.trim() === '') {
    return restoreFailure(BACKUP_ERROR_KEYS.invalidFile);
  }

  const document = parseBackupDocument(json);
  if (!document) return restoreFailure(BACKUP_ERROR_KEYS.invalidFile);
  if (document.schemaVersion !== SCHEMA_VERSION) {
    return restoreFailure(BACKUP_ERROR_KEYS.schemaMismatch);
  }

  try {
    const specs = await readTableColumnSpecs(db);
    const validation = validateBackupTables(document.tables, specs);
    if (!validation.ok) return restoreFailure(BACKUP_ERROR_KEYS.invalidData);

    const counts = await replaceAllBackupTables(db, document.tables, specs);
    return { ok: true, data: { counts } };
  } catch {
    return restoreFailure(BACKUP_ERROR_KEYS.unexpected);
  }
}
