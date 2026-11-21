import { Alert, DevSettings } from 'react-native';
import { useTranslation } from 'react-i18next';

/**
 * RTL/LTR changes only take effect after a reload. Prompt the user instead of
 * silently rendering a half-flipped layout (plan §7.1).
 */
export function useRestartPrompt() {
  const { t } = useTranslation();

  return () => {
    const buttons = __DEV__
      ? [
          { text: t('common.later'), style: 'cancel' as const },
          {
            text: t('common.restartNow'),
            onPress: () => DevSettings.reload(),
          },
        ]
      : [{ text: t('common.close') }];

    Alert.alert(t('common.restartRequiredTitle'), t('common.restartRequiredBody'), buttons);
  };
}
