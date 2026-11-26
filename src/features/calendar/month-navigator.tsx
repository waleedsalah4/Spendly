import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { useDirection } from '@/hooks/use-direction';

interface MonthNavigatorProps {
  /** Already localized, e.g. "November 2026" / "نوفمبر ٢٠٢٦". */
  label: string;
  onPrevious: () => void;
  onNext: () => void;
}

/**
 * Previous/next month controls (phase 3.1b). The row is logical, so the
 * previous button sits on the start side in both languages; only the chevron
 * icons need the direction.
 */
export function MonthNavigator({ label, onPrevious, onNext }: MonthNavigatorProps) {
  const { t } = useTranslation();
  const rtl = useDirection() === 'rtl';

  return (
    <View className="flex-row items-center justify-between gap-2">
      <NavButton
        icon={rtl ? 'chevron-right' : 'chevron-left'}
        label={t('calendar.previous')}
        onPress={onPrevious}
      />
      <Text className="flex-1 text-center text-lg font-semibold text-text" numberOfLines={1}>
        {label}
      </Text>
      <NavButton
        icon={rtl ? 'chevron-left' : 'chevron-right'}
        label={t('calendar.next')}
        onPress={onNext}
      />
    </View>
  );
}

function NavButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      className="h-10 w-10 items-center justify-center rounded-full bg-surface-raised"
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Icon name={icon} size={20} />
    </Pressable>
  );
}
