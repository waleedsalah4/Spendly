import { zodResolver } from '@hookform/resolvers/zod';
import { useColorScheme } from 'nativewind';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Switch, Text, TextInput, View } from 'react-native';
import type { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Chip, Segmented, Stepper } from '@/components/ui/controls';
import { DateField } from '@/components/ui/date-field';
import { todayIso } from '@/domain/dates';
import type { RecurrenceFrequency } from '@/domain/recurrence';
import { CategoryPicker } from '@/features/categories/components/category-picker';
import { useCategoryGroups } from '@/features/categories/hooks';
import { AmountInput } from '@/features/transactions/components/amount-input';
import { useFormatters } from '@/hooks/use-formatters';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

import {
  RECURRING_ERROR_KEYS,
  recurringMessageKeyFor,
  recurringRuleInputSchema,
  useCreateRecurringRule,
  useUpdateRecurringRule,
  type RecurringRule,
  type RecurringRuleInput,
  type RecurringValidationError,
} from '../hooks';

type RecurringFormValues = z.input<typeof recurringRuleInputSchema>;

const FREQUENCIES: RecurrenceFrequency[] = ['daily', 'weekly', 'monthly', 'yearly'];

const FORM_FIELDS = [
  'kind',
  'amountMinor',
  'description',
  'categoryId',
  'frequency',
  'interval',
  'startDate',
  'endDate',
  'active',
] as const;

type RecurringFormField = (typeof FORM_FIELDS)[number];

function isFormField(field: string): field is RecurringFormField {
  return (FORM_FIELDS as readonly string[]).includes(field);
}

function valuesFromRule(rule: RecurringRule): RecurringFormValues {
  return {
    kind: rule.kind,
    amountMinor: rule.amountMinor,
    description: rule.description,
    categoryId: rule.categoryId,
    frequency: rule.frequency,
    interval: rule.interval,
    startDate: rule.startDate,
    endDate: rule.endDate,
    active: rule.active,
  };
}

function blankValues(): RecurringFormValues {
  return {
    kind: 'expense',
    amountMinor: 0,
    description: '',
    categoryId: null,
    frequency: 'monthly',
    interval: 1,
    startDate: todayIso(),
    endDate: null,
    active: true,
  };
}

interface RecurringFormProps {
  mode: 'create' | 'edit';
  /** Existing rule when editing. */
  initial?: RecurringRule;
  onSaved: (id: number) => void;
  onCancel: () => void;
}

/**
 * Create/edit form for a recurring rule (plan §5.12 / phase 7.4). It reuses the
 * service schema, so the form and the service validate identically. The active
 * switch is the only disable control; re-enabling advances the cursor through
 * the service so the paused period is not replayed (decision 68).
 */
export function RecurringForm({ mode, initial, onSaved, onCancel }: RecurringFormProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const { colorScheme } = useColorScheme();
  const colors = useThemeColors();
  const create = useCreateRecurringRule();
  const update = useUpdateRecurringRule();
  const [formError, setFormError] = useState<string | null>(null);
  const editing = mode === 'edit' && initial !== undefined;

  const {
    control,
    getValues,
    handleSubmit,
    setError,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<RecurringFormValues, unknown, RecurringRuleInput>({
    resolver: zodResolver(recurringRuleInputSchema),
    defaultValues: editing && initial ? valuesFromRule(initial) : blankValues(),
  });

  const kind = useWatch({ control, name: 'kind' }) ?? 'expense';
  const startDate = useWatch({ control, name: 'startDate' }) ?? todayIso();
  const endDate = useWatch({ control, name: 'endDate' });
  const endEnabled = typeof endDate === 'string';
  const categoryGroups = useCategoryGroups(kind);
  const isPending = create.isPending || update.isPending;

  const fieldError = (field: RecurringFormField): string | undefined => {
    const error = errors[field];
    if (!error) return undefined;

    if (error.type === 'server' && typeof error.message === 'string') {
      return t(error.message);
    }
    return t(recurringMessageKeyFor(field, error.type ?? ''));
  };

  const applyErrors = (resultErrors: RecurringValidationError[]) => {
    for (const error of resultErrors) {
      if (isFormField(error.field)) {
        setError(error.field, { type: 'server', message: error.messageKey });
      } else {
        setFormError(error.messageKey);
      }
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      const result =
        editing && initial
          ? await update.mutateAsync({ id: initial.id, input: values })
          : await create.mutateAsync(values);
      if (!result.ok) {
        applyErrors(result.errors);
        return;
      }
      onSaved(result.data.id);
    } catch {
      setFormError(RECURRING_ERROR_KEYS.unexpected);
    }
  });

  const amountError = fieldError('amountMinor');
  const categoryError = fieldError('categoryId');
  const frequencyError = fieldError('frequency');
  const startError = fieldError('startDate');
  const endError = fieldError('endDate');

  return (
    <View className="gap-4 rounded-2xl border border-border bg-surface p-4">
      <View className="gap-1">
        <Text className="text-sm font-medium text-text-muted">{t('recurring.kind')}</Text>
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
            label={t('recurring.amount')}
            error={amountError}
            autoFocus={!editing}
          />
        )}
      />

      <View className="gap-1">
        <Text className="text-sm font-medium text-text-muted">{t('recurring.description')}</Text>
        <Controller
          control={control}
          name="description"
          render={({ field }) => (
            <TextInput
              value={field.value ?? ''}
              onChangeText={field.onChange}
              placeholder={t('recurring.descriptionPlaceholder')}
              placeholderTextColor={colors.textSubtle}
              keyboardAppearance={colorScheme === 'dark' ? 'dark' : 'light'}
              selectionColor={colors.primary}
              cursorColor={colors.primary}
              accessibilityLabel={t('recurring.description')}
              returnKeyType="done"
              className="rounded-2xl border border-border bg-surface px-4 py-3 text-base text-text"
            />
          )}
        />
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
              title={t('recurring.category')}
            />
          )}
        />
        {categoryError ? <Text className="text-xs text-danger">{categoryError}</Text> : null}
      </View>

      <View className="gap-2">
        <Text className="text-sm font-medium text-text-muted">{t('recurring.frequency')}</Text>
        <Controller
          control={control}
          name="frequency"
          render={({ field }) => (
            <View className="flex-row flex-wrap gap-2">
              {FREQUENCIES.map((value) => (
                <Chip
                  key={value}
                  label={t(`recurring.${value}`)}
                  selected={field.value === value}
                  onPress={() => field.onChange(value)}
                />
              ))}
            </View>
          )}
        />
        {frequencyError ? <Text className="text-xs text-danger">{frequencyError}</Text> : null}
      </View>

      <Controller
        control={control}
        name="interval"
        render={({ field }) => (
          <Stepper
            label={t('recurring.interval')}
            hint={t('recurring.intervalHint')}
            value={field.value ?? 1}
            displayValue={f.integer(field.value ?? 1)}
            min={1}
            max={365}
            onChange={field.onChange}
          />
        )}
      />

      <Controller
        control={control}
        name="startDate"
        render={({ field }) => (
          <DateField
            value={field.value}
            onChange={(next) => {
              field.onChange(next);
              const end = getValues('endDate');
              if (end && end < next) setValue('endDate', next, { shouldDirty: true });
            }}
            label={t('recurring.startDate')}
            error={startError}
          />
        )}
      />

      <View className="gap-2">
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1 gap-1">
            <Text className="text-base font-medium text-text">{t('recurring.endDateToggle')}</Text>
            <Text className="text-xs text-text-muted">{t('recurring.endDateHint')}</Text>
          </View>
          <Switch
            accessibilityLabel={t('recurring.endDateToggle')}
            value={endEnabled}
            onValueChange={(enabled) => {
              setValue('endDate', enabled ? startDate : null, { shouldDirty: true });
              clearErrors('endDate');
            }}
            trackColor={{ false: colors.borderStrong, true: colors.primary }}
            thumbColor={colors.surface}
            ios_backgroundColor={colors.borderStrong}
          />
        </View>
        {endEnabled ? (
          <Controller
            control={control}
            name="endDate"
            render={({ field }) => (
              <DateField
                value={field.value ?? startDate}
                onChange={field.onChange}
                label={t('recurring.endDate')}
                error={endError}
              />
            )}
          />
        ) : null}
      </View>

      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text className="text-base font-medium text-text">{t('recurring.activeLabel')}</Text>
          <Text className="text-xs text-text-muted">{t('recurring.activeHint')}</Text>
        </View>
        <Controller
          control={control}
          name="active"
          render={({ field }) => (
            <Switch
              accessibilityLabel={t('recurring.activeLabel')}
              value={field.value ?? true}
              onValueChange={field.onChange}
              trackColor={{ false: colors.borderStrong, true: colors.primary }}
              thumbColor={colors.surface}
              ios_backgroundColor={colors.borderStrong}
            />
          )}
        />
      </View>

      {formError ? <Text className="text-center text-sm text-danger">{t(formError)}</Text> : null}

      <View className="flex-row gap-2">
        <Button
          label={editing ? t('recurring.save') : t('recurring.create')}
          icon="check"
          onPress={onSubmit}
          disabled={isPending}
          className="flex-1"
        />
        <Button
          label={t('common.cancel')}
          variant="secondary"
          onPress={onCancel}
          className="flex-1"
        />
      </View>
    </View>
  );
}
