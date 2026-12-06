import { zodResolver } from '@hookform/resolvers/zod';
import { useColorScheme } from 'nativewind';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, TextInput, View } from 'react-native';
import type { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

import {
  TAG_ERROR_KEYS,
  tagFormSchema,
  tagMessageKeyFor,
  useCreateTag,
  useUpdateTag,
  type Tag,
  type TagFormInput,
  type TagValidationError,
} from '../hooks';

type TagFormValues = z.input<typeof tagFormSchema>;

interface TagFormProps {
  mode: 'create' | 'edit';
  /** Existing tag when editing. */
  initial?: Tag;
  onSaved: (id: number) => void;
  onCancel: () => void;
}

/**
 * Create/edit tag form for Settings → Tags (phase 6.6). The service schema is
 * the same one the form validates with, so the rules cannot drift. A create
 * whose normalized name already exists reports the duplicate on the field
 * instead of silently navigating away.
 */
export function TagForm({ mode, initial, onSaved, onCancel }: TagFormProps) {
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();
  const colors = useThemeColors();
  const create = useCreateTag();
  const update = useUpdateTag();
  const [formError, setFormError] = useState<string | null>(null);
  const editing = mode === 'edit' && initial !== undefined;

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<TagFormValues, unknown, TagFormInput>({
    resolver: zodResolver(tagFormSchema),
    defaultValues: { name: initial?.name ?? '' },
  });

  const isPending = create.isPending || update.isPending;

  const fieldError = (): string | undefined => {
    const error = errors.name;
    if (!error) return undefined;

    if (error.type === 'server' && typeof error.message === 'string') {
      return t(error.message);
    }
    return t(tagMessageKeyFor('name', error.type ?? ''));
  };

  const applyErrors = (resultErrors: TagValidationError[]) => {
    for (const error of resultErrors) {
      if (error.field === 'name') {
        setError('name', { type: 'server', message: error.messageKey });
      } else {
        setFormError(error.messageKey);
      }
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);

    try {
      if (editing && initial) {
        const result = await update.mutateAsync({ id: initial.id, name: values.name });
        if (!result.ok) {
          applyErrors(result.errors);
          return;
        }
        onSaved(result.data.id);
        return;
      }

      const result = await create.mutateAsync(values.name);
      if (!result.ok) {
        applyErrors(result.errors);
        return;
      }
      if (result.data.created === false) {
        setError('name', { type: 'server', message: TAG_ERROR_KEYS.duplicate });
        return;
      }
      onSaved(result.data.id);
    } catch {
      setFormError(TAG_ERROR_KEYS.unexpected);
    }
  });

  const nameError = fieldError();

  return (
    <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
      <View className="flex-row items-center justify-between">
        <Text className="text-base font-semibold text-text">
          {editing ? t('tags.editTitle') : t('tags.newTitle')}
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
        <Text className="text-sm font-medium text-text-muted">{t('tags.name')}</Text>
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <TextInput
              value={field.value}
              onChangeText={field.onChange}
              placeholder={t('tags.namePlaceholder')}
              placeholderTextColor={colors.textSubtle}
              keyboardAppearance={colorScheme === 'dark' ? 'dark' : 'light'}
              selectionColor={colors.primary}
              cursorColor={colors.primary}
              accessibilityLabel={t('tags.name')}
              autoFocus={!editing}
              maxLength={40}
              returnKeyType="done"
              className={`rounded-2xl border bg-surface px-4 py-3 text-base text-text ${
                nameError ? 'border-danger' : 'border-border'
              }`}
            />
          )}
        />
        {nameError ? <Text className="text-xs text-danger">{nameError}</Text> : null}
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
          label={editing ? t('tags.save') : t('tags.createAction')}
          icon="check"
          onPress={onSubmit}
          disabled={isPending}
          className="flex-1"
        />
      </View>
    </View>
  );
}
