import * as SecureStore from 'expo-secure-store';
import { colorScheme } from 'nativewind';
import { create } from 'zustand';

import { setLocale as applyLocale, resolveLocale, type AppLocale } from '@/lib/i18n';

/**
 * Local UI preferences: theme and language. Persisted so both survive a restart.
 *
 * Stored via expo-secure-store rather than adding an AsyncStorage dependency for
 * two short values — these aren't secrets, it's just storage that is available
 * before the database opens. App data settings (month start day, digit style…)
 * live in the SQLite `settings` table instead.
 */

const THEME_KEY = 'spendly.theme';
const LOCALE_KEY = 'spendly.locale';

export type ThemePreference = 'light' | 'dark' | 'system';

const THEME_VALUES: ThemePreference[] = ['light', 'dark', 'system'];

interface PreferencesState {
  theme: ThemePreference;
  /** null = follow the device locale. */
  locale: AppLocale | null;
  hydrated: boolean;

  hydrate: () => Promise<void>;
  setTheme: (theme: ThemePreference) => Promise<void>;
  /** Returns true when the layout direction flipped and a reload is required. */
  setLocale: (locale: AppLocale | null) => Promise<boolean>;
}

let hydration: Promise<void> | null = null;

export const usePreferencesStore = create<PreferencesState>((set) => ({
  theme: 'system',
  locale: null,
  hydrated: false,

  hydrate: async () => {
    if (hydration) return hydration;

    hydration = (async () => {
      try {
        const [storedTheme, storedLocale] = await Promise.all([
          SecureStore.getItemAsync(THEME_KEY),
          SecureStore.getItemAsync(LOCALE_KEY),
        ]);

        const theme = THEME_VALUES.includes(storedTheme as ThemePreference)
          ? (storedTheme as ThemePreference)
          : 'system';
        colorScheme.set(theme);

        const locale =
          storedLocale === 'en' || storedLocale === 'ar' ? (storedLocale as AppLocale) : null;

        // Always align the native direction, including for "system": a previously
        // forced RTL/LTR must be undone when the user goes back to the device
        // language. A reload may be required; we are at startup, so it applies on
        // the next launch rather than prompting here.
        await applyLocale(resolveLocale(locale));

        set({ theme, locale, hydrated: true });
      } catch {
        // Never trap the app on the splash screen because storage failed.
        colorScheme.set('system');
        set({ theme: 'system', locale: null, hydrated: true });
      }
    })();

    return hydration;
  },

  setTheme: async (theme) => {
    colorScheme.set(theme);
    await SecureStore.setItemAsync(THEME_KEY, theme);
    set({ theme });
  },

  setLocale: async (locale) => {
    const needsReload = await applyLocale(resolveLocale(locale));

    if (locale) await SecureStore.setItemAsync(LOCALE_KEY, locale);
    else await SecureStore.deleteItemAsync(LOCALE_KEY);

    set({ locale });
    return needsReload;
  },
}));
