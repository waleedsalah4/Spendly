import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/controls';
import { todayIso } from '@/domain/dates';
import { CategoryPicker } from '@/features/categories/components/category-picker';
import { useCategoryGroups } from '@/features/categories/hooks';
import { AmountInput } from '@/features/transactions/components/amount-input';
import {
  transactionInputSchema,
  transactionMessageKeyFor,
  useCreateTransaction,
  type TransactionInput,
} from '@/features/transactions/hooks';
import { useFormatters } from '@/hooks/use-formatters';
import { Spacing } from '@/lib/theme/tokens';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

type EntryFormValues = z.input<typeof transactionInputSchema>;

const FORM_FIELDS = ['kind', 'amountMinor', 'date', 'description', 'note', 'categoryId'] as const;

type EntryFormField = (typeof FORM_FIELDS)[number];

function isFormField(field: string): field is EntryFormField {
  return (FORM_FIELDS as readonly string[]).includes(field);
}

/**
 * Create-only entry form (plan §5.2 / phase 2.5). It validates with the same
 * `transactionInputSchema` the service uses, then sends the parsed values
 * through `useCreateTransaction`. Date is fixed to today in this phase; edit,
 * backfill, and "Add another" arrive in 2.6.
 */
export function EntryForm() {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();
  const create = useCreateTransaction();
  const [formError, setFormError] = useState<string | null>(null);

  const [today] = useState(() => todayIso());
  const {
    control,
    handleSubmit,
    setError,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<EntryFormValues, unknown, TransactionInput>({
    resolver: zodResolver(transactionInputSchema),
    defaultValues: {
      kind: 'expense',
      amountMinor: 0,
      date: today,
      description: '',
      note: null,
      categoryId: null,
    },
  });

  const kind = useWatch({ control, name: 'kind' }) ?? 'expense';
  const categoryGroups = useCategoryGroups(kind);

  const fieldError = (field: EntryFormField): string | undefined => {
    const error = errors[field];
    if (!error) return undefined;

    if (error.type === 'server' && typeof error.message === 'string') {
      return t(error.message);
    }
    return t(transactionMessageKeyFor(field, error.type ?? ''));
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      const result = await create.mutateAsync(values);

      if (result.ok) {
        if (router.canGoBack()) router.back();
        else router.replace('/');
        return;
      }

      for (const error of result.errors) {
        if (isFormField(error.field)) {
          setError(error.field, { type: 'server', message: error.messageKey });
        } else {
          setFormError(error.messageKey);
        }
      }
    } catch {
      setFormError('transactions.errors.unexpected');
    }
  });

  const amountError = fieldError('amountMinor');
  const descriptionError = fieldError('description');
  const categoryError = fieldError('categoryId');

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{
          padding: Spacing.four,
          paddingBottom: Spacing.six,
          gap: Spacing.four,
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View className="gap-1">
          <Text className="text-sm font-medium text-text-muted">{t('entry.kind')}</Text>
          <Controller
            control={control}
            name="kind"
            render={({ field }) => (
              <Segmented
                options={[
                  { value: 'expense', label: t('entry.kindExpense') },
                  { value: 'income', label: t('entry.kindIncome') },
                ]}
                value={field.value}
                onChange={(next) => {
                  field.onChange(next);
                  setValue('categoryId', null);
                  clearErrors('categoryId');
                }}
              />
            )}
          />
        </View>

        <Controller
          control={control}
          name="amountMinor"
          render={({ field }) => (
            <AmountInput
              value={field.value > 0 ? field.value : null}
              onChange={(value) => field.onChange(value ?? 0)}
              label={t('entry.amount')}
              error={amountError}
              autoFocus
            />
          )}
        />

        <View className="gap-1">
          <Text className="text-sm font-medium text-text-muted">{t('entry.description')}</Text>
          <Controller
            control={control}
            name="description"
            render={({ field }) => (
              <TextInput
                value={field.value ?? ''}
                onChangeText={field.onChange}
                placeholder={t('entry.descriptionPlaceholder')}
                placeholderTextColor={colors.textSubtle}
                returnKeyType="done"
                className="rounded-2xl border border-border bg-surface px-4 py-3 text-base text-text"
              />
            )}
          />
          {descriptionError ? (
            <Text className="text-xs text-danger">{descriptionError}</Text>
          ) : null}
        </View>

        <View className="gap-1">
          <Controller
            control={control}
            name="categoryId"
            render={({ field }) => (
              <CategoryPicker
                groups={categoryGroups.data ?? []}
                selectedId={field.value ?? null}
                onSelect={field.onChange}
                isPending={categoryGroups.isPending}
              />
            )}
          />
          {categoryError ? <Text className="text-xs text-danger">{categoryError}</Text> : null}
        </View>

        <View className="gap-1">
          <Text className="text-sm font-medium text-text-muted">{t('entry.date')}</Text>
          <View className="rounded-2xl border border-border bg-surface-raised px-4 py-3">
            <Text className="text-base text-text">{f.longDate(today)}</Text>
          </View>
        </View>

        {formError ? <Text className="text-center text-sm text-danger">{t(formError)}</Text> : null}

        <Button
          label={t('common.save')}
          icon="check"
          onPress={onSubmit}
          disabled={create.isPending}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
