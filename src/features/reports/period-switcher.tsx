import { useTranslation } from 'react-i18next';

import { Segmented, type SegmentOption } from '@/components/ui/controls';

/** The period views the Reports tab can show. Custom range joins in 3.7. */
export type PeriodView = 'week' | 'month' | 'year';

interface PeriodSwitcherProps {
  value: PeriodView;
  onChange: (value: PeriodView) => void;
}

/**
 * Week/month/year switch for the Reports tab (phases 3.4 and 3.6). It is the
 * period-specific wrapper over the shared `Segmented` control, so the option
 * list and labels stay in one place when the custom range is added.
 */
export function PeriodSwitcher({ value, onChange }: PeriodSwitcherProps) {
  const { t } = useTranslation();
  const options: SegmentOption<PeriodView>[] = [
    { value: 'week', label: t('reports.periodWeek') },
    { value: 'month', label: t('reports.periodMonth') },
    { value: 'year', label: t('reports.periodYear') },
  ];

  return <Segmented options={options} value={value} onChange={onChange} />;
}
