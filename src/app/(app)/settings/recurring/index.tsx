import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, Text } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Icon } from '@/components/ui/icon';
import { RecurringRow } from '@/features/recurring/components/recurring-row';
import { useRecurringRules } from '@/features/recurring/hooks';
import { SettingsPage } from '@/features/settings/settings-page';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

function openCreate() {
  router.push('/settings/recurring/new');
}

function openRule(id: number) {
  router.push({ pathname: '/settings/recurring/[id]', params: { id: String(id) } });
}

/** Recurring rule management: every rule plus a create action. */
export default function RecurringScreen() {
  const { t } = useTranslation();
  const rules = useRecurringRules();
  const rows = rules.data ?? [];

  return (
    <>
      <Stack.Screen
        options={{
          title: t('recurring.title'),
          headerRight: () => <AddRuleButton />,
        }}
      />
      <SettingsPage>
        {rules.isPending ? (
          <Text className="py-8 text-center text-sm text-text-muted">{t('common.loading')}</Text>
        ) : rules.isError ? (
          <ErrorState onRetry={() => void rules.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="repeat"
            title={t('recurring.emptyTitle')}
            body={t('recurring.emptyBody')}
            action={<Button label={t('recurring.add')} icon="plus" onPress={openCreate} />}
          />
        ) : (
          <Card>
            {rows.map((rule, index) => (
              <RecurringRow
                key={rule.id}
                rule={rule}
                divided={index > 0}
                onPress={() => openRule(rule.id)}
              />
            ))}
          </Card>
        )}
      </SettingsPage>
    </>
  );
}

function AddRuleButton() {
  const { t } = useTranslation();
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('recurring.add')}
      hitSlop={8}
      onPress={openCreate}
      className="h-10 w-10 items-center justify-center rounded-full"
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Icon name="plus" size={22} color={colors.primary} />
    </Pressable>
  );
}
