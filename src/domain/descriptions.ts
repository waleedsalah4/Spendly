import { matchesSearch, normalizeForSearch } from './text';

/**
 * Recent-description suggestions for the entry form (plan §5.2 / §7.1).
 *
 * Rows arrive newest first from SQL. Grouping and filtering are pure so the
 * Arabic-aware comparison rules are testable without SQLite or React.
 */

export type DescriptionKind = 'expense' | 'income';

export interface RecentDescription {
  /** Raw, trimmed text as the owner typed it; stored values are never rewritten. */
  description: string;
  /** Entry kind of the most recent use, used to keep a prefilled category valid. */
  kind: DescriptionKind;
  /** Last-used category, or null when it was uncategorized or is now archived. */
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
}

export const RECENT_DESCRIPTION_LIMIT = 8;

/**
 * Collapse newest-first rows into unique descriptions. Two descriptions are the
 * same when they normalise to the same Arabic-aware key, so spelling variants
 * and case differences do not create duplicate suggestions. The most recent
 * row wins, including its raw text and category.
 */
export function groupRecentDescriptions(
  rows: readonly RecentDescription[],
  limit = RECENT_DESCRIPTION_LIMIT,
): RecentDescription[] {
  if (limit <= 0) return [];

  const seen = new Set<string>();
  const grouped: RecentDescription[] = [];

  for (const row of rows) {
    const description = row.description.trim();
    if (!description) continue;

    const key = normalizeForSearch(description);
    if (!key || seen.has(key)) continue;

    seen.add(key);
    grouped.push({ ...row, description });

    if (grouped.length >= limit) break;
  }

  return grouped;
}

/**
 * Filter recent descriptions for the text currently typed in the form. An empty
 * query returns the recent list as-is; matching uses the same normaliser as
 * search and tag reuse (plan §7.1).
 */
export function filterRecentDescriptions(
  items: readonly RecentDescription[],
  query: string,
  limit = RECENT_DESCRIPTION_LIMIT,
): RecentDescription[] {
  if (limit <= 0) return [];
  return items.filter((item) => matchesSearch(item.description, query)).slice(0, limit);
}
