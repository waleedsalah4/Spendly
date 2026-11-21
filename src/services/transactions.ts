import type { SQLiteDatabase } from 'expo-sqlite';

import {
  countTransactions,
  deleteAllTransactions,
  getCategoryBreakdown,
  getDayTransactions,
  getPeriodTotals,
  type CategoryBreakdownItem,
  type PeriodTotals,
  type TransactionListItem,
} from '@/db/repositories/transactions';
import type { DatePeriod } from '@/domain/periods';

/**
 * Use cases for transactions (plan §4.3). Feature hooks call this instead of
 * repositories, so `/db` stays behind the service boundary and any future
 * read-side or maintenance rule has one place to live.
 */

export type { CategoryBreakdownItem, PeriodTotals, TransactionListItem };

export async function readPeriodTotals(
  db: SQLiteDatabase,
  period: DatePeriod,
): Promise<PeriodTotals> {
  return getPeriodTotals(db, period);
}

export async function readDayEntries(
  db: SQLiteDatabase,
  isoDate: string,
): Promise<TransactionListItem[]> {
  return getDayTransactions(db, isoDate);
}

export async function readCategoryBreakdown(
  db: SQLiteDatabase,
  period: DatePeriod,
): Promise<CategoryBreakdownItem[]> {
  return getCategoryBreakdown(db, period);
}

export async function countAllTransactions(db: SQLiteDatabase): Promise<number> {
  return countTransactions(db);
}

/** Developer tool: wipe every transaction while keeping the categories. */
export async function clearAllTransactions(db: SQLiteDatabase): Promise<void> {
  await deleteAllTransactions(db);
}
