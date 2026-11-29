import type { DatePeriod } from './periods';

/**
 * Keep a custom range ordered while one bound is edited (plan §5.9). Stored ISO
 * dates sort lexically, so the picked date wins and the opposite bound moves to
 * meet it. Both ends are inclusive, which lets a range cover a single day.
 */
export function setRangeStart(range: DatePeriod, start: string): DatePeriod {
  return { start, end: range.end < start ? start : range.end };
}

export function setRangeEnd(range: DatePeriod, end: string): DatePeriod {
  return { start: range.start > end ? end : range.start, end };
}
