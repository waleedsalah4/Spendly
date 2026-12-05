import type { SQLiteDatabase } from 'expo-sqlite';

import type { DatePeriod } from '@/domain/periods';

export type TransactionKind = 'expense' | 'income';

export interface PeriodTotals {
  expenseMinor: number;
  incomeMinor: number;
  count: number;
}

/** One calendar day's aggregates, used by the calendar grid (plan §5.5). */
export interface DailyTotals {
  /** Local `YYYY-MM-DD`, the same value stored in `transactions.date`. */
  date: string;
  expenseMinor: number;
  incomeMinor: number;
  count: number;
}

export interface TransactionListItem {
  id: number;
  kind: TransactionKind;
  amountMinor: number;
  /** Local `YYYY-MM-DD`; the range list shows it, the day list omits it. */
  date: string;
  description: string;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  /** Set when a recurring rule generated this entry (phase 7.5). */
  recurringId: number | null;
}

/** Every editable field of one entry, used to prefill the edit form. */
export interface TransactionDetail {
  id: number;
  kind: TransactionKind;
  amountMinor: number;
  date: string;
  description: string;
  note: string | null;
  categoryId: number | null;
  /** Set when a recurring rule generated this entry; editing keeps the link. */
  recurringId: number | null;
}

export interface CategoryBreakdownItem {
  categoryId: number | null;
  name: string | null;
  color: string | null;
  totalMinor: number;
  /**
   * True when a top-level category has at least one child category, so the
   * report can offer a subcategory drill-down. Parent-scoped rows are always
   * false: the drill-down stops at the child level.
   */
  hasChildren: boolean;
}

/**
 * A validated row about to be written. The service owns validation; the
 * repository only binds these values into SQL.
 */
export interface TransactionWriteInput {
  kind: TransactionKind;
  amountMinor: number;
  date: string;
  description: string;
  note: string | null;
  categoryId: number | null;
}

/** A generated entry, linked to the rule that produced it (phase 7.3). */
export interface GeneratedTransactionWriteInput extends TransactionWriteInput {
  recurringId: number;
}

interface TotalsRow {
  expense_minor: number | null;
  income_minor: number | null;
  count: number;
}

interface DailyTotalsRow {
  date: string;
  expense_minor: number | null;
  income_minor: number | null;
  count: number;
}

interface TransactionDbRow {
  id: number;
  kind: TransactionKind;
  amount_minor: number;
  date: string;
  description: string;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  recurring_id: number | null;
}

interface TransactionDetailRow {
  id: number;
  kind: TransactionKind;
  amount_minor: number;
  date: string;
  description: string;
  note: string | null;
  category_id: number | null;
  recurring_id: number | null;
}

export interface RecentDescriptionDbRow {
  description: string;
  kind: TransactionKind;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  category_archived: number | null;
}

interface BreakdownDbRow {
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  total_minor: number | null;
  has_children: number | null;
}

export async function getPeriodTotals(
  db: SQLiteDatabase,
  period: DatePeriod,
): Promise<PeriodTotals> {
  const row = await db.getFirstAsync<TotalsRow>(
    `SELECT
       COALESCE(SUM(CASE WHEN kind = 'expense' THEN amount_minor END), 0) AS expense_minor,
       COALESCE(SUM(CASE WHEN kind = 'income' THEN amount_minor END), 0) AS income_minor,
       COUNT(*) AS count
     FROM transactions
     WHERE date BETWEEN ? AND ?`,
    period.start,
    period.end,
  );

  return {
    expenseMinor: row?.expense_minor ?? 0,
    incomeMinor: row?.income_minor ?? 0,
    count: row?.count ?? 0,
  };
}

/**
 * Expense, income, and entry count per calendar day in one grouped query.
 * Only days with entries are returned; the caller fills gaps. Aggregating in
 * SQL keeps the calendar fast over a large history (plan §9).
 */
export async function getDailyTotals(
  db: SQLiteDatabase,
  period: DatePeriod,
): Promise<DailyTotals[]> {
  const rows = await db.getAllAsync<DailyTotalsRow>(
    `SELECT
       date,
       COALESCE(SUM(CASE WHEN kind = 'expense' THEN amount_minor END), 0) AS expense_minor,
       COALESCE(SUM(CASE WHEN kind = 'income' THEN amount_minor END), 0) AS income_minor,
       COUNT(*) AS count
     FROM transactions
     WHERE date BETWEEN ? AND ?
     GROUP BY date
     ORDER BY date`,
    period.start,
    period.end,
  );

  return rows.map((row) => ({
    date: row.date,
    expenseMinor: row.expense_minor ?? 0,
    incomeMinor: row.income_minor ?? 0,
    count: row.count,
  }));
}

/**
 * Entries for an inclusive period, newest day first, then newest entry first.
 * The day view passes a one-day period, so day and range lists share one query.
 */
export async function getPeriodTransactions(
  db: SQLiteDatabase,
  period: DatePeriod,
): Promise<TransactionListItem[]> {
  const rows = await db.getAllAsync<TransactionDbRow>(
    `SELECT
       t.id,
       t.kind,
       t.amount_minor,
       t.date,
       t.description,
       t.category_id,
       t.recurring_id,
       c.name AS category_name,
       c.color AS category_color
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.date BETWEEN ? AND ?
     ORDER BY t.date DESC, t.created_at DESC, t.id DESC`,
    period.start,
    period.end,
  );

  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    amountMinor: row.amount_minor,
    date: row.date,
    description: row.description,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categoryColor: row.category_color,
    recurringId: row.recurring_id ?? null,
  }));
}

/**
 * Recent non-empty descriptions with their kind and last-used category, newest
 * day first. The service groups and filters these rows (Arabic-aware) for the
 * entry-form autocomplete (phase 9.1a). Archived categories are returned with
 * their archived flag so the service can drop the category while keeping the
 * description.
 */
export async function getRecentDescriptionRows(
  db: SQLiteDatabase,
  limit: number,
): Promise<RecentDescriptionDbRow[]> {
  return db.getAllAsync<RecentDescriptionDbRow>(
    `SELECT
       t.description,
       t.kind,
       t.category_id,
       c.name AS category_name,
       c.color AS category_color,
       c.archived AS category_archived
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE TRIM(t.description) <> ''
     ORDER BY t.date DESC, t.id DESC
     LIMIT ?`,
    limit,
  );
}

/** One entry with every editable field, or null when the id does not exist. */
export async function getTransactionById(
  db: SQLiteDatabase,
  id: number,
): Promise<TransactionDetail | null> {
  const row = await db.getFirstAsync<TransactionDetailRow>(
    `SELECT id, kind, amount_minor, date, description, note, category_id, recurring_id
     FROM transactions
     WHERE id = ?`,
    id,
  );
  if (!row) return null;

  return {
    id: row.id,
    kind: row.kind,
    amountMinor: row.amount_minor,
    date: row.date,
    description: row.description,
    note: row.note,
    categoryId: row.category_id,
    recurringId: row.recurring_id ?? null,
  };
}

/**
 * Expense totals per parent category for a period. Transactions attached to a
 * subcategory roll up into their parent (plan §4.2). `hasChildren` tells the
 * report whether tapping the row can open a subcategory drill-down.
 *
 * With `parentId`, the same grouping is scoped to that parent: its own direct
 * entries plus its direct children. Those rows are always `hasChildren: false`,
 * because the category tree is only two levels deep (plan §2).
 */
export async function getCategoryBreakdown(
  db: SQLiteDatabase,
  period: DatePeriod,
  parentId?: number,
): Promise<CategoryBreakdownItem[]> {
  if (parentId !== undefined) {
    const rows = await db.getAllAsync<BreakdownDbRow>(
      `SELECT
         c.id AS category_id,
         c.name AS category_name,
         c.color AS category_color,
         SUM(t.amount_minor) AS total_minor,
         0 AS has_children
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       WHERE t.kind = 'expense' AND t.date BETWEEN ? AND ?
         AND (c.id = ? OR c.parent_id = ?)
       GROUP BY c.id
       ORDER BY total_minor DESC`,
      period.start,
      period.end,
      parentId,
      parentId,
    );

    return rows.map(mapBreakdownRow);
  }

  const rows = await db.getAllAsync<BreakdownDbRow>(
    `SELECT
       COALESCE(parent.id, c.id) AS category_id,
       COALESCE(parent.name, c.name) AS category_name,
       COALESCE(parent.color, c.color) AS category_color,
       SUM(t.amount_minor) AS total_minor,
       EXISTS (
         SELECT 1 FROM categories child
         WHERE child.parent_id = COALESCE(parent.id, c.id)
       ) AS has_children
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     LEFT JOIN categories parent ON parent.id = c.parent_id
     WHERE t.kind = 'expense' AND t.date BETWEEN ? AND ?
     GROUP BY COALESCE(parent.id, c.id)
     ORDER BY total_minor DESC`,
    period.start,
    period.end,
  );

  return rows.map(mapBreakdownRow);
}

function mapBreakdownRow(row: BreakdownDbRow): CategoryBreakdownItem {
  return {
    categoryId: row.category_id,
    name: row.category_name,
    color: row.category_color,
    totalMinor: row.total_minor ?? 0,
    hasChildren: Boolean(row.has_children),
  };
}

export async function countTransactions(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM transactions',
  );
  return row?.count ?? 0;
}

/**
 * Insert one transaction row. `recurringId` is null for a manual entry and the
 * generating rule's id for an entry created by phase 7.3.
 */
async function insertTransactionRow(
  db: SQLiteDatabase,
  input: TransactionWriteInput,
  now: string,
  recurringId: number | null,
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO transactions
       (kind, amount_minor, date, description, note, category_id, created_at, updated_at, recurring_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    input.kind,
    input.amountMinor,
    input.date,
    input.description,
    input.note,
    input.categoryId,
    now,
    now,
    recurringId,
  );
  return result.lastInsertRowId;
}

/** Insert one manual entry and return its generated id. */
export async function insertTransaction(
  db: SQLiteDatabase,
  input: TransactionWriteInput,
  now: string,
): Promise<number> {
  return insertTransactionRow(db, input, now, null);
}

/** Insert one recurring-generated entry, keeping its rule link for 7.5. */
export async function insertGeneratedTransaction(
  db: SQLiteDatabase,
  input: GeneratedTransactionWriteInput,
  now: string,
): Promise<number> {
  return insertTransactionRow(db, input, now, input.recurringId);
}

/**
 * Replace the editable fields of one transaction. `group_id` and `recurring_id`
 * are deliberately untouched so an edit never breaks a split or a rule.
 * Returns the number of matched rows (0 means the id does not exist).
 */
export async function updateTransaction(
  db: SQLiteDatabase,
  id: number,
  input: TransactionWriteInput,
  now: string,
): Promise<number> {
  const result = await db.runAsync(
    `UPDATE transactions
     SET kind = ?, amount_minor = ?, date = ?, description = ?, note = ?,
         category_id = ?, updated_at = ?
     WHERE id = ?`,
    input.kind,
    input.amountMinor,
    input.date,
    input.description,
    input.note,
    input.categoryId,
    now,
    id,
  );
  return result.changes;
}

/** Delete one transaction. Returns the number of matched rows. */
export async function deleteTransaction(db: SQLiteDatabase, id: number): Promise<number> {
  const result = await db.runAsync('DELETE FROM transactions WHERE id = ?', id);
  return result.changes;
}
