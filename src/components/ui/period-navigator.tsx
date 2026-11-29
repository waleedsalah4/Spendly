import { I18nManager, Pressable, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';

interface PeriodNavigatorProps {
  /** Already localized, e.g. "November 2026" / "نوفمبر ٢٠٢٦". */
  label: string;
  previousLabel: string;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
}

/**
 * Previous/next controls for a period (calendar, week, month). The physical
 * left button always goes back and the right button always goes forward, in
 * both languages: in RTL the children are ordered so the same positions survive
 * the mirrored row, and the chevrons never flip.
 */
export function PeriodNavigator({
  label,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
}: PeriodNavigatorProps) {
  // `flex-row` mirrors with the native layout direction, which can lag the saved
  // locale until a pending RTL reload. Ordering against the same flag keeps the
  // physical left/right positions fixed in every state.
  const rtl = I18nManager.isRTL;

  const previous = <NavButton icon="chevron-left" label={previousLabel} onPress={onPrevious} />;
  const next = <NavButton icon="chevron-right" label={nextLabel} onPress={onNext} />;

  return (
    <View className="flex-row items-center justify-between gap-2">
      {rtl ? next : previous}
      <Text className="flex-1 text-center text-base font-semibold text-text" numberOfLines={1}>
        {label}
      </Text>
      {rtl ? previous : next}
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
