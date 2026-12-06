import { addDaysIso } from './dates';

/**
 * Deterministic performance seed data (phase 9.5a). This is development
 * tooling only: the generated rows are tagged with `PERF_SEED_MARKER` so the
 * performance panel can remove exactly them again.
 */

export const PERF_SEED_MARKER = 'perf-seed-v1';
export const PERFORMANCE_SEED_COUNT = 10_000;
export const PERFORMANCE_SEED_DAYS = 730;

export type PerformanceEntryKind = 'expense' | 'income';

export interface PerformanceSeedEntry {
  kind: PerformanceEntryKind;
  amountMinor: number;
  /** Local `YYYY-MM-DD`. */
  date: string;
  description: string;
  note: string | null;
  categoryId: number | null;
}

export interface PerformanceSeedOptions {
  count?: number;
  /** Local `YYYY-MM-DD`; seeded days run backwards from here. */
  endDate: string;
  expenseCategoryIds?: readonly number[];
  incomeCategoryIds?: readonly number[];
}

const EXPENSE_DESCRIPTIONS = [
  'Coffee',
  'Groceries',
  'Lunch',
  'Fuel',
  'Water',
  'Rent',
  'Pharmacy',
  'Internet',
  'Clothes',
  'Snacks',
] as const;

const INCOME_DESCRIPTIONS = ['Salary', 'Freelance', 'Other income'] as const;

/** Small deterministic PRNG so repeated seeds produce the same history. */
function createRandom(seed = 0x5eed1234): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function pick<T>(values: readonly T[], random: () => number): T | null {
  if (values.length === 0) return null;
  return values[Math.floor(random() * values.length)] ?? null;
}

/**
 * Build one entry per index across the last two years. Every 20th entry is
 * income and every 11th carries a note, so search and filters see both kinds
 * and the note path without needing tags.
 */
export function buildPerformanceEntries(options: PerformanceSeedOptions): PerformanceSeedEntry[] {
  const count = options.count ?? PERFORMANCE_SEED_COUNT;
  if (!Number.isInteger(count) || count <= 0) return [];

  const random = createRandom();
  const expenseCategories = options.expenseCategoryIds ?? [];
  const incomeCategories = options.incomeCategoryIds ?? [];
  const entries: PerformanceSeedEntry[] = [];

  for (let index = 0; index < count; index += 1) {
    const isIncome = (index + 1) % 20 === 0;
    const daysAgo = Math.floor((index * PERFORMANCE_SEED_DAYS) / count);
    const categoryId = pick(isIncome ? incomeCategories : expenseCategories, random);

    entries.push({
      kind: isIncome ? 'income' : 'expense',
      amountMinor: isIncome
        ? 500_000 + Math.floor(random() * 1_000_000)
        : 500 + Math.floor(random() * 50_000),
      date: addDaysIso(options.endDate, -daysAgo),
      description: pick(isIncome ? INCOME_DESCRIPTIONS : EXPENSE_DESCRIPTIONS, random) ?? '',
      note: index % 11 === 0 ? (index % 33 === 0 ? 'قهوة مع صديق' : 'performance seed note') : null,
      categoryId,
    });
  }

  return entries;
}
