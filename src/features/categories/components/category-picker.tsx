import { useColorScheme } from 'nativewind';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';

import { ErrorState } from '@/components/ui/error-state';
import { Icon } from '@/components/ui/icon';
import { filterCategoryGroups, type CategoryGroup, type CategoryKind } from '@/domain/categories';
import { Spacing } from '@/lib/theme/tokens';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

import { CategoryForm } from './category-form';

interface CategoryPickerProps {
  /** Groups built by `useCategoryGroups` or `buildCategoryGroups`. */
  groups: CategoryGroup[];
  /** `null` selects Uncategorized. */
  selectedId: number | null;
  onSelect: (categoryId: number | null) => void;
  /** Kind of the categories in `groups`; a new category inherits it. */
  kind: CategoryKind;
  /** Show the inline create action. Defaults to false (read-only picker). */
  allowCreate?: boolean;
  /**
   * Show the "Uncategorized" (`null`) option. Defaults to true. Required-category
   * callers such as the budget form pass false.
   */
  allowNull?: boolean;
  /** Label of the null option; filters pass "All categories". */
  nullLabel?: string;
  /** True while the category query is still loading. */
  isPending?: boolean;
  /** True when the category read failed; shows a retry block instead of an empty list. */
  isError?: boolean;
  onRetry?: () => void;
  /** Field label; defaults to the picker title. */
  title?: string;
  className?: string;
}

/**
 * Category picker (plan §5.2): grouped parent → children with an Arabic-aware
 * search and an Uncategorized option. It owns the search text and, when
 * `allowCreate` is set, an inline create form that selects the new category.
 */
export function CategoryPicker({
  groups,
  selectedId,
  onSelect,
  kind,
  allowCreate = false,
  allowNull = true,
  nullLabel,
  isPending = false,
  isError = false,
  onRetry,
  title,
  className = '',
}: CategoryPickerProps) {
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();
  const colors = useThemeColors();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);

  const visible = filterCategoryGroups(groups, query);
  const hasQuery = query.trim().length > 0;
  const heading = title ?? t('categories.pickerTitle');

  return (
    <View className={`gap-2 ${className}`}>
      {heading ? <Text className="text-sm font-medium text-text-muted">{heading}</Text> : null}

      {creating ? (
        <CategoryForm
          key={kind}
          mode="create"
          kind={kind}
          parents={groups.map((group) => group.parent)}
          onSaved={(id) => {
            setCreating(false);
            setQuery('');
            onSelect(id);
          }}
          onCancel={() => setCreating(false)}
        />
      ) : isError ? (
        <View className="rounded-2xl border border-border bg-surface px-4">
          <ErrorState onRetry={onRetry} />
        </View>
      ) : (
        <>
          <View className="flex-row items-center gap-2 rounded-2xl border border-border bg-surface px-3">
            <Icon name="magnify" size={18} color={colors.textSubtle} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('categories.searchPlaceholder')}
              placeholderTextColor={colors.textSubtle}
              keyboardAppearance={colorScheme === 'dark' ? 'dark' : 'light'}
              selectionColor={colors.primary}
              cursorColor={colors.primary}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              accessibilityLabel={t('categories.searchPlaceholder')}
              className="flex-1 py-3 text-base text-text"
            />
            {hasQuery ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('categories.clearSearch')}
                hitSlop={8}
                onPress={() => setQuery('')}
              >
                <Icon name="close-circle" size={18} color={colors.textSubtle} />
              </Pressable>
            ) : null}
          </View>

          {isPending ? (
            <View className="rounded-2xl border border-border bg-surface px-4 py-6">
              <Text className="text-center text-sm text-text-muted">{t('common.loading')}</Text>
            </View>
          ) : (
            <View className="overflow-hidden rounded-2xl border border-border bg-surface">
              {allowCreate ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('categories.add')}
                  onPress={() => setCreating(true)}
                  className="flex-row items-center gap-3 border-b border-border px-4 py-3"
                  style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                >
                  <Icon name="plus-circle-outline" size={18} color={colors.primary} />
                  <Text className="flex-1 text-base font-medium text-primary">
                    {t('categories.add')}
                  </Text>
                </Pressable>
              ) : null}

              {allowNull ? (
                <CategoryOption
                  label={nullLabel ?? t('common.uncategorized')}
                  color={colors.textSubtle}
                  selected={selectedId === null}
                  onPress={() => onSelect(null)}
                  first
                />
              ) : null}

              {visible.map((group, groupIndex) => (
                <View key={group.parent.id}>
                  <CategoryOption
                    label={group.parent.name}
                    color={group.parent.color}
                    selected={selectedId === group.parent.id}
                    onPress={() => onSelect(group.parent.id)}
                    first={groupIndex === 0 && !allowNull}
                  />
                  {group.children.map((child) => (
                    <CategoryOption
                      key={child.id}
                      label={child.name}
                      color={child.color}
                      selected={selectedId === child.id}
                      onPress={() => onSelect(child.id)}
                      indent
                    />
                  ))}
                </View>
              ))}

              {visible.length === 0 ? (
                <View className={`px-4 py-6 ${allowNull ? 'border-t border-border' : ''}`}>
                  <Text className="text-center text-sm font-medium text-text">
                    {hasQuery ? t('categories.noResults') : t('categories.emptyTitle')}
                  </Text>
                  <Text className="mt-1 text-center text-xs text-text-muted">
                    {hasQuery ? t('categories.noResultsBody') : t('categories.emptyBody')}
                  </Text>
                </View>
              ) : null}
            </View>
          )}
        </>
      )}
    </View>
  );
}

interface CategoryOptionProps {
  label: string;
  color: string;
  selected: boolean;
  onPress: () => void;
  indent?: boolean;
  first?: boolean;
}

function CategoryOption({
  label,
  color,
  selected,
  onPress,
  indent = false,
  first = false,
}: CategoryOptionProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`flex-row items-center gap-3 py-3 ${
        first ? '' : 'border-t border-border'
      } ${selected ? 'bg-primary-light' : 'bg-transparent'}`}
      style={{
        paddingStart: indent ? Spacing.five : Spacing.three,
        paddingEnd: Spacing.three,
      }}
    >
      <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
      <Text
        numberOfLines={1}
        className={`flex-1 text-base ${selected ? 'font-semibold text-primary' : 'text-text'}`}
      >
        {label}
      </Text>
      {selected ? <Icon name="check" size={18} color={colors.primary} /> : null}
    </Pressable>
  );
}
