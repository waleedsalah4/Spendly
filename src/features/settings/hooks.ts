import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';

import { queryKeys } from '@/lib/query-keys';
import { countActiveCategories } from '@/services/categories';
import {
  clearPerformanceData,
  readPerformanceSeedCount,
  seedPerformanceData,
} from '@/services/performance';
import {
  runPerformanceBenchmarks,
  type PerformanceBenchmark,
} from '@/services/performance-benchmarks';
import { updateSetting, type AppSettings, type SettingsKey } from '@/services/settings';
import { countAllTags } from '@/services/tags';
import { countAllTransactions } from '@/services/transactions';
import { useSettingsStore } from '@/stores/settings-store';

/**
 * Settings data hooks (plan §4.3). The route and its section components never
 * receive `db`: reads come from `useSettingsCounts` and validated writes from
 * `useUpdateSetting`.
 */

export function useSettingsCounts() {
  const db = useSQLiteContext();

  return useQuery({
    queryKey: queryKeys.settings.counts,
    queryFn: async () => ({
      categories: await countActiveCategories(db),
      entries: await countAllTransactions(db),
      tags: await countAllTags(db),
    }),
  });
}

/**
 * Validate and persist one setting through the service, then mirror the
 * accepted value into the store. Returns false when validation rejected it.
 */
export function useUpdateSetting() {
  const db = useSQLiteContext();
  const applySetting = useSettingsStore((state) => state.applySetting);

  return useCallback(
    async <K extends SettingsKey>(key: K, value: AppSettings[K]): Promise<boolean> => {
      const result = await updateSetting(db, key, value);
      if (!result.ok) return false;

      applySetting(key, result.value as AppSettings[K]);
      return true;
    },
    [applySetting, db],
  );
}

export type PerformanceBusy = 'seed' | 'benchmark' | 'clear' | null;

/**
 * Dev-only performance dataset controls (phase 9.5b). Seeding and clearing
 * invalidate the same read prefixes as a normal entry write, so the screens
 * immediately reflect the 10,000-row dataset.
 */
export function usePerformanceData() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState<PerformanceBusy>(null);
  const [count, setCount] = useState<number | null>(null);
  const [results, setResults] = useState<PerformanceBenchmark[] | null>(null);
  const [error, setError] = useState(false);

  const refreshCount = useCallback(async () => {
    setCount(await readPerformanceSeedCount(db));
  }, [db]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const value = await readPerformanceSeedCount(db);
      if (!cancelled) setCount(value);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [db]);

  const invalidateReads = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.budgets.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.counts }),
    ]);
  }, [queryClient]);

  const seed = useCallback(async () => {
    setBusy('seed');
    setError(false);
    try {
      const result = await seedPerformanceData(db);
      await invalidateReads();
      await refreshCount();
      setResults(null);
      return result;
    } catch {
      setError(true);
      return null;
    } finally {
      setBusy(null);
    }
  }, [db, invalidateReads, refreshCount]);

  const benchmark = useCallback(async () => {
    setBusy('benchmark');
    setError(false);
    try {
      const next = await runPerformanceBenchmarks(db);
      setResults(next);
      return next;
    } catch {
      setError(true);
      return null;
    } finally {
      setBusy(null);
    }
  }, [db]);

  const clear = useCallback(async () => {
    setBusy('clear');
    setError(false);
    try {
      const removed = await clearPerformanceData(db);
      await invalidateReads();
      await refreshCount();
      setResults(null);
      return removed;
    } catch {
      setError(true);
      return null;
    } finally {
      setBusy(null);
    }
  }, [db, invalidateReads, refreshCount]);

  return { busy, count, results, error, seed, benchmark, clear };
}
