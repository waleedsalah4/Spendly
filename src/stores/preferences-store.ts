import * as SecureStore from 'expo-secure-store';
import { colorScheme } from 'nativewind';
import { create } from 'zustand';

import { setLocale as applyLocale, getDeviceLocale, type AppLocale } from '@/lib/i18n';

/**
 * Local UI preferences: theme and language. Persisted so both survive a restart
 * (an M2 acceptance criterion).
 *
 * Stored via expo-secure-store rather than adding an AsyncStorage dependency for
 * two short strings — these aren't secrets, it's just the storage we already have.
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
  setLocale: (locale: AppLocale) => Promise<boolean>;
}

export const usePreferencesStore = create<PreferencesState>((set) => ({
  theme: 'system',
  locale: null,
  hydrated: false,

  hydrate: async () => {
    const [storedTheme, storedLocale] = await Promise.all([
      SecureStore.getItemAsync(THEME_KEY),
      SecureStore.getItemAsync(LOCALE_KEY),
    ]);

    const theme = THEME_VALUES.includes(storedTheme as ThemePreference)
      ? (storedTheme as ThemePreference)
      : 'system';
    colorScheme.set(theme);

    const locale = (storedLocale as AppLocale | null) ?? null;
    // i18n was initialized with the device locale; only correct it when the
    // employee has explicitly chosen a different one.
    if (locale && locale !== getDeviceLocale()) {
      await applyLocale(locale);
    }

    set({ theme, locale, hydrated: true });
  },

  setTheme: async (theme) => {
    colorScheme.set(theme);
    await SecureStore.setItemAsync(THEME_KEY, theme);
    set({ theme });
  },

  setLocale: async (locale) => {
    const needsReload = await applyLocale(locale);
    await SecureStore.setItemAsync(LOCALE_KEY, locale);
    set({ locale });
    return needsReload;
  },
}));
