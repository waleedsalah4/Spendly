import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';

export default function NotFoundScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('notFound.title')} subtitle={t('notFound.body')}>
      <Button
        label={t('notFound.goHome')}
        icon="home-variant"
        onPress={() => router.replace('/')}
      />
    </Screen>
  );
}
