import { getDaysInMonth } from 'date-fns';

import { toIsoDate } from './dates';
import type { DatePeriod } from './periods';

/**
 * Calendar-month math for the month grid (plan §5.5). These are pure,
 * deterministic functions: the grid UI only lays out what they return.
 *
 * The calendar is deliberately a standard Gregorian month. `monthStartDay`
 * applies to custom month periods (plan §5.1), not to this grid; `weekStartDay`
 * only decides which weekday is the first column.
 */

export interface CalendarMonth {
  year: number;
  /** 0 = January … 11 = December, matching `Date.getMonth()`. */
  monthIndex: number;
}

export interface MonthGridCell {
  /** Local `YYYY-MM-DD`, or null for a blank padding cell. */
  date: string | null;
  /** Day of the month, or null for a blank padding cell. */
  day: number | null;
}

function normalizeWeekday(weekStartDay: number): number {
  return ((weekStartDay % 7) + 7) % 7;
}

/** The month containing `now`, in local time. */
export function currentCalendarMonth(now: Date = new Date()): CalendarMonth {
  return { year: now.getFullYear(), monthIndex: now.getMonth() };
}

/** Move `delta` months forward or back, rolling the year over. */
export function shiftCalendarMonth(month: CalendarMonth, delta: number): CalendarMonth {
  const shifted = new Date(month.year, month.monthIndex + delta, 1);
  return { year: shifted.getFullYear(), monthIndex: shifted.getMonth() };
}

/** Inclusive first/last day of the calendar month. */
export function getCalendarMonthPeriod(month: CalendarMonth): DatePeriod {
  const first = new Date(month.year, month.monthIndex, 1);
  const last = new Date(month.year, month.monthIndex + 1, 0);
  return { start: toIsoDate(first), end: toIsoDate(last) };
}

/**
 * The month's days in reading order, with blank cells before the first day and
 * after the last so every row has exactly seven cells. Adjacent-month days are
 * never rendered (decision 35).
 */
export function buildMonthGrid(month: CalendarMonth, weekStartDay: number): MonthGridCell[] {
  const first = new Date(month.year, month.monthIndex, 1);
  const leading = (first.getDay() - normalizeWeekday(weekStartDay) + 7) % 7;
  const daysInMonth = getDaysInMonth(first);
  const cells: MonthGridCell[] = [];

  for (let index = 0; index < leading; index += 1) {
    cells.push({ date: null, day: null });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      date: toIsoDate(new Date(month.year, month.monthIndex, day)),
      day,
    });
  }

  while (cells.length % 7 !== 0) {
    cells.push({ date: null, day: null });
  }

  return cells;
}

/**
 * Rotate Sunday-indexed weekday labels (as returned by `getWeekdayLabels`) so
 * the configured `weekStartDay` comes first. With `flex-row`, the array order
 * is also the visual order in both LTR and RTL.
 */
export function orderWeekdayLabels(labels: readonly string[], weekStartDay: number): string[] {
  const start = normalizeWeekday(weekStartDay);
  return [...labels.slice(start), ...labels.slice(0, start)];
}
