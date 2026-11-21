import type { SQLiteDatabase } from 'expo-sqlite';

import type { DatePeriod } from '@/domain/periods';

export type TransactionKind = 'expense' | 'income';

export interface PeriodTotals {
  expenseMinor: number;
  incomeMinor: number;
  count: number;
}

export interface TransactionListItem {
  id: number;
  kind: TransactionKind;
  amountMinor: number;
  description: string;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
}

export interface CategoryBreakdownItem {
  categoryId: number | null;
  name: string | null;
  color: string | null;
  totalMinor: number;
}

interface TotalsRow {
  expense_minor: number | null;
  income_minor: number | null;
  count: number;
}

interface TransactionDbRow {
  id: number;
  kind: TransactionKind;
  amount_minor: number;
  description: string;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
}

interface BreakdownDbRow {
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  total_minor: number | null;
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

export async function getDayTransactions(
  db: SQLiteDatabase,
  isoDate: string,
): Promise<TransactionListItem[]> {
  const rows = await db.getAllAsync<TransactionDbRow>(
    `SELECT
       t.id,
       t.kind,
       t.amount_minor,
       t.description,
       t.category_id,
       c.name AS category_name,
       c.color AS category_color
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.date = ?
     ORDER BY t.created_at DESC, t.id DESC`,
    isoDate,
  );

  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    amountMinor: row.amount_minor,
    description: row.description,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categoryColor: row.category_color,
  }));
}

/**
 * Expense totals per parent category for a period. Transactions attached to a
 * subcategory roll up into their parent (plan §4.2).
 */
export async function getCategoryBreakdown(
  db: SQLiteDatabase,
  period: DatePeriod,
): Promise<CategoryBreakdownItem[]> {
  const rows = await db.getAllAsync<BreakdownDbRow>(
    `SELECT
       COALESCE(parent.id, c.id) AS category_id,
       COALESCE(parent.name, c.name) AS category_name,
       COALESCE(parent.color, c.color) AS category_color,
       SUM(t.amount_minor) AS total_minor
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     LEFT JOIN categories parent ON parent.id = c.parent_id
     WHERE t.kind = 'expense' AND t.date BETWEEN ? AND ?
     GROUP BY COALESCE(parent.id, c.id)
     ORDER BY total_minor DESC`,
    period.start,
    period.end,
  );

  return rows.map((row) => ({
    categoryId: row.category_id,
    name: row.category_name,
    color: row.category_color,
    totalMinor: row.total_minor ?? 0,
  }));
}

export async function countTransactions(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM transactions',
  );
  return row?.count ?? 0;
}

/** Used by the developer tools until real add/edit screens exist. */
export async function deleteAllTransactions(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM transactions');
}
