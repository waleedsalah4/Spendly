import * as Localization from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { I18nManager } from 'react-native';

import ar from '@/messages/ar.json';
import en from '@/messages/en.json';

export const SUPPORTED_LOCALES = ['en', 'ar'] as const;
export type AppLocale = (typeof SUPPORTED_LOCALES)[number];

export const RTL_LOCALES: readonly AppLocale[] = ['ar'];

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

/**
 * Align the native layout direction with a locale. RTL flips only apply fully
 * after an app reload, so callers switching language at runtime must reload
 * (see setLocale's return value).
 */
function applyDirection(locale: AppLocale) {
  const rtl = isRTL(locale);
  I18nManager.allowRTL(rtl);
  if (I18nManager.isRTL !== rtl) {
    I18nManager.forceRTL(rtl);
    return true; // direction changed — a reload is required to take effect
  }
  return false;
}

let initialized = false;

/** Initialize i18next once, using the device locale, and align RTL at startup. */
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

  applyDirection(locale);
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
 * changed and the app must be reloaded for RTL/LTR to apply — the caller decides
 * how to reload (expo-updates reloadAsync in a build, or a manual reload in Expo Go).
 */
export async function setLocale(locale: AppLocale): Promise<boolean> {
  // eslint-disable-next-line import/no-named-as-default-member -- i18next instance API
  await i18n.changeLanguage(locale);
  return applyDirection(locale);
}

export default i18n;
