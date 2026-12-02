import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { RecurringRule } from '@/features/recurring/hooks';
import { useDirection } from '@/hooks/use-direction';
import { useFormatters } from '@/hooks/use-formatters';
import { withAlpha } from '@/lib/theme/with-alpha';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface RecurringRowProps {
  rule: RecurringRule;
  divided: boolean;
  onPress: () => void;
}

/** One rule: description, schedule and category, amount, and paused state. */
export function RecurringRow({ rule, divided, onPress }: RecurringRowProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();
  const direction = useDirection();

  const description = rule.description || rule.categoryName || t('recurring.untitled');
  const category = rule.categoryName ?? t('common.uncategorized');
  const schedule = t(`recurring.every.${rule.frequency}`, { count: rule.interval });
  const amount = f.signedMoney(rule.kind === 'expense' ? -rule.amountMinor : rule.amountMinor);
  const status = rule.active ? t('recurring.active') : t('recurring.paused');
  const accent = rule.categoryColor ?? (rule.kind === 'income' ? colors.success : colors.primary);
  const label = t('recurring.rowLabel', { description, schedule, amount, status });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`flex-row items-center gap-3 py-3 ${divided ? 'border-t border-border' : ''}`}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : rule.active ? 1 : 0.58 })}
    >
      <View
        className="h-10 w-10 items-center justify-center rounded-2xl"
        style={{ backgroundColor: withAlpha(accent, 0.12) }}
      >
        <Icon name="repeat" size={20} color={accent} />
      </View>

      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-medium text-text" numberOfLines={1}>
          {description}
        </Text>
        <Text className="text-xs text-text-muted" numberOfLines={1}>
          {schedule} · {category}
        </Text>
      </View>

      <View className="items-end gap-0.5">
        <Text
          className={`text-sm font-semibold ${
            rule.kind === 'expense' ? 'text-text' : 'text-success'
          }`}
          numberOfLines={1}
        >
          {amount}
        </Text>
        {!rule.active ? (
          <Text className="text-xs font-medium text-text-subtle">{t('recurring.paused')}</Text>
        ) : null}
      </View>

      <Icon
        name={direction === 'rtl' ? 'chevron-left' : 'chevron-right'}
        size={20}
        color={colors.textSubtle}
      />
    </Pressable>
  );
}
