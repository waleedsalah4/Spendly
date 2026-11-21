import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Raw access to the `settings` key/value table. This layer only moves opaque
 * strings in and out of SQLite — shape, defaults, and validation live in
 * `src/services/settings.ts` (plan §4.3).
 */

export interface SettingRow {
  key: string;
  value: string;
}

export async function listSettingRows(db: SQLiteDatabase): Promise<SettingRow[]> {
  return db.getAllAsync<SettingRow>('SELECT key, value FROM settings');
}

export async function upsertSettingRow(
  db: SQLiteDatabase,
  key: string,
  value: string,
): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}
