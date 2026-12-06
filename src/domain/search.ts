import type { DatePeriod } from './periods';
import { normalizeForSearch } from './text';

/**
 * Pure search contract for milestone 6 (plan §5.10 / phase 6.1).
 *
 * The structural dimensions (kind, category, date range, amount range) are
 * applied in SQL so the existing indexes keep the candidate set small. Text is
 * matched here, in JavaScript, because Arabic-aware normalisation cannot run in
 * SQLite without a normalised column or an FTS table — and that is a schema
 * change, which is its own phase. Stored text is never normalised (plan §4.2).
 */

export type SearchEntryKind = 'expense' | 'income';

/**
 * The structural filters of a search, split from the text query so a filter
 * sheet can draft them without touching the query field (phase 6.3).
 */
export interface SearchFilters {
  kind?: SearchEntryKind;
  /** Parent or child category id; a parent also matches its subcategories. */
  categoryId?: number;
  /** Inclusive local date range. Omitted searches all history. */
  period?: DatePeriod;
  /** Inclusive amount bounds in piastres. */
  minAmountMinor?: number;
  maxAmountMinor?: number;
  /** Entries carrying any of these tags (OR). */
  tagIds?: number[];
}

export interface SearchCriteria extends SearchFilters {
  /** Free text over description, note, and tag names. Arabic-aware. */
  text?: string;
}

/** The filter dimensions a chip can clear. */
export type SearchFilterKey = 'kind' | 'category' | 'period' | 'amount' | 'tags';

export type AmountRangeFilter = Pick<SearchFilters, 'minAmountMinor' | 'maxAmountMinor'>;

export interface SearchTotals {
  expenseMinor: number;
  incomeMinor: number;
  count: number;
}

/**
 * True when the criteria would narrow the data at all. The search screen uses
 * this to decide whether to query: an empty criteria is valid for the service
 * (it means "everything") but opening a screen must not scan the whole history
 * (decision 58 / 59).
 */
export function hasActiveCriteria(criteria: SearchCriteria): boolean {
  return (
    (criteria.text?.trim().length ?? 0) > 0 ||
    criteria.kind !== undefined ||
    criteria.categoryId !== undefined ||
    criteria.period !== undefined ||
    criteria.minAmountMinor !== undefined ||
    criteria.maxAmountMinor !== undefined ||
    (criteria.tagIds?.length ?? 0) > 0
  );
}

/** Remove one filter dimension, leaving the text query and the others intact. */
export function clearSearchFilter(filters: SearchFilters, key: SearchFilterKey): SearchFilters {
  switch (key) {
    case 'kind':
      return { ...filters, kind: undefined };
    case 'category':
      return { ...filters, categoryId: undefined };
    case 'period':
      return { ...filters, period: undefined };
    case 'amount':
      return { ...filters, minAmountMinor: undefined, maxAmountMinor: undefined };
    case 'tags':
      return { ...filters, tagIds: undefined };
  }
}

/**
 * Order an entered amount range so an inverted pair (a minimum above the
 * maximum) still filters instead of silently matching nothing.
 */
export function normalizeAmountRange(range: AmountRangeFilter): AmountRangeFilter {
  const { minAmountMinor, maxAmountMinor } = range;

  if (
    minAmountMinor !== undefined &&
    maxAmountMinor !== undefined &&
    minAmountMinor > maxAmountMinor
  ) {
    return { minAmountMinor: maxAmountMinor, maxAmountMinor: minAmountMinor };
  }

  return range;
}

/** ASCII-only text can use a cheap lower-case comparison instead of NFKC/regex. */
const NON_ASCII = /[^\x00-\x7F]/;

/**
 * True when the query is empty or occurs in any of the fields. A missing note
 * or tag list is skipped, and an empty query matches everything so clearing the
 * search box shows the filtered range instead of no results.
 *
 * The query is normalised once, not once per field. Pure-ASCII fields take a
 * lower-case fast path; only non-ASCII text goes through the Arabic-aware
 * normaliser. This matters because an all-history search may compare tens of
 * thousands of fields.
 */
export function matchesSearchText(
  fields: readonly (string | null | undefined)[],
  text: string | undefined,
): boolean {
  const needle = text?.trim() ?? '';
  if (!needle) return true;

  const normalizedNeedle = normalizeForSearch(needle);
  const lowerNeedle = needle.toLowerCase();
  const needleNeedsNormalization = NON_ASCII.test(needle);

  return fields.some((field) => {
    if (!field) return false;

    if (!NON_ASCII.test(field)) {
      if (needleNeedsNormalization) return false;
      return field.toLowerCase().includes(lowerNeedle);
    }

    return normalizeForSearch(field).includes(normalizedNeedle);
  });
}

/**
 * Totals over the matched entries, split the same way as the period reads so
 * the search summary and the month summary cannot disagree. The list may be
 * rendered in pages later; the totals always describe every match.
 */
export function summarizeSearchResults(
  items: readonly { kind: SearchEntryKind; amountMinor: number }[],
): SearchTotals {
  let expenseMinor = 0;
  let incomeMinor = 0;

  for (const item of items) {
    if (item.kind === 'expense') {
      expenseMinor += item.amountMinor;
    } else {
      incomeMinor += item.amountMinor;
    }
  }

  return { expenseMinor, incomeMinor, count: items.length };
}
