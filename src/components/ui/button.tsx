import { Pressable, Text } from 'react-native';

import { useThemeColors } from '@/lib/theme/use-theme-colors';
import { Icon, type IconName } from './icon';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  className?: string;
}

const CONTAINER: Record<ButtonVariant, string> = {
  primary: 'bg-primary',
  secondary: 'bg-surface-raised border border-border',
  ghost: 'bg-transparent',
  danger: 'bg-danger',
};

const LABEL: Record<ButtonVariant, string> = {
  primary: 'text-primary-foreground',
  secondary: 'text-text',
  ghost: 'text-primary',
  danger: 'text-white',
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  className = '',
}: ButtonProps) {
  const colors = useThemeColors();
  const iconColor =
    variant === 'primary'
      ? colors.primaryForeground
      : variant === 'danger'
        ? '#ffffff'
        : variant === 'ghost'
          ? colors.primary
          : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`flex-row items-center justify-center gap-2 rounded-2xl px-4 py-3 ${CONTAINER[variant]} ${className}`}
      style={({ pressed }) => ({ opacity: disabled ? 0.5 : pressed ? 0.85 : 1 })}
    >
      {icon ? <Icon name={icon} size={18} color={iconColor} /> : null}
      <Text className={`text-base font-semibold ${LABEL[variant]}`}>{label}</Text>
    </Pressable>
  );
}
