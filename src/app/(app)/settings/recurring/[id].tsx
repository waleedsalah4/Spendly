import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Text } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { RecurringForm } from '@/features/recurring/components/recurring-form';
import {
  RECURRING_ERROR_KEYS,
  useDeleteRecurringRule,
  useRecurringRule,
} from '@/features/recurring/hooks';
import { SettingsPage } from '@/features/settings/settings-page';
import { useFormatters } from '@/hooks/use-formatters';

function parseRuleId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return null;

  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Edit one recurring rule, see its last generated date, and delete it. */
export default function EditRecurringScreen() {
  const { t } = useTranslation();
  const f = useFormatters();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = parseRuleId(params.id);
  const rule = useRecurringRule(id);
  const remove = useDeleteRecurringRule();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const data = rule.data;

  const runDelete = async () => {
    if (!data) return;
    setDeleteError(null);

    const result = await remove.mutateAsync(data.id);
    if (!result.ok) {
      setDeleteError(result.errors[0]?.messageKey ?? RECURRING_ERROR_KEYS.unexpected);
      return;
    }

    router.back();
  };

  const confirmDelete = () => {
    Alert.alert(t('recurring.deleteTitle'), t('recurring.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('recurring.delete'),
        style: 'destructive',
        onPress: () => {
          void runDelete();
        },
      },
    ]);
  };

  return (
    <>
      <Stack.Screen options={{ title: t('recurring.editTitle') }} />
      <SettingsPage>
        {id === null ? (
          <EmptyState
            icon="repeat"
            title={t('recurring.notFoundTitle')}
            body={t('recurring.notFoundBody')}
          />
        ) : rule.isPending ? (
          <Text className="py-8 text-center text-sm text-text-muted">{t('common.loading')}</Text>
        ) : rule.isError ? (
          <ErrorState onRetry={() => void rule.refetch()} />
        ) : !data ? (
          <EmptyState
            icon="repeat"
            title={t('recurring.notFoundTitle')}
            body={t('recurring.notFoundBody')}
          />
        ) : (
          <>
            <Text className="text-sm text-text-muted">
              {data.lastGenerated
                ? t('recurring.lastGenerated', {
                    date: f.shortDateWithYear(data.lastGenerated),
                  })
                : t('recurring.neverGenerated')}
            </Text>
            <RecurringForm
              mode="edit"
              initial={data}
              onSaved={() => router.back()}
              onCancel={() => router.back()}
            />
            <Button
              label={t('recurring.delete')}
              icon="trash-can-outline"
              variant="danger"
              disabled={remove.isPending}
              onPress={confirmDelete}
            />
            {deleteError ? (
              <Text className="text-center text-sm text-danger">{t(deleteError)}</Text>
            ) : null}
          </>
        )}
      </SettingsPage>
    </>
  );
}
