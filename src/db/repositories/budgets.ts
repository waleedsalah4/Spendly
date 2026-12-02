import type { SQLiteDatabase } from 'expo-sqlite';

import type { BudgetPeriod, BudgetScope } from '@/domain/budgets';
import type { DatePeriod } from '@/domain/periods';

/**
 * Budget reads and writes (plan §5.11 / phase 5.1). The `budgets` table already
 * exists in schema v1, so this phase adds no migration.
 *
 * A budget row is an immutable snapshot for an `effective_from` date. The
 * service decides which snapshot applies to a period; this layer only stores
 * and returns rows.
 */

export interface BudgetRow {
  id: number;
  scope: BudgetScope;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  period: BudgetPeriod;
  amountMinor: number;
  /** Local `YYYY-MM-DD`; the row applies from this day forward. */
  effectiveFrom: string;
}

/** A validated budget about to be written. The service owns validation. */
export interface BudgetWriteInput {
  scope: BudgetScope;
  categoryId: number | null;
  period: BudgetPeriod;
  amountMinor: number;
  effectiveFrom: string;
}

interface BudgetDbRow {
  id: number;
  scope: BudgetScope;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  period: BudgetPeriod;
  amount_minor: number;
  effective_from: string;
}

const BUDGET_COLUMNS = `b.id,
       b.scope,
       b.category_id,
       c.name AS category_name,
       c.color AS category_color,
       b.period,
       b.amount_minor,
       b.effective_from`;

function mapBudget(row: BudgetDbRow): BudgetRow {
  return {
    id: row.id,
    scope: row.scope,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categoryColor: row.category_color,
    period: row.period,
    amountMinor: row.amount_minor,
    effectiveFrom: row.effective_from,
  };
}

/** Every budget row, including historical `effective_from` snapshots. */
export async function listBudgets(db: SQLiteDatabase): Promise<BudgetRow[]> {
  const rows = await db.getAllAsync<BudgetDbRow>(
    `SELECT ${BUDGET_COLUMNS}
     FROM budgets b
     LEFT JOIN categories c ON c.id = b.category_id
     ORDER BY b.scope, b.category_id, b.period, b.effective_from DESC, b.id DESC`,
  );

  return rows.map(mapBudget);
}

/** One budget row, or null when the id is unknown. */
export async function getBudgetById(db: SQLiteDatabase, id: number): Promise<BudgetRow | null> {
  const row = await db.getFirstAsync<BudgetDbRow>(
    `SELECT ${BUDGET_COLUMNS}
     FROM budgets b
     LEFT JOIN categories c ON c.id = b.category_id
     WHERE b.id = ?`,
    id,
  );

  return row ? mapBudget(row) : null;
}

/**
 * Expense spending for a budget period. With no category the whole period is
 * summed; with a category the sum covers that category plus its direct
 * subcategories, mirroring the parent rollup used by the breakdown and search
 * reads (the category tree is two levels, plan §4.1).
 */
export async function getBudgetSpentMinor(
  db: SQLiteDatabase,
  period: DatePeriod,
  categoryId: number | null,
): Promise<number> {
  const row =
    categoryId === null
      ? await db.getFirstAsync<{ total_minor: number | null }>(
          `SELECT COALESCE(SUM(amount_minor), 0) AS total_minor
           FROM transactions
           WHERE kind = 'expense' AND date BETWEEN ? AND ?`,
          period.start,
          period.end,
        )
      : await db.getFirstAsync<{ total_minor: number | null }>(
          `SELECT COALESCE(SUM(t.amount_minor), 0) AS total_minor
           FROM transactions t
           JOIN categories c ON c.id = t.category_id
           WHERE t.kind = 'expense' AND t.date BETWEEN ? AND ?
             AND (c.id = ? OR c.parent_id = ?)`,
          period.start,
          period.end,
          categoryId,
          categoryId,
        );

  return row?.total_minor ?? 0;
}

/** Insert one budget snapshot and return its generated id. */
export async function insertBudget(db: SQLiteDatabase, input: BudgetWriteInput): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO budgets (scope, category_id, period, amount_minor, effective_from)
     VALUES (?, ?, ?, ?, ?)`,
    input.scope,
    input.categoryId,
    input.period,
    input.amountMinor,
    input.effectiveFrom,
  );

  return result.lastInsertRowId;
}

/**
 * Replace one budget row. Returning the number of matched rows lets the service
 * report a deleted budget as a typed "not found" instead of throwing.
 */
export async function updateBudget(
  db: SQLiteDatabase,
  id: number,
  input: BudgetWriteInput,
): Promise<number> {
  const result = await db.runAsync(
    `UPDATE budgets
     SET scope = ?, category_id = ?, period = ?, amount_minor = ?, effective_from = ?
     WHERE id = ?`,
    input.scope,
    input.categoryId,
    input.period,
    input.amountMinor,
    input.effectiveFrom,
    id,
  );

  return result.changes;
}

/** Delete one budget row. Returns the number of matched rows. */
export async function deleteBudget(db: SQLiteDatabase, id: number): Promise<number> {
  const result = await db.runAsync('DELETE FROM budgets WHERE id = ?', id);
  return result.changes;
}
