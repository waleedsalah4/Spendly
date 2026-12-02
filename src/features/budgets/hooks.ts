import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { todayIso } from '@/domain/dates';
import { queryKeys } from '@/lib/query-keys';
import {
  createBudget,
  readActiveBudgets,
  readBudget,
  updateBudget,
  type BudgetInput,
} from '@/services/budgets';
import { useSettingsStore } from '@/stores/settings-store';

export type {
  ActiveBudget,
  BudgetInput,
  BudgetPeriod,
  BudgetRow,
  BudgetScope,
  BudgetValidationError,
} from '@/services/budgets';
export type { BudgetProgress, BudgetStatus } from '@/domain/budgets';

export { BUDGET_ERROR_KEYS, budgetInputSchema, budgetMessageKeyFor } from '@/services/budgets';

/**
 * Budget reads and writes (plan §5.11 / phases 5.2–5.3).
 *
 * The read hook feeds the service the user's month/week start days and the
 * near-limit threshold, and keeps those values in the query key so changing a
 * setting refetches the list. Writes invalidate the shared budget prefix, so the
 * active list and the edit form refresh together.
 */

/** Active budgets for the current period. */
export function useActiveBudgets(
  referenceDate: string = todayIso(),
  options: { enabled?: boolean } = {},
) {
  const db = useSQLiteContext();
  const monthStartDay = useSettingsStore((state) => state.monthStartDay);
  const weekStartDay = useSettingsStore((state) => state.weekStartDay);
  const nearLimitPercent = useSettingsStore((state) => state.budgetNearLimitPercent);

  return useQuery({
    queryKey: queryKeys.budgets.active(
      referenceDate,
      monthStartDay,
      weekStartDay,
      nearLimitPercent,
    ),
    queryFn: () =>
      readActiveBudgets(db, {
        referenceDate,
        monthStartDay,
        weekStartDay,
        nearLimitPercent,
      }),
    enabled: options.enabled ?? true,
  });
}

/** One budget row for the edit form. `null` disables the query. */
export function useBudget(id: number | null) {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.budgets.detail(id ?? 0),
    queryFn: () => readBudget(db, id ?? 0),
    enabled: id !== null,
  });
}

export function useCreateBudget() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: BudgetInput) => createBudget(db, input),
    onSuccess: async (result) => {
      if (!result.ok) return;
      await queryClient.invalidateQueries({ queryKey: queryKeys.budgets.all });
    },
  });
}

export interface UpdateBudgetVariables {
  id: number;
  input: BudgetInput;
}

export function useUpdateBudget() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: UpdateBudgetVariables) => updateBudget(db, id, input),
    onSuccess: async (result) => {
      if (!result.ok) return;
      await queryClient.invalidateQueries({ queryKey: queryKeys.budgets.all });
    },
  });
}
