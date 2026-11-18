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

  i18n.use(initReactI18next).init({
    resources,
    lng: locale,
    fallbackLng: 'en',
    defaultNS: 'translation',
    interpolation: { escapeValue: false },
    returnNull: false,
  });

  applyDirection(locale);
  initialized = true;
  return i18n;
}

/**
 * Switch the active locale at runtime. Returns `true` when the layout direction
 * changed and the app must be reloaded for RTL/LTR to apply — the caller decides
 * how to reload (expo-updates reloadAsync in a build, or a manual reload in Expo Go).
 */
export async function setLocale(locale: AppLocale): Promise<boolean> {
  await i18n.changeLanguage(locale);
  return applyDirection(locale);
}

export default i18n;
