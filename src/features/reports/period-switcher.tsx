import { useTranslation } from 'react-i18next';

import { Segmented, type SegmentOption } from '@/components/ui/controls';

/** The period views the Reports tab can show. */
export type PeriodView = 'week' | 'month' | 'year' | 'range';

interface PeriodSwitcherProps {
  value: PeriodView;
  onChange: (value: PeriodView) => void;
}

/**
 * Week/month/year/range switch for the Reports tab (phases 3.4, 3.6, 3.7). It is
 * the period-specific wrapper over the shared `Segmented` control, so the option
 * list and labels stay in one place.
 */
export function PeriodSwitcher({ value, onChange }: PeriodSwitcherProps) {
  const { t } = useTranslation();
  const options: SegmentOption<PeriodView>[] = [
    { value: 'week', label: t('reports.periodWeek') },
    { value: 'month', label: t('reports.periodMonth') },
    { value: 'year', label: t('reports.periodYear') },
    { value: 'range', label: t('reports.periodRange') },
  ];

  return <Segmented options={options} value={value} onChange={onChange} />;
}
