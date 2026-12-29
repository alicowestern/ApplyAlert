import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';

interface SegmentedControlProps<T extends string> {
  options: readonly { key: T; label: string; Icon?: LucideIcon; testID?: string }[];
  value: T;
  onChange: (key: T) => void;
}

export function SegmentedControl<T extends string>({ options, value, onChange }: SegmentedControlProps<T>) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.control, { backgroundColor: colors.surfaceElevated }]} accessibilityRole="tablist">
      {options.map(({ key, label, Icon, testID }) => {
        const selected = key === value;
        const color = selected ? colors.onSelected : colors.textSecondary;
        return (
          <TouchableOpacity
            key={key}
            testID={testID}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            activeOpacity={0.8}
            onPress={() => onChange(key)}
            style={[styles.option, selected && { backgroundColor: colors.selected }]}
          >
            {Icon && <Icon size={17} color={color} />}
            <Typography variant="label" color={color} numberOfLines={1}>{label}</Typography>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  control: { flexDirection: 'row', padding: 4, borderRadius: 20 },
  option: { flex: 1, minHeight: 48, borderRadius: 16, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
});
