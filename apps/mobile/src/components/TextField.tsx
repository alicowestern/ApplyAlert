import React from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';

interface TextFieldProps extends TextInputProps {
  label?: string;
  error?: string | null;
}

export function TextField({ label, error, style, ...input }: TextFieldProps) {
  const { colors, radius, fonts } = useAppTheme();
  return (
    <View style={styles.group}>
      {label && <Typography variant="label">{label}</Typography>}
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textTertiary}
        style={[
          styles.input,
          fonts.medium,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: error ? colors.error : colors.border,
            borderRadius: radius.md,
            color: colors.textPrimary,
          },
          input.multiline && styles.multiline,
          style,
        ]}
        {...input}
      />
      {error && <Typography variant="caption" color={colors.error}>{error}</Typography>}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  input: { minHeight: 52, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16 },
  multiline: { textAlignVertical: 'top' },
});
