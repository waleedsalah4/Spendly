import { useTranslation } from 'react-i18next';

import { SectionCard } from '@/components/ui/card';
import { Segmented, type SegmentOption } from '@/components/ui/controls';
import { useRestartPrompt } from '@/hooks/use-restart-prompt';
import type { AppLocale } from '@/lib/i18n';
import { usePreferencesStore } from '@/stores/preferences-store';

type LocaleOption = 'system' | AppLocale;

/** Language picker; prompting for a reload when the layout direction flips. */
export function LanguageSection() {
  const { t } = useTranslation();
  const locale = usePreferencesStore((state) => state.locale);
  const setLocale = usePreferencesStore((state) => state.setLocale);
  const promptRestart = useRestartPrompt();

  const localeOptions: SegmentOption<LocaleOption>[] = [
    { value: 'system', label: t('settings.languageSystem') },
    { value: 'en', label: 'English' },
    { value: 'ar', label: 'العربية' },
  ];

  const changeLocale = async (value: LocaleOption) => {
    const needsReload = await setLocale(value === 'system' ? null : value);
    if (needsReload) promptRestart();
  };

  return (
    <SectionCard title={t('settings.language')}>
      <Segmented
        options={localeOptions}
        value={locale ?? 'system'}
        onChange={(value) => {
          void changeLocale(value);
        }}
      />
    </SectionCard>
  );
}
