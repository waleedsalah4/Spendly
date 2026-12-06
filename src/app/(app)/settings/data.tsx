import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { BackupSection } from '@/features/backup/backup-section';
import { ExportSection } from '@/features/backup/export-section';
import { DataSection } from '@/features/settings/data-section';
import { PerformanceSection } from '@/features/settings/performance-section';
import { SettingsPage } from '@/features/settings/settings-page';

export default function DataSettingsScreen() {
  const { t } = useTranslation();

  return (
    <>
      <Stack.Screen options={{ title: t('settings.data') }} />
      <SettingsPage>
        <DataSection />
        <BackupSection />
        <ExportSection />
        {__DEV__ ? <PerformanceSection /> : null}
      </SettingsPage>
    </>
  );
}
