import { useColorScheme } from 'nativewind';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';

import { ErrorState } from '@/components/ui/error-state';
import { Icon } from '@/components/ui/icon';
import { matchesSearch, normalizeForSearch } from '@/domain/text';
import type { Tag } from '@/features/tags/hooks';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface TagPickerProps {
  /** Every tag, normally from `useTags`. */
  tags: Tag[];
  selectedIds: number[];
  onToggle: (id: number) => void;
  /** Create a tag by name; resolves true when the tag is ready to select. */
  onCreate?: (name: string) => Promise<boolean>;
  isCreating?: boolean;
  isPending?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  allowCreate?: boolean;
  /** Focus/blur callbacks so the form can keep the field above the keyboard. */
  onFocus?: () => void;
  onBlur?: () => void;
  /** Called when the search text changes, so a stale create error can clear. */
  onQueryChange?: () => void;
  /** Already-translated error from the create call or the field contract. */
  error?: string;
}

/**
 * Multi-select tag picker for the entry form (plan §5.2 / phase 6.5a). Selected
 * tags render as removable chips; the searchable list toggles them, and a
 * normalized no-match offers an inline create. Matching is Arabic-aware, so a
 * variant spelling finds the existing tag instead of offering a duplicate.
 */
export function TagPicker({
  tags,
  selectedIds,
  onToggle,
  onCreate,
  isCreating = false,
  isPending = false,
  isError = false,
  onRetry,
  allowCreate = false,
  onFocus,
  onBlur,
  onQueryChange,
  error,
}: TagPickerProps) {
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();
  const colors = useThemeColors();
  const [query, setQuery] = useState('');

  const trimmed = query.trim();
  const selected = tags.filter((tag) => selectedIds.includes(tag.id));
  const visible = tags.filter((tag) => matchesSearch(tag.name, trimmed));
  const matchesExisting =
    trimmed.length > 0 &&
    tags.some((tag) => normalizeForSearch(tag.name) === normalizeForSearch(trimmed));
  const canCreate = allowCreate && onCreate !== undefined && trimmed.length > 0 && !matchesExisting;

  const handleQueryChange = (value: string) => {
    setQuery(value);
    onQueryChange?.();
  };

  // Keep the typed name when creation fails, so the error can be corrected in
  // place; only a successful create clears the field.
  const handleCreate = async () => {
    if (!onCreate || isCreating) return;
    if (await onCreate(trimmed)) setQuery('');
  };

  return (
    <View className="gap-2">
      <Text className="text-sm font-medium text-text-muted">{t('tags.title')}</Text>

      {selected.length > 0 ? (
        <View className="flex-row flex-wrap gap-2">
          {selected.map((tag) => (
            <Pressable
              key={tag.id}
              accessibilityRole="button"
              accessibilityLabel={t('tags.remove', { name: tag.name })}
              onPress={() => onToggle(tag.id)}
              className="flex-row items-center gap-1 rounded-full bg-primary-light px-3 py-2"
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            >
              <Text className="text-xs font-medium text-primary" numberOfLines={1}>
                {tag.name}
              </Text>
              <Icon name="close" size={14} color={colors.primary} />
            </Pressable>
          ))}
        </View>
      ) : null}

      {isError ? (
        <View className="rounded-2xl border border-border bg-surface px-4">
          <ErrorState onRetry={onRetry} />
        </View>
      ) : (
        <>
          <View className="flex-row items-center gap-2 rounded-2xl border border-border bg-surface px-3">
            <Icon name="magnify" size={18} color={colors.textSubtle} />
            <TextInput
              value={query}
              onChangeText={handleQueryChange}
              onFocus={onFocus}
              onBlur={onBlur}
              placeholder={t('tags.searchPlaceholder')}
              placeholderTextColor={colors.textSubtle}
              keyboardAppearance={colorScheme === 'dark' ? 'dark' : 'light'}
              selectionColor={colors.primary}
              cursorColor={colors.primary}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              accessibilityLabel={t('tags.searchPlaceholder')}
              className="flex-1 py-3 text-base text-text"
            />
            {query.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('tags.clearSearch')}
                hitSlop={8}
                onPress={() => {
                  setQuery('');
                  onQueryChange?.();
                }}
              >
                <Icon name="close-circle" size={18} color={colors.textSubtle} />
              </Pressable>
            ) : null}
          </View>

          {error ? <Text className="text-xs text-danger">{error}</Text> : null}

          {isPending ? (
            <View className="rounded-2xl border border-border bg-surface px-4 py-6">
              <Text className="text-center text-sm text-text-muted">{t('common.loading')}</Text>
            </View>
          ) : (
            <View className="overflow-hidden rounded-2xl border border-border bg-surface">
              {canCreate ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isCreating }}
                  disabled={isCreating}
                  onPress={() => {
                    void handleCreate();
                  }}
                  className="flex-row items-center gap-3 border-b border-border px-4 py-3"
                  style={({ pressed }) => ({ opacity: isCreating ? 0.5 : pressed ? 0.6 : 1 })}
                >
                  <Icon name="plus-circle-outline" size={18} color={colors.primary} />
                  <Text className="flex-1 text-base font-medium text-primary" numberOfLines={1}>
                    {t('tags.create', { name: trimmed })}
                  </Text>
                </Pressable>
              ) : null}

              {visible.map((tag, index) => {
                const isSelected = selectedIds.includes(tag.id);
                const divider = index > 0 && !canCreate;

                return (
                  <Pressable
                    key={tag.id}
                    accessibilityRole="button"
                    accessibilityLabel={tag.name}
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => onToggle(tag.id)}
                    className={`flex-row items-center gap-3 px-4 py-3 ${
                      divider ? 'border-t border-border' : ''
                    } ${isSelected ? 'bg-primary-light' : 'bg-transparent'}`}
                    style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                  >
                    <Icon
                      name="tag-outline"
                      size={16}
                      color={isSelected ? colors.primary : colors.textSubtle}
                    />
                    <Text
                      className={`flex-1 text-base ${
                        isSelected ? 'font-semibold text-primary' : 'text-text'
                      }`}
                      numberOfLines={1}
                    >
                      {tag.name}
                    </Text>
                    {isSelected ? <Icon name="check" size={18} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}

              {visible.length === 0 && !canCreate ? (
                <View className="px-4 py-6">
                  <Text className="text-center text-sm font-medium text-text">
                    {tags.length === 0 ? t('tags.emptyTitle') : t('tags.noResults')}
                  </Text>
                  <Text className="mt-1 text-center text-xs text-text-muted">
                    {tags.length === 0 ? t('tags.emptyBody') : t('tags.noResultsBody')}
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
