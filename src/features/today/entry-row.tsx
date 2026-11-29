import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { TransactionListItem } from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface EntryRowProps {
  entry: TransactionListItem;
  onPress: () => void;
  /** Show the entry date in the meta line, for lists that span several days. */
  showDate?: boolean;
}

/** One transaction line: category dot, description, category and signed amount. */
export function EntryRow({ entry, onPress, showDate = false }: EntryRowProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();

  const isExpense = entry.kind === 'expense';
  const description = entry.description || entry.categoryName || t('common.uncategorized');
  const category = entry.categoryName ?? t('common.uncategorized');
  const amount = f.signedMoney(isExpense ? -entry.amountMinor : entry.amountMinor);
  const date = showDate ? f.longDate(entry.date) : undefined;
  const label = entry.description
    ? t(showDate ? 'entry.rowLabelDated' : 'entry.rowLabel', {
        date,
        description,
        category,
        amount,
      })
    : t(showDate ? 'entry.rowLabelNoDescriptionDated' : 'entry.rowLabelNoDescription', {
        date,
        category,
        amount,
      });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="flex-row items-center gap-3 py-2"
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <View
        className="h-2.5 w-2.5 rounded-full"
        style={{ backgroundColor: entry.categoryColor ?? colors.textSubtle }}
      />
      <View className="flex-1">
        <Text className="text-sm font-medium text-text" numberOfLines={1}>
          {description}
        </Text>
        <View className="flex-row items-center gap-1">
          <Icon name="tag-outline" size={11} color={colors.textMuted} />
          <Text className="flex-1 text-xs text-text-muted" numberOfLines={1}>
            {category}
          </Text>
          {showDate ? (
            <Text className="text-xs text-text-subtle">{f.shortDateWithYear(entry.date)}</Text>
          ) : null}
        </View>
      </View>
      <Text
        className={`text-sm font-semibold ${isExpense ? 'text-text' : 'text-success'}`}
        numberOfLines={1}
      >
        {amount}
      </Text>
    </Pressable>
  );
}
