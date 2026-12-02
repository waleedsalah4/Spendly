import { useQuery } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';

import { todayIso } from '@/domain/dates';
import { queryKeys } from '@/lib/query-keys';
import { readActiveBudgets } from '@/services/budgets';
import { useSettingsStore } from '@/stores/settings-store';

export type { ActiveBudget, BudgetPeriod, BudgetScope } from '@/services/budgets';
export type { BudgetProgress, BudgetStatus } from '@/domain/budgets';

/**
 * Active budgets for the current period (plan §5.11 / phase 5.2).
 *
 * The service owns effective-date selection and spending; this hook only feeds
 * it the user's month/week start days and near-limit threshold, and keeps those
 * values in the query key so changing a setting refetches the list.
 */
export function useActiveBudgets(referenceDate: string = todayIso()) {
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
  });
}
