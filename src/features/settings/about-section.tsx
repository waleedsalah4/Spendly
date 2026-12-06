import Constants from 'expo-constants';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { usePreferencesStore } from '@/stores/preferences-store';

/** App name, version and tagline. */
export function AboutSection() {
  const { t } = useTranslation();
  const resetOnboarding = usePreferencesStore((state) => state.resetOnboarding);

  return (
    <Card>
      <View className="gap-1">
        <Text className="text-lg font-semibold text-text">{t('app.name')}</Text>
        <Text className="text-xs text-text-muted">
          {t('settings.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}
        </Text>
        <Text className="text-sm text-text-muted">{t('app.tagline')}</Text>
      </View>

      {__DEV__ ? (
        <Button
          label={t('settings.showWelcomeAgain')}
          variant="secondary"
          icon="restart"
          className="mt-4"
          onPress={() => {
            void resetOnboarding();
          }}
        />
      ) : null}
    </Card>
  );
}
