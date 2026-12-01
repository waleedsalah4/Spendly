import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { toIsoDate } from '@/domain/dates';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';
import { useSettingsStore } from '@/stores/settings-store';

import {
  useCreateAndShareBackup,
  usePickBackupFile,
  useRestoreBackup,
  type RestoreMode,
} from './hooks';

/** A backup older than this gets the gentle "it has been a while" line. */
const STALE_BACKUP_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Backup and restore actions on Settings → Data (plan §5.13 / phases 8.3–8.5).
 * Merge and replace are separate buttons with separate confirmations so the
 * destructive path is never the default. All copy comes from the resources.
 */
export function BackupSection() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const f = useFormatters();
  const lastBackupAt = useSettingsStore((state) => state.lastBackupAt);
  const create = useCreateAndShareBackup();
  const pick = usePickBackupFile();
  const restore = useRestoreBackup();
  const busy = create.isPending || pick.isPending || restore.isPending;

  const lastBackupTime = lastBackupAt ? new Date(lastBackupAt).getTime() : Number.NaN;
  const lastBackupDate = Number.isFinite(lastBackupTime)
    ? f.shortDateWithYear(toIsoDate(new Date(lastBackupTime)))
    : null;
  // Capture the session clock once; the 30-day warning does not need live
  // updates while this short settings screen stays mounted.
  const [sessionNow] = useState(() => Date.now());

  const lastBackupIsOld =
    Number.isFinite(lastBackupTime) && sessionNow - lastBackupTime > STALE_BACKUP_AGE_MS;

  const handleCreate = async () => {
    const result = await create.mutateAsync(t('backup.shareDialogTitle'));
    if (!result.ok) {
      Alert.alert(t('common.error'), t(result.messageKey));
      return;
    }

    Alert.alert(t('backup.createdTitle'), t('backup.createdBody'));
  };

  const runRestore = async (text: string, mode: RestoreMode) => {
    try {
      const result = await restore.mutateAsync({ text, mode });
      if (!result.ok) {
        Alert.alert(
          t('backup.failedTitle'),
          t(result.errors[0]?.messageKey ?? 'backup.errors.unexpected'),
        );
        return;
      }

      Alert.alert(
        t(mode === 'merge' ? 'backup.mergeSuccessTitle' : 'backup.replaceSuccessTitle'),
        t(mode === 'merge' ? 'backup.mergeSuccessBody' : 'backup.replaceSuccessBody'),
      );
    } catch {
      Alert.alert(t('backup.failedTitle'), t('backup.errors.unexpected'));
    }
  };

  const chooseAndRestore = async (mode: RestoreMode) => {
    const picked = await pick.mutateAsync();
    if (picked.status === 'canceled') return;
    if (picked.status === 'error') {
      Alert.alert(t('backup.failedTitle'), t(picked.messageKey));
      return;
    }

    const merge = mode === 'merge';
    Alert.alert(
      t(merge ? 'backup.mergeConfirmTitle' : 'backup.replaceConfirmTitle'),
      t(merge ? 'backup.mergeConfirmBody' : 'backup.replaceConfirmBody', {
        file: picked.name,
      }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t(merge ? 'backup.mergeConfirmAction' : 'backup.replaceConfirmAction'),
          style: merge ? 'default' : 'destructive',
          onPress: () => {
            void runRestore(picked.text, mode);
          },
        },
      ],
    );
  };

  return (
    <>
      <Card>
        <View className="gap-3">
          <Text className="text-lg font-semibold text-text">{t('backup.title')}</Text>
          <Text className="text-sm text-text-muted">{t('backup.body')}</Text>
          <Button
            label={create.isPending ? t('backup.creating') : t('backup.create')}
            icon="content-save-outline"
            disabled={busy}
            onPress={() => {
              void handleCreate();
            }}
          />
          <Text className="text-xs text-text-muted">{t('backup.createHint')}</Text>
          <Text className="text-xs text-text-muted">
            {lastBackupDate
              ? t('backup.lastBackup', { date: lastBackupDate })
              : t('backup.noBackup')}
          </Text>
          {lastBackupIsOld ? (
            <Text className="text-xs font-medium text-warning">{t('backup.oldBackup')}</Text>
          ) : null}
        </View>
      </Card>

      <Card>
        <View className="gap-3">
          <Text className="text-lg font-semibold text-text">{t('backup.restoreTitle')}</Text>
          <Text className="text-sm text-text-muted">{t('backup.restoreBody')}</Text>

          <Button
            label={t('backup.merge')}
            icon="source-merge"
            variant="secondary"
            disabled={busy}
            onPress={() => {
              void chooseAndRestore('merge');
            }}
          />
          <Text className="text-xs text-text-muted">{t('backup.mergeHint')}</Text>

          <Button
            label={t('backup.replace')}
            icon="delete-outline"
            variant="danger"
            disabled={busy}
            onPress={() => {
              void chooseAndRestore('replace');
            }}
          />
          <Text className="text-xs text-text-muted">{t('backup.replaceHint')}</Text>
          <Text className="text-xs font-medium text-danger">{t('backup.restoreWarning')}</Text>
          {restore.isPending ? (
            <View className="flex-row items-center gap-2">
              <ActivityIndicator size="small" color={colors.primary} />
              <Text className="text-sm text-text-muted">{t('backup.restoring')}</Text>
            </View>
          ) : null}
        </View>
      </Card>
    </>
  );
}
