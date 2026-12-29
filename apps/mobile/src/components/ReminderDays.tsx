import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';
import { REMINDER_DAYS } from '../domain/reminder-plan';

interface ReminderDaysProps {
  /** Days before the deadline. */
  value: readonly number[];
  onChange: (days: number[]) => void;
}

const inWords = (days: number): [number, string] => {
  if (days % 7 === 0) return [days / 7, days === 7 ? 'week' : 'weeks'];
  return [days, days === 1 ? 'day' : 'days'];
};

/** "Remind me before", with any number of choices. */
export function ReminderDays({ value, onChange }: ReminderDaysProps) {
  const { colors, fonts } = useAppTheme();
  return (
    <View style={styles.group}>
      <View style={styles.heading}>
        <Typography variant="heading3">Remind me before</Typography>
        <Typography variant="bodySmall" color={colors.textSecondary}>{`${value.length} selected`}</Typography>
      </View>
      <View style={styles.chips}>
        {REMINDER_DAYS.map((days) => {
          const selected = value.includes(days);
          const [number, unit] = inWords(days);
          const color = selected ? colors.onSelected : colors.textSecondary;
          return (
            <TouchableOpacity
              key={days}
              testID={`remind-${days}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${number} ${unit} before`}
              activeOpacity={0.8}
              onPress={() => onChange(REMINDER_DAYS.filter((d) => (d === days ? !selected : value.includes(d))))}
              style={[styles.chip, { backgroundColor: selected ? colors.selected : colors.surfaceElevated }]}
            >
              <Typography color={color} style={[fonts.headingHeavy, styles.number]}>{number}</Typography>
              <Typography variant="label" color={color}>{unit}</Typography>
            </TouchableOpacity>
          );
        })}
      </View>
      <Typography variant="bodySmall" color={colors.textSecondary} style={styles.note}>
        We always remind you on the last day too.
      </Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 6 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, minHeight: 68, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  number: { fontSize: 24, lineHeight: 28 },
  note: { paddingHorizontal: 6 },
});
