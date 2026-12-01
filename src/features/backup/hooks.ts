import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useSQLiteContext } from 'expo-sqlite';

import {
  createBackup,
  restoreBackup,
  type BackupRestoreResult,
  type RestoreMode,
} from '@/services/backup';
import { useSettingsStore } from '@/stores/settings-store';

/**
 * Backup/restore actions (plan §5.13 / phase 8.3). File IO and the share sheet
 * stay in this feature hook so the Settings section stays presentational and
 * the services remain framework-free. Restore refreshes every cached read and
 * re-reads the SQLite settings after the transaction commits.
 */

export type { BackupRestoreResult, RestoreMode };

export type BackupActionResult = { ok: true } | { ok: false; messageKey: string };

export type PickedBackup =
  | { status: 'canceled' }
  | { status: 'ready'; name: string; text: string }
  | { status: 'error'; messageKey: string };

export interface RestoreBackupVariables {
  text: string;
  mode: RestoreMode;
}

/** A timestamped, ASCII filename that is safe in Android and iOS share sheets. */
function backupFileName(exportedAt: string): string {
  return `spendly-backup-${exportedAt.replace(/[:.]/g, '-')}.json`;
}

/**
 * Best-effort cleanup of previously created cache files. Canceled shares leave
 * a timestamped file behind; keeping only the newest one prevents slow cache
 * growth. The cache directory is OS-managed, so cleanup never blocks a backup.
 */
function removeOldBackupFiles(): void {
  try {
    const cache = new Directory(Paths.cache);
    for (const entry of cache.list()) {
      if (
        entry instanceof File &&
        entry.name.startsWith('spendly-backup-') &&
        entry.name.endsWith('.json')
      ) {
        entry.delete();
      }
    }
  } catch {
    // Best effort only.
  }
}

export function useCreateAndShareBackup() {
  const db = useSQLiteContext();

  return useMutation({
    mutationFn: async (dialogTitle: string): Promise<BackupActionResult> => {
      try {
        const { document, json } = await createBackup(db);
        removeOldBackupFiles();
        const file = new File(Paths.cache, backupFileName(document.exportedAt));
        if (file.exists) file.delete();
        file.create();
        await file.write(json);

        if (!(await Sharing.isAvailableAsync())) {
          return { ok: false, messageKey: 'backup.errors.shareUnavailable' };
        }

        await Sharing.shareAsync(file.uri, {
          mimeType: 'application/json',
          dialogTitle,
          UTI: 'public.json',
        });
        return { ok: true };
      } catch {
        return { ok: false, messageKey: 'backup.errors.createFailed' };
      }
    },
  });
}

/**
 * Pick and read a backup. `copyToCacheDirectory` is required so
 * `expo-file-system` can read the picked URI immediately (Expo SDK 58 docs).
 */
export function usePickBackupFile() {
  return useMutation({
    mutationFn: async (): Promise<PickedBackup> => {
      try {
        const result = await DocumentPicker.getDocumentAsync({
          type: '*/*',
          copyToCacheDirectory: true,
          multiple: false,
        });
        if (result.canceled) return { status: 'canceled' };

        const asset = result.assets[0];
        if (!asset) return { status: 'error', messageKey: 'backup.errors.readFailed' };

        const text = await new File(asset.uri).text();
        return { status: 'ready', name: asset.name, text };
      } catch {
        return { status: 'error', messageKey: 'backup.errors.readFailed' };
      }
    },
  });
}

export function useRestoreBackup() {
  const db = useSQLiteContext();
  const queryClient = useQueryClient();
  const refreshSettings = useSettingsStore((state) => state.refresh);

  return useMutation({
    mutationFn: ({ text, mode }: RestoreBackupVariables): Promise<BackupRestoreResult> =>
      restoreBackup(db, text, mode),
    onSuccess: async (result) => {
      if (!result.ok) return;

      try {
        await queryClient.invalidateQueries();
      } catch {
        // A cache refresh failure must not turn a committed restore into an
        // error; the next screen mount will read the restored data anyway.
      }

      try {
        await refreshSettings(db);
      } catch {
        // The data is already restored; a stale in-memory setting is corrected
        // on the next launch. Do not report the restore itself as failed.
      }
    },
  });
}
