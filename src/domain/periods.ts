import { addDays, getDaysInMonth } from 'date-fns';

import { addDaysIso, parseIsoDate, toIsoDate } from './dates';

export interface DatePeriod {
  /** Inclusive, `YYYY-MM-DD`. */
  start: string;
  /** Inclusive, `YYYY-MM-DD`. */
  end: string;
}

/**
 * The start day of a custom month, clamped to the month's length. A start day
 * of 31 therefore becomes 28/29 in February and 30 in April.
 */
export function getEffectiveStartDay(year: number, monthIndex: number, startDay: number): number {
  const daysInMonth = getDaysInMonth(new Date(year, monthIndex, 1));
  return Math.min(Math.max(startDay, 1), daysInMonth);
}

/**
 * The custom month containing `date`. With startDay 25, 2026-11-10 belongs to
 * 2026-10-25 … 2026-11-24 (plan §5.1).
 */
export function getMonthPeriod(date: Date, monthStartDay = 1): DatePeriod {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();

  let startYear = year;
  let startMonth = month;
  if (day < getEffectiveStartDay(year, month, monthStartDay)) {
    startMonth -= 1;
    if (startMonth < 0) {
      startMonth = 11;
      startYear -= 1;
    }
  }

  const start = new Date(
    startYear,
    startMonth,
    getEffectiveStartDay(startYear, startMonth, monthStartDay),
  );
  const afterStart = new Date(startYear, startMonth + 1, 1);
  const nextStart = new Date(
    afterStart.getFullYear(),
    afterStart.getMonth(),
    getEffectiveStartDay(afterStart.getFullYear(), afterStart.getMonth(), monthStartDay),
  );

  return {
    start: toIsoDate(start),
    end: toIsoDate(addDays(nextStart, -1)),
  };
}

/** Day period for a stored local date. */
export function getDayPeriod(date: Date): DatePeriod {
  const iso = toIsoDate(date);
  return { start: iso, end: iso };
}

/** Week period containing `date`, with 0 = Sunday … 6 = Saturday. */
export function getWeekPeriod(date: Date, weekStartDay = 0): DatePeriod {
  const offset = (date.getDay() - weekStartDay + 7) % 7;
  const start = addDays(date, -offset);
  return {
    start: toIsoDate(start),
    end: addDaysIso(toIsoDate(start), 6),
  };
}

export interface WeekDay {
  /** Local `YYYY-MM-DD`. */
  date: string;
  /** 0 = Sunday … 6 = Saturday, matching `Date.getDay()` and `weekStartDay`. */
  weekdayIndex: number;
}

export interface PeriodDay {
  /** Local `YYYY-MM-DD`. */
  date: string;
  /** Day of the month, used for compact chart labels. */
  day: number;
  /** 0 = Sunday … 6 = Saturday, matching `Date.getDay()`. */
  weekdayIndex: number;
}

/**
 * Every day in an inclusive period, in reading order. The month chart uses this
 * to render a bar for days with no entries too (plan §5.7 / phase 4.4). An
 * invalid/reversed period returns an empty list rather than looping.
 */
export function getPeriodDays(period: DatePeriod): PeriodDay[] {
  const days: PeriodDay[] = [];
  let cursor = period.start;

  while (cursor <= period.end) {
    const date = parseIsoDate(cursor);
    days.push({ date: cursor, day: date.getDate(), weekdayIndex: date.getDay() });
    cursor = addDaysIso(cursor, 1);
  }

  return days;
}

/**
 * The seven days covered by a week period, in reading order (the period's start
 * day first). The week view uses this to render a row for every day, including
 * days with no entries (plan §5.6).
 */
export function getWeekDays(period: DatePeriod): WeekDay[] {
  return Array.from({ length: 7 }, (_, index) => {
    const date = addDaysIso(period.start, index);
    return { date, weekdayIndex: parseIsoDate(date).getDay() };
  });
}

/** Convenience helper used by screens that work with stored ISO dates. */
export function getMonthPeriodForIso(isoDate: string, monthStartDay = 1): DatePeriod {
  return getMonthPeriod(parseIsoDate(isoDate), monthStartDay);
}
