import { matchesSearch } from './text';

/**
 * Pure category-tree helpers (plan §4.2 / §5.2). Categories are two levels:
 * a top-level category may own subcategories. The database already returns rows
 * in `sort_order, name` order, but these helpers sort again so callers can pass
 * any array and still get a deterministic picker.
 */

export type CategoryKind = 'expense' | 'income';

export interface CategoryNode {
  id: number;
  name: string;
  parentId: number | null;
  kind: CategoryKind;
  color: string;
  icon: string | null;
  sortOrder: number;
}

export interface CategoryGroup {
  parent: CategoryNode;
  children: CategoryNode[];
}

/**
 * Palette offered by the inline category create form (plan §5.2 / phase 2.9).
 * The values are data, not translated strings.
 */
export const CATEGORY_COLORS = [
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#eab308',
  '#84cc16',
  '#22c55e',
  '#10b981',
  '#14b8a6',
  '#06b6d4',
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#a855f7',
  '#d946ef',
  '#ec4899',
  '#64748b',
] as const;

function compareNodes(a: CategoryNode, b: CategoryNode): number {
  if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
  if (a.name !== b.name) return a.name < b.name ? -1 : 1;
  return a.id - b.id;
}

/**
 * Turn a flat category list into selectable groups. A child whose parent is not
 * in the list (archived parent, partial query) is promoted to its own group so
 * it never disappears from the picker.
 */
export function buildCategoryGroups(nodes: readonly CategoryNode[]): CategoryGroup[] {
  const groups = new Map<number, CategoryGroup>();

  for (const node of nodes) {
    if (node.parentId === null) {
      groups.set(node.id, { parent: node, children: [] });
    }
  }

  for (const node of nodes) {
    if (node.parentId === null) continue;

    const group = groups.get(node.parentId);
    if (group) {
      group.children.push(node);
    } else {
      groups.set(node.id, { parent: node, children: [] });
    }
  }

  return [...groups.values()]
    .map((group) => ({
      parent: group.parent,
      children: [...group.children].sort(compareNodes),
    }))
    .sort((a, b) => compareNodes(a.parent, b.parent));
}

/**
 * Filter groups by a category name. A matching parent keeps all of its
 * children for context; a matching child keeps only the matching children.
 * Arabic spelling variants are handled by `matchesSearch`.
 */
export function filterCategoryGroups(
  groups: readonly CategoryGroup[],
  query: string,
): CategoryGroup[] {
  if (!query.trim()) return groups.slice();

  return groups.flatMap((group) => {
    if (matchesSearch(group.parent.name, query)) return [group];

    const children = group.children.filter((child) => matchesSearch(child.name, query));
    return children.length > 0 ? [{ parent: group.parent, children }] : [];
  });
}
