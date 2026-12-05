import { describe, expect, it } from '@jest/globals';

import {
  filterRecentDescriptions,
  groupRecentDescriptions,
  type RecentDescription,
} from '@/domain/descriptions';

function item(description: string, overrides: Partial<RecentDescription> = {}): RecentDescription {
  return {
    description,
    kind: 'expense',
    categoryId: null,
    categoryName: null,
    categoryColor: null,
    ...overrides,
  };
}

describe('groupRecentDescriptions', () => {
  it('trims text, drops empty descriptions, and keeps the newest normalized duplicate', () => {
    const grouped = groupRecentDescriptions([
      item('  Coffee  ', {
        categoryId: 4,
        categoryName: 'Coffee',
        categoryColor: '#b45309',
      }),
      item('coffee', { categoryId: 5, categoryName: 'Other' }),
      item('قهوة', { categoryId: 2, categoryName: 'مشروبات' }),
      item('قهوه', { categoryId: 3 }),
      item('   '),
    ]);

    expect(grouped).toEqual([
      {
        description: 'Coffee',
        kind: 'expense',
        categoryId: 4,
        categoryName: 'Coffee',
        categoryColor: '#b45309',
      },
      {
        description: 'قهوة',
        kind: 'expense',
        categoryId: 2,
        categoryName: 'مشروبات',
        categoryColor: null,
      },
    ]);
  });

  it('respects the limit and treats a non-positive limit as empty', () => {
    const rows = [item('One'), item('Two'), item('Three')];

    expect(groupRecentDescriptions(rows, 2).map((row) => row.description)).toEqual([
      'One',
      'Two',
    ]);
    expect(groupRecentDescriptions(rows, 0)).toEqual([]);
  });
});

describe('filterRecentDescriptions', () => {
  const items = [item('Coffee'), item('قهوة'), item('Groceries')];

  it('matches with the Arabic-aware normalizer and returns all for a blank query', () => {
    expect(filterRecentDescriptions(items, 'قهوه')).toEqual([items[1]]);
    expect(filterRecentDescriptions(items, 'COF')).toEqual([items[0]]);
    expect(filterRecentDescriptions(items, '   ')).toEqual(items);
  });

  it('caps filtered results and returns nothing for a non-positive limit', () => {
    expect(filterRecentDescriptions(items, '', 2)).toHaveLength(2);
    expect(filterRecentDescriptions(items, 'o', 0)).toEqual([]);
  });
});
