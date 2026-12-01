import type { DatePeriod } from './periods';
import { matchesSearch } from './text';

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

export interface SearchCriteria {
  /** Free text over description, note, and tag names. Arabic-aware. */
  text?: string;
  kind?: SearchEntryKind;
  /** Parent or child category id; a parent also matches its subcategories. */
  categoryId?: number;
  /** Inclusive local date range. Omitted searches all history. */
  period?: DatePeriod;
  /** Inclusive amount bounds in piastres. */
  minAmountMinor?: number;
  maxAmountMinor?: number;
}

export interface SearchTotals {
  expenseMinor: number;
  incomeMinor: number;
  count: number;
}

/**
 * True when the query is empty or occurs in any of the fields. A missing note
 * or tag list is skipped, and an empty query matches everything so clearing the
 * search box shows the filtered range instead of no results.
 */
export function matchesSearchText(
  fields: readonly (string | null | undefined)[],
  text: string | undefined,
): boolean {
  const needle = text?.trim() ?? '';
  if (!needle) return true;

  return fields.some((field) => (field ? matchesSearch(field, needle) : false));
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
