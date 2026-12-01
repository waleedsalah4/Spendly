import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Tag links (plan §4.1 / phase 6.5a). The tables already exist in schema v1, so
 * these reads and writes add no migration. Entry writes call the link helpers
 * inside the service's database transaction.
 */

export interface Tag {
  id: number;
  name: string;
}

/** Every tag, ordered for the picker (case-insensitive for Latin names). */
export async function listTags(db: SQLiteDatabase): Promise<Tag[]> {
  const rows = await db.getAllAsync<{ id: number; name: string }>(
    'SELECT id, name FROM tags ORDER BY name COLLATE NOCASE ASC',
  );

  return rows.map((row) => ({ id: row.id, name: row.name }));
}

/** Which of the given ids exist, used to validate an entry's tag selection. */
export async function getExistingTagIds(db: SQLiteDatabase, ids: number[]): Promise<number[]> {
  if (ids.length === 0) return [];

  const placeholders = ids.map(() => '?').join(', ');
  const rows = await db.getAllAsync<{ id: number }>(
    `SELECT id FROM tags WHERE id IN (${placeholders})`,
    ids,
  );

  return rows.map((row) => row.id);
}

/** Insert one tag and return its generated id. */
export async function insertTag(db: SQLiteDatabase, name: string): Promise<number> {
  const result = await db.runAsync('INSERT INTO tags (name) VALUES (?)', name);
  return result.lastInsertRowId;
}

/** Tag ids attached to one entry, for the edit form. */
export async function getTransactionTagIds(
  db: SQLiteDatabase,
  transactionId: number,
): Promise<number[]> {
  const rows = await db.getAllAsync<{ tag_id: number }>(
    'SELECT tag_id FROM transaction_tags WHERE transaction_id = ? ORDER BY tag_id',
    transactionId,
  );

  return rows.map((row) => row.tag_id);
}

/**
 * Replace an entry's tag links. Call inside the service's database transaction
 * so the entry row and its links commit or roll back together (plan §0.4).
 */
export async function replaceTransactionTags(
  db: SQLiteDatabase,
  transactionId: number,
  tagIds: number[],
): Promise<void> {
  await db.runAsync('DELETE FROM transaction_tags WHERE transaction_id = ?', transactionId);

  for (const tagId of tagIds) {
    await db.runAsync(
      'INSERT INTO transaction_tags (transaction_id, tag_id) VALUES (?, ?)',
      transactionId,
      tagId,
    );
  }
}
