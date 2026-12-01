import type { CategoryGroup, CategoryKind } from '@/domain/categories';
import type { DatePeriod } from '@/domain/periods';
import {
  normalizeAmountRange,
  type AmountRangeFilter,
  type SearchEntryKind,
  type SearchFilters,
} from '@/domain/search';

/**
 * Draft model for the filter sheet (phase 6.3). The sheet edits a draft so that
 * closing or cancelling changes nothing; Apply converts it back to the applied
 * `SearchFilters`. The "range enabled" flags are UI state: an enabled range may
 * still have no amount typed, which cannot be represented by the filters alone.
 */

export interface FilterDraft {
  kind?: SearchEntryKind;
  categoryId?: number;
  dateEnabled: boolean;
  period: DatePeriod;
  amountEnabled: boolean;
  range: AmountRangeFilter;
  tagIds: number[];
}

/** Copy the applied filters into a draft, seeding the date range on a month. */
export function draftFromFilters(filters: SearchFilters, defaultPeriod: DatePeriod): FilterDraft {
  return {
    kind: filters.kind,
    categoryId: filters.categoryId,
    dateEnabled: filters.period !== undefined,
    period: filters.period ?? defaultPeriod,
    amountEnabled: filters.minAmountMinor !== undefined || filters.maxAmountMinor !== undefined,
    range: { minAmountMinor: filters.minAmountMinor, maxAmountMinor: filters.maxAmountMinor },
    tagIds: filters.tagIds ?? [],
  };
}

/** Convert the draft to applied filters: disabled ranges and empty values drop out. */
export function filtersFromDraft(draft: FilterDraft): SearchFilters {
  const range = draft.amountEnabled ? normalizeAmountRange(draft.range) : {};
  const tagIds = [...new Set(draft.tagIds)];

  return {
    kind: draft.kind,
    categoryId: draft.categoryId,
    period: draft.dateEnabled ? draft.period : undefined,
    ...range,
    ...(tagIds.length > 0 ? { tagIds } : {}),
  };
}

/**
 * Apply a kind without leaving a category of the other kind behind. "Any" keeps
 * the selected category, because a category filter works on its own.
 */
export function withKind(
  draft: FilterDraft,
  kind: SearchEntryKind | undefined,
  categoryKindById: Map<number, CategoryKind>,
): FilterDraft {
  if (kind === undefined || draft.categoryId === undefined) {
    return { ...draft, kind };
  }

  const categoryKind = categoryKindById.get(draft.categoryId);
  const categoryId =
    categoryKind !== undefined && categoryKind !== kind ? undefined : draft.categoryId;

  return { ...draft, kind, categoryId };
}

/** Category groups for the draft kind; "any" offers both kinds. */
export function groupsForKind(
  kind: SearchEntryKind | undefined,
  expenseGroups: CategoryGroup[],
  incomeGroups: CategoryGroup[],
): CategoryGroup[] {
  if (kind === 'expense') return expenseGroups;
  if (kind === 'income') return incomeGroups;
  return [...expenseGroups, ...incomeGroups];
}

/** Map every offered category id to its kind, for the kind/category invariant. */
export function categoryKindMap(
  expenseGroups: CategoryGroup[],
  incomeGroups: CategoryGroup[],
): Map<number, CategoryKind> {
  const map = new Map<number, CategoryKind>();

  for (const group of [...expenseGroups, ...incomeGroups]) {
    map.set(group.parent.id, group.parent.kind);
    for (const child of group.children) {
      map.set(child.id, child.kind);
    }
  }

  return map;
}
