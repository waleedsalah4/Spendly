import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import type { ActiveBudget } from '@/features/budgets/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';
import { withAlpha } from '@/lib/theme/with-alpha';

interface BudgetMonthCardProps {
  budgets: ActiveBudget[];
  isPending: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

/**
 * Monthly budget progress for the Reports month view (plan §5.7 / phase 5.5).
 *
 * Only monthly budgets are shown: a weekly budget belongs to a specific week,
 * so placing one inside a browsed month would be arbitrary. Every weekly budget
 * stays visible on the Budget tab. The card hides itself when the month has no
 * monthly budgets, and keeps explicit loading and retry states while the read is
 * in flight or fails.
 */
export function BudgetMonthCard({
  budgets,
  isPending,
  isError = false,
  onRetry,
}: BudgetMonthCardProps) {
  const { t } = useTranslation();
  const monthly = budgets.filter((budget) => budget.period === 'monthly');

  if (isError) {
    return (
      <Card className="gap-3">
        <Text className="text-base font-semibold text-text">{t('budget.progressTitle')}</Text>
        <ErrorState compact onRetry={onRetry} />
      </Card>
    );
  }

  if (isPending) {
    return (
      <Card className="gap-3">
        <Text className="text-base font-semibold text-text">{t('budget.progressTitle')}</Text>
        <Text className="py-2 text-center text-sm text-text-muted">{t('common.loading')}</Text>
      </Card>
    );
  }

  if (monthly.length === 0) return null;

  return (
    <Card className="gap-4">
      <Text className="text-base font-semibold text-text">{t('budget.progressTitle')}</Text>
      {monthly.map((budget, index) => (
        <BudgetMonthRow key={budget.id} budget={budget} divided={index > 0} />
      ))}
    </Card>
  );
}

function BudgetMonthRow({ budget, divided }: { budget: ActiveBudget; divided: boolean }) {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();

  const isOverall = budget.scope === 'overall';
  const name = isOverall ? t('budget.overall') : (budget.categoryName ?? t('common.uncategorized'));
  const dot = isOverall ? colors.primary : (budget.categoryColor ?? colors.textSubtle);

  const status = budget.progress.status;
  const statusColor =
    status === 'over' ? colors.danger : status === 'near' ? colors.warning : colors.success;
  const statusLabel = t(`budget.status.${status}`);
  const percent = Math.round(budget.progress.percentage);
  const fill = Math.min(100, Math.max(0, budget.progress.ratio * 100));
  const over = budget.progress.remainingMinor < 0;

  return (
    <View className={`gap-2 ${divided ? 'border-t border-border pt-4' : ''}`}>
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-1 flex-row items-center gap-2">
          <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: dot }} />
          <Text className="flex-1 text-sm font-medium text-text" numberOfLines={1}>
            {name}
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
        <Text className="flex-1 text-xs text-text-muted" numberOfLines={1}>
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
        className="h-2 overflow-hidden rounded-full"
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
          className={`text-xs font-semibold ${over ? 'text-danger' : 'text-text'}`}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {f.money(Math.abs(budget.progress.remainingMinor))}
        </Text>
      </View>
    </View>
  );
}
