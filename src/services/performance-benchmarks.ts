import type { SQLiteDatabase } from 'expo-sqlite';

import { todayIso } from '@/domain/dates';
import { getMonthPeriod } from '@/domain/periods';

import { nowMs } from './performance';
import { searchTransactions } from './search';
import {
  readCategoryBreakdown,
  readDailyTotals,
  readPeriodEntries,
  readPeriodTotals,
  readRecentDescriptions,
} from './transactions';

/**
 * Read benchmarks for the dev-only performance panel (phase 9.5b). Each
 * operation runs once to warm SQLite, then once for the recorded timing. The
 * month/year periods intentionally use the calendar month and calendar year;
 * custom start days only shift the same indexed range query.
 */

export interface PerformanceBenchmark {
  /** Translation key for the operation label. */
  labelKey: string;
  /** Measured duration in milliseconds, rounded to one decimal. */
  ms: number;
  /** Row count or entry count that produced the timing, when useful. */
  detail?: string;
}

export const PERFORMANCE_OPERATION_KEYS = {
  monthTotals: 'settings.performance.operations.monthTotals',
  monthDaily: 'settings.performance.operations.monthDaily',
  monthBreakdown: 'settings.performance.operations.monthBreakdown',
  monthEntries: 'settings.performance.operations.monthEntries',
  yearTotals: 'settings.performance.operations.yearTotals',
  yearDaily: 'settings.performance.operations.yearDaily',
  recentDescriptions: 'settings.performance.operations.recentDescriptions',
  searchText: 'settings.performance.operations.searchText',
  searchTextArabic: 'settings.performance.operations.searchTextArabic',
} as const;

type BenchmarkDetail = string | number | null;

export async function runPerformanceBenchmarks(
  db: SQLiteDatabase,
): Promise<PerformanceBenchmark[]> {
  const today = todayIso();
  const month = getMonthPeriod(new Date(), 1);
  const year = {
    start: `${today.slice(0, 4)}-01-01`,
    end: `${today.slice(0, 4)}-12-31`,
  };

  const results: PerformanceBenchmark[] = [];

  const measure = async (
    labelKey: string,
    operation: () => Promise<BenchmarkDetail>,
  ): Promise<void> => {
    await operation();
    const started = nowMs();
    const detail = await operation();
    results.push({
      labelKey,
      ms: Math.round((nowMs() - started) * 10) / 10,
      detail: detail === null ? undefined : String(detail),
    });
  };

  await measure(
    PERFORMANCE_OPERATION_KEYS.monthTotals,
    async () => (await readPeriodTotals(db, month)).count,
  );
  await measure(
    PERFORMANCE_OPERATION_KEYS.monthDaily,
    async () => (await readDailyTotals(db, month)).length,
  );
  await measure(
    PERFORMANCE_OPERATION_KEYS.monthBreakdown,
    async () => (await readCategoryBreakdown(db, month)).length,
  );
  await measure(
    PERFORMANCE_OPERATION_KEYS.monthEntries,
    async () => (await readPeriodEntries(db, month)).length,
  );
  await measure(
    PERFORMANCE_OPERATION_KEYS.yearTotals,
    async () => (await readPeriodTotals(db, year)).count,
  );
  await measure(
    PERFORMANCE_OPERATION_KEYS.yearDaily,
    async () => (await readDailyTotals(db, year)).length,
  );
  await measure(
    PERFORMANCE_OPERATION_KEYS.recentDescriptions,
    async () => (await readRecentDescriptions(db)).length,
  );
  await measure(
    PERFORMANCE_OPERATION_KEYS.searchText,
    async () => (await searchTransactions(db, { text: 'coffee' })).items.length,
  );
  await measure(
    PERFORMANCE_OPERATION_KEYS.searchTextArabic,
    async () => (await searchTransactions(db, { text: 'قهوة' })).items.length,
  );

  return results;
}
