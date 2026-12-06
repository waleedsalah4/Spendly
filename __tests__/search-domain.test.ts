import { describe, expect, it } from '@jest/globals';

import type { CategoryGroup, CategoryNode } from '@/domain/categories';
import {
  clearSearchFilter,
  hasActiveCriteria,
  matchesSearchText,
  normalizeAmountRange,
  summarizeSearchResults,
  type SearchFilters,
} from '@/domain/search';
import {
  categoryKindMap,
  draftFromFilters,
  filtersFromDraft,
  groupsForKind,
  withKind,
} from '@/features/search/filter-draft';
import { parseInitialFilters } from '@/features/search/initial-filters';

describe('matchesSearchText', () => {
  it('matches description text across Arabic spelling variants', () => {
    expect(matchesSearchText(['قهوة عربية'], 'قهوه')).toBe(true);
    expect(matchesSearchText(['فاتورة المياه'], 'مياه')).toBe(true);
  });

  it('matches the note when the description does not', () => {
    expect(matchesSearchText(['Taxi', 'قهوة مع صديق'], 'قهوه')).toBe(true);
  });

  it('matches a tag name and ignores Latin case', () => {
    expect(matchesSearchText(['Taxi', null, 'Work'], 'work')).toBe(true);
  });

  it('matches Latin text inside a mixed-direction field', () => {
    expect(matchesSearchText(['مصروف Taxi'], 'taxi')).toBe(true);
    expect(matchesSearchText(['مصروف Taxi'], 'مصروف')).toBe(true);
  });

  it('treats an empty, whitespace-only, or missing query as a match', () => {
    expect(matchesSearchText(['Taxi'], '')).toBe(true);
    expect(matchesSearchText(['Taxi'], '   ')).toBe(true);
    expect(matchesSearchText([null], undefined)).toBe(true);
  });

  it('returns false when no field contains the query', () => {
    expect(matchesSearchText(['Taxi', null], 'قهوه')).toBe(false);
    expect(matchesSearchText([null, undefined, ''], 'anything')).toBe(false);
  });
});

describe('summarizeSearchResults', () => {
  it('splits expense and income and counts every match', () => {
    const totals = summarizeSearchResults([
      { kind: 'expense', amountMinor: 1000 },
      { kind: 'expense', amountMinor: 500 },
      { kind: 'income', amountMinor: 3000 },
    ]);

    expect(totals).toEqual({ expenseMinor: 1500, incomeMinor: 3000, count: 3 });
  });

  it('returns zeros for an empty result', () => {
    expect(summarizeSearchResults([])).toEqual({ expenseMinor: 0, incomeMinor: 0, count: 0 });
  });
});

const PERIOD = { start: '2026-12-01', end: '2026-12-31' };

const ALL_FILTERS: SearchFilters = {
  kind: 'expense',
  categoryId: 3,
  period: PERIOD,
  minAmountMinor: 100,
  maxAmountMinor: 500,
  tagIds: [2, 7],
};

describe('hasActiveCriteria', () => {
  it('treats an empty or whitespace-only criteria as inactive', () => {
    expect(hasActiveCriteria({})).toBe(false);
    expect(hasActiveCriteria({ text: '' })).toBe(false);
    expect(hasActiveCriteria({ text: '   ' })).toBe(false);
    expect(hasActiveCriteria({ tagIds: [] })).toBe(false);
  });

  it('activates for text or any single filter, including a zero bound', () => {
    expect(hasActiveCriteria({ text: 'coffee' })).toBe(true);
    expect(hasActiveCriteria({ kind: 'income' })).toBe(true);
    expect(hasActiveCriteria({ categoryId: 3 })).toBe(true);
    expect(hasActiveCriteria({ period: PERIOD })).toBe(true);
    expect(hasActiveCriteria({ minAmountMinor: 0 })).toBe(true);
    expect(hasActiveCriteria({ maxAmountMinor: 0 })).toBe(true);
    expect(hasActiveCriteria({ tagIds: [2] })).toBe(true);
  });
});

describe('clearSearchFilter', () => {
  it('removes only the requested dimension and keeps the query text', () => {
    expect(clearSearchFilter(ALL_FILTERS, 'kind')).toEqual({
      ...ALL_FILTERS,
      kind: undefined,
    });
    expect(clearSearchFilter(ALL_FILTERS, 'category')).toEqual({
      ...ALL_FILTERS,
      categoryId: undefined,
    });
    expect(clearSearchFilter(ALL_FILTERS, 'period')).toEqual({
      ...ALL_FILTERS,
      period: undefined,
    });
  });

  it('removes both amount bounds together and leaves everything else', () => {
    const cleared = clearSearchFilter(ALL_FILTERS, 'amount');

    expect(cleared.minAmountMinor).toBeUndefined();
    expect(cleared.maxAmountMinor).toBeUndefined();
    expect(cleared.kind).toBe('expense');
    expect(cleared.categoryId).toBe(3);
    expect(cleared.period).toEqual(PERIOD);
    expect(cleared.tagIds).toEqual([2, 7]);
  });

  it('removes the whole tag filter and leaves everything else', () => {
    const cleared = clearSearchFilter(ALL_FILTERS, 'tags');

    expect(cleared.tagIds).toBeUndefined();
    expect(cleared.kind).toBe('expense');
    expect(cleared.categoryId).toBe(3);
    expect(cleared.minAmountMinor).toBe(100);
  });
});

describe('normalizeAmountRange', () => {
  it('swaps an inverted range so it still filters', () => {
    expect(normalizeAmountRange({ minAmountMinor: 500, maxAmountMinor: 100 })).toEqual({
      minAmountMinor: 100,
      maxAmountMinor: 500,
    });
  });

  it('keeps an ordered, partial, equal, or empty range unchanged', () => {
    expect(normalizeAmountRange({ minAmountMinor: 100, maxAmountMinor: 500 })).toEqual({
      minAmountMinor: 100,
      maxAmountMinor: 500,
    });
    expect(normalizeAmountRange({ minAmountMinor: 100 })).toEqual({ minAmountMinor: 100 });
    expect(normalizeAmountRange({ maxAmountMinor: 500 })).toEqual({ maxAmountMinor: 500 });
    expect(normalizeAmountRange({ minAmountMinor: 100, maxAmountMinor: 100 })).toEqual({
      minAmountMinor: 100,
      maxAmountMinor: 100,
    });
    expect(normalizeAmountRange({})).toEqual({});
  });
});

function node(
  id: number,
  kind: 'expense' | 'income',
  parentId: number | null = null,
): CategoryNode {
  return {
    id,
    name: `Category ${id}`,
    parentId,
    kind,
    color: '#000000',
    icon: null,
    sortOrder: 0,
  };
}

const EXPENSE_GROUPS: CategoryGroup[] = [
  { parent: node(1, 'expense'), children: [node(2, 'expense', 1)] },
];
const INCOME_GROUPS: CategoryGroup[] = [{ parent: node(3, 'income'), children: [] }];

describe('filter draft', () => {
  it('seeds a draft from the applied filters and a default month', () => {
    const draft = draftFromFilters({}, PERIOD);

    expect(draft.dateEnabled).toBe(false);
    expect(draft.period).toEqual(PERIOD);
    expect(draft.amountEnabled).toBe(false);
    expect(draft.kind).toBeUndefined();
    expect(draft.categoryId).toBeUndefined();
  });

  it('enables the ranges that are already applied', () => {
    const applied: SearchFilters = {
      kind: 'income',
      categoryId: 3,
      period: { start: '2026-11-01', end: '2026-11-30' },
      minAmountMinor: 100,
      maxAmountMinor: 500,
      tagIds: [4, 9],
    };

    const draft = draftFromFilters(applied, PERIOD);

    expect(draft.kind).toBe('income');
    expect(draft.categoryId).toBe(3);
    expect(draft.dateEnabled).toBe(true);
    expect(draft.period).toEqual(applied.period);
    expect(draft.amountEnabled).toBe(true);
    expect(draft.range).toEqual({ minAmountMinor: 100, maxAmountMinor: 500 });
    expect(draft.tagIds).toEqual([4, 9]);
  });

  it('drops disabled ranges and orders an inverted amount pair', () => {
    const disabled = filtersFromDraft({
      dateEnabled: false,
      period: PERIOD,
      amountEnabled: false,
      range: { minAmountMinor: 500, maxAmountMinor: 100 },
      tagIds: [],
    });
    expect(disabled).toEqual({});

    const enabled = filtersFromDraft({
      dateEnabled: true,
      period: PERIOD,
      amountEnabled: true,
      range: { minAmountMinor: 500, maxAmountMinor: 100 },
      tagIds: [],
    });
    expect(enabled).toEqual({ period: PERIOD, minAmountMinor: 100, maxAmountMinor: 500 });
  });

  it('keeps an enabled amount range with no bounds as no amount filter', () => {
    const filters = filtersFromDraft({
      dateEnabled: false,
      period: PERIOD,
      amountEnabled: true,
      range: {},
      tagIds: [],
    });

    expect(filters).toEqual({});
  });

  it('carries the selected tags and dedupes them', () => {
    const filters = filtersFromDraft({
      dateEnabled: false,
      period: PERIOD,
      amountEnabled: false,
      range: {},
      tagIds: [2, 2, 7],
    });

    expect(filters).toEqual({ tagIds: [2, 7] });
  });

  it('drops a category of the other kind and keeps a compatible one', () => {
    const base = draftFromFilters({ categoryId: 2 }, PERIOD);
    const map = categoryKindMap(EXPENSE_GROUPS, INCOME_GROUPS);

    expect(withKind(base, 'expense', map).categoryId).toBe(2);
    expect(withKind(base, 'income', map).categoryId).toBeUndefined();
    expect(withKind(base, undefined, map).categoryId).toBe(2);
  });

  it('offers both kinds of groups for "any" and maps every category kind', () => {
    const anyGroups = groupsForKind(undefined, EXPENSE_GROUPS, INCOME_GROUPS);
    expect(anyGroups).toHaveLength(2);
    expect(groupsForKind('income', EXPENSE_GROUPS, INCOME_GROUPS)).toBe(INCOME_GROUPS);

    const map = categoryKindMap(EXPENSE_GROUPS, INCOME_GROUPS);
    expect(map.get(1)).toBe('expense');
    expect(map.get(2)).toBe('expense');
    expect(map.get(3)).toBe('income');
  });
});

describe('parseInitialFilters', () => {
  it('accepts a complete ordered date range and a positive category id', () => {
    expect(
      parseInitialFilters({ start: '2026-12-01', end: '2026-12-31', categoryId: '7' }),
    ).toEqual({
      period: { start: '2026-12-01', end: '2026-12-31' },
      categoryId: 7,
    });
  });

  it('ignores a partial, reversed, or invalid date range', () => {
    expect(parseInitialFilters({ start: '2026-12-01' })).toEqual({});
    expect(parseInitialFilters({ start: '2026-12-31', end: '2026-12-01' })).toEqual({});
    expect(parseInitialFilters({ start: '2026-02-30', end: '2026-03-01' })).toEqual({});
  });

  it('accepts only strictly positive integer category ids', () => {
    expect(parseInitialFilters({ categoryId: '0' })).toEqual({});
    expect(parseInitialFilters({ categoryId: '-1' })).toEqual({});
    expect(parseInitialFilters({ categoryId: 'abc' })).toEqual({});
    expect(parseInitialFilters({ categoryId: '1.5' })).toEqual({});
    expect(parseInitialFilters({ categoryId: '12' })).toEqual({ categoryId: 12 });
  });

  it('takes the first value of a repeated parameter', () => {
    expect(parseInitialFilters({ categoryId: ['4', '5'] })).toEqual({ categoryId: 4 });
    expect(parseInitialFilters({ start: ['2026-12-01', '2026-11-01'], end: '2026-12-31' })).toEqual(
      { period: { start: '2026-12-01', end: '2026-12-31' } },
    );
  });

  it('returns no filters for an empty route', () => {
    expect(parseInitialFilters({})).toEqual({});
  });
});
