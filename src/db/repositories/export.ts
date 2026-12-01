import type { SQLiteDatabase } from 'expo-sqlite';

import type { DatePeriod } from '@/domain/periods';
import type { TransactionKind } from './transactions';

/**
 * Raw rows for CSV export (plan §5.13 / phase 8.4). The query is separate from
 * the list/detail reads because it needs the category path, tags, and note in
 * one row per entry.
 */

export interface CsvExportQuery {
  period: DatePeriod;
  kind?: TransactionKind;
  /** Parent or child category; a parent also matches its subcategories. */
  categoryId?: number;
  /** Inclusive amount bounds in piastres. */
  minAmountMinor?: number;
  maxAmountMinor?: number;
}

export interface ExportTransactionRow {
  id: number;
  kind: TransactionKind;
  amountMinor: number;
  date: string;
  description: string;
  note: string | null;
  categoryName: string | null;
  parentName: string | null;
  /**
   * Semicolon-separated tag names, or null when the entry has no tags.
   * SQLite does not guarantee `GROUP_CONCAT` ordering; tag order is not
   * semantically important in an export row.
   */
  tags: string | null;
}

interface ExportDbRow {
  id: number;
  kind: TransactionKind;
  amount_minor: number;
  date: string;
  description: string;
  note: string | null;
  category_name: string | null;
  parent_name: string | null;
  tags: string | null;
}

export async function getCsvExportRows(
  db: SQLiteDatabase,
  query: CsvExportQuery,
): Promise<ExportTransactionRow[]> {
  const conditions = ['t.date BETWEEN ? AND ?'];
  const params: (string | number)[] = [query.period.start, query.period.end];

  if (query.kind !== undefined) {
    conditions.push('t.kind = ?');
    params.push(query.kind);
  }

  if (query.categoryId !== undefined) {
    conditions.push('(t.category_id = ? OR c.parent_id = ?)');
    params.push(query.categoryId, query.categoryId);
  }

  if (query.minAmountMinor !== undefined) {
    conditions.push('t.amount_minor >= ?');
    params.push(query.minAmountMinor);
  }

  if (query.maxAmountMinor !== undefined) {
    conditions.push('t.amount_minor <= ?');
    params.push(query.maxAmountMinor);
  }

  const rows = await db.getAllAsync<ExportDbRow>(
    `SELECT
       t.id,
       t.kind,
       t.amount_minor,
       t.date,
       t.description,
       t.note,
       c.name AS category_name,
       p.name AS parent_name,
       (
         SELECT GROUP_CONCAT(tag.name, '; ')
         FROM transaction_tags tt
         JOIN tags tag ON tag.id = tt.tag_id
         WHERE tt.transaction_id = t.id
       ) AS tags
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     LEFT JOIN categories p ON p.id = c.parent_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY t.date ASC, t.id ASC`,
    params,
  );

  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    amountMinor: row.amount_minor,
    date: row.date,
    description: row.description,
    note: row.note,
    categoryName: row.category_name,
    parentName: row.parent_name,
    tags: row.tags,
  }));
}
