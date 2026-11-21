import {
  ARABIC_DECIMAL_SEPARATOR,
  MINOR_UNITS_PER_POUND,
  parseAmountToMinor,
  toDisplayDigits,
  toWesternDigits,
  type AppLanguage,
  type DigitStyle,
} from './money';

/**
 * Amount-input helpers (plan §5.2 / §7.1). The input keeps a canonical ASCII
 * string such as `12.5`; only the display layer applies the active language and
 * digit style. That way typing in either digit system always produces the same
 * integer piastres value.
 */

/** Nine whole pounds digits keep the parsed piastres a safe integer. */
export const MAX_AMOUNT_WHOLE_DIGITS = 9;
const MAX_AMOUNT_FRACTION_DIGITS = 2;

/**
 * Turn whatever the keyboard produced into a canonical editable string:
 * Western digits, `.` as the only separator, no grouping, at most two decimals.
 * Partial input such as `12.` is preserved so the user can keep typing.
 */
export function sanitizeAmountInput(raw: string): string {
  let value = toWesternDigits(raw).trim();
  if (!value) return '';

  value = value.replace(new RegExp(ARABIC_DECIMAL_SEPARATOR, 'g'), '.');
  value = value.replace(/[\u066C\u00A0\u202F\s'’]/g, '');

  // A single comma followed by 1–2 digits is a decimal comma; anything else is
  // grouping and is removed. Mirrors parseAmountToMinor's rules.
  const commaCount = (value.match(/,/g) ?? []).length;
  if (commaCount > 0) {
    if (value.includes('.')) {
      value = value.replace(/,/g, '');
    } else if (commaCount === 1 && /^\d+,\d{1,2}$/.test(value)) {
      value = value.replace(',', '.');
    } else {
      value = value.replace(/,/g, '');
    }
  }

  const cleaned = value.replace(/[^\d.]/g, '');
  if (!cleaned) return '';

  const hadDot = cleaned.includes('.');
  const [wholePart = '', ...fractionParts] = cleaned.split('.');
  let whole = wholePart.replace(/\D/g, '');
  let fraction = fractionParts.join('').replace(/\D/g, '');

  // "0005" → "5", "00.5" → "0.5", "0" stays "0".
  whole = whole.replace(/^0+(?=\d)/, '');
  if (whole === '' && (hadDot || fraction !== '')) whole = '0';

  whole = whole.slice(0, MAX_AMOUNT_WHOLE_DIGITS);
  fraction = fraction.slice(0, MAX_AMOUNT_FRACTION_DIGITS);

  return hadDot ? `${whole}.${fraction}` : whole;
}

/** Render the canonical string with the active language and digit style. */
export function formatAmountInputText(
  canonical: string,
  language: AppLanguage,
  digitStyle: DigitStyle,
): string {
  if (!canonical) return '';

  const separator = language === 'ar' ? ARABIC_DECIMAL_SEPARATOR : '.';
  const [whole = '', fraction = ''] = canonical.split('.');
  const text = canonical.includes('.') ? `${whole || '0'}${separator}${fraction}` : whole;

  return toDisplayDigits(text, digitStyle);
}

/** Parse a canonical input string to integer piastres, or null when invalid. */
export function amountInputToMinor(canonical: string): number | null {
  return parseAmountToMinor(canonical);
}

/** Turn stored piastres back into a canonical editable string. */
export function amountMinorToInput(amountMinor: number): string {
  if (!Number.isFinite(amountMinor)) return '0';

  const safe = Math.max(0, Math.trunc(amountMinor));
  const whole = Math.floor(safe / MINOR_UNITS_PER_POUND).toString();
  const fraction = (safe % MINOR_UNITS_PER_POUND).toString().padStart(2, '0').replace(/0+$/, '');

  return fraction ? `${whole}.${fraction}` : whole;
}
