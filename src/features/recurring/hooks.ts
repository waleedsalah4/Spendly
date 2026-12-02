import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { todayIso } from '@/domain/dates';
import { queryKeys } from '@/lib/query-keys';
import {
  createRecurringRule,
  deleteRecurringRule,
  generateRecurringEntries,
  readRecurringRule,
  readRecurringRules,
  updateRecurringRule,
  type RecurringRuleInput,
} from '@/services/recurring';

export type {
  RecurringGenerationResult,
  RecurringMutationResult,
  RecurringRule,
  RecurringRuleInput,
  RecurringValidationError,
} from '@/services/recurring';

export {
  RECURRING_ERROR_KEYS,
  recurringMessageKeyFor,
  recurringRuleInputSchema,
} from '@/services/recurring';

/**
 * Recurring-rule reads, writes, and generation (plan §5.12 / phases 7.3–7.4).
 * The management pages call these hooks; writes refresh the rules and run the
 * same idempotent generator immediately, so a rule that starts today or in the
 * past shows its entries without waiting for the next app open.
 */

/**
 * Best-effort generation. Rule writes and app open both call it; the service's
 * transaction and `last_generated` cursor make a repeat a no-op. A failure is
 * silent because maintenance must never fail a form save; the next app open
 * retries from the same cursor.
 */
async function generateNow(db: SQLiteDatabase, queryClient: QueryClient): Promise<void> {
  try {
    const result = await generateRecurringEntries(db, todayIso());
    if (!result.ok || result.data.created === 0) return;

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.budgets.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.counts }),
    ]);
  } catch {
    // The next app-open run retries.
  }
}

/**
 * Run the recurring generator once per app open (phase 7.3). The first run
 * happens as soon as the shell mounts; returning to the foreground runs it
 * again so a long-lived app still catches up.
 */
export function useRecurringGeneration(): void {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const running = useRef(false);

  useEffect(() => {
    const run = async () => {
      if (running.current) return;
      running.current = true;

      try {
        await generateNow(db, queryClient);
      } finally {
        running.current = false;
      }
    };

    void run();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void run();
    });

    return () => subscription.remove();
  }, [db, queryClient]);
}

/** Every rule, active first, for Settings → Recurring. */
export function useRecurringRules() {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.recurring.list,
    queryFn: () => readRecurringRules(db),
  });
}

/** One rule for the edit screen. `null` disables the query. */
export function useRecurringRule(id: number | null) {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.recurring.detail(id ?? 0),
    queryFn: () => readRecurringRule(db, id ?? 0),
    enabled: id !== null,
  });
}

export function useCreateRecurringRule() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: RecurringRuleInput) => createRecurringRule(db, input),
    onSuccess: async (result) => {
      if (!result.ok) return;
      await queryClient.invalidateQueries({ queryKey: queryKeys.recurring.all });
      await generateNow(db, queryClient);
    },
  });
}

export interface UpdateRecurringRuleVariables {
  id: number;
  input: RecurringRuleInput;
}

export function useUpdateRecurringRule() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: UpdateRecurringRuleVariables) => updateRecurringRule(db, id, input),
    onSuccess: async (result) => {
      if (!result.ok) return;
      await queryClient.invalidateQueries({ queryKey: queryKeys.recurring.all });
      await generateNow(db, queryClient);
    },
  });
}

export function useDeleteRecurringRule() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: number) => deleteRecurringRule(db, id),
    onSuccess: async (result) => {
      if (!result.ok) return;
      await queryClient.invalidateQueries({ queryKey: queryKeys.recurring.all });
    },
  });
}
