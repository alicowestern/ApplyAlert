/**
 * All text in the app uses this component instead of raw <Text>, so fonts and
 * sizes stay consistent.
 */

import React from 'react';
import { Text, type TextProps } from 'react-native';
import { useAppTheme } from '../hooks/useAppTheme';
import type { typography } from '../theme/tokens';

interface TypographyProps extends TextProps {
  variant?: keyof typeof typography;
  color?: string;
  align?: 'left' | 'center' | 'right';
  children: React.ReactNode;
}

export function Typography({ variant = 'body', color, align, style, children, ...rest }: TypographyProps) {
  const theme = useAppTheme();
  return (
    <Text
      style={[theme.typography[variant], { color: color ?? theme.colors.textPrimary }, align && { textAlign: align }, style]}
      {...rest}
    >
      {children}
    </Text>
  );
}
