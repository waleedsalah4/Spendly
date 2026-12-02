import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Card } from '@/components/ui/card';
import type { IconName } from '@/components/ui/icon';
import { SettingsRow } from '@/components/ui/settings-row';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';
import { usePreferencesStore } from '@/stores/preferences-store';
import { useSettingsStore } from '@/stores/settings-store';

import { useSettingsCounts } from './hooks';

type SettingsRoute =
  | '/settings/appearance'
  | '/settings/language'
  | '/settings/regional'
  | '/settings/budgets'
  | '/settings/reminders'
  | '/settings/categories'
  | '/settings/recurring'
  | '/settings/tags'
  | '/settings/data'
  | '/settings/about';

interface MenuItem {
  key: string;
  route: SettingsRoute;
  icon: IconName;
  iconColor: string;
  label: string;
  value?: string;
}

interface MenuGroup {
  title: string;
  items: MenuItem[];
}

/**
 * Settings root: rows grouped in cards. Each row shows the value currently in
 * use and opens its own page. Values come from the same stores and hooks the
 * section pages use, so the root never drifts from the detail pages.
 */
export function SettingsMenu() {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();
  const theme = usePreferencesStore((state) => state.theme);
  const locale = usePreferencesStore((state) => state.locale);
  const weekStartDay = useSettingsStore((state) => state.weekStartDay);
  const budgetNearLimitPercent = useSettingsStore((state) => state.budgetNearLimitPercent);
  const counts = useSettingsCounts();

  const themeLabel =
    theme === 'light'
      ? t('settings.themeLight')
      : theme === 'dark'
        ? t('settings.themeDark')
        : t('settings.themeSystem');
  const languageLabel =
    locale === 'en' ? 'English' : locale === 'ar' ? 'العربية' : t('settings.languageSystem');

  const groups: MenuGroup[] = [
    {
      title: t('settings.preferences'),
      items: [
        {
          key: 'appearance',
          route: '/settings/appearance',
          icon: 'palette-outline',
          iconColor: colors.primary,
          label: t('settings.appearance'),
          value: themeLabel,
        },
        {
          key: 'language',
          route: '/settings/language',
          icon: 'translate',
          iconColor: colors.info,
          label: t('settings.language'),
          value: languageLabel,
        },
        {
          key: 'regional',
          route: '/settings/regional',
          icon: 'calendar-week',
          iconColor: colors.warning,
          label: t('settings.regional'),
          value: f.weekdayLabels[weekStartDay],
        },
        {
          key: 'budgets',
          route: '/settings/budgets',
          icon: 'wallet-outline',
          iconColor: colors.success,
          label: t('settings.budgets'),
          value: t('settings.budgetNearLimitValue', {
            percent: f.integer(budgetNearLimitPercent),
          }),
        },
        {
          key: 'reminders',
          route: '/settings/reminders',
          icon: 'bell-outline',
          iconColor: colors.warning,
          label: t('settings.reminders'),
        },
      ],
    },
    {
      title: t('settings.yourData'),
      items: [
        {
          key: 'recurring',
          route: '/settings/recurring',
          icon: 'repeat',
          iconColor: colors.primary,
          label: t('settings.recurring'),
        },
        {
          key: 'categories',
          route: '/settings/categories',
          icon: 'shape-outline',
          iconColor: colors.info,
          label: t('settings.categories'),
          value: counts.isPending
            ? undefined
            : t('common.categories', { count: counts.data?.categories ?? 0 }),
        },
        {
          key: 'tags',
          route: '/settings/tags',
          icon: 'tag-outline',
          iconColor: colors.primary,
          label: t('settings.tags'),
          value: counts.isPending ? undefined : t('common.tags', { count: counts.data?.tags ?? 0 }),
        },
        {
          key: 'data',
          route: '/settings/data',
          icon: 'database-outline',
          iconColor: colors.success,
          label: t('settings.data'),
          value: counts.isPending
            ? undefined
            : t('common.entries', { count: counts.data?.entries ?? 0 }),
        },
      ],
    },
    {
      title: t('settings.app'),
      items: [
        {
          key: 'about',
          route: '/settings/about',
          icon: 'information-outline',
          iconColor: colors.textMuted,
          label: t('settings.about'),
          value: Constants.expoConfig?.version,
        },
      ],
    },
  ];

  return (
    <View className="gap-6">
      {groups.map((group) => (
        <View key={group.title} className="gap-2">
          <Text
            className={`px-1 text-xs font-semibold ${
              f.language === 'en' ? 'uppercase tracking-widest' : 'tracking-normal'
            } text-text-muted`}
          >
            {group.title}
          </Text>
          <Card>
            {group.items.map((item, index) => (
              <View key={item.key}>
                {index > 0 ? <View className="h-px bg-border" /> : null}
                <SettingsRow
                  icon={item.icon}
                  iconColor={item.iconColor}
                  label={item.label}
                  value={item.value}
                  onPress={() => router.push(item.route)}
                />
              </View>
            ))}
          </Card>
        </View>
      ))}
    </View>
  );
}
