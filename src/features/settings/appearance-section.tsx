import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SectionCard } from '@/components/ui/card';
import { Segmented, type SegmentOption } from '@/components/ui/controls';
import { usePreferencesStore, type ThemePreference } from '@/stores/preferences-store';

/** Theme picker. Persisted in secure storage, so it applies before the DB opens. */
export function AppearanceSection() {
  const { t } = useTranslation();
  const theme = usePreferencesStore((state) => state.theme);
  const setTheme = usePreferencesStore((state) => state.setTheme);

  const themeOptions: SegmentOption<ThemePreference>[] = [
    { value: 'system', label: t('settings.themeSystem') },
    { value: 'light', label: t('settings.themeLight') },
    { value: 'dark', label: t('settings.themeDark') },
  ];

  return (
    <SectionCard title={t('settings.appearance')}>
      <View className="gap-3">
        <Text className="text-base font-medium text-text">{t('settings.theme')}</Text>
        <Segmented
          options={themeOptions}
          value={theme}
          onChange={(value) => {
            void setTheme(value);
          }}
        />
      </View>
    </SectionCard>
  );
}
