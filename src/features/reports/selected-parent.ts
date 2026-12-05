import type { CategoryBreakdownItem } from '@/features/transactions/hooks';

/**
 * The selected parent row, or null at the top level. `null` is also the
 * Uncategorized row's categoryId, so it must never be treated as a selection.
 */
export function findSelectedParent(
  rows: readonly CategoryBreakdownItem[],
  selectedParentId: number | null,
): CategoryBreakdownItem | null {
  if (selectedParentId === null) return null;
  return rows.find((row) => row.categoryId === selectedParentId) ?? null;
}
