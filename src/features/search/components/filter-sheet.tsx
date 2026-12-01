import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/controls';
import { Icon } from '@/components/ui/icon';
import type { CategoryGroup } from '@/domain/categories';
import type { DatePeriod } from '@/domain/periods';
import type { SearchEntryKind, SearchFilters } from '@/domain/search';
import { CategoryPicker } from '@/features/categories/components/category-picker';
import { TagPicker } from '@/features/tags/components/tag-picker';
import type { Tag } from '@/features/tags/hooks';
import { Spacing } from '@/lib/theme/tokens';

import {
  categoryKindMap,
  draftFromFilters,
  filtersFromDraft,
  groupsForKind,
  withKind,
} from '../filter-draft';
import { FilterAmountSection, FilterDateSection } from './filter-fields';

interface FilterSheetProps {
  /** Applied filters; the sheet edits a draft copied from them. */
  filters: SearchFilters;
  /** Seed for the date range, so enabling it starts on a familiar month. */
  defaultPeriod: DatePeriod;
  expenseGroups: CategoryGroup[];
  incomeGroups: CategoryGroup[];
  categoriesPending: boolean;
  categoriesError: boolean;
  onRetryCategories: () => void;
  tags: Tag[];
  tagsPending: boolean;
  tagsError: boolean;
  onRetryTags: () => void;
  onApply: (filters: SearchFilters) => void;
  onClose: () => void;
}

/**
 * Filter sheet (plan §5.10 / phase 6.3). A bottom sheet over the search screen
 * with a local draft: closing or cancelling changes nothing, and Apply replaces
 * the applied filters. Kind and category stay consistent — choosing a kind drops
 * a category of the other kind. Tags arrive with 6.5.
 */
export function FilterSheet({
  filters,
  defaultPeriod,
  expenseGroups,
  incomeGroups,
  categoriesPending,
  categoriesError,
  onRetryCategories,
  tags,
  tagsPending,
  tagsError,
  onRetryTags,
  onApply,
  onClose,
}: FilterSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(() => draftFromFilters(filters, defaultPeriod));

  const categoryKindById = categoryKindMap(expenseGroups, incomeGroups);
  const groups = groupsForKind(draft.kind, expenseGroups, incomeGroups);

  const changeKind = (value: 'any' | SearchEntryKind) => {
    setDraft((current) => withKind(current, value === 'any' ? undefined : value, categoryKindById));
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end" style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          onPress={onClose}
        />

        <View
          className="rounded-t-3xl bg-surface"
          style={{ maxHeight: '90%', paddingBottom: Math.max(insets.bottom, Spacing.four) }}
        >
          <View className="flex-row items-center justify-between border-b border-border px-4 pb-3 pt-4">
            <Text className="text-lg font-semibold text-text">{t('search.filters.title')}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            >
              <Icon name="close" size={22} />
            </Pressable>
          </View>

          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{
              gap: Spacing.four,
              paddingHorizontal: Spacing.four,
              paddingVertical: Spacing.four,
            }}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
          >
            <View className="gap-2">
              <Text className="text-sm font-medium text-text-muted">
                {t('search.filters.kind')}
              </Text>
              <Segmented
                options={[
                  { value: 'any', label: t('search.filters.any') },
                  { value: 'expense', label: t('entry.kindExpense') },
                  { value: 'income', label: t('entry.kindIncome') },
                ]}
                value={draft.kind ?? 'any'}
                onChange={changeKind}
              />
            </View>

            <CategoryPicker
              groups={groups}
              selectedId={draft.categoryId ?? null}
              onSelect={(categoryId) =>
                setDraft((current) => ({ ...current, categoryId: categoryId ?? undefined }))
              }
              kind={draft.kind === 'income' ? 'income' : 'expense'}
              title={t('search.filters.category')}
              nullLabel={t('search.filters.allCategories')}
              isPending={categoriesPending}
              isError={categoriesError}
              onRetry={onRetryCategories}
            />

            <TagPicker
              tags={tags}
              selectedIds={draft.tagIds}
              onToggle={(id) =>
                setDraft((current) => ({
                  ...current,
                  tagIds: current.tagIds.includes(id)
                    ? current.tagIds.filter((value) => value !== id)
                    : [...current.tagIds, id],
                }))
              }
              isPending={tagsPending}
              isError={tagsError}
              onRetry={onRetryTags}
            />

            <FilterDateSection
              enabled={draft.dateEnabled}
              period={draft.period}
              onToggle={(enabled) => setDraft((current) => ({ ...current, dateEnabled: enabled }))}
              onChange={(period) => setDraft((current) => ({ ...current, period }))}
            />

            <FilterAmountSection
              enabled={draft.amountEnabled}
              range={draft.range}
              onToggle={(enabled) =>
                setDraft((current) => ({
                  ...current,
                  amountEnabled: enabled,
                  range: enabled ? current.range : {},
                }))
              }
              onChange={(range) => setDraft((current) => ({ ...current, range }))}
            />
          </ScrollView>

          <View className="flex-row gap-3 border-t border-border px-4 pt-3">
            <Button
              label={t('search.filters.reset')}
              variant="secondary"
              className="flex-1"
              onPress={() => setDraft(draftFromFilters({}, defaultPeriod))}
            />
            <Button
              label={t('search.filters.apply')}
              className="flex-1"
              onPress={() => onApply(filtersFromDraft(draft))}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0, 0, 0, 0.4)' },
});
