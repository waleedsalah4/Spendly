import { addDays, format, isValid, parse } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';

import type { AppLanguage } from './money';

/** Stored dates are always local calendar dates, never UTC timestamps. */
export const ISO_DATE_PATTERN = 'yyyy-MM-dd';

export function getDateLocale(language: AppLanguage) {
  return language === 'ar' ? ar : enUS;
}

export function toIsoDate(date: Date): string {
  return format(date, ISO_DATE_PATTERN);
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

export function parseIsoDate(isoDate: string): Date {
  return parse(isoDate, ISO_DATE_PATTERN, new Date());
}

/**
 * True only for a real calendar day in `YYYY-MM-DD` form. The round trip
 * rejects values such as `2026-02-30` that `date-fns` would otherwise roll
 * forward into the next month (plan §4.2: dates are local calendar days).
 */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = parseIsoDate(value);
  return isValid(parsed) && toIsoDate(parsed) === value;
}

export function addDaysIso(isoDate: string, days: number): string {
  return toIsoDate(addDays(parseIsoDate(isoDate), days));
}

export function formatLongDate(isoDate: string, language: AppLanguage): string {
  const pattern = language === 'ar' ? 'EEEE، d MMMM yyyy' : 'EEEE, d MMMM yyyy';
  return format(parseIsoDate(isoDate), pattern, { locale: getDateLocale(language) });
}

export function formatShortDate(isoDate: string, language: AppLanguage): string {
  const pattern = language === 'ar' ? 'd MMM' : 'd MMM';
  return format(parseIsoDate(isoDate), pattern, { locale: getDateLocale(language) });
}

/** Short date with the year, for lists that span more than one month. */
export function formatShortDateWithYear(isoDate: string, language: AppLanguage): string {
  return format(parseIsoDate(isoDate), 'd MMM yyyy', { locale: getDateLocale(language) });
}

export function formatMonthYear(isoDate: string, language: AppLanguage): string {
  return format(parseIsoDate(isoDate), 'MMMM yyyy', { locale: getDateLocale(language) });
}

export function formatMonthName(isoDate: string, language: AppLanguage): string {
  return format(parseIsoDate(isoDate), 'LLLL', { locale: getDateLocale(language) });
}

/**
 * Seven short weekday labels, indexed exactly like `Date.getDay()`:
 * 0 = Sunday … 6 = Saturday. The `weekStartDay` setting uses the same
 * convention, so a label's index is directly comparable to it.
 *
 * Labels are formatted from a *fixed* reference week (Sun 7 – Sat 13 Jan 2024)
 * rather than "today", so the output can never shift with the current date.
 * The numeric `Date` constructor is deliberate: it builds local midnight,
 * whereas an ISO string would be UTC and could format as the previous day in
 * western time zones.
 *
 * `'EEE'` is the short form ("Sun" / "أحد") because these labels sit in compact
 * chips and calendar headers. Locale data comes from date-fns, so the Arabic
 * names do not depend on the device's ICU build.
 */
export function getWeekdayLabels(language: AppLanguage): string[] {
  const sunday = new Date(2024, 0, 7); // 2024-01-07 was a Sunday
  return Array.from({ length: 7 }, (_, index) =>
    format(addDays(sunday, index), 'EEE', { locale: getDateLocale(language) }),
  );
}
