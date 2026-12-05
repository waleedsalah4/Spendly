import { describe, expect, it } from '@jest/globals';

import type { CategoryBreakdownItem } from '@/features/transactions/hooks';
import { findSelectedParent } from '@/features/reports/selected-parent';

function row(
  categoryId: number | null,
  name: string | null,
): CategoryBreakdownItem {
  return {
    categoryId,
    name,
    color: null,
    totalMinor: 1000,
    hasChildren: false,
  };
}

describe('findSelectedParent', () => {
  it('returns null at the top level even when an Uncategorized row exists', () => {
    const rows = [row(1, 'Food'), row(null, null)];

    expect(findSelectedParent(rows, null)).toBeNull();
  });

  it('finds the selected positive category id', () => {
    const rows = [row(1, 'Food'), row(null, null)];

    expect(findSelectedParent(rows, 1)).toMatchObject({ categoryId: 1, name: 'Food' });
  });

  it('returns null when the selected id is missing', () => {
    expect(findSelectedParent([row(1, 'Food')], 2)).toBeNull();
  });
});
