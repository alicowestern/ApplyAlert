import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  Icon?: LucideIcon;
  disabled?: boolean;
  testID?: string;
}

export function Button({ title, onPress, Icon, disabled, testID }: ButtonProps) {
  const theme = useAppTheme();
  return (
    <TouchableOpacity
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      activeOpacity={0.8}
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.button,
        {
          backgroundColor: disabled ? theme.colors.neutral[400] : theme.colors.primary[600],
          borderRadius: theme.radius.md,
        },
      ]}
    >
      {Icon && <Icon size={18} color={theme.colors.textInverse} />}
      <Typography variant="button" color={theme.colors.textInverse}>{title}</Typography>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
