import { getMonthPeriod, getWeekPeriod, type DatePeriod } from './periods';

/**
 * Budget math and period resolution (plan §5.11 / phase 5.1). These are pure
 * functions: the service supplies persisted rows and spending totals, the UI
 * only renders the result.
 *
 * Progress boundaries are decided with integer comparisons instead of a
 * floating-point percentage so the exact threshold and the exact budget can
 * never drift by a rounding error:
 *
 *   under → spent < threshold% of the budget
 *   near  → threshold% ≤ spent ≤ 100% of the budget
 *   over  → spent > 100% of the budget
 *
 * `remainingMinor` therefore goes negative when the budget is exceeded, which
 * lets the UI show both "remaining" and "over by" from one value.
 */

export type BudgetScope = 'overall' | 'category';
export type BudgetPeriod = 'monthly' | 'weekly';
export type BudgetStatus = 'under' | 'near' | 'over';

/** Plan §10 default. The configurable setting arrives in phase 5.6. */
export const DEFAULT_BUDGET_NEAR_LIMIT_PERCENT = 80;

export interface BudgetProgress {
  /** Budget minus spent; negative when over budget. */
  remainingMinor: number;
  /** Spent / budget. May exceed 1; 0 when the budget is not positive. */
  ratio: number;
  /** Spent as a percentage of the budget, rounded to two decimals. */
  percentage: number;
  status: BudgetStatus;
}

/** Clamp the near-limit threshold to the meaningful 0–100 range. */
function normalizeThreshold(thresholdPercent: number): number {
  if (!Number.isFinite(thresholdPercent)) return DEFAULT_BUDGET_NEAR_LIMIT_PERCENT;
  return Math.min(Math.max(thresholdPercent, 0), 100);
}

/**
 * Progress for one budget. `amountMinor` is expected to be positive (the schema
 * and table both enforce it); a non-positive amount is treated defensively as
 * "no budget", with any spending reported as over.
 */
export function getBudgetProgress(
  amountMinor: number,
  spentMinor: number,
  thresholdPercent = DEFAULT_BUDGET_NEAR_LIMIT_PERCENT,
): BudgetProgress {
  const remainingMinor = amountMinor - spentMinor;
  const ratio = amountMinor > 0 ? spentMinor / amountMinor : 0;
  const percentage = amountMinor > 0 ? Math.round(ratio * 10000) / 100 : 0;

  let status: BudgetStatus;
  if (spentMinor > amountMinor) {
    status = 'over';
  } else if (
    amountMinor > 0 &&
    spentMinor * 100 >= amountMinor * normalizeThreshold(thresholdPercent)
  ) {
    status = 'near';
  } else {
    status = 'under';
  }

  return { remainingMinor, ratio, percentage, status };
}

export interface BudgetPeriodSettings {
  /** 1–31, clamped by `getMonthPeriod`; defaults to 1. */
  monthStartDay?: number;
  /** 0 = Sunday … 6 = Saturday; defaults to 0. */
  weekStartDay?: number;
}

/**
 * Whether an edit may update an existing snapshot in place. That is safe only
 * while the row has not applied to a past day (`effectiveFrom` is today or
 * later) and the chosen effective date stays the same. Any other edit must add
 * a new snapshot, so earlier periods keep the budget they had (plan §5.11).
 */
export function canUpdateBudgetInPlace(
  existingEffectiveFrom: string,
  chosenEffectiveFrom: string,
  today: string,
): boolean {
  return chosenEffectiveFrom === existingEffectiveFrom && existingEffectiveFrom >= today;
}

/**
 * The inclusive date range a budget of `period` is measured over, derived from
 * the existing custom-month and week helpers so budget totals respect the
 * user's start-day settings (plan §5.1).
 */
export function getBudgetPeriod(
  period: BudgetPeriod,
  date: Date,
  settings: BudgetPeriodSettings = {},
): DatePeriod {
  return period === 'monthly'
    ? getMonthPeriod(date, settings.monthStartDay ?? 1)
    : getWeekPeriod(date, settings.weekStartDay ?? 0);
}

export interface MonthBudgetReference {
  /** Day used to select the effective row and its monthly range. */
  referenceDate: string;
  /** Future months have no spending yet, so the month widget is hidden. */
  isFuture: boolean;
}

/**
 * Effective-budget reference for the Reports month view (plan §5.7 / phase 5.5).
 * A closed month is evaluated at its last day, so its historical budget is the
 * one in force when the month ended. The current month is evaluated today, which
 * keeps a budget dated later in the month from appearing early. A future month
 * has nothing to report and is flagged so the caller can hide the widget.
 */
export function getMonthBudgetReference(month: DatePeriod, today: string): MonthBudgetReference {
  if (month.start > today) return { referenceDate: today, isFuture: true };

  return {
    referenceDate: month.end < today ? month.end : today,
    isFuture: false,
  };
}
