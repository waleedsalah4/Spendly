import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import type { CategoryGroup } from '@/domain/categories';
import type { SearchFilterKey, SearchFilters } from '@/domain/search';
import type { Tag } from '@/features/tags/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface ActiveFiltersProps {
  filters: SearchFilters;
  /** Active categories, used to name the category chip. */
  groups: CategoryGroup[];
  /** Every tag, used to name the tag chips. */
  tags: Tag[];
  onRemove: (key: SearchFilterKey) => void;
  /** Remove one tag from the tag filter, keeping the others. */
  onRemoveTag: (id: number) => void;
  onClearAll: () => void;
}

interface ActiveFilterChip {
  key: SearchFilterKey;
  /** Unique React key; tag chips share the `tags` dimension. */
  chipKey: string;
  label: string;
  tagId?: number;
}

/**
 * Active-filter chips under the search field (plan §5.10 / phase 6.3). One chip
 * per dimension; tapping a chip removes that dimension and leaves the query
 * text and the other filters alone. The text query stays in the field, not as a
 * chip.
 */
export function ActiveFilters({
  filters,
  groups,
  tags,
  onRemove,
  onRemoveTag,
  onClearAll,
}: ActiveFiltersProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();

  const chips: ActiveFilterChip[] = [];

  if (filters.kind !== undefined) {
    chips.push({
      key: 'kind',
      chipKey: 'kind',
      label: t(filters.kind === 'expense' ? 'entry.kindExpense' : 'entry.kindIncome'),
    });
  }

  if (filters.categoryId !== undefined) {
    chips.push({
      key: 'category',
      chipKey: 'category',
      label: findCategoryName(groups, filters.categoryId) ?? t('search.filters.category'),
    });
  }

  for (const tagId of filters.tagIds ?? []) {
    chips.push({
      key: 'tags',
      chipKey: `tag-${tagId}`,
      label: tags.find((tag) => tag.id === tagId)?.name ?? t('tags.title'),
      tagId,
    });
  }

  if (filters.period !== undefined) {
    chips.push({
      key: 'period',
      chipKey: 'period',
      label: t('search.filters.dateBetween', {
        from: f.shortDateWithYear(filters.period.start),
        to: f.shortDateWithYear(filters.period.end),
      }),
    });
  }

  const { minAmountMinor, maxAmountMinor } = filters;
  if (minAmountMinor !== undefined && maxAmountMinor !== undefined) {
    chips.push({
      key: 'amount',
      chipKey: 'amount',
      label: t('search.filters.amountBetween', {
        min: f.money(minAmountMinor),
        max: f.money(maxAmountMinor),
      }),
    });
  } else if (minAmountMinor !== undefined) {
    chips.push({
      key: 'amount',
      chipKey: 'amount',
      label: t('search.filters.amountFrom', { min: f.money(minAmountMinor) }),
    });
  } else if (maxAmountMinor !== undefined) {
    chips.push({
      key: 'amount',
      chipKey: 'amount',
      label: t('search.filters.amountUpTo', { max: f.money(maxAmountMinor) }),
    });
  }

  if (chips.length === 0) return null;

  return (
    <View className="flex-row flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <Pressable
          key={chip.chipKey}
          accessibilityRole="button"
          accessibilityLabel={t('search.filters.remove', { filter: chip.label })}
          onPress={() => (chip.tagId !== undefined ? onRemoveTag(chip.tagId) : onRemove(chip.key))}
          className="flex-row items-center gap-1 rounded-full bg-primary-light px-3 py-2"
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Text className="text-xs font-medium text-primary" numberOfLines={1}>
            {chip.label}
          </Text>
          <Icon name="close" size={14} color={colors.primary} />
        </Pressable>
      ))}

      {chips.length > 1 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('search.filters.clearAll')}
          hitSlop={8}
          onPress={onClearAll}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
        >
          <Text className="text-xs font-medium text-text-muted">
            {t('search.filters.clearAll')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** The selected category's name; it is always active when chosen from the sheet. */
function findCategoryName(groups: CategoryGroup[], categoryId: number): string | null {
  for (const group of groups) {
    if (group.parent.id === categoryId) return group.parent.name;
    for (const child of group.children) {
      if (child.id === categoryId) return child.name;
    }
  }

  // Archived since the filter was applied: the caller falls back to a generic
  // label, and the chip stays removable.
  return null;
}
