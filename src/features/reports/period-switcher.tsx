import { useTranslation } from 'react-i18next';

import { Segmented, type SegmentOption } from '@/components/ui/controls';

/** The period views the Reports tab can show. Year and range join in later phases. */
export type PeriodView = 'week' | 'month';

interface PeriodSwitcherProps {
  value: PeriodView;
  onChange: (value: PeriodView) => void;
}

/**
 * Week/month switch for the Reports tab (phase 3.4). It is the period-specific
 * wrapper over the shared `Segmented` control, so the option list and labels
 * stay in one place when year and custom range are added.
 */
export function PeriodSwitcher({ value, onChange }: PeriodSwitcherProps) {
  const { t } = useTranslation();
  const options: SegmentOption<PeriodView>[] = [
    { value: 'week', label: t('reports.periodWeek') },
    { value: 'month', label: t('reports.periodMonth') },
  ];

  return <Segmented options={options} value={value} onChange={onChange} />;
}
