import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { ErrorState } from '@/components/ui/error-state';
import { HeroCard, HeroStat } from '@/components/ui/hero-card';
import { useFormatters } from '@/hooks/use-formatters';

interface MonthSummaryCardProps {
  /** First day of the custom month, `YYYY-MM-DD`. */
  monthStart: string;
  expenseMinor: number;
  incomeMinor: number;
  isPending: boolean;
  isError?: boolean;
  onRetry?: () => void;
}

/**
 * Month headline on Today: spent amount as the hero figure, with income and net
 * beneath. Values arrive as integer piastres; formatting stays at the UI edge.
 * A failed read shows a retry line instead of a misleading zero.
 */
export function MonthSummaryCard({
  monthStart,
  expenseMinor,
  incomeMinor,
  isPending,
  isError = false,
  onRetry,
}: MonthSummaryCardProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const netMinor = incomeMinor - expenseMinor;

  return (
    <HeroCard className="gap-4">
      <Text
        className={`text-xs font-semibold ${
          f.language === 'en' ? 'uppercase tracking-widest' : 'tracking-normal'
        } text-hero-muted`}
      >
        {t('home.monthSpend')} · {f.monthYear(monthStart)}
      </Text>

      {isError ? (
        <ErrorState compact tone="onHero" onRetry={onRetry} />
      ) : (
        <>
          <Text
            className="text-4xl font-bold text-hero-text"
            style={{ fontVariant: ['tabular-nums'] }}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {isPending ? t('common.loading') : f.money(expenseMinor)}
          </Text>

          <View className="flex-row gap-3">
            <HeroStat
              label={t('home.monthIncome')}
              value={isPending ? '-' : f.money(incomeMinor)}
              tone="positive"
            />
            <HeroStat
              label={t('home.net')}
              value={isPending ? '-' : f.signedMoney(netMinor)}
              tone={netMinor >= 0 ? 'positive' : 'negative'}
            />
          </View>
        </>
      )}
    </HeroCard>
  );
}
