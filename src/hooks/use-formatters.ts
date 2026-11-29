import { useMemo } from 'react';

import {
  formatAmountMinor,
  formatInteger,
  formatMoneyMinor,
  formatSignedMoneyMinor,
  toDisplayDigits,
  type AppLanguage,
} from '@/domain/money';
import {
  formatLongDate,
  formatMonthName,
  formatMonthYear,
  formatShortDate,
  formatShortDateWithYear,
  getWeekdayLabels,
} from '@/domain/dates';
import { useSettingsStore } from '@/stores/settings-store';
import { useTranslation } from 'react-i18next';

/**
 * UI-edge formatting: every amount/date rendered by a screen goes through this
 * hook so language and digit style are applied consistently (plan §7.1).
 */
export function useFormatters() {
  const { i18n } = useTranslation();
  const digitStyle = useSettingsStore((state) => state.digitStyle);
  const language: AppLanguage = i18n.language === 'ar' ? 'ar' : 'en';

  return useMemo(
    () => ({
      language,
      digitStyle,
      money: (amountMinor: number) => formatMoneyMinor(amountMinor, language, digitStyle),
      /** Amount without the currency label, for compact cells such as the calendar. */
      amount: (amountMinor: number) => formatAmountMinor(amountMinor, language, digitStyle),
      signedMoney: (amountMinor: number) =>
        formatSignedMoneyMinor(amountMinor, language, digitStyle),
      integer: (value: number) => formatInteger(value, language, digitStyle),
      longDate: (isoDate: string) => toDisplayDigits(formatLongDate(isoDate, language), digitStyle),
      shortDate: (isoDate: string) =>
        toDisplayDigits(formatShortDate(isoDate, language), digitStyle),
      shortDateWithYear: (isoDate: string) =>
        toDisplayDigits(formatShortDateWithYear(isoDate, language), digitStyle),
      monthYear: (isoDate: string) =>
        toDisplayDigits(formatMonthYear(isoDate, language), digitStyle),
      monthName: (isoDate: string) =>
        toDisplayDigits(formatMonthName(isoDate, language), digitStyle),
      year: (value: number) => toDisplayDigits(String(value), digitStyle),
      weekdayLabels: getWeekdayLabels(language),
    }),
    [digitStyle, language],
  );
}
