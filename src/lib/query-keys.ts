import type { CategoryKind } from '@/domain/categories';
import type { DatePeriod } from '@/domain/periods';
import type { SearchCriteria } from '@/domain/search';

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
    /** Recent descriptions for the entry-form autocomplete (phase 9.1a). */
    recentDescriptions: ['transactions', 'recentDescriptions'] as const,
    breakdown: (period: DatePeriod, parentId?: number) =>
      parentId === undefined
        ? (['transactions', 'breakdown', period.start, period.end] as const)
        : (['transactions', 'breakdown', period.start, period.end, parentId] as const),
    /**
     * Search results for one criteria object (plan §5.10). The object is plain
     * and serialisable; React Query hashes its keys deterministically, so two
     * equal criteria share one cache entry and a changed filter is a new one.
     */
    search: (criteria: SearchCriteria) => ['transactions', 'search', criteria] as const,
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
  tags: {
    /** Prefix for every tag read. */
    all: ['tags'] as const,
    /** All tags, used by the entry and filter pickers. */
    list: ['tags', 'list'] as const,
    /** Tags with entry counts, used by the Settings management list. */
    usage: ['tags', 'usage'] as const,
    /** One tag with its usage count, for the management edit screen. */
    detail: (id: number) => ['tags', 'detail', id] as const,
  },
  recurring: {
    /** Prefix for every recurring-rule read. */
    all: ['recurring'] as const,
    /** All rules, used by the Settings management list. */
    list: ['recurring', 'list'] as const,
    /** One rule, used by the edit screen. */
    detail: (id: number) => ['recurring', 'detail', id] as const,
  },
  budgets: {
    /** Prefix for every budget read. */
    all: ['budgets'] as const,
    /**
     * Active budgets for one reference day and set of regional/budget settings.
     * The settings are part of the key because they decide the monthly/weekly
     * range and the near-limit state.
     */
    active: (
      referenceDate: string,
      monthStartDay: number,
      weekStartDay: number,
      nearLimitPercent: number,
    ) =>
      ['budgets', 'active', referenceDate, monthStartDay, weekStartDay, nearLimitPercent] as const,
    /** One budget row, used by the edit form. */
    detail: (id: number) => ['budgets', 'detail', id] as const,
  },
} as const;
