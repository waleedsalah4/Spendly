import MaterialDesignIcons from '@react-native-vector-icons/material-design-icons';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { useThemeColors } from '@/lib/theme/use-theme-colors';

export type IconName = ComponentProps<typeof MaterialDesignIcons>['name'];

interface IconProps {
  name: IconName;
  size?: number;
  color?: ColorValue;
}

/** Material Design Icons with the active theme colour by default. */
export function Icon({ name, size = 20, color }: IconProps) {
  const colors = useThemeColors();
  return <MaterialDesignIcons name={name} size={size} color={color ?? colors.text} />;
}
