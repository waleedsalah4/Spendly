import { describe, expect, it } from '@jest/globals';

import { getCategoryRowAction } from '@/features/reports/category-row-action';

const TOP_LEVEL = {
  isDrilldown: false,
  parentCategoryId: null,
  canDrill: true,
  canOpenEntries: true,
};

const DRILLDOWN = {
  ...TOP_LEVEL,
  isDrilldown: true,
  parentCategoryId: 1,
};

describe('getCategoryRowAction', () => {
  it('drills into a top-level parent that has children', () => {
    expect(getCategoryRowAction({ categoryId: 1, hasChildren: true }, TOP_LEVEL)).toBe('drill');
  });

  it('opens entries for a top-level leaf category', () => {
    expect(getCategoryRowAction({ categoryId: 4, hasChildren: false }, TOP_LEVEL)).toBe('entries');
  });

  it('keeps uncategorized static', () => {
    expect(getCategoryRowAction({ categoryId: null, hasChildren: false }, TOP_LEVEL)).toBeNull();
  });

  it('opens entries for a subcategory in the drilled-down view', () => {
    expect(getCategoryRowAction({ categoryId: 4, hasChildren: false }, DRILLDOWN)).toBe('entries');
  });

  it('keeps the parent direct row static in the drilled-down view', () => {
    expect(getCategoryRowAction({ categoryId: 1, hasChildren: false }, DRILLDOWN)).toBeNull();
  });

  it('returns null when neither action is available', () => {
    const noActions = { ...TOP_LEVEL, canDrill: false, canOpenEntries: false };

    expect(getCategoryRowAction({ categoryId: 1, hasChildren: true }, noActions)).toBeNull();
    expect(getCategoryRowAction({ categoryId: 4, hasChildren: false }, noActions)).toBeNull();
  });
});
