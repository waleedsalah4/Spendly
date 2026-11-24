import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/controls';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { todayIso } from '@/domain/dates';
import { CategoryPicker } from '@/features/categories/components/category-picker';
import { useCategoryGroups } from '@/features/categories/hooks';
import { AmountInput } from '@/features/transactions/components/amount-input';
import { DateField } from '@/features/transactions/components/date-field';
import {
  transactionInputSchema,
  transactionMessageKeyFor,
  useCreateTransaction,
  useDeleteTransaction,
  useTransaction,
  useUpdateTransaction,
  type TransactionDetail,
  type TransactionInput,
  type TransactionValidationError,
} from '@/features/transactions/hooks';
import { Spacing } from '@/lib/theme/tokens';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

type EntryFormValues = z.input<typeof transactionInputSchema>;

const FORM_FIELDS = ['kind', 'amountMinor', 'date', 'description', 'note', 'categoryId'] as const;

type EntryFormField = (typeof FORM_FIELDS)[number];

function isFormField(field: string): field is EntryFormField {
  return (FORM_FIELDS as readonly string[]).includes(field);
}

function blankValues(date: string): EntryFormValues {
  return {
    kind: 'expense',
    amountMinor: 0,
    date,
    description: '',
    note: null,
    categoryId: null,
  };
}

function valuesFromDetail(detail: TransactionDetail): EntryFormValues {
  return {
    kind: detail.kind,
    amountMinor: detail.amountMinor,
    date: detail.date,
    description: detail.description,
    note: detail.note,
    categoryId: detail.categoryId,
  };
}

interface EntryFormProps {
  /** When set, the form edits this entry; otherwise it creates a new one. */
  entryId?: number;
  /** Pre-dated create, used by a day view or calendar (plan §5.2). */
  defaultDate?: string;
}

/**
 * Entry form (plan §5.2 / phase 2.7). Create mode saves and offers "Add
 * another"; edit mode prefills from `useTransaction`, saves in place, and
 * deletes after an `Alert` confirmation. The date is editable through the
 * native picker, and `defaultDate` lets a day view open the form on that day.
 */
export function EntryForm({ entryId, defaultDate }: EntryFormProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();

  const isEditing = entryId !== undefined;
  const detail = useTransaction(entryId ?? null);
  const create = useCreateTransaction();
  const update = useUpdateTransaction();
  const remove = useDeleteTransaction();

  const [initialDate] = useState(() => defaultDate ?? todayIso());
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const prefilledId = useRef<number | null>(null);

  const {
    control,
    getValues,
    handleSubmit,
    reset,
    setError,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<EntryFormValues, unknown, TransactionInput>({
    resolver: zodResolver(transactionInputSchema),
    defaultValues: blankValues(initialDate),
  });

  // Prefill once per entry id: a background refetch must not overwrite edits.
  useEffect(() => {
    if (!detail.data || prefilledId.current === detail.data.id) return;

    prefilledId.current = detail.data.id;
    reset(valuesFromDetail(detail.data));
  }, [detail.data, reset]);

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

  const applyErrors = (resultErrors: TransactionValidationError[]) => {
    for (const error of resultErrors) {
      if (isFormField(error.field)) {
        setError(error.field, { type: 'server', message: error.messageKey });
      } else {
        setFormError(error.messageKey);
      }
    }
  };

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      const result =
        entryId === undefined
          ? await create.mutateAsync(values)
          : await update.mutateAsync({ id: entryId, input: values });

      if (!result.ok) {
        applyErrors(result.errors);
        return;
      }

      if (entryId !== undefined) {
        close();
        return;
      }

      setSaved(true);
    } catch {
      setFormError('transactions.errors.unexpected');
    }
  });

  const handleDelete = async (id: number) => {
    setFormError(null);

    try {
      const result = await remove.mutateAsync(id);
      if (result.ok) {
        close();
        return;
      }
      applyErrors(result.errors);
    } catch {
      setFormError('transactions.errors.unexpected');
    }
  };

  const confirmDelete = () => {
    if (entryId === undefined) return;

    Alert.alert(t('entry.deleteTitle'), t('entry.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('entry.delete'),
        style: 'destructive',
        onPress: () => {
          void handleDelete(entryId);
        },
      },
    ]);
  };

  // Rapid entry: keep kind, date, and category, clear only the per-entry text.
  const handleAddAnother = () => {
    const current = getValues();
    reset({
      kind: current.kind ?? 'expense',
      amountMinor: 0,
      date: current.date ?? initialDate,
      description: '',
      note: null,
      categoryId: current.categoryId ?? null,
    });
    setSaved(false);
    setFormError(null);
  };

  const isBusy = create.isPending || update.isPending || remove.isPending;

  if (isEditing && detail.isPending) {
    return (
      <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-sm text-text-muted">{t('common.loading')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (isEditing && detail.isError) {
    return (
      <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
        <View className="flex-1 justify-center px-6">
          <ErrorState onRetry={() => void detail.refetch()} />
        </View>
      </SafeAreaView>
    );
  }

  if (isEditing && detail.data === null) {
    return (
      <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
        <View className="flex-1 justify-center px-6">
          <EmptyState
            icon="alert-circle-outline"
            title={t('transactions.errors.notFound')}
            body={t('entry.notFoundBody')}
            action={<Button label={t('common.close')} variant="secondary" onPress={close} />}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (saved) {
    return (
      <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
        <View className="flex-1 justify-center px-6">
          <EmptyState
            icon="check-circle-outline"
            title={t('entry.saved')}
            body={t('entry.savedBody')}
            action={
              <View className="w-full gap-3">
                <Button label={t('entry.addAnother')} icon="plus" onPress={handleAddAnother} />
                <Button label={t('common.close')} variant="secondary" onPress={close} />
              </View>
            }
          />
        </View>
      </SafeAreaView>
    );
  }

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
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        automaticallyAdjustKeyboardInsets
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
              autoFocus={!isEditing}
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
                accessibilityLabel={t('entry.description')}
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
                kind={kind}
                allowCreate
                isPending={categoryGroups.isPending}
                isError={categoryGroups.isError}
                onRetry={() => void categoryGroups.refetch()}
              />
            )}
          />
          {categoryError ? <Text className="text-xs text-danger">{categoryError}</Text> : null}
        </View>

        <Controller
          control={control}
          name="date"
          render={({ field }) => (
            <DateField
              value={field.value}
              onChange={field.onChange}
              label={t('entry.date')}
              error={fieldError('date')}
            />
          )}
        />

        {formError ? <Text className="text-center text-sm text-danger">{t(formError)}</Text> : null}

        <Button label={t('common.save')} icon="check" onPress={onSubmit} disabled={isBusy} />

        {isEditing ? (
          <Button
            label={t('entry.delete')}
            variant="danger"
            icon="trash-can-outline"
            onPress={confirmDelete}
            disabled={isBusy}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
