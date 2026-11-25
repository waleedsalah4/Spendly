import { useMemo } from 'react';

import { directionFor, resolveLocale, type Direction } from '@/lib/i18n';
import { usePreferencesStore } from '@/stores/preferences-store';

/**
 * Layout direction derived from the selected language — the single direction
 * source for the UI.
 *
 * `I18nManager.isRTL` is only refreshed when the native app restarts, so it goes
 * stale the moment the user switches language. Reading the saved preference
 * instead keeps icons and direction-aware styles in sync with the text, even
 * before the reload that mirrors the native views.
 */
export function useDirection(): Direction {
  const locale = usePreferencesStore((state) => state.locale);
  return useMemo(() => directionFor(resolveLocale(locale)), [locale]);
}
