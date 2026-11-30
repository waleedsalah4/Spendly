import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { useDirection } from '@/hooks/use-direction';
import { withAlpha } from '@/lib/theme/with-alpha';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

import { Icon, type IconName } from './icon';

interface SettingsRowProps {
  icon: IconName;
  /** Colour of the icon tile; the tile background is this colour at low opacity. */
  iconColor: string;
  label: string;
  /** Current value shown on the trailing side, e.g. "English" or "Dark". */
  value?: string;
  onPress: () => void;
}

/** Navigation row: coloured icon tile, label, current value and a direction-aware chevron. */
export function SettingsRow({ icon, iconColor, label, value, onPress }: SettingsRowProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const direction = useDirection();
  const accessibilityLabel = value ? t('settings.rowLabel', { label, value }) : label;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className="flex-row items-center gap-3 py-3"
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <View
        className="h-9 w-9 items-center justify-center rounded-xl"
        style={{ backgroundColor: withAlpha(iconColor, 0.12) }}
      >
        <Icon name={icon} size={20} color={iconColor} />
      </View>
      <Text className="flex-1 text-base font-medium text-text" numberOfLines={1}>
        {label}
      </Text>
      {value ? (
        <Text className="text-sm text-text-muted" numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      <Icon
        name={direction === 'rtl' ? 'chevron-left' : 'chevron-right'}
        size={20}
        color={colors.textSubtle}
      />
    </Pressable>
  );
}
