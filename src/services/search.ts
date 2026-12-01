import type { SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

import { getSearchCandidates, type SearchCandidate } from '@/db/repositories/search';
import { isValidIsoDate } from '@/domain/dates';
import {
  matchesSearchText,
  summarizeSearchResults,
  type SearchCriteria,
  type SearchTotals,
} from '@/domain/search';

/**
 * Search use case (plan §5.10 / phase 6.1).
 *
 * One read: the repository applies every structural filter in SQL, then the
 * service keeps the candidates whose description, note, or tag names match the
 * query using Arabic-aware normalisation. The result carries the totals over
 * every match, so the 6.2 screen can show "N results, total X" without a second
 * query.
 */

export type { SearchCriteria, SearchEntryKind, SearchTotals } from '@/domain/search';

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(isValidIsoDate);

/**
 * The single validation contract for a search. The 6.2 query field and the 6.3
 * filter sheet build criteria from form state and reuse this schema, so the UI
 * and the service cannot disagree (plan §4.3). Bounds are inclusive; the caller
 * keeps them ordered, and an out-of-order pair simply matches nothing.
 */
export const searchCriteriaSchema = z.object({
  text: z.string().trim().optional(),
  kind: z.enum(['expense', 'income']).optional(),
  categoryId: z.number().int().positive().optional(),
  period: z.object({ start: isoDateSchema, end: isoDateSchema }).optional(),
  minAmountMinor: z.number().int().nonnegative().optional(),
  maxAmountMinor: z.number().int().nonnegative().optional(),
  tagIds: z.array(z.number().int().positive()).optional(),
});

export type SearchResultItem = SearchCandidate;

export interface SearchResult {
  /** Matching entries, newest day first. */
  items: SearchResultItem[];
  /** Totals over every match, not just a visible page. */
  totals: SearchTotals;
}

/**
 * An invalid criteria object is a programming error, not user input: callers
 * validate with `searchCriteriaSchema` before calling, and the service re-parses
 * to stay the gate. Database failures are left to React Query, which shows the
 * shared error state.
 */
export async function searchTransactions(
  db: SQLiteDatabase,
  criteria: SearchCriteria,
): Promise<SearchResult> {
  const parsed = searchCriteriaSchema.parse(criteria);
  const tagIds = parsed.tagIds ? [...new Set(parsed.tagIds)] : undefined;
  const candidates = await getSearchCandidates(db, { ...parsed, tagIds });

  const items = candidates.filter((candidate) =>
    matchesSearchText([candidate.description, candidate.note, ...candidate.tags], parsed.text),
  );

  return { items, totals: summarizeSearchResults(items) };
}
