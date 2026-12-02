import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import type { ActiveBudget } from '@/features/budgets/hooks';
import { useDirection } from '@/hooks/use-direction';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';
import { withAlpha } from '@/lib/theme/with-alpha';

interface BudgetCardProps {
  budget: ActiveBudget;
  /** Present for the overall budget; category editing arrives in phase 5.4. */
  onPress?: () => void;
}

/**
 * One active budget (plan §5.11 / phases 5.2–5.3): name, cadence and range,
 * status, spent against the amount, a progress bar, and the remaining/overage
 * figure. The near-limit threshold already arrived through the service, so this
 * card only renders the state it was given. The overall card is pressable and
 * exposes the edit form; category cards stay static until phase 5.4.
 */
export function BudgetCard({ budget, onPress }: BudgetCardProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();
  const direction = useDirection();

  const isOverall = budget.scope === 'overall';
  const name = isOverall ? t('budget.overall') : (budget.categoryName ?? t('common.uncategorized'));
  const accent = isOverall ? colors.primary : (budget.categoryColor ?? colors.primary);
  const icon = isOverall ? 'wallet' : 'tag-outline';

  const status = budget.progress.status;
  const statusColor =
    status === 'over' ? colors.danger : status === 'near' ? colors.warning : colors.success;
  const statusLabel = t(`budget.status.${status}`);
  const percent = Math.round(budget.progress.percentage);
  const fill = Math.min(100, Math.max(0, budget.progress.ratio * 100));

  const sameYear = budget.range.start.slice(0, 4) === budget.range.end.slice(0, 4);
  const range = sameYear
    ? `${f.shortDate(budget.range.start)} – ${f.shortDate(budget.range.end)}`
    : `${f.shortDateWithYear(budget.range.start)} – ${f.shortDateWithYear(budget.range.end)}`;

  const over = budget.progress.remainingMinor < 0;

  const content = (
    <Card className="gap-3">
      <View className="flex-row items-center gap-3">
        <View
          className="h-10 w-10 items-center justify-center rounded-2xl"
          style={{ backgroundColor: withAlpha(accent, 0.12) }}
        >
          <Icon name={icon} size={20} color={accent} />
        </View>

        <View className="flex-1 gap-0.5">
          <Text className="text-sm font-semibold text-text" numberOfLines={1}>
            {name}
          </Text>
          <Text className="text-xs text-text-muted" numberOfLines={1}>
            {t(`budget.period.${budget.period}`)} · {range}
          </Text>
        </View>

        <View
          className="rounded-full px-2.5 py-1"
          style={{ backgroundColor: withAlpha(statusColor, 0.12) }}
        >
          <Text className="text-xs font-semibold" style={{ color: statusColor }}>
            {statusLabel}
          </Text>
        </View>
      </View>

      <View className="flex-row items-center justify-between gap-2">
        <Text className="flex-1 text-sm text-text-muted" numberOfLines={1}>
          {t('budget.spentOf', {
            spent: f.money(budget.spentMinor),
            amount: f.money(budget.amountMinor),
          })}
        </Text>
        <Text className="text-xs font-medium" style={{ color: statusColor }}>
          {t('budget.percentUsed', { percent: f.integer(percent) })}
        </Text>
      </View>

      <View
        className="h-2.5 overflow-hidden rounded-full"
        style={{ backgroundColor: withAlpha(statusColor, 0.14) }}
      >
        <View
          className="h-full rounded-full"
          style={{ width: `${fill}%`, backgroundColor: statusColor }}
        />
      </View>

      <View className="flex-row items-center justify-between gap-2">
        <Text className="text-xs text-text-muted">
          {over ? t('budget.overBy') : t('budget.remaining')}
        </Text>
        <Text
          className={`text-sm font-semibold ${over ? 'text-danger' : 'text-text'}`}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {f.money(Math.abs(budget.progress.remainingMinor))}
        </Text>
      </View>

      {onPress ? (
        <View className="flex-row items-center justify-end gap-1 border-t border-border pt-3">
          <Text className="text-sm font-medium text-primary">{t('budget.edit')}</Text>
          <Icon
            name={direction === 'rtl' ? 'chevron-left' : 'chevron-right'}
            size={16}
            color={colors.primary}
          />
        </View>
      ) : null}
    </Card>
  );

  if (!onPress) return content;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('budget.cardLabel', {
        name,
        spent: f.money(budget.spentMinor),
        amount: f.money(budget.amountMinor),
        status: statusLabel,
      })}
      accessibilityHint={t('budget.editHint')}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
    >
      {content}
    </Pressable>
  );
}
