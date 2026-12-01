import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Text } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { SettingsPage } from '@/features/settings/settings-page';
import { TagForm } from '@/features/tags/components/tag-form';
import { TAG_ERROR_KEYS, useDeleteTag, useTag } from '@/features/tags/hooks';

function parseTagId(value: string | string[] | undefined): number | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !/^\d+$/.test(raw)) return null;

  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Edit, view usage, and delete one tag. */
export default function EditTagScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = parseTagId(params.id);
  const tag = useTag(id);
  const remove = useDeleteTag();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const data = tag.data;

  const runDelete = async () => {
    if (!data) return;
    setDeleteError(null);

    const result = await remove.mutateAsync(data.id);
    if (!result.ok) {
      setDeleteError(result.errors[0]?.messageKey ?? TAG_ERROR_KEYS.unexpected);
      return;
    }

    router.back();
  };

  const confirmDelete = () => {
    Alert.alert(t('tags.deleteTitle'), t('tags.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('tags.delete'),
        style: 'destructive',
        onPress: () => {
          void runDelete();
        },
      },
    ]);
  };

  return (
    <>
      <Stack.Screen options={{ title: t('tags.editTitle') }} />
      <SettingsPage>
        {id === null ? (
          <EmptyState
            icon="tag-outline"
            title={t('tags.notFoundTitle')}
            body={t('tags.notFoundBody')}
          />
        ) : tag.isPending ? (
          <Text className="py-8 text-center text-sm text-text-muted">{t('common.loading')}</Text>
        ) : tag.isError ? (
          <ErrorState onRetry={() => void tag.refetch()} />
        ) : !data ? (
          <EmptyState
            icon="tag-outline"
            title={t('tags.notFoundTitle')}
            body={t('tags.notFoundBody')}
          />
        ) : (
          <>
            <Text className="text-sm text-text-muted">
              {t('tags.usage', { count: data.entryCount })}
            </Text>
            <TagForm
              mode="edit"
              initial={data}
              onSaved={() => router.back()}
              onCancel={() => router.back()}
            />
            <Button
              label={t('tags.delete')}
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
