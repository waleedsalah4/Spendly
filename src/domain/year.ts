import { getMonthPeriod, type DatePeriod } from './periods';

export interface YearMonth {
  /** 0-based calendar month index. */
  monthIndex: number;
  /** First day of the calendar month, `YYYY-MM-DD`. */
  date: string;
  /** Calendar month period, e.g. 1–31 January. */
  period: DatePeriod;
}

/** The subset of a daily-totals row the year view needs. */
export interface DailyTotalsLike {
  date: string;
  expenseMinor: number;
  incomeMinor: number;
  count: number;
}

export interface YearMonthSummary extends YearMonth {
  expenseMinor: number;
  incomeMinor: number;
  count: number;
}

export interface YearTotals {
  expenseMinor: number;
  incomeMinor: number;
  count: number;
}

/**
 * Twelve calendar months for the year view (plan §5.8). The year view is a
 * Gregorian overview like the calendar grid, so `monthStartDay` does not apply;
 * custom month periods remain a month-view concern.
 */
export function getYearMonths(year: number): YearMonth[] {
  return Array.from({ length: 12 }, (_, monthIndex) => {
    const period = getMonthPeriod(new Date(year, monthIndex, 1), 1);
    return { monthIndex, date: period.start, period };
  });
}

export function getYearPeriod(year: number): DatePeriod {
  const months = getYearMonths(year);
  return { start: months[0].period.start, end: months[11].period.end };
}

/**
 * Fold the per-day totals into twelve month buckets. Missing months stay at
 * zero, so the year view always renders a full Jan–Dec list from one query.
 */
export function summarizeYearMonths(
  months: readonly YearMonth[],
  days: readonly DailyTotalsLike[],
): YearMonthSummary[] {
  const summaries = months.map((month) => ({
    ...month,
    expenseMinor: 0,
    incomeMinor: 0,
    count: 0,
  }));
  const indexByMonth = new Map(
    months.map((month, index) => [month.period.start.slice(0, 7), index]),
  );

  for (const day of days) {
    const index = indexByMonth.get(day.date.slice(0, 7));
    if (index === undefined) continue;
    const summary = summaries[index];
    summary.expenseMinor += day.expenseMinor;
    summary.incomeMinor += day.incomeMinor;
    summary.count += day.count;
  }

  return summaries;
}

/** Year totals from the same rows that render the list, so they cannot disagree. */
export function sumYearMonths(months: readonly YearMonthSummary[]): YearTotals {
  return months.reduce(
    (totals, month) => ({
      expenseMinor: totals.expenseMinor + month.expenseMinor,
      incomeMinor: totals.incomeMinor + month.incomeMinor,
      count: totals.count + month.count,
    }),
    { expenseMinor: 0, incomeMinor: 0, count: 0 },
  );
}
