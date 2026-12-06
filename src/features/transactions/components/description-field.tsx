import { useColorScheme } from 'nativewind';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Pressable, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { filterRecentDescriptions, type RecentDescription } from '@/domain/descriptions';
import { useThemeColors } from '@/lib/theme/use-theme-colors';

interface DescriptionFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  /** Recent descriptions from `useRecentDescriptions`. */
  suggestions: readonly RecentDescription[];
  onSelect: (suggestion: RecentDescription) => void;
  error?: string;
}

/**
 * Description input with Arabic-aware recent suggestions (phase 9.1b). The
 * field shows recent descriptions when focused and narrows them as the user
 * types. Selecting a row fills the description and its last-used category in
 * the parent form; no suggestion is ever written to storage on its own.
 */
export function DescriptionField({
  value,
  onChangeText,
  suggestions,
  onSelect,
  error,
}: DescriptionFieldProps) {
  const { t } = useTranslation();
  const { colorScheme } = useColorScheme();
  const colors = useThemeColors();
  const [focused, setFocused] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const visible = useMemo(() => filterRecentDescriptions(suggestions, value), [suggestions, value]);
  const showSuggestions = focused && visible.length > 0;

  useEffect(() => {
    return () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    };
  }, []);

  const cancelPendingBlur = () => {
    if (blurTimer.current) {
      clearTimeout(blurTimer.current);
      blurTimer.current = null;
    }
  };

  const handleFocus = () => {
    cancelPendingBlur();
    setFocused(true);
  };

  // A row press fires after the input blurs, so keep the list mounted briefly
  // instead of unmounting the row under the finger.
  const handleBlur = () => {
    cancelPendingBlur();
    blurTimer.current = setTimeout(() => setFocused(false), 150);
  };

  const handleSelect = (suggestion: RecentDescription) => {
    cancelPendingBlur();
    setFocused(false);
    Keyboard.dismiss();
    onSelect(suggestion);
  };

  return (
    <View className="gap-1">
      <Text className="text-sm font-medium text-text-muted">{t('entry.description')}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onSubmitEditing={() => Keyboard.dismiss()}
        placeholder={t('entry.descriptionPlaceholder')}
        placeholderTextColor={colors.textSubtle}
        keyboardAppearance={colorScheme === 'dark' ? 'dark' : 'light'}
        selectionColor={colors.primary}
        cursorColor={colors.primary}
        accessibilityLabel={t('entry.description')}
        returnKeyType="done"
        className="rounded-2xl border border-border bg-surface px-4 py-3 text-base text-text"
      />

      {showSuggestions ? (
        <View className="mt-1 overflow-hidden rounded-2xl border border-border bg-surface">
          <View className="flex-row items-center gap-2 border-b border-border bg-surface-raised px-4 py-2">
            <Icon name="history" size={14} color={colors.textSubtle} />
            <Text className="text-xs font-medium text-text-muted">
              {t('entry.recentDescriptions')}
            </Text>
          </View>

          {visible.map((suggestion, index) => (
            <Pressable
              key={suggestion.description}
              accessibilityRole="button"
              accessibilityLabel={t('entry.recentDescriptionLabel', {
                description: suggestion.description,
                category: suggestion.categoryName ?? t('common.uncategorized'),
              })}
              accessibilityHint={t('entry.recentDescriptionHint')}
              onPress={() => handleSelect(suggestion)}
              className={`flex-row items-center gap-3 px-4 py-3 ${
                index > 0 ? 'border-t border-border' : ''
              }`}
              style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
            >
              <View
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: suggestion.categoryColor ?? colors.textSubtle }}
              />
              <View className="flex-1">
                <Text numberOfLines={1} className="text-base text-text">
                  {suggestion.description}
                </Text>
                <Text numberOfLines={1} className="text-xs text-text-muted">
                  {suggestion.categoryName ?? t('common.uncategorized')}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}

      {error ? <Text className="text-xs text-danger">{error}</Text> : null}
    </View>
  );
}
