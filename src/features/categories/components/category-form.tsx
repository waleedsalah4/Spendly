import { zodResolver } from '@hookform/resolvers/zod';
import { useColorScheme } from 'nativewind';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';
import type { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Chip, Segmented, type SegmentOption } from '@/components/ui/controls';
import { Icon } from '@/components/ui/icon';
import { CATEGORY_COLORS, type CategoryKind, type CategoryNode } from '@/domain/categories';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

import {
  categoryInputSchema,
  categoryMessageKeyFor,
  useCreateCategory,
  useUpdateCategory,
  type CategoryInput,
  type CategoryValidationError,
} from '../hooks';

type CategoryFormValues = z.input<typeof categoryInputSchema>;

const FORM_FIELDS = ['name', 'kind', 'parentId', 'color'] as const;

type CategoryFormField = (typeof FORM_FIELDS)[number];

function isFormField(field: string): field is CategoryFormField {
  return (FORM_FIELDS as readonly string[]).includes(field);
}

const KIND_OPTIONS: SegmentOption<CategoryKind>[] = [
  { value: 'expense', label: '' },
  { value: 'income', label: '' },
];

interface CategoryFormProps {
  mode: 'create' | 'edit';
  /** Kind used when creating; edit mode uses `initial.kind`. */
  kind: CategoryKind;
  /** Show the expense/income switch in create mode. */
  allowKindChange?: boolean;
  /** Existing category when editing. */
  initial?: CategoryNode;
  /** Top-level categories across both kinds; the form filters by kind. */
  parents: CategoryNode[];
  /** Edit mode: a parent with children must stay top-level. */
  hasChildren?: boolean;
  onSaved: (id: number) => void;
  onCancel: () => void;
}

/**
 * Create/edit category form (plan §5.2 / phase 2.9, extended for management).
 * Kind is immutable when editing or when the entry picker is creating inline;
 * a parent with subcategories stays top-level. The service schema is the same
 * one the form validates with, so the rules cannot drift.
 */
export function CategoryForm({
  mode,
  kind,
  allowKindChange = false,
  initial,
  parents,
  hasChildren = false,
  onSaved,
  onCancel,
}: CategoryFormProps) {
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();
  const colors = useThemeColors();
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const [formError, setFormError] = useState<string | null>(null);
  const editing = mode === 'edit' && initial !== undefined;

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    setValue,
    formState: { errors },
  } = useForm<CategoryFormValues, unknown, CategoryInput>({
    resolver: zodResolver(categoryInputSchema),
    defaultValues: {
      name: initial?.name ?? '',
      kind: initial?.kind ?? kind,
      parentId: initial?.parentId ?? null,
      color: initial?.color ?? CATEGORY_COLORS[0],
    },
  });

  const [selectedKind, setSelectedKind] = useState<CategoryKind>(initial?.kind ?? kind);
  const visibleParents = parents.filter(
    (parent) => parent.kind === selectedKind && parent.id !== initial?.id,
  );
  const isPending = create.isPending || update.isPending;
  const kindOptions: SegmentOption<CategoryKind>[] = KIND_OPTIONS.map((option) => ({
    ...option,
    label: option.value === 'expense' ? t('entry.kindExpense') : t('entry.kindIncome'),
  }));

  const fieldError = (field: CategoryFormField): string | undefined => {
    const error = errors[field];
    if (!error) return undefined;

    if (error.type === 'server' && typeof error.message === 'string') {
      return t(error.message);
    }
    return t(categoryMessageKeyFor(field, error.type ?? ''));
  };

  const applyErrors = (resultErrors: CategoryValidationError[]) => {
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
      setFormError('categories.errors.unexpected');
    }
  });

  const nameError = fieldError('name');
  const parentError = fieldError('parentId');
  const colorError = fieldError('color');

  return (
    <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-semibold text-text">
          {editing ? t('categories.editTitle') : t('categories.newTitle')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.cancel')}
          hitSlop={8}
          onPress={onCancel}
        >
          <Icon name="close" size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      <View className="gap-1">
        <Text className="text-sm font-medium text-text-muted">{t('categories.kind')}</Text>
        {editing || !allowKindChange ? (
          <Text className="text-base text-text">
            {selectedKind === 'expense' ? t('entry.kindExpense') : t('entry.kindIncome')}
          </Text>
        ) : (
          <Controller
            control={control}
            name="kind"
            render={({ field }) => (
              <Segmented
                options={kindOptions}
                value={field.value as CategoryKind}
                onChange={(next) => {
                  field.onChange(next);
                  setSelectedKind(next);
                  setValue('parentId', null);
                  clearErrors('parentId');
                }}
              />
            )}
          />
        )}
      </View>

      <View className="gap-1">
        <Text className="text-sm font-medium text-text-muted">{t('categories.name')}</Text>
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <TextInput
              value={field.value}
              onChangeText={field.onChange}
              placeholder={t('categories.namePlaceholder')}
              placeholderTextColor={colors.textSubtle}
              keyboardAppearance={colorScheme === 'dark' ? 'dark' : 'light'}
              selectionColor={colors.primary}
              cursorColor={colors.primary}
              accessibilityLabel={t('categories.name')}
              autoFocus={!editing}
              maxLength={60}
              returnKeyType="done"
              className={`rounded-2xl border bg-surface px-4 py-3 text-base text-text ${
                nameError ? 'border-danger' : 'border-border'
              }`}
            />
          )}
        />
        {nameError ? <Text className="text-xs text-danger">{nameError}</Text> : null}
      </View>

      <View className="gap-1">
        <Text className="text-sm font-medium text-text-muted">{t('categories.parent')}</Text>
        {hasChildren ? (
          <Text className="text-sm text-text-muted">{t('categories.parentLocked')}</Text>
        ) : (
          <Controller
            control={control}
            name="parentId"
            render={({ field }) => (
              <View className="flex-row flex-wrap gap-2">
                <Chip
                  label={t('categories.noParent')}
                  selected={field.value == null}
                  onPress={() => {
                    field.onChange(null);
                    clearErrors('parentId');
                  }}
                />
                {visibleParents.map((parent) => (
                  <Chip
                    key={parent.id}
                    label={parent.name}
                    selected={field.value === parent.id}
                    onPress={() => {
                      field.onChange(parent.id);
                      clearErrors('parentId');
                    }}
                  />
                ))}
              </View>
            )}
          />
        )}
        {parentError ? <Text className="text-xs text-danger">{parentError}</Text> : null}
      </View>

      <View className="gap-1">
        <Text className="text-sm font-medium text-text-muted">{t('categories.color')}</Text>
        <Controller
          control={control}
          name="color"
          render={({ field }) => (
            <View className="flex-row flex-wrap gap-2">
              {CATEGORY_COLORS.map((color, index) => {
                const selected = field.value === color;
                return (
                  <Pressable
                    key={color}
                    accessibilityRole="button"
                    accessibilityLabel={t('categories.colorOption', { number: index + 1 })}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      field.onChange(color);
                      clearErrors('color');
                    }}
                    className={`h-9 w-9 items-center justify-center rounded-full ${
                      selected ? 'border-2 border-text' : ''
                    }`}
                    style={{ backgroundColor: color }}
                  >
                    {selected ? (
                      <View
                        className="h-6 w-6 items-center justify-center rounded-full"
                        style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)' }}
                      >
                        <Icon name="check" size={14} color="#ffffff" />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          )}
        />
        {colorError ? <Text className="text-xs text-danger">{colorError}</Text> : null}
      </View>

      {formError ? <Text className="text-center text-sm text-danger">{t(formError)}</Text> : null}

      <View className="flex-row gap-3">
        <Button
          label={t('common.cancel')}
          variant="secondary"
          onPress={onCancel}
          className="flex-1"
        />
        <Button
          label={editing ? t('categories.save') : t('categories.create')}
          icon="check"
          onPress={onSubmit}
          disabled={isPending}
          className="flex-1"
        />
      </View>
    </View>
  );
}
