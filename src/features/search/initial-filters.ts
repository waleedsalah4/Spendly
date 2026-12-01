import { isValidIsoDate } from '@/domain/dates';
import type { SearchFilters } from '@/domain/search';

type SearchParam = string | string[] | undefined;

export interface InitialFilterParams {
  start?: SearchParam;
  end?: SearchParam;
  categoryId?: SearchParam;
}

function first(value: SearchParam): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Seed the search screen from a "filter from here" link (plan §5.10 / phase
 * 6.4). Only a complete, ordered date range and a strictly positive category id
 * are accepted; anything malformed is ignored, so a hand-edited link can never
 * produce a half-applied filter.
 */
export function parseInitialFilters(params: InitialFilterParams): SearchFilters {
  const filters: SearchFilters = {};

  const start = first(params.start);
  const end = first(params.end);
  if (
    start !== undefined &&
    end !== undefined &&
    isValidIsoDate(start) &&
    isValidIsoDate(end) &&
    start <= end
  ) {
    filters.period = { start, end };
  }

  const categoryId = first(params.categoryId);
  if (categoryId !== undefined && /^\d+$/.test(categoryId)) {
    const id = Number(categoryId);
    if (id > 0) filters.categoryId = id;
  }

  return filters;
}
