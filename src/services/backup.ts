import type { SQLiteDatabase } from 'expo-sqlite';

import { SCHEMA_VERSION } from '@/db/migrations';
import { readBackupTables } from '@/db/repositories/backup';
import {
  createBackupDocument,
  serializeBackupDocument,
  type BackupDocument,
} from '@/domain/backup';

/**
 * Data-safety use cases (plan §5.13 / milestone 8.1).
 *
 * The service composes the backup document from one consistent read of every
 * table plus the schema version. Writing the JSON to a file, sharing it, and
 * restore are separate phases (8.2/8.3) so this stays framework-free and
 * testable.
 */

export type { BackupDocument };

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
