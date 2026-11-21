import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import type { DatePeriod } from '@/domain/periods';
import { queryKeys } from '@/lib/query-keys';
import { readCategoryBreakdown, readDayEntries, readPeriodTotals } from '@/services/transactions';

export type {
  CategoryBreakdownItem,
  PeriodTotals,
  TransactionListItem,
} from '@/services/transactions';

/**
 * Read hooks for transaction data (plan §4.3). Screens and components call
 * these instead of touching SQLite, React Query, or repositories; keys live in
 * `src/lib/query-keys.ts` and mutation hooks in milestone 2 invalidate
 * `queryKeys.transactions.all`.
 */

export function useMonthTotals(period: DatePeriod) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: queryKeys.transactions.totals(period),
    queryFn: () => readPeriodTotals(db, period),
  });
}

export function useDayEntries(isoDate: string) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: queryKeys.transactions.day(isoDate),
    queryFn: () => readDayEntries(db, isoDate),
  });
}

export function useCategoryBreakdown(period: DatePeriod) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: queryKeys.transactions.breakdown(period),
    queryFn: () => readCategoryBreakdown(db, period),
  });
}
