import React from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  Icon?: LucideIcon;
  /** `secondary` sits on a card, `outline` on the screen itself. */
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  /** Smaller, for use beside other content. */
  compact?: boolean;
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
}

export function Button({ title, onPress, Icon, variant = 'primary', compact, disabled, busy, testID }: ButtonProps) {
  const { colors, radius } = useAppTheme();
  const [background, text] = {
    primary: [colors.primary[600], colors.textInverse],
    secondary: [colors.primary[50], colors.primary[700]],
    outline: [colors.surfaceElevated, colors.textPrimary],
    danger: [colors.error, colors.textInverse],
  }[variant];
  const off = disabled || busy;

  return (
    <TouchableOpacity
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      activeOpacity={0.8}
      onPress={onPress}
      disabled={off}
      style={[
        styles.button,
        compact && styles.compact,
        { backgroundColor: background, borderRadius: compact ? radius.md : 20 },
        off && styles.off,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={text} /> : Icon && <Icon size={20} color={text} />}
      <Typography variant={compact ? 'label' : 'button'} color={text}>{title}</Typography>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    paddingHorizontal: 24,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  compact: {
    minHeight: 48,
    paddingHorizontal: 18,
  },
  off: {
    opacity: 0.55,
  },
});
