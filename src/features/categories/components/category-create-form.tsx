import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';
import type { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/controls';
import { Icon } from '@/components/ui/icon';
import { CATEGORY_COLORS, type CategoryKind, type CategoryNode } from '@/domain/categories';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

import {
  categoryInputSchema,
  categoryMessageKeyFor,
  useCreateCategory,
  type CategoryInput,
  type CategoryValidationError,
} from '../hooks';

type CategoryFormValues = z.input<typeof categoryInputSchema>;

const FORM_FIELDS = ['name', 'kind', 'parentId', 'color'] as const;

type CategoryFormField = (typeof FORM_FIELDS)[number];

function isFormField(field: string): field is CategoryFormField {
  return (FORM_FIELDS as readonly string[]).includes(field);
}

interface CategoryCreateFormProps {
  kind: CategoryKind;
  /** Top-level categories of `kind`; the new category may sit under one. */
  parents: CategoryNode[];
  onCreated: (id: number) => void;
  onCancel: () => void;
}

/**
 * Inline category create (plan §5.2 / phase 2.9). The kind is fixed to the
 * picker's kind so the new category is immediately selectable; the parent is
 * optional and limited to top-level categories. The service schema is the same
 * one the form validates with, so the rules cannot drift.
 */
export function CategoryCreateForm({
  kind,
  parents,
  onCreated,
  onCancel,
}: CategoryCreateFormProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();
  const create = useCreateCategory();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<CategoryFormValues, unknown, CategoryInput>({
    resolver: zodResolver(categoryInputSchema),
    defaultValues: {
      name: '',
      kind,
      parentId: null,
      color: CATEGORY_COLORS[0],
    },
  });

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
      const result = await create.mutateAsync(values);
      if (!result.ok) {
        applyErrors(result.errors);
        return;
      }
      onCreated(result.data.id);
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
        <Text className="text-base font-semibold text-text">{t('categories.newTitle')}</Text>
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
        <Text className="text-base text-text">
          {kind === 'expense' ? t('entry.kindExpense') : t('entry.kindIncome')}
        </Text>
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
              accessibilityLabel={t('categories.name')}
              autoFocus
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
        <Controller
          control={control}
          name="parentId"
          render={({ field }) => (
            <View className="flex-row flex-wrap gap-2">
              <Chip
                label={t('categories.noParent')}
                selected={field.value === null}
                onPress={() => {
                  field.onChange(null);
                  clearErrors('parentId');
                }}
              />
              {parents.map((parent) => (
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
          label={t('categories.create')}
          icon="check"
          onPress={onSubmit}
          disabled={create.isPending}
          className="flex-1"
        />
      </View>
    </View>
  );
}
