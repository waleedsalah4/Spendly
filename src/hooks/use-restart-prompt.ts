import { isRunningInExpoGo, reloadAppAsync } from 'expo';
import { useTranslation } from 'react-i18next';
import { Alert } from 'react-native';

/**
 * RTL/LTR changes only take effect after a real app reload (plan §7.1).
 * `reloadAppAsync` is the SDK 58 reload API and works in development and
 * release builds. Expo Go resets RTL preferences, so there we explain the
 * limitation instead of offering a restart that cannot change the direction.
 */
export function useRestartPrompt() {
  const { t } = useTranslation();

  return () => {
    if (isRunningInExpoGo()) {
      Alert.alert(t('common.directionExpoGoTitle'), t('common.directionExpoGoBody'), [
        { text: t('common.close') },
      ]);
      return;
    }

    Alert.alert(t('common.restartRequiredTitle'), t('common.restartRequiredBody'), [
      { text: t('common.later'), style: 'cancel' },
      {
        text: t('common.restartNow'),
        onPress: () => {
          void reloadAppAsync('Applying the selected language direction').catch(() => undefined);
        },
      },
    ]);
  };
}
