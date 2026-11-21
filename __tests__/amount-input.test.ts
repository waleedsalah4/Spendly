import { describe, expect, it } from '@jest/globals';

import {
  amountInputToMinor,
  amountMinorToInput,
  formatAmountInputText,
  sanitizeAmountInput,
} from '@/domain/amount-input';

describe('sanitizeAmountInput', () => {
  it('keeps plain decimals and a trailing separator', () => {
    expect(sanitizeAmountInput('12.50')).toBe('12.50');
    expect(sanitizeAmountInput('12.5')).toBe('12.5');
    expect(sanitizeAmountInput('12')).toBe('12');
    expect(sanitizeAmountInput('12.')).toBe('12.');
  });

  it('normalizes Arabic-Indic digits and Arabic separators', () => {
    expect(sanitizeAmountInput('١٢٫٥٠')).toBe('12.50');
    expect(sanitizeAmountInput('۱۲٫۵')).toBe('12.5');
    expect(sanitizeAmountInput('١٢٬٣٤٥٫٦٧')).toBe('12345.67');
  });

  it('handles grouping and decimal commas', () => {
    expect(sanitizeAmountInput('1,234.56')).toBe('1234.56');
    expect(sanitizeAmountInput('12,5')).toBe('12.5');
    expect(sanitizeAmountInput('1,234')).toBe('1234');
    expect(sanitizeAmountInput('1 234.00')).toBe('1234.00');
  });

  it('caps the whole part and the fraction', () => {
    expect(sanitizeAmountInput('12.345')).toBe('12.34');
    expect(sanitizeAmountInput('9999999999')).toBe('999999999');
  });

  it('removes invalid characters and extra separators', () => {
    expect(sanitizeAmountInput('abc')).toBe('');
    expect(sanitizeAmountInput('1a2')).toBe('12');
    expect(sanitizeAmountInput('12..5')).toBe('12.5');
    expect(sanitizeAmountInput('.5')).toBe('0.5');
    expect(sanitizeAmountInput('.')).toBe('0.');
  });

  it('normalizes leading zeros', () => {
    expect(sanitizeAmountInput('0005')).toBe('5');
    expect(sanitizeAmountInput('00.5')).toBe('0.5');
    expect(sanitizeAmountInput('0')).toBe('0');
  });

  it('returns empty for blank input', () => {
    expect(sanitizeAmountInput('')).toBe('');
    expect(sanitizeAmountInput('   ')).toBe('');
  });
});

describe('formatAmountInputText', () => {
  it('uses the language separator and digit style', () => {
    expect(formatAmountInputText('12.5', 'en', 'western')).toBe('12.5');
    expect(formatAmountInputText('12.5', 'ar', 'western')).toBe('12٫5');
    expect(formatAmountInputText('12.5', 'ar', 'arabic_indic')).toBe('١٢٫٥');
    expect(formatAmountInputText('12', 'en', 'arabic_indic')).toBe('١٢');
  });

  it('keeps a trailing separator and leading zero', () => {
    expect(formatAmountInputText('12.', 'ar', 'arabic_indic')).toBe('١٢٫');
    expect(formatAmountInputText('0.05', 'ar', 'arabic_indic')).toBe('٠٫٠٥');
  });

  it('returns empty for empty input', () => {
    expect(formatAmountInputText('', 'en', 'western')).toBe('');
    expect(formatAmountInputText('', 'ar', 'arabic_indic')).toBe('');
  });
});

describe('amountInputToMinor', () => {
  it('converts a canonical input string to piastres', () => {
    expect(amountInputToMinor('12.50')).toBe(1250);
    expect(amountInputToMinor('12.5')).toBe(1250);
    expect(amountInputToMinor('12')).toBe(1200);
    expect(amountInputToMinor('0.5')).toBe(50);
    expect(amountInputToMinor('12.')).toBe(1200);
  });

  it('rejects empty and zero amounts', () => {
    expect(amountInputToMinor('')).toBeNull();
    expect(amountInputToMinor('0')).toBeNull();
  });
});

describe('amountMinorToInput', () => {
  it('trims trailing fraction zeros for editing', () => {
    expect(amountMinorToInput(1250)).toBe('12.5');
    expect(amountMinorToInput(1200)).toBe('12');
    expect(amountMinorToInput(1205)).toBe('12.05');
    expect(amountMinorToInput(50)).toBe('0.5');
    expect(amountMinorToInput(5)).toBe('0.05');
    expect(amountMinorToInput(0)).toBe('0');
  });

  it('round-trips a stored amount', () => {
    expect(amountInputToMinor(amountMinorToInput(12345))).toBe(12345);
  });
});
