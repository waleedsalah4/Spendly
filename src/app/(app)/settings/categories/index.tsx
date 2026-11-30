import { router, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Icon } from '@/components/ui/icon';
import type { CategoryGroup, CategoryNode } from '@/domain/categories';
import type { ArchivedCategory } from '@/features/categories/hooks';
import { useArchivedCategories, useCategoryGroups } from '@/features/categories/hooks';
import { SettingsPage } from '@/features/settings/settings-page';
import { useDirection } from '@/hooks/use-direction';
import { Spacing } from '@/lib/theme/tokens';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

function openCategory(id: number) {
  router.push({ pathname: '/settings/categories/[id]', params: { id: String(id) } });
}

function openArchivedCategory(id: number) {
  router.push({ pathname: '/settings/categories/archived/[id]', params: { id: String(id) } });
}

function openCreate() {
  router.push('/settings/categories/new');
}

/** Category management root: active rows plus the archived card. */
export default function CategoriesScreen() {
  const { t } = useTranslation();
  const expense = useCategoryGroups('expense');
  const income = useCategoryGroups('income');
  const archived = useArchivedCategories();

  const isPending = expense.isPending || income.isPending || archived.isPending;
  const isError = expense.isError || income.isError || archived.isError;
  const archivedCategories = archived.data ?? [];
  const hasActive = (expense.data?.length ?? 0) > 0 || (income.data?.length ?? 0) > 0;
  const isEmpty = !hasActive && archivedCategories.length === 0;

  const retry = () => {
    void expense.refetch();
    void income.refetch();
    void archived.refetch();
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: t('settings.categories'),
          headerRight: () => <AddCategoryButton />,
        }}
      />
      <SettingsPage>
        {isPending ? (
          <Text className="py-8 text-center text-sm text-text-muted">{t('common.loading')}</Text>
        ) : isError ? (
          <ErrorState onRetry={retry} />
        ) : isEmpty ? (
          <EmptyState
            icon="shape-outline"
            title={t('categories.emptyTitle')}
            body={t('categories.emptyBody')}
            action={<Button label={t('categories.add')} icon="plus" onPress={openCreate} />}
          />
        ) : (
          <>
            <CategorySection
              title={t('entry.kindExpense')}
              groups={expense.data ?? []}
              onSelect={openCategory}
            />
            <CategorySection
              title={t('entry.kindIncome')}
              groups={income.data ?? []}
              onSelect={openCategory}
            />
            {archivedCategories.length > 0 ? (
              <ArchivedSection categories={archivedCategories} onSelect={openArchivedCategory} />
            ) : null}
          </>
        )}
      </SettingsPage>
    </>
  );
}

function AddCategoryButton() {
  const { t } = useTranslation();
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('categories.add')}
      hitSlop={8}
      onPress={openCreate}
      className="h-10 w-10 items-center justify-center rounded-full"
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Icon name="plus" size={22} color={colors.primary} />
    </Pressable>
  );
}

function CategorySection({
  title,
  groups,
  onSelect,
}: {
  title: string;
  groups: CategoryGroup[];
  onSelect: (id: number) => void;
}) {
  if (groups.length === 0) return null;

  return (
    <View className="gap-2">
      <Text className="px-1 text-xs font-semibold text-text-muted">{title}</Text>
      <Card>
        {groups.map((group, groupIndex) => (
          <View key={group.parent.id}>
            <CategoryRow
              category={group.parent}
              divided={groupIndex > 0}
              onPress={() => onSelect(group.parent.id)}
            />
            {group.children.map((child, childIndex) => (
              <CategoryRow
                key={child.id}
                category={child}
                divided={groupIndex > 0 || childIndex > 0}
                indented
                onPress={() => onSelect(child.id)}
              />
            ))}
          </View>
        ))}
      </Card>
    </View>
  );
}

function CategoryRow({
  category,
  divided,
  indented = false,
  onPress,
}: {
  category: CategoryNode;
  divided: boolean;
  indented?: boolean;
  onPress: () => void;
}) {
  const colors = useThemeColors();
  const direction = useDirection();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={category.name}
      onPress={onPress}
      className={`flex-row items-center gap-3 py-3 ${divided ? 'border-t border-border' : ''}`}
      style={({ pressed }) => ({
        opacity: pressed ? 0.6 : 1,
        paddingStart: indented ? Spacing.five : undefined,
      })}
    >
      <View className="h-3 w-3 rounded-full" style={{ backgroundColor: category.color }} />
      <Text
        className={`flex-1 text-text ${indented ? 'text-sm' : 'text-base font-medium'}`}
        numberOfLines={1}
      >
        {category.name}
      </Text>
      <Icon
        name={direction === 'rtl' ? 'chevron-left' : 'chevron-right'}
        size={20}
        color={colors.textSubtle}
      />
    </Pressable>
  );
}

function ArchivedSection({
  categories,
  onSelect,
}: {
  categories: ArchivedCategory[];
  onSelect: (id: number) => void;
}) {
  const { t } = useTranslation();

  return (
    <View className="gap-2">
      <Text className="px-1 text-xs font-semibold text-text-muted">
        {t('categories.archivedTitle')}
      </Text>
      <Card>
        {categories.map((category, index) => (
          <ArchivedRow
            key={category.id}
            category={category}
            divided={index > 0}
            onPress={() => onSelect(category.id)}
          />
        ))}
      </Card>
    </View>
  );
}

function ArchivedRow({
  category,
  divided,
  onPress,
}: {
  category: ArchivedCategory;
  divided: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const direction = useDirection();
  const kind = category.kind === 'expense' ? t('entry.kindExpense') : t('entry.kindIncome');
  const parent = category.parentName
    ? `${t('categories.parentName', { parent: category.parentName })}`
    : '';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={category.name}
      onPress={onPress}
      className={`flex-row items-center gap-3 py-3 ${divided ? 'border-t border-border' : ''}`}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <View className="h-3 w-3 rounded-full" style={{ backgroundColor: category.color }} />
      <View className="flex-1 gap-0.5">
        <Text className="text-base font-medium text-text" numberOfLines={1}>
          {category.name}
        </Text>
        <View className="flex-1 gap-0.5 px-1">
          <Text className="text-xs text-text-muted" numberOfLines={1}>
            {kind}
            {/* {parent} */}
          </Text>
          <Text className="text-xs text-text-muted" numberOfLines={1}>
            {parent}
          </Text>
        </View>
      </View>
      <Icon
        name={direction === 'rtl' ? 'chevron-left' : 'chevron-right'}
        size={20}
        color={colors.textSubtle}
      />
    </Pressable>
  );
}
