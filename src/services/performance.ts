import type { SQLiteDatabase } from 'expo-sqlite';

import {
  countPerformanceEntries,
  createPerformanceInserter,
  deletePerformanceEntries,
} from '@/db/repositories/performance';
import { todayIso } from '@/domain/dates';
import {
  buildPerformanceEntries,
  PERF_SEED_MARKER,
  PERFORMANCE_SEED_COUNT,
} from '@/domain/performance';

import { readCategories } from './categories';

/**
 * Development-only performance dataset (phase 9.5a). Seeding replaces the
 * previous marked rows atomically, so repeated runs always leave exactly the
 * requested count and clearing cannot touch real entries.
 */

export interface SeedPerformanceResult {
  count: number;
  durationMs: number;
}

const performanceGlobal = globalThis as {
  performance?: { now?: () => number };
};

/** High-resolution clock when the runtime provides one, wall clock otherwise. */
export function nowMs(): number {
  return performanceGlobal.performance?.now?.() ?? Date.now();
}

export async function seedPerformanceData(
  db: SQLiteDatabase,
  options: { count?: number; endDate?: string } = {},
): Promise<SeedPerformanceResult> {
  const count = options.count ?? PERFORMANCE_SEED_COUNT;
  const endDate = options.endDate ?? todayIso();

  const [expenseCategories, incomeCategories] = await Promise.all([
    readCategories(db, 'expense'),
    readCategories(db, 'income'),
  ]);

  const entries = buildPerformanceEntries({
    count,
    endDate,
    expenseCategoryIds: expenseCategories.map((category) => category.id),
    incomeCategoryIds: incomeCategories.map((category) => category.id),
  });

  const now = new Date().toISOString();
  const started = nowMs();

  await db.withTransactionAsync(async () => {
    await deletePerformanceEntries(db, PERF_SEED_MARKER);
    const inserter = await createPerformanceInserter(db);
    try {
      for (const entry of entries) {
        await inserter.insert(entry, PERF_SEED_MARKER, now);
      }
    } finally {
      await inserter.finalize();
    }
  });

  return { count: entries.length, durationMs: Math.round(nowMs() - started) };
}

export async function clearPerformanceData(db: SQLiteDatabase): Promise<number> {
  return deletePerformanceEntries(db, PERF_SEED_MARKER);
}

export async function readPerformanceSeedCount(db: SQLiteDatabase): Promise<number> {
  return countPerformanceEntries(db, PERF_SEED_MARKER);
}
