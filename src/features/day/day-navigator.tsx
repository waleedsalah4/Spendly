import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, Pressable, Text } from 'react-native';

import { Card } from '@/components/ui/card';
import { DatePickerSheet, openAndroidDatePicker } from '@/components/ui/date-picker';
import { Icon, type IconName } from '@/components/ui/icon';
import { addDaysIso, todayIso } from '@/domain/dates';
import { useDirection } from '@/hooks/use-direction';
import { useFormatters } from '@/hooks/use-formatters';

interface DayNavigatorProps {
  /** Canonical local `YYYY-MM-DD`. */
  date: string;
  onChangeDate: (isoDate: string) => void;
}

/**
 * Previous/next day controls plus a jump-to-date picker (plan §5.4 / phase
 * 2.8). The arrow icons follow the layout direction, so "previous" points the
 * way the day actually moves in the active language.
 */
export function DayNavigator({ date, onChangeDate }: DayNavigatorProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const direction = useDirection();
  const [open, setOpen] = useState(false);

  const isToday = date === todayIso();
  const rtl = direction === 'rtl';

  const openPicker = () => {
    if (Platform.OS === 'android') {
      openAndroidDatePicker(date, onChangeDate);
      return;
    }

    setOpen(true);
  };

  return (
    <>
      <Card className="flex-row items-center justify-between gap-2">
        <NavButton
          icon={rtl ? 'chevron-right' : 'chevron-left'}
          label={t('day.previous')}
          onPress={() => onChangeDate(addDaysIso(date, -1))}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('day.jumpToDate')}
          accessibilityValue={{ text: f.longDate(date) }}
          onPress={openPicker}
          className="flex-1 items-center gap-0.5 px-2 py-1"
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Text className="text-sm font-semibold text-text">
            {isToday ? t('common.today') : f.shortDate(date)}
          </Text>
          <Text className="text-xs text-text-muted">{t('day.jumpToDate')}</Text>
        </Pressable>

        <NavButton
          icon={rtl ? 'chevron-left' : 'chevron-right'}
          label={t('day.next')}
          onPress={() => onChangeDate(addDaysIso(date, 1))}
        />
      </Card>

      {open ? (
        <DatePickerSheet
          value={date}
          heading={t('day.jumpToDate')}
          onConfirm={(isoDate) => {
            onChangeDate(isoDate);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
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
