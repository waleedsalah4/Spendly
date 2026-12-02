import { useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { todayIso } from '@/domain/dates';
import { queryKeys } from '@/lib/query-keys';
import { generateRecurringEntries } from '@/services/recurring';

/**
 * Run the recurring generator once per app open (plan §5.12 / phase 7.3).
 *
 * The first run happens as soon as the shell mounts. Returning to the app from
 * the background runs it again so a long-lived app still catches up. The
 * database transaction and the exclusive `last_generated` cursor make repeated
 * runs safe: a second run on the same date inserts nothing.
 *
 * Generation is deliberately silent. Failure must not block or crash app open;
 * the next run retries from the same cursor. Only a run that actually inserted
 * entries invalidates the visible reads.
 */
export function useRecurringGeneration(): void {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const running = useRef(false);

  useEffect(() => {
    let mounted = true;

    const run = async () => {
      if (running.current) return;
      running.current = true;

      try {
        const result = await generateRecurringEntries(db, todayIso());
        if (!mounted || !result.ok) {
          if (__DEV__ && !result.ok) {
            console.warn('Recurring generation failed', result.errors);
          }
          return;
        }

        if (result.data.created > 0) {
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all }),
            queryClient.invalidateQueries({ queryKey: queryKeys.settings.counts }),
          ]);
        }
      } catch {
        // Opening the app must not fail because generation did; the next run retries.
      } finally {
        running.current = false;
      }
    };

    void run();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void run();
    });

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, [db, queryClient]);
}
