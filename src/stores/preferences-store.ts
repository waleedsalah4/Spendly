import { isRunningInExpoGo, reloadAppAsync } from 'expo';
import * as SecureStore from 'expo-secure-store';
import { colorScheme } from 'nativewind';
import { Platform } from 'react-native';
import { create } from 'zustand';

import {
  directionFor,
  resolveLocale,
  setLocale as applyLocale,
  type AppLocale,
  type Direction,
} from '@/lib/i18n';

/**
 * Local UI preferences: theme, language, and the one-time welcome flag. Persisted
 * so all three survive a restart.
 *
 * Stored via expo-secure-store rather than adding an AsyncStorage dependency for
 * two short values — these aren't secrets, it's just storage that is available
 * before the database opens. App data settings (month start day, digit style…)
 * live in the SQLite `settings` table instead.
 */

const THEME_KEY = 'spendly.theme';
const LOCALE_KEY = 'spendly.locale';
const ONBOARDED_KEY = 'spendly.hasOnboarded';
/** Last direction we asked the platform to apply via a reload. */
const DIRECTION_RELOAD_KEY = 'spendly.directionReload';

export type ThemePreference = 'light' | 'dark' | 'system';

const THEME_VALUES: ThemePreference[] = ['light', 'dark', 'system'];

interface PreferencesState {
  theme: ThemePreference;
  /** null = follow the device locale. */
  locale: AppLocale | null;
  /** First-launch welcome has been dismissed. */
  hasOnboarded: boolean;
  hydrated: boolean;

  hydrate: () => Promise<void>;
  setTheme: (theme: ThemePreference) => Promise<void>;
  /** Returns true when the layout direction flipped and a reload is required. */
  setLocale: (locale: AppLocale | null) => Promise<boolean>;
  markOnboarded: () => Promise<void>;
  /** Dev-only: make the welcome screen eligible again. */
  resetOnboarding: () => Promise<void>;
}

let hydration: Promise<void> | null = null;

export const usePreferencesStore = create<PreferencesState>((set) => ({
  theme: 'system',
  locale: null,
  hasOnboarded: false,
  hydrated: false,

  hydrate: async () => {
    if (hydration) return hydration;

    hydration = (async () => {
      let theme: ThemePreference = 'system';
      let locale: AppLocale | null = null;
      let hasOnboarded = false;
      let needsReload = false;
      let direction: Direction = 'ltr';

      try {
        const [storedTheme, storedLocale, storedOnboarded] = await Promise.all([
          SecureStore.getItemAsync(THEME_KEY),
          SecureStore.getItemAsync(LOCALE_KEY),
          SecureStore.getItemAsync(ONBOARDED_KEY).catch(() => null),
        ]);

        theme = THEME_VALUES.includes(storedTheme as ThemePreference)
          ? (storedTheme as ThemePreference)
          : 'system';
        colorScheme.set(theme);

        locale =
          storedLocale === 'en' || storedLocale === 'ar' ? (storedLocale as AppLocale) : null;
        hasOnboarded = storedOnboarded === 'true';

        // Apply the direction from the *saved* language, once, before the first
        // screen. Applying it from the device locale earlier would fight the
        // user's choice (e.g. English chosen on an Arabic phone).
        const resolved = resolveLocale(locale);
        direction = directionFor(resolved);
        needsReload = await applyLocale(resolved);
      } catch {
        // Never trap the app on the splash screen because storage failed.
        colorScheme.set('system');
        theme = 'system';
        locale = null;
      }

      // Expo Go resets RTL preferences, and the web has no native direction
      // switch, so neither can apply a dynamic flip.
      const canReload = Platform.OS !== 'web' && !isRunningInExpoGo();

      if (needsReload && canReload) {
        // The native direction only changes on the next launch. Reload before
        // the first paint, and remember the attempt so a platform that refuses
        // the change cannot loop forever.
        const attempted = await SecureStore.getItemAsync(DIRECTION_RELOAD_KEY).catch(() => null);
        if (attempted !== direction) {
          await SecureStore.setItemAsync(DIRECTION_RELOAD_KEY, direction).catch(() => undefined);
          await reloadAppAsync('Applying the saved language direction').catch(() => undefined);
        } else if (__DEV__) {
          console.warn(
            '[i18n] Layout direction still differs after a reload. Close and reopen the app.',
          );
        }
      } else {
        await SecureStore.deleteItemAsync(DIRECTION_RELOAD_KEY).catch(() => undefined);

        if (__DEV__ && needsReload && isRunningInExpoGo()) {
          console.warn(
            '[i18n] Expo Go cannot change the native layout direction. Use a development build.',
          );
        }
      }

      set({ theme, locale, hasOnboarded, hydrated: true });
    })();

    return hydration;
  },

  setTheme: async (theme) => {
    colorScheme.set(theme);
    await SecureStore.setItemAsync(THEME_KEY, theme);
    set({ theme });
  },

  setLocale: async (locale) => {
    const resolved = resolveLocale(locale);
    const needsReload = await applyLocale(resolved);

    if (locale) await SecureStore.setItemAsync(LOCALE_KEY, locale);
    else await SecureStore.deleteItemAsync(LOCALE_KEY);

    // Keep the guard in sync with the latest choice, so a reload that could not
    // change the direction is not retried on every launch.
    const canReload = Platform.OS !== 'web' && !isRunningInExpoGo();
    if (needsReload && canReload) {
      await SecureStore.setItemAsync(DIRECTION_RELOAD_KEY, directionFor(resolved)).catch(
        () => undefined,
      );
    } else {
      await SecureStore.deleteItemAsync(DIRECTION_RELOAD_KEY).catch(() => undefined);
    }

    set({ locale });
    return needsReload;
  },

  markOnboarded: async () => {
    await SecureStore.setItemAsync(ONBOARDED_KEY, 'true').catch(() => undefined);
    set({ hasOnboarded: true });
  },

  resetOnboarding: async () => {
    await SecureStore.deleteItemAsync(ONBOARDED_KEY).catch(() => undefined);
    set({ hasOnboarded: false });
  },
}));
