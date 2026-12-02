import type { SQLiteDatabase } from 'expo-sqlite';
import { z } from 'zod';

import { getCategoryById } from '@/db/repositories/categories';
import {
  deleteBudget as deleteBudgetRow,
  getBudgetById,
  getBudgetSpentMinor,
  insertBudget,
  listBudgets,
  updateBudget as updateBudgetRow,
  type BudgetRow,
} from '@/db/repositories/budgets';
import {
  DEFAULT_BUDGET_NEAR_LIMIT_PERCENT,
  getBudgetPeriod,
  getBudgetProgress,
  type BudgetPeriod,
  type BudgetProgress,
  type BudgetScope,
} from '@/domain/budgets';
import { isValidIsoDate, parseIsoDate, todayIso } from '@/domain/dates';
import type { DatePeriod } from '@/domain/periods';

/**
 * Budget use cases (plan §5.11 / phases 5.1–5.3).
 *
 * Reads expose the model phase 5.2 needs: the selected budget row, the date
 * range it is measured over, the spending inside that range, and the derived
 * progress. Writes follow the same typed-result contract as entries, rules, and
 * tags: every failure is a stable `budgets.errors.*` key and raw SQLite errors
 * never escape this module.
 */

export type { BudgetPeriod, BudgetScope };
export type { BudgetRow };

export const BUDGET_ERROR_KEYS = {
  invalid: 'budgets.errors.invalid',
  scope: 'budgets.errors.scope',
  period: 'budgets.errors.period',
  overallPeriod: 'budgets.errors.overallPeriod',
  amount: 'budgets.errors.amount',
  amountPositive: 'budgets.errors.amountPositive',
  date: 'budgets.errors.date',
  dateFormat: 'budgets.errors.dateFormat',
  datePast: 'budgets.errors.datePast',
  category: 'budgets.errors.category',
  categoryRequired: 'budgets.errors.categoryRequired',
  categoryNotAllowed: 'budgets.errors.categoryNotAllowed',
  categoryNotFound: 'budgets.errors.categoryNotFound',
  categoryKind: 'budgets.errors.categoryKind',
  id: 'budgets.errors.id',
  notFound: 'budgets.errors.notFound',
  unexpected: 'budgets.errors.unexpected',
} as const;

/**
 * The single validation contract for writing a budget. Overall budgets are
 * monthly and have no category; category budgets are weekly or monthly. Those
 * cross-field rules are enforced by the service below, matching the recurring
 * rule service's end-date rule.
 */
export const budgetInputSchema = z.object({
  scope: z.enum(['overall', 'category']),
  categoryId: z.number().int().positive().nullable().optional().default(null),
  period: z.enum(['monthly', 'weekly']),
  amountMinor: z.number().int().positive(),
  effectiveFrom: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isValidIsoDate),
});

export type BudgetInput = z.infer<typeof budgetInputSchema>;

export interface BudgetValidationError {
  field: string;
  messageKey: string;
}

export type BudgetMutationResult =
  { ok: true; data: { id: number } } | { ok: false; errors: BudgetValidationError[] };

interface ValidationIssue {
  code: string;
  path: PropertyKey[];
}

/** Map a zod issue to the same stable message key the service returns. */
export function budgetMessageKeyFor(field: string, code: string): string {
  switch (field) {
    case 'scope':
      return BUDGET_ERROR_KEYS.scope;
    case 'period':
      return BUDGET_ERROR_KEYS.period;
    case 'amountMinor':
      return code === 'too_small' ? BUDGET_ERROR_KEYS.amountPositive : BUDGET_ERROR_KEYS.amount;
    case 'effectiveFrom':
      return code === 'invalid_format' ? BUDGET_ERROR_KEYS.dateFormat : BUDGET_ERROR_KEYS.date;
    case 'categoryId':
      return BUDGET_ERROR_KEYS.category;
    default:
      return BUDGET_ERROR_KEYS.invalid;
  }
}

function toValidationErrors(issues: readonly ValidationIssue[]): BudgetValidationError[] {
  return issues.map((issue) => {
    const field = issue.path.length > 0 ? String(issue.path[0]) : 'form';
    return { field, messageKey: budgetMessageKeyFor(field, issue.code) };
  });
}

type ValidatedInput =
  { ok: true; data: BudgetInput } | { ok: false; errors: BudgetValidationError[] };

/**
 * Validate the payload, then enforce the scope invariants and the category rule.
 * Budgets track spending, so a category budget may only target an active expense
 * category; income categories and archived categories are rejected.
 */
async function validateInput(db: SQLiteDatabase, input: unknown): Promise<ValidatedInput> {
  const parsed = budgetInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: toValidationErrors(parsed.error.issues) };
  }

  const { scope, categoryId, period } = parsed.data;

  if (scope === 'overall') {
    if (categoryId !== null) {
      return {
        ok: false,
        errors: [{ field: 'categoryId', messageKey: BUDGET_ERROR_KEYS.categoryNotAllowed }],
      };
    }
    if (period !== 'monthly') {
      return {
        ok: false,
        errors: [{ field: 'period', messageKey: BUDGET_ERROR_KEYS.overallPeriod }],
      };
    }
  } else {
    if (categoryId === null) {
      return {
        ok: false,
        errors: [{ field: 'categoryId', messageKey: BUDGET_ERROR_KEYS.categoryRequired }],
      };
    }

    const category = await getCategoryById(db, categoryId);
    if (!category) {
      return {
        ok: false,
        errors: [{ field: 'categoryId', messageKey: BUDGET_ERROR_KEYS.categoryNotFound }],
      };
    }
    if (category.kind !== 'expense') {
      return {
        ok: false,
        errors: [{ field: 'categoryId', messageKey: BUDGET_ERROR_KEYS.categoryKind }],
      };
    }
  }

  return { ok: true, data: parsed.data };
}

const budgetIdSchema = z.number().int().positive();

/** One budget row for the edit form, or null when the id is unknown/malformed. */
export async function readBudget(db: SQLiteDatabase, id: number): Promise<BudgetRow | null> {
  if (!budgetIdSchema.safeParse(id).success) return null;
  return getBudgetById(db, id);
}

function invalidIdResult(): BudgetMutationResult {
  return { ok: false, errors: [{ field: 'id', messageKey: BUDGET_ERROR_KEYS.id }] };
}

function notFoundResult(): BudgetMutationResult {
  return { ok: false, errors: [{ field: 'id', messageKey: BUDGET_ERROR_KEYS.notFound }] };
}

function unexpectedResult(): BudgetMutationResult {
  return { ok: false, errors: [{ field: 'form', messageKey: BUDGET_ERROR_KEYS.unexpected }] };
}

async function guardWrite(
  operation: () => Promise<BudgetMutationResult>,
): Promise<BudgetMutationResult> {
  try {
    return await operation();
  } catch {
    return unexpectedResult();
  }
}

export interface BudgetReadOptions {
  /**
   * The day the budget is evaluated for. It both picks the monthly/weekly range
   * and caps `effective_from`: only rows effective on or before this day apply,
   * so future-dated snapshots never leak into today's view. Defaults to today.
   */
  referenceDate?: string;
  /** Custom month start day; defaults to 1. */
  monthStartDay?: number;
  /** Week start day, 0 = Sunday … 6 = Saturday; defaults to the app's Saturday. */
  weekStartDay?: number;
  /** Near-limit threshold; defaults to 80% until the 5.6 setting lands. */
  nearLimitPercent?: number;
}

/** The read model phase 5.2 renders: budget row + range + spent + progress. */
export interface ActiveBudget extends BudgetRow {
  /** Inclusive date range the budget is measured over. */
  range: DatePeriod;
  spentMinor: number;
  progress: BudgetProgress;
}

/** One row per (scope, category, period) group: the latest effective snapshot. */
function latestEffectiveBudget(
  rows: readonly BudgetRow[],
  referenceDate: string,
): BudgetRow | null {
  let selected: BudgetRow | null = null;

  for (const row of rows) {
    if (row.effectiveFrom > referenceDate) continue;
    if (
      selected === null ||
      row.effectiveFrom > selected.effectiveFrom ||
      (row.effectiveFrom === selected.effectiveFrom && row.id > selected.id)
    ) {
      selected = row;
    }
  }

  return selected;
}

function groupKey(row: BudgetRow): string {
  return `${row.scope}|${row.categoryId ?? 'none'}|${row.period}`;
}

function compareActiveBudgets(a: ActiveBudget, b: ActiveBudget): number {
  if (a.scope !== b.scope) return a.scope === 'overall' ? -1 : 1;
  if (a.categoryId !== b.categoryId) return (a.categoryId ?? 0) - (b.categoryId ?? 0);
  if (a.period !== b.period) return a.period === 'monthly' ? -1 : 1;
  return a.id - b.id;
}

/**
 * Every budget in force for the reference day, with its spending and progress.
 *
 * Selection rule: group the stored snapshots by `(scope, category_id, period)`
 * and keep the row with the latest `effective_from` on or before
 * `referenceDate` (ties go to the higher id). Later rows are future snapshots
 * and are ignored until their day arrives; older rows remain untouched, so a
 * historical period is evaluated exactly as it was.
 *
 * Overall budgets are measured over the custom month containing the reference
 * day; category budgets use their own monthly or weekly range.
 */
export async function readActiveBudgets(
  db: SQLiteDatabase,
  options: BudgetReadOptions = {},
): Promise<ActiveBudget[]> {
  const referenceDate = options.referenceDate ?? todayIso();
  if (!isValidIsoDate(referenceDate)) {
    throw new Error(`Invalid budget reference date: ${referenceDate}`);
  }

  const monthStartDay = options.monthStartDay ?? 1;
  const weekStartDay = options.weekStartDay ?? 6;
  const nearLimitPercent = options.nearLimitPercent ?? DEFAULT_BUDGET_NEAR_LIMIT_PERCENT;

  const rows = await listBudgets(db);
  const groups = new Map<string, BudgetRow[]>();
  for (const row of rows) {
    const key = groupKey(row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }

  const reference = parseIsoDate(referenceDate);
  const active: ActiveBudget[] = [];

  for (const group of groups.values()) {
    const budget = latestEffectiveBudget(group, referenceDate);
    if (!budget) continue;

    const range = getBudgetPeriod(budget.period, reference, { monthStartDay, weekStartDay });
    const spentMinor = await getBudgetSpentMinor(db, range, budget.categoryId);

    active.push({
      ...budget,
      range,
      spentMinor,
      progress: getBudgetProgress(budget.amountMinor, spentMinor, nearLimitPercent),
    });
  }

  return active.sort(compareActiveBudgets);
}

/** Validate and insert one budget snapshot. */
export async function createBudget(
  db: SQLiteDatabase,
  input: unknown,
): Promise<BudgetMutationResult> {
  return guardWrite(async () => {
    const validated = await validateInput(db, input);
    if (!validated.ok) return validated;

    const id = await insertBudget(db, validated.data);
    return { ok: true, data: { id } };
  });
}

/** Validate and replace one budget row. Historical rows are never rewritten. */
export async function updateBudget(
  db: SQLiteDatabase,
  id: unknown,
  input: unknown,
): Promise<BudgetMutationResult> {
  return guardWrite(async () => {
    const parsedId = budgetIdSchema.safeParse(id);
    if (!parsedId.success) return invalidIdResult();

    const existing = await getBudgetById(db, parsedId.data);
    if (!existing) return notFoundResult();

    const validated = await validateInput(db, input);
    if (!validated.ok) return validated;

    const changes = await updateBudgetRow(db, parsedId.data, validated.data);
    if (changes === 0) return notFoundResult();

    return { ok: true, data: { id: parsedId.data } };
  });
}

/** Delete one budget row. */
export async function deleteBudget(db: SQLiteDatabase, id: unknown): Promise<BudgetMutationResult> {
  return guardWrite(async () => {
    const parsedId = budgetIdSchema.safeParse(id);
    if (!parsedId.success) return invalidIdResult();

    const changes = await deleteBudgetRow(db, parsedId.data);
    if (changes === 0) return notFoundResult();

    return { ok: true, data: { id: parsedId.data } };
  });
}
