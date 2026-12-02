import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/controls';
import { DateField } from '@/components/ui/date-field';
import { canUpdateBudgetInPlace } from '@/domain/budgets';
import { todayIso } from '@/domain/dates';
import { CategoryPicker } from '@/features/categories/components/category-picker';
import { useCategoryGroups } from '@/features/categories/hooks';
import { AmountInput } from '@/features/transactions/components/amount-input';
import { useFormatters } from '@/hooks/use-formatters';
import { Spacing } from '@/lib/theme/tokens';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

import {
  BUDGET_ERROR_KEYS,
  budgetInputSchema,
  budgetMessageKeyFor,
  useCreateBudget,
  useUpdateBudget,
  type BudgetInput,
  type BudgetRow,
  type BudgetValidationError,
} from '../hooks';

type BudgetFormValues = z.input<typeof budgetInputSchema>;

const FORM_FIELDS = ['scope', 'categoryId', 'period', 'amountMinor', 'effectiveFrom'] as const;

type BudgetFormField = (typeof FORM_FIELDS)[number];

function isFormField(field: string): field is BudgetFormField {
  return (FORM_FIELDS as readonly string[]).includes(field);
}

function blankValues(): BudgetFormValues {
  return {
    scope: 'overall',
    categoryId: null,
    period: 'monthly',
    amountMinor: 0,
    effectiveFrom: todayIso(),
  };
}

/**
 * Prefill an existing budget. A historical snapshot starts its new snapshot
 * today so saving cannot rewrite an already-applied period; a row effective
 * today or later keeps its date and can be corrected in place.
 */
function valuesFromBudget(budget: BudgetRow): BudgetFormValues {
  const today = todayIso();
  return {
    scope: budget.scope,
    categoryId: budget.categoryId,
    period: budget.period,
    amountMinor: budget.amountMinor,
    effectiveFrom: budget.effectiveFrom >= today ? budget.effectiveFrom : today,
  };
}

interface BudgetFormProps {
  mode: 'create' | 'edit';
  /** Existing budget when editing; the scope is fixed to its value. */
  initial?: BudgetRow;
  onSaved: () => void;
  onCancel: () => void;
}

/**
 * Create/edit form for a budget (plan §5.11 / phases 5.3–5.4). Overall budgets
 * are monthly and have no category; category budgets are monthly or weekly and
 * require an active expense category. The form fixes the scope when editing, so
 * an existing row keeps its identity; create mode offers the scope choice.
 *
 * Saving an already-applied historical snapshot inserts a new row instead of
 * rewriting it; a snapshot effective today or later can be corrected in place
 * (decisions 77–78).
 */
export function BudgetForm({ mode, initial, onSaved, onCancel }: BudgetFormProps) {
  const { t } = useTranslation();
  const f = useFormatters();
  const colors = useThemeColors();
  const create = useCreateBudget();
  const update = useUpdateBudget();
  const categoryGroups = useCategoryGroups('expense');

  const editing = mode === 'edit' && initial !== undefined;
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    setValue,
    formState: { errors },
  } = useForm<BudgetFormValues, unknown, BudgetInput>({
    resolver: zodResolver(budgetInputSchema),
    defaultValues: editing && initial ? valuesFromBudget(initial) : blankValues(),
  });

  const scope = useWatch({ control, name: 'scope' }) ?? 'overall';
  const period = useWatch({ control, name: 'period' }) ?? 'monthly';
  const isCategory = scope === 'category';

  const fieldError = (field: BudgetFormField): string | undefined => {
    const error = errors[field];
    if (!error) return undefined;

    if (error.type === 'server' && typeof error.message === 'string') {
      return t(error.message);
    }
    return t(budgetMessageKeyFor(field, error.type ?? ''));
  };

  const applyErrors = (resultErrors: BudgetValidationError[]) => {
    for (const error of resultErrors) {
      if (isFormField(error.field)) {
        setError(error.field, { type: 'server', message: error.messageKey });
      } else {
        setFormError(error.messageKey);
      }
    }
  };

  const isPending = create.isPending || update.isPending;
  const scopeSummary = isCategory
    ? `${
        editing && initial
          ? (initial.categoryName ?? t('common.uncategorized'))
          : t('budget.category')
      } · ${t(`budget.period.${period}`)}`
    : `${t('budget.overall')} · ${t('budget.period.monthly')}`;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      const today = todayIso();
      if (values.effectiveFrom < today) {
        setError('effectiveFrom', {
          type: 'server',
          message: BUDGET_ERROR_KEYS.datePast,
        });
        return;
      }

      if (editing && initial) {
        const prefill = valuesFromBudget(initial);
        if (
          values.scope === prefill.scope &&
          values.categoryId === prefill.categoryId &&
          values.period === prefill.period &&
          values.amountMinor === prefill.amountMinor &&
          values.effectiveFrom === prefill.effectiveFrom
        ) {
          onSaved();
          return;
        }
      }

      const updateInPlace =
        editing &&
        initial !== undefined &&
        canUpdateBudgetInPlace(initial.effectiveFrom, values.effectiveFrom, today);

      const result =
        updateInPlace && initial
          ? await update.mutateAsync({ id: initial.id, input: values })
          : await create.mutateAsync(values);

      if (!result.ok) {
        applyErrors(result.errors);
        return;
      }

      onSaved();
    } catch {
      setFormError(BUDGET_ERROR_KEYS.unexpected);
    }
  });

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'android' ? 'padding' : undefined}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            padding: Spacing.four,
            paddingBottom: Spacing.six,
            gap: Spacing.four,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          automaticallyAdjustKeyboardInsets
        >
          <View className="gap-1 rounded-2xl bg-surface-raised px-4 py-3">
            {editing ? (
              <Text className="text-xs font-semibold text-text-muted">{scopeSummary}</Text>
            ) : null}
            <Text className="text-sm text-text-muted">{t('budget.effectiveFromHint')}</Text>
            {editing && initial ? (
              <Text className="text-xs text-text-subtle">
                {t('budget.currentEffective', {
                  date: f.shortDateWithYear(initial.effectiveFrom),
                })}
              </Text>
            ) : null}
            {editing && isCategory ? (
              <Text className="text-xs text-text-subtle">{t('budget.identityFixedHint')}</Text>
            ) : null}
          </View>

          {!editing ? (
            <View className="gap-1">
              <Text className="text-sm font-medium text-text-muted">{t('budget.scope')}</Text>
              <Controller
                control={control}
                name="scope"
                render={({ field }) => (
                  <Segmented
                    options={[
                      { value: 'overall', label: t('budget.scopeOverall') },
                      { value: 'category', label: t('budget.scopeCategory') },
                    ]}
                    value={field.value}
                    onChange={(next) => {
                      field.onChange(next);
                      if (next === 'overall') {
                        setValue('categoryId', null, { shouldDirty: true });
                        setValue('period', 'monthly', { shouldDirty: true });
                        clearErrors('categoryId');
                        clearErrors('period');
                      }
                    }}
                  />
                )}
              />
              {fieldError('scope') ? (
                <Text className="text-xs text-danger">{fieldError('scope')}</Text>
              ) : null}
            </View>
          ) : null}

          {!editing && !isCategory ? (
            <Text className="text-xs text-text-muted">{t('budget.overallMonthlyHint')}</Text>
          ) : null}

          <Controller
            control={control}
            name="amountMinor"
            render={({ field }) => (
              <AmountInput
                value={field.value > 0 ? field.value : null}
                onChange={(value) => {
                  field.onChange(value ?? 0);
                  clearErrors('amountMinor');
                }}
                label={t('budget.amount')}
                error={fieldError('amountMinor')}
                autoFocus={!editing}
              />
            )}
          />

          {isCategory && !editing ? (
            <>
              <View className="gap-1">
                <Controller
                  control={control}
                  name="categoryId"
                  render={({ field }) => (
                    <CategoryPicker
                      groups={categoryGroups.data ?? []}
                      selectedId={field.value ?? null}
                      onSelect={(categoryId) => {
                        field.onChange(categoryId);
                        clearErrors('categoryId');
                      }}
                      kind="expense"
                      allowCreate
                      allowNull={false}
                      title={t('budget.category')}
                      isPending={categoryGroups.isPending}
                      isError={categoryGroups.isError}
                      onRetry={() => void categoryGroups.refetch()}
                    />
                  )}
                />
                {fieldError('categoryId') ? (
                  <Text className="text-xs text-danger">{fieldError('categoryId')}</Text>
                ) : null}
              </View>

              <View className="gap-1">
                <Text className="text-sm font-medium text-text-muted">
                  {t('budget.periodLabel')}
                </Text>
                <Controller
                  control={control}
                  name="period"
                  render={({ field }) => (
                    <Segmented
                      options={[
                        { value: 'monthly', label: t('budget.period.monthly') },
                        { value: 'weekly', label: t('budget.period.weekly') },
                      ]}
                      value={field.value}
                      onChange={(next) => {
                        field.onChange(next);
                        clearErrors('period');
                      }}
                    />
                  )}
                />
                {fieldError('period') ? (
                  <Text className="text-xs text-danger">{fieldError('period')}</Text>
                ) : null}
              </View>
            </>
          ) : null}

          <Controller
            control={control}
            name="effectiveFrom"
            render={({ field }) => (
              <DateField
                value={field.value}
                onChange={(next) => {
                  field.onChange(next);
                  clearErrors('effectiveFrom');
                }}
                label={t('budget.effectiveFrom')}
                error={fieldError('effectiveFrom')}
              />
            )}
          />

          {formError ? (
            <Text className="text-center text-sm text-danger">{t(formError)}</Text>
          ) : null}

          <View className="gap-2">
            <Button label={t('common.save')} icon="check" onPress={onSubmit} disabled={isPending} />
            <Button
              label={t('common.cancel')}
              variant="secondary"
              onPress={onCancel}
              disabled={isPending}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
