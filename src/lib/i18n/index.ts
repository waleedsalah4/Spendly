import * as Localization from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager, Platform } from 'react-native';

import ar from '@/messages/ar.json';
import en from '@/messages/en.json';

export const SUPPORTED_LOCALES = ['en', 'ar'] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const RTL_LOCALES: readonly AppLocale[] = ['ar'];

export type Direction = 'ltr' | 'rtl';

const resources = {
  en: { translation: en },
  ar: { translation: ar },
} as const;

/** Device locale narrowed to a supported app locale (falls back to English). */
export function getDeviceLocale(): AppLocale {
  const override = process.env.EXPO_PUBLIC_DEFAULT_LOCALE as AppLocale | undefined;
  if (override && SUPPORTED_LOCALES.includes(override)) return override;

  const code = Localization.getLocales()[0]?.languageCode ?? 'en';
  return (SUPPORTED_LOCALES as readonly string[]).includes(code) ? (code as AppLocale) : 'en';
}

export function isRTL(locale: AppLocale): boolean {
  return RTL_LOCALES.includes(locale);
}

/** Layout direction for a locale — the single value every direction decision uses. */
export function directionFor(locale: AppLocale): Direction {
  return isRTL(locale) ? 'rtl' : 'ltr';
}

/**
 * Align the native layout direction with a locale. Both flags are always
 * written, so switching back to the direction the current session already uses
 * also clears a previously forced flag. RTL flips only apply fully after an app
 * reload, so callers switching language at runtime must reload (see setLocale's
 * return value).
 */
function applyDirection(locale: AppLocale): boolean {
  const rtl = isRTL(locale);
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);

  // react-native-web has no native direction switch; the root `dir` prop is the
  // web equivalent. There is nothing to reload for here.
  if (Platform.OS === 'web') return false;

  return I18nManager.isRTL !== rtl; // direction changed — a reload is required
}

let initialized = false;

/**
 * Initialize i18next once, using the device/default locale. The layout direction
 * is applied later, after the stored language preference is known, so startup
 * never flips the native direction for a language the user is about to override.
 */
export function initI18n(): typeof i18n {
  if (initialized) return i18n;
  const locale = getDeviceLocale();

  // eslint-disable-next-line import/no-named-as-default-member -- i18next instance API
  i18n.use(initReactI18next).init({
    resources,
    lng: locale,
    fallbackLng: 'en',
    supportedLngs: SUPPORTED_LOCALES,
    defaultNS: 'translation',
    interpolation: { escapeValue: false },
    returnNull: false,
    // Bundled resources: initialise synchronously so the first render already
    // has translations (and DB seeding can use the active language).
    initAsync: false,
  });

  initialized = true;
  return i18n;
}

/** The active app locale, narrowed to a supported language. */
export function getCurrentLocale(): AppLocale {
  return i18n.language === 'ar' ? 'ar' : 'en';
}

/** Effective locale when the user chose "follow the device language". */
export function resolveLocale(locale: AppLocale | null): AppLocale {
  return locale ?? getDeviceLocale();
}

/**
 * Switch the active locale at runtime. Returns `true` when the layout direction
 * changed and the app must be reloaded for RTL/LTR to apply. The caller decides
 * how to reload (`reloadAppAsync` in a dev/release build); Expo Go resets RTL
 * preferences, so it cannot apply a dynamic direction change.
 */
export async function setLocale(locale: AppLocale): Promise<boolean> {
  // eslint-disable-next-line import/no-named-as-default-member -- i18next instance API
  await i18n.changeLanguage(locale);
  return applyDirection(locale);
}

export default i18n;
