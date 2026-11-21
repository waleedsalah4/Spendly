import { describe, expect, it } from '@jest/globals';

import {
  formatAmountMinor,
  formatInteger,
  formatMoneyMinor,
  formatSignedMoneyMinor,
  parseAmountToMinor,
  toArabicIndicDigits,
  toWesternDigits,
} from '@/domain/money';

describe('parseAmountToMinor', () => {
  it('parses plain decimals', () => {
    expect(parseAmountToMinor('12.50')).toBe(1250);
    expect(parseAmountToMinor('12.5')).toBe(1250);
    expect(parseAmountToMinor('12')).toBe(1200);
    expect(parseAmountToMinor('.5')).toBe(50);
  });

  it('parses Arabic-Indic digits and separators', () => {
    expect(parseAmountToMinor('١٢٫٥٠')).toBe(1250);
    expect(parseAmountToMinor('١٢٣٤')).toBe(123400);
    expect(parseAmountToMinor('۱۲٫۵')).toBe(1250);
  });

  it('handles grouping and decimal commas', () => {
    expect(parseAmountToMinor('1,234.56')).toBe(123456);
    expect(parseAmountToMinor('12,5')).toBe(1250);
    expect(parseAmountToMinor('1,234')).toBe(123400);
    expect(parseAmountToMinor('1 234.00')).toBe(123400);
  });

  it('rejects invalid or non-positive input', () => {
    expect(parseAmountToMinor('')).toBeNull();
    expect(parseAmountToMinor('abc')).toBeNull();
    expect(parseAmountToMinor('0')).toBeNull();
    expect(parseAmountToMinor('-5')).toBeNull();
    expect(parseAmountToMinor('1.234')).toBeNull();
  });
});

describe('formatting', () => {
  it('formats EGP in English with Western digits', () => {
    expect(formatAmountMinor(123456, 'en', 'western')).toBe('1,234.56');
    expect(formatMoneyMinor(123456, 'en', 'western')).toBe('1,234.56\u00A0EGP');
    expect(formatSignedMoneyMinor(-123456, 'en', 'western')).toBe('-1,234.56\u00A0EGP');
  });

  it('formats Arabic separators with either digit style', () => {
    expect(formatAmountMinor(123456, 'ar', 'western')).toBe('1٬234٫56');
    expect(formatMoneyMinor(123456, 'ar', 'arabic_indic')).toBe('١٬٢٣٤٫٥٦\u00A0ج.م');
  });

  it('formats integer counts', () => {
    expect(formatInteger(1204, 'en', 'western')).toBe('1,204');
    expect(formatInteger(1204, 'ar', 'arabic_indic')).toBe('١٬٢٠٤');
  });
});

describe('digit conversion', () => {
  it('round-trips Arabic-Indic digits', () => {
    expect(toWesternDigits('٠١٢٣٤٥٦٧٨٩')).toBe('0123456789');
    expect(toArabicIndicDigits('0123456789')).toBe('٠١٢٣٤٥٦٧٨٩');
  });
});
