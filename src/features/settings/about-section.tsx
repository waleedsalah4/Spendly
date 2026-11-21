import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { SectionCard } from '@/components/ui/card';

/** App name, version and tagline. */
export function AboutSection() {
  const { t } = useTranslation();

  return (
    <SectionCard title={t('settings.about')}>
      <View className="gap-1">
        <Text className="text-lg font-semibold text-text">{t('app.name')}</Text>
        <Text className="text-xs text-text-muted">
          {t('settings.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}
        </Text>
        <Text className="text-sm text-text-muted">{t('app.tagline')}</Text>
      </View>
    </SectionCard>
  );
}
