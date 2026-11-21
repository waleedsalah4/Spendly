import { describe, expect, it } from '@jest/globals';

import { isValidIsoDate } from '@/domain/dates';

describe('isValidIsoDate', () => {
  it('accepts real calendar days in YYYY-MM-DD form', () => {
    expect(isValidIsoDate('2026-11-21')).toBe(true);
    expect(isValidIsoDate('2026-01-01')).toBe(true);
    expect(isValidIsoDate('2026-12-31')).toBe(true);
  });

  it('accepts a leap day only in a leap year', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2000-02-29')).toBe(true);
    expect(isValidIsoDate('1900-02-29')).toBe(false);
  });

  it('rejects malformed or non-local forms', () => {
    expect(isValidIsoDate('2026-2-3')).toBe(false);
    expect(isValidIsoDate('21-11-2026')).toBe(false);
    expect(isValidIsoDate('2026/11/21')).toBe(false);
    expect(isValidIsoDate('2026-11-21T00:00:00Z')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
  });

  it('rejects impossible days instead of rolling them forward', () => {
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-04-31')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('2026-00-10')).toBe(false);
  });
});
