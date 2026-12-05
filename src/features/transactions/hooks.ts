import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback } from 'react';

import type { DatePeriod } from '@/domain/periods';
import { queryKeys } from '@/lib/query-keys';
import {
  createTransaction,
  deleteTransaction,
  readCategoryBreakdown,
  readDailyTotals,
  readDayEntries,
  readPeriodEntries,
  readPeriodTotals,
  readRecentDescriptions,
  readTransaction,
  updateTransaction,
  type TransactionInput,
  type TransactionMutationResult,
} from '@/services/transactions';

export type {
  CategoryBreakdownItem,
  DailyTotals,
  PeriodTotals,
  RecentDescription,
  TransactionDetail,
  TransactionInput,
  TransactionListItem,
  TransactionMutationResult,
  TransactionValidationError,
} from '@/services/transactions';

/** The shared write schema, so the form validates with the service contract. */
export { transactionInputSchema, transactionMessageKeyFor } from '@/services/transactions';

/**
 * Data hooks for entry reads and writes (plan §4.3). Screens and components
 * call these instead of touching SQLite, React Query, or repositories; keys
 * live in `src/lib/query-keys.ts`, and the mutation hooks below invalidate
 * `queryKeys.transactions.all` after a successful write.
 */

/** Totals for any period: a custom month, a year, or a custom range. */
export function usePeriodTotals(period: DatePeriod) {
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

/** Entries for a custom range, newest day first (plan §5.9). */
export function usePeriodEntries(period: DatePeriod) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: queryKeys.transactions.periodEntries(period),
    queryFn: () => readPeriodEntries(db, period),
  });
}

/**
 * Totals for one day. A one-day `DatePeriod` reuses the SQL totals query, so the
 * day view gets the same expense/income/count shape as the month view.
 */
export function useDayTotals(isoDate: string) {
  const db = useSQLiteContext();
  const period: DatePeriod = { start: isoDate, end: isoDate };
  return useQuery({
    queryKey: queryKeys.transactions.totals(period),
    queryFn: () => readPeriodTotals(db, period),
  });
}

/** Per-day expense/income/count for a period (calendar grid, week card, year view). */
export function useDailyTotals(period: DatePeriod) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: queryKeys.transactions.dailyTotals(period),
    queryFn: () => readDailyTotals(db, period),
  });
}

export function useCategoryBreakdown(period: DatePeriod) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: queryKeys.transactions.breakdown(period),
    queryFn: () => readCategoryBreakdown(db, period),
  });
}

/**
 * Parent-scoped breakdown for the category drill-down: the parent's direct
 * entries plus its direct children. A null parent disables the query, so the
 * month view only runs it after a category is opened.
 */
export function useSubcategoryBreakdown(period: DatePeriod, parentId: number | null) {
  const db = useSQLiteContext();
  const parent = parentId ?? 0;

  return useQuery({
    queryKey: queryKeys.transactions.breakdown(period, parent),
    queryFn: () => readCategoryBreakdown(db, period, parent),
    enabled: parentId !== null,
  });
}

/**
 * One entry for the edit form. `null` disables the query, so create mode does
 * not read anything; the key still keeps detail reads under `transactions.all`
 * and therefore invalidates them with the same write hook.
 */
export function useTransaction(id: number | null) {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: queryKeys.transactions.detail(id ?? 0),
    queryFn: () => readTransaction(db, id ?? 0),
    enabled: id !== null,
  });
}

/**
 * Recent descriptions for the entry-form autocomplete (phase 9.1a). The key
 * sits under `transactions.all`, so every successful entry write refreshes the
 * suggestions along with the day and totals reads.
 */
export function useRecentDescriptions() {
  const db = useSQLiteContext();
  return useQuery({
    queryKey: queryKeys.transactions.recentDescriptions,
    queryFn: () => readRecentDescriptions(db),
  });
}

/**
 * One invalidation point for every entry write. `transactions.all` is the
 * prefix for day lists, totals, and breakdowns; budgets spend from the same
 * table, and the Settings counts also read it, so all three are cleared in the
 * same pass. Validation failures are typed results, not thrown errors, and do
 * not change stored data.
 */
function useInvalidateAfterTransactionWrite() {
  const queryClient = useQueryClient();

  return useCallback(
    async (result: TransactionMutationResult) => {
      if (!result.ok) return;

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.budgets.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.settings.counts }),
      ]);
    },
    [queryClient],
  );
}

export function useCreateTransaction() {
  const db = useSQLiteContext();
  const invalidateAfterWrite = useInvalidateAfterTransactionWrite();

  return useMutation({
    mutationFn: (input: TransactionInput) => createTransaction(db, input),
    onSuccess: invalidateAfterWrite,
  });
}

export interface UpdateTransactionVariables {
  id: number;
  input: TransactionInput;
}

export function useUpdateTransaction() {
  const db = useSQLiteContext();
  const invalidateAfterWrite = useInvalidateAfterTransactionWrite();

  return useMutation({
    mutationFn: ({ id, input }: UpdateTransactionVariables) => updateTransaction(db, id, input),
    onSuccess: invalidateAfterWrite,
  });
}

export function useDeleteTransaction() {
  const db = useSQLiteContext();
  const invalidateAfterWrite = useInvalidateAfterTransactionWrite();

  return useMutation({
    mutationFn: (id: number) => deleteTransaction(db, id),
    onSuccess: invalidateAfterWrite,
  });
}
