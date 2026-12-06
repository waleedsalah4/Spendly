import type { SQLiteDatabase } from 'expo-sqlite';

import type { SearchCriteria } from '@/domain/search';
import type { TransactionKind, TransactionListItem } from './transactions';

/**
 * Candidate rows for search (plan §5.10 / phase 6.1). Structural filters run
 * here so the `date`, `(kind, date)`, and `category_id` indexes keep the read
 * bounded; the text filter is applied by the service because Arabic-aware
 * normalisation is not available in SQL without a schema change.
 *
 * Performance pass 9.5c: the candidates are returned as one JSON string instead
 * of thousands of row objects. The row fallback stays for runtimes where JSON1
 * is unavailable.
 */

export interface SearchCandidate extends TransactionListItem {
  note: string | null;
  /** Tag names, unordered. Used for text matching and, later, row chips. */
  tags: string[];
}

/**
 * `GROUP_CONCAT` needs a separator that a tag name cannot contain. The ASCII
 * unit separator is safe, and using `char(31)` keeps the SQL printable instead
 * of embedding an invisible character.
 */
const TAG_SEPARATOR = '\u001f';

let warnedAboutFallback = false;

interface SearchDbRow {
  id: number;
  kind: TransactionKind;
  amount_minor: number;
  date: string;
  description: string;
  note: string | null;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  recurring_id: number | null;
  tags: string | null;
}

interface SearchJsonRow {
  id: number;
  kind: TransactionKind;
  amountMinor: number;
  date: string;
  description: string;
  note: string | null;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  recurringId: number | null;
  tags: string | null;
}

interface SearchWhere {
  where: string;
  params: (string | number)[];
}

function buildWhere(criteria: SearchCriteria): SearchWhere {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (criteria.period !== undefined) {
    conditions.push('t.date BETWEEN ? AND ?');
    params.push(criteria.period.start, criteria.period.end);
  }

  if (criteria.kind !== undefined) {
    conditions.push('t.kind = ?');
    params.push(criteria.kind);
  }

  if (criteria.categoryId !== undefined) {
    conditions.push('(t.category_id = ? OR c.parent_id = ?)');
    params.push(criteria.categoryId, criteria.categoryId);
  }

  if (criteria.minAmountMinor !== undefined) {
    conditions.push('t.amount_minor >= ?');
    params.push(criteria.minAmountMinor);
  }

  if (criteria.maxAmountMinor !== undefined) {
    conditions.push('t.amount_minor <= ?');
    params.push(criteria.maxAmountMinor);
  }

  if (criteria.tagIds !== undefined && criteria.tagIds.length > 0) {
    const placeholders = criteria.tagIds.map(() => '?').join(', ');
    conditions.push(
      `EXISTS (
         SELECT 1 FROM transaction_tags tt
         WHERE tt.transaction_id = t.id AND tt.tag_id IN (${placeholders})
       )`,
    );
    params.push(...criteria.tagIds);
  }

  return {
    where: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
    params,
  };
}

function mapDbRow(row: SearchDbRow): SearchCandidate {
  return {
    id: row.id,
    kind: row.kind,
    amountMinor: row.amount_minor,
    date: row.date,
    description: row.description,
    note: row.note,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categoryColor: row.category_color,
    recurringId: row.recurring_id ?? null,
    tags: row.tags ? row.tags.split(TAG_SEPARATOR) : [],
  };
}

function mapJsonRow(row: SearchJsonRow): SearchCandidate {
  return {
    id: row.id,
    kind: row.kind,
    amountMinor: row.amountMinor,
    date: row.date,
    description: row.description,
    note: row.note,
    categoryId: row.categoryId,
    categoryName: row.categoryName,
    categoryColor: row.categoryColor,
    recurringId: row.recurringId ?? null,
    tags: row.tags ? row.tags.split(TAG_SEPARATOR) : [],
  };
}

/**
 * Every entry that satisfies the structural filters, newest day first then
 * newest entry first — the same order as the period list. Text is deliberately
 * not part of the SQL: see the module comment.
 */
export async function getSearchCandidates(
  db: SQLiteDatabase,
  criteria: SearchCriteria,
): Promise<SearchCandidate[]> {
  const { where, params } = buildWhere(criteria);

  const innerSelect = `SELECT
       t.id,
       t.kind,
       t.amount_minor,
       t.date,
       t.description,
       t.note,
       t.category_id,
       t.recurring_id,
       c.name AS category_name,
       c.color AS category_color,
       (
         SELECT GROUP_CONCAT(tag.name, char(31))
         FROM transaction_tags tt
         JOIN tags tag ON tag.id = tt.tag_id
         WHERE tt.transaction_id = t.id
       ) AS tags
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     ${where}
     ORDER BY t.date DESC, t.created_at DESC, t.id DESC`;

  try {
    const row = await db.getFirstAsync<{ data: string | null }>(
      `SELECT json_group_array(json_object(
         'id', id,
         'kind', kind,
         'amountMinor', amount_minor,
         'date', date,
         'description', description,
         'note', note,
         'categoryId', category_id,
         'categoryName', category_name,
         'categoryColor', category_color,
         'recurringId', recurring_id,
         'tags', tags
       )) AS data
       FROM (${innerSelect})`,
      params,
    );

    const parsed = row?.data ? (JSON.parse(row.data) as unknown) : [];
    if (!Array.isArray(parsed)) throw new Error('Unexpected search JSON shape');

    return (parsed as SearchJsonRow[]).map(mapJsonRow);
  } catch (error) {
    if (__DEV__ && !warnedAboutFallback) {
      warnedAboutFallback = true;
      console.warn('[search] JSON aggregate unavailable; using row fallback.', error);
    }

    const rows = await db.getAllAsync<SearchDbRow>(innerSelect, params);
    return rows.map(mapDbRow);
  }
}
