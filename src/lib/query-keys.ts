import type { CategoryKind } from '@/domain/categories';
import type { DatePeriod } from '@/domain/periods';

/**
 * Every React Query key in one place (plan §4.3). Keys are hierarchical so a
 * single prefix invalidation after a write clears every related read:
 *
 *   queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all })
 *
 * Feature hooks own both their keys and the invalidation of those keys; screens
 * never build a key themselves.
 */
export const queryKeys = {
  transactions: {
    /** Prefix for every transaction read. */
    all: ['transactions'] as const,
    totals: (period: DatePeriod) => ['transactions', 'totals', period.start, period.end] as const,
    dailyTotals: (period: DatePeriod) =>
      ['transactions', 'dailyTotals', period.start, period.end] as const,
    day: (isoDate: string) => ['transactions', 'day', isoDate] as const,
    periodEntries: (period: DatePeriod) =>
      ['transactions', 'periodEntries', period.start, period.end] as const,
    detail: (id: number) => ['transactions', 'detail', id] as const,
    breakdown: (period: DatePeriod) =>
      ['transactions', 'breakdown', period.start, period.end] as const,
  },
  settings: {
    /** Prefix for settings-adjacent reads. */
    all: ['settings'] as const,
    /** Category and entry counts shown in the Data section. */
    counts: ['settings', 'counts'] as const,
  },
  categories: {
    /** Prefix for every category read. */
    all: ['categories'] as const,
    /** Active categories of one kind, used by the entry picker. */
    list: (kind: CategoryKind) => ['categories', 'list', kind] as const,
    /** One active category, used by the management edit screen. */
    detail: (id: number) => ['categories', 'detail', id] as const,
    /** All archived categories, shown in the management Archived card. */
    archived: ['categories', 'archived'] as const,
    /** One archived category for the restore screen. */
    archivedDetail: (id: number) => ['categories', 'archivedDetail', id] as const,
  },
} as const;
