import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Icon } from '@/components/ui/icon';
import { SettingsPage } from '@/features/settings/settings-page';
import { useTagsWithUsage, type TagUsage } from '@/features/tags/hooks';
import { useDirection } from '@/hooks/use-direction';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

function openCreate() {
  router.push('/settings/tags/new');
}

function openTag(id: number) {
  router.push({ pathname: '/settings/tags/[id]', params: { id: String(id) } });
}

/** Tag management root: every tag with its usage count, plus a create action. */
export default function TagsScreen() {
  const { t } = useTranslation();
  const tags = useTagsWithUsage();
  const rows = tags.data ?? [];

  return (
    <>
      <Stack.Screen
        options={{
          title: t('tags.title'),
          headerRight: () => <AddTagButton />,
        }}
      />
      <SettingsPage>
        {tags.isPending ? (
          <Text className="py-8 text-center text-sm text-text-muted">{t('common.loading')}</Text>
        ) : tags.isError ? (
          <ErrorState onRetry={() => void tags.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="tag-outline"
            title={t('tags.emptyTitle')}
            body={t('tags.emptyBody')}
            action={<Button label={t('tags.add')} icon="plus" onPress={openCreate} />}
          />
        ) : (
          <Card>
            {rows.map((tag, index) => (
              <TagRow key={tag.id} tag={tag} divided={index > 0} onPress={() => openTag(tag.id)} />
            ))}
          </Card>
        )}
      </SettingsPage>
    </>
  );
}

function AddTagButton() {
  const { t } = useTranslation();
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('tags.add')}
      hitSlop={8}
      onPress={openCreate}
      className="h-10 w-10 items-center justify-center rounded-full"
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Icon name="plus" size={22} color={colors.primary} />
    </Pressable>
  );
}

function TagRow({
  tag,
  divided,
  onPress,
}: {
  tag: TagUsage;
  divided: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const direction = useDirection();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tag.name}
      onPress={onPress}
      className={`flex-row items-center gap-3 py-3 ${divided ? 'border-t border-border' : ''}`}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Icon name="tag-outline" size={18} color={colors.textMuted} />
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-medium text-text" numberOfLines={1}>
          {tag.name}
        </Text>
        <Text className="text-xs text-text-muted">
          {t('tags.usage', { count: tag.entryCount })}
        </Text>
      </View>
      <Icon
        name={direction === 'rtl' ? 'chevron-left' : 'chevron-right'}
        size={20}
        color={colors.textSubtle}
      />
    </Pressable>
  );
}
