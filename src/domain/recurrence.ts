import {
  addMonths,
  addYears,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  differenceInCalendarWeeks,
  differenceInCalendarYears,
} from 'date-fns';

import { addDaysIso, parseIsoDate, toIsoDate } from './dates';

/**
 * Recurrence math for recurring entries (plan §5.12 / phase 7.1). These are
 * pure functions: the generator and the rules UI only consume the dates they
 * return.
 *
 * Every occurrence is derived from the rule's `startDate` anchor rather than
 * from the previous occurrence. That keeps month-end rules stable: a monthly
 * rule that starts on the 31st generates the 28th in February and then returns
 * to the 31st in March instead of drifting to the 28th forever (decision 66).
 */

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

/** The fields that decide when a rule fires. */
export interface RecurrenceSpec {
  frequency: RecurrenceFrequency;
  /** Every N days/weeks/months/years; 1 means "every". */
  interval: number;
  /** First occurrence, local `YYYY-MM-DD`. */
  startDate: string;
  /** Last date that may generate an occurrence, or null for no end. */
  endDate?: string | null;
}

function normalizeInterval(interval: number): number {
  if (!Number.isFinite(interval)) return 1;
  return Math.max(1, Math.floor(interval));
}

function shiftFromStart(spec: RecurrenceSpec, units: number): string {
  switch (spec.frequency) {
    case 'daily':
      return addDaysIso(spec.startDate, units);
    case 'weekly':
      return addDaysIso(spec.startDate, units * 7);
    case 'monthly':
      return toIsoDate(addMonths(parseIsoDate(spec.startDate), units));
    case 'yearly':
      return toIsoDate(addYears(parseIsoDate(spec.startDate), units));
  }
}

/**
 * The `index`-th occurrence (zero based) counted from `startDate`; index 0 is
 * the start date itself. Monthly and yearly steps clamp to the anchor day, so
 * the sequence does not drift after a short month or a leap year.
 */
export function occurrenceAt(spec: RecurrenceSpec, index: number): string {
  const safeIndex = Math.max(0, Math.floor(index));
  return shiftFromStart(spec, safeIndex * normalizeInterval(spec.interval));
}

/** Best-effort calendar step count, used to jump near the next occurrence. */
function estimateIndex(spec: RecurrenceSpec, afterDate: string): number {
  const start = parseIsoDate(spec.startDate);
  const after = parseIsoDate(afterDate);
  const interval = normalizeInterval(spec.interval);

  switch (spec.frequency) {
    case 'daily':
      return Math.floor(differenceInCalendarDays(after, start) / interval);
    case 'weekly':
      return Math.floor(differenceInCalendarWeeks(after, start) / interval);
    case 'monthly':
      return Math.floor(differenceInCalendarMonths(after, start) / interval);
    case 'yearly':
      return Math.floor(differenceInCalendarYears(after, start) / interval);
  }
}

/** The first index whose occurrence is strictly after `afterDate`. */
function firstIndexAfter(spec: RecurrenceSpec, afterDate: string | null): number {
  if (afterDate === null || afterDate < spec.startDate) return 0;

  let index = Math.max(0, estimateIndex(spec, afterDate) - 1);
  while (occurrenceAt(spec, index) <= afterDate) index += 1;
  return index;
}

/**
 * The next occurrence strictly after `afterDate`, or null when the rule has
 * ended. With `afterDate = null` this is the start date, so a new rule's first
 * entry is generated on its start day.
 */
export function nextOccurrence(spec: RecurrenceSpec, afterDate: string | null): string | null {
  const date = occurrenceAt(spec, firstIndexAfter(spec, afterDate));
  return spec.endDate && date > spec.endDate ? null : date;
}

/**
 * Every occurrence after `afterDate` (exclusive) and up to `upToDate`
 * (inclusive), respecting `endDate`. `afterDate` is the rule's
 * `last_generated`, so a call with the previously generated date can never
 * return a duplicate. A long gap simply returns every missed date, which the
 * generator inserts in one transaction (phase 7.2).
 */
export function getDueDates(
  spec: RecurrenceSpec,
  afterDate: string | null,
  upToDate: string,
): string[] {
  if (upToDate < spec.startDate) return [];

  const dates: string[] = [];
  let index = firstIndexAfter(spec, afterDate);

  for (;;) {
    const date = occurrenceAt(spec, index);
    if (date > upToDate) break;
    if (spec.endDate && date > spec.endDate) break;
    dates.push(date);
    index += 1;
  }

  return dates;
}
