/**
 * Money is always stored and passed around as an integer number of piastres
 * (1 EGP = 100 piastres). Floats are never used for money — see plan §4.2.
 */

export type DigitStyle = 'western' | 'arabic_indic';
export type AppLanguage = 'en' | 'ar';

const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const EXTENDED_ARABIC_INDIC_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export const ARABIC_DECIMAL_SEPARATOR = '\u066B'; // ٫
const ARABIC_THOUSANDS_SEPARATOR = '\u066C'; // ٬

export const MINOR_UNITS_PER_POUND = 100;

/** Convert Arabic-Indic and extended Arabic-Indic digits to ASCII digits. */
export function toWesternDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (digit) => {
    const arabic = ARABIC_INDIC_DIGITS.indexOf(digit);
    if (arabic >= 0) return String(arabic);
    return String(EXTENDED_ARABIC_INDIC_DIGITS.indexOf(digit));
  });
}

/** Convert ASCII digits to Arabic-Indic digits. Non-digits are untouched. */
export function toArabicIndicDigits(input: string): string {
  return input.replace(/[0-9]/g, (digit) => ARABIC_INDIC_DIGITS[Number(digit)]);
}

export function toDisplayDigits(input: string, digitStyle: DigitStyle): string {
  return digitStyle === 'arabic_indic' ? toArabicIndicDigits(input) : input;
}

/**
 * Parse user input into integer piastres.
 *
 * Accepts Western and Arabic-Indic digits, Arabic decimal separator (٫),
 * Latin decimal comma when it is unambiguous (12,5 → 12.50), and grouping
 * separators/spaces. Returns `null` for anything that is not a positive
 * amount with at most two decimals.
 */
export function parseAmountToMinor(raw: string): number | null {
  if (typeof raw !== 'string') return null;

  let value = toWesternDigits(raw).trim();
  if (!value) return null;

  value = value.replace(new RegExp(ARABIC_DECIMAL_SEPARATOR, 'g'), '.');
  value = value.replace(new RegExp(`[${ARABIC_THOUSANDS_SEPARATOR}\\u00A0\\u202F\\s'’]`, 'g'), '');

  const commaCount = (value.match(/,/g) ?? []).length;
  if (commaCount > 0) {
    if (value.includes('.')) {
      // Both present: the comma can only be a grouping separator.
      value = value.replace(/,/g, '');
    } else if (commaCount === 1 && /^\d+,\d{1,2}$/.test(value)) {
      // Single comma with 1–2 trailing digits: treat as a decimal comma.
      value = value.replace(',', '.');
    } else {
      value = value.replace(/,/g, '');
    }
  }

  if (!/^(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(value)) return null;

  const [wholePart, fractionPart = ''] = value.split('.');
  const whole = wholePart === '' ? 0 : Number(wholePart);
  const fraction = Number(`${fractionPart}00`.slice(0, 2));
  if (!Number.isFinite(whole) || !Number.isFinite(fraction)) return null;

  const minor = whole * MINOR_UNITS_PER_POUND + fraction;
  if (!Number.isSafeInteger(minor) || minor <= 0) return null;

  return minor;
}

function groupThousands(digits: string, separator: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}

/** Format piastres as a grouped decimal amount without a currency label. */
export function formatAmountMinor(
  amountMinor: number,
  language: AppLanguage,
  digitStyle: DigitStyle,
): string {
  const safe = Math.trunc(Math.abs(amountMinor));
  const whole = Math.floor(safe / MINOR_UNITS_PER_POUND).toString();
  const fraction = (safe % MINOR_UNITS_PER_POUND).toString().padStart(2, '0');

  const grouping = language === 'ar' ? ARABIC_THOUSANDS_SEPARATOR : ',';
  const decimal = language === 'ar' ? ARABIC_DECIMAL_SEPARATOR : '.';

  const formatted = `${groupThousands(whole, grouping)}${decimal}${fraction}`;
  return toDisplayDigits(formatted, digitStyle);
}

/** Format piastres with the currency label for the active language. */
export function formatMoneyMinor(
  amountMinor: number,
  language: AppLanguage,
  digitStyle: DigitStyle,
): string {
  const currency = language === 'ar' ? 'ج.م' : 'EGP';
  return `${formatAmountMinor(amountMinor, language, digitStyle)}\u00A0${currency}`;
}

/** Format a signed amount (used for net totals and entry lists). */
export function formatSignedMoneyMinor(
  amountMinor: number,
  language: AppLanguage,
  digitStyle: DigitStyle,
): string {
  const sign = amountMinor < 0 ? '-' : '';
  return `${sign}${formatMoneyMinor(Math.abs(amountMinor), language, digitStyle)}`;
}

/** Format an integer count with grouping (e.g. 1,204 entries). */
export function formatInteger(
  value: number,
  language: AppLanguage,
  digitStyle: DigitStyle,
): string {
  const safe = Math.trunc(Math.abs(value)).toString();
  const formatted = groupThousands(safe, language === 'ar' ? ARABIC_THOUSANDS_SEPARATOR : ',');
  return toDisplayDigits(formatted, digitStyle);
}
