import type { CategoryBreakdownItem } from '@/features/transactions/hooks';

export type CategoryRowAction = 'drill' | 'entries';

export interface CategoryRowActionOptions {
  /** True while the pie is showing a selected parent's children. */
  isDrilldown: boolean;
  /** The parent whose children are showing, or null at the top level. */
  parentCategoryId: number | null;
  /** A parent with children can open the subcategory view. */
  canDrill: boolean;
  /** A leaf/subcategory can open the pre-filtered entries view. */
  canOpenEntries: boolean;
}

/**
 * What tapping a category slice or legend row should do (phase 4.3). Top-level
 * parents with children drill down; leaves and subcategories open their
 * entries. The parent's own direct row in the subcategory view stays static:
 * the search category filter includes children, so it would not match that
 * row's direct-only amount. Uncategorized stays static for the same reason.
 */
export function getCategoryRowAction(
  row: Pick<CategoryBreakdownItem, 'categoryId' | 'hasChildren'>,
  options: CategoryRowActionOptions,
): CategoryRowAction | null {
  if (!options.isDrilldown) {
    if (row.hasChildren && options.canDrill) return 'drill';
    if (options.canOpenEntries && row.categoryId !== null) return 'entries';
    return null;
  }

  if (
    options.canOpenEntries &&
    row.categoryId !== null &&
    row.categoryId !== options.parentCategoryId
  ) {
    return 'entries';
  }

  return null;
}
