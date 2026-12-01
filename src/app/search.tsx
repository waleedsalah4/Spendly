import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Pressable, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { getMonthPeriod } from '@/domain/periods';
import {
  clearSearchFilter,
  hasActiveCriteria,
  type SearchCriteria,
  type SearchFilterKey,
  type SearchFilters,
} from '@/domain/search';
import { useCategoryGroups } from '@/features/categories/hooks';
import { ActiveFilters } from '@/features/search/components/active-filters';
import { FilterSheet } from '@/features/search/components/filter-sheet';
import { SearchField } from '@/features/search/components/search-field';
import { SearchSummaryCard } from '@/features/search/components/search-summary-card';
import { useSearchTransactions } from '@/features/search/hooks';
import { parseInitialFilters } from '@/features/search/initial-filters';
import { useTags } from '@/features/tags/hooks';
import { EntriesCard } from '@/features/today/entries-card';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useThemeColors } from '@/lib/theme/use-theme-colors';
import { useSettingsStore } from '@/stores/settings-store';

/** Decision 25: debounce the value that reaches SQLite, not the input. */
const SEARCH_DEBOUNCE_MS = 250;

/**
 * Search screen (plan §5.10 / phases 6.2–6.4): a query field, a filter sheet,
 * removable active-filter chips, the total over the matches, and the matching
 * entries. Text or any filter is enough to run a query; an empty criteria is
 * never sent, so opening the screen cannot scan all history (decision 58). The
 * route accepts `start`, `end`, and `categoryId` so the Reports month and
 * category views can open it pre-filtered.
 */
export default function SearchScreen() {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const monthStartDay = useSettingsStore((state) => state.monthStartDay);
  const params = useLocalSearchParams<{
    start?: string;
    end?: string;
    categoryId?: string;
  }>();

  const [text, setText] = useState('');
  const [filters, setFilters] = useState<SearchFilters>(() => parseInitialFilters(params));
  // A "filter from here" link lands on results, so it must not raise the keyboard.
  const [focusField] = useState(() => !hasActiveCriteria(filters));
  const [filtersOpen, setFiltersOpen] = useState(false);

  const expenseGroups = useCategoryGroups('expense');
  const incomeGroups = useCategoryGroups('income');
  const tags = useTags();

  const query = text.trim();
  const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
  const criteria: SearchCriteria = { ...filters, text: debouncedQuery || undefined };
  const results = useSearchTransactions(criteria, hasActiveCriteria(criteria));

  const hasFilters = hasActiveCriteria(filters);
  const showResults = hasActiveCriteria({ ...filters, text: query });

  const items = results.data?.items ?? [];
  const totals = results.data?.totals ?? { expenseMinor: 0, incomeMinor: 0, count: 0 };
  const allGroups = [...(expenseGroups.data ?? []), ...(incomeGroups.data ?? [])];

  const removeFilter = (key: SearchFilterKey) =>
    setFilters((current) => clearSearchFilter(current, key));

  const removeTag = (tagId: number) =>
    setFilters((current) => {
      const tagIds = (current.tagIds ?? []).filter((id) => id !== tagId);
      return { ...current, tagIds: tagIds.length > 0 ? tagIds : undefined };
    });

  return (
    <>
      <Stack.Screen options={{ title: t('search.title') }} />
      <Screen title={t('search.heading')}>
        <View className="flex-row items-center gap-2">
          <View className="flex-1">
            <SearchField
              value={text}
              onChangeText={setText}
              label={t('search.fieldLabel')}
              placeholder={t('search.placeholder')}
              clearLabel={t('search.clear')}
              autoFocus={focusField}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('search.filters.open')}
            accessibilityState={{ selected: hasFilters }}
            onPress={() => {
              Keyboard.dismiss();
              setFiltersOpen(true);
            }}
            className={`h-12 w-12 items-center justify-center rounded-2xl ${
              hasFilters ? 'bg-primary' : 'bg-surface-raised'
            }`}
            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
          >
            <Icon
              name="tune-variant"
              size={20}
              color={hasFilters ? colors.primaryForeground : colors.text}
            />
          </Pressable>
        </View>

        {hasFilters ? (
          <ActiveFilters
            filters={filters}
            groups={allGroups}
            tags={tags.data ?? []}
            onRemove={removeFilter}
            onRemoveTag={removeTag}
            onClearAll={() => setFilters({})}
          />
        ) : null}

        {!showResults ? (
          <EmptyState icon="magnify" title={t('search.idleTitle')} body={t('search.idleBody')} />
        ) : results.isError ? (
          <ErrorState onRetry={() => void results.refetch()} />
        ) : (
          <>
            <SearchSummaryCard
              expenseMinor={totals.expenseMinor}
              incomeMinor={totals.incomeMinor}
              count={totals.count}
              isPending={results.isPending}
              isFetching={results.isFetching}
            />

            <EntriesCard
              entries={items}
              isPending={results.isPending}
              onSelectEntry={(id) =>
                router.push({ pathname: '/entry', params: { id: String(id) } })
              }
              title={t('search.results')}
              emptyTitle={t('search.emptyTitle')}
              emptyBody={t('search.emptyBody')}
              showDate
            />
          </>
        )}
      </Screen>

      {filtersOpen ? (
        <FilterSheet
          filters={filters}
          defaultPeriod={getMonthPeriod(new Date(), monthStartDay)}
          expenseGroups={expenseGroups.data ?? []}
          incomeGroups={incomeGroups.data ?? []}
          categoriesPending={expenseGroups.isPending || incomeGroups.isPending}
          categoriesError={expenseGroups.isError || incomeGroups.isError}
          onRetryCategories={() => {
            void expenseGroups.refetch();
            void incomeGroups.refetch();
          }}
          tags={tags.data ?? []}
          tagsPending={tags.isPending}
          tagsError={tags.isError}
          onRetryTags={() => void tags.refetch()}
          onApply={(next) => {
            setFilters(next);
            setFiltersOpen(false);
          }}
          onClose={() => setFiltersOpen(false)}
        />
      ) : null}
    </>
  );
}
