import React, { useState } from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { CalendarDays, X } from 'lucide-react-native';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';
import { formatLocalDate, getLocalToday, parseLocalDate } from '../domain/deadline-utils';

/**
 * The phone's own calendar, so a chosen date is always a real one. Dates are
 * YYYY-MM-DD, or empty for none. `inlinePicker` must be rendered: iOS has no dialog.
 */
export function useDatePicker(value: string, onChange: (value: string) => void) {
  const [showInline, setShowInline] = useState(false);
  const selected = parseLocalDate(value) ?? new Date();
  const pick = (date: Date) => onChange(getLocalToday(date));

  return {
    open: () => {
      if (Platform.OS !== 'android') {
        setShowInline((shown) => !shown);
        return;
      }
      DateTimePickerAndroid.open({ value: selected, mode: 'date', onValueChange: (_event, date) => pick(date) });
    },
    inlinePicker: showInline ? (
      <DateTimePicker value={selected} mode="date" display="inline" onValueChange={(_event, date) => pick(date)} />
    ) : null,
  };
}

interface DateFieldProps {
  value: string;
  onChange: (value: string) => void;
  testID?: string;
}

export function DateField({ value, onChange, testID }: DateFieldProps) {
  const { colors, radius } = useAppTheme();
  const { open, inlinePicker } = useDatePicker(value, onChange);

  return (
    <View>
      <View style={[styles.field, { borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surfaceElevated }]}>
        <TouchableOpacity
          testID={testID}
          style={styles.main}
          onPress={open}
          accessibilityRole="button"
          accessibilityLabel={value ? `Deadline, ${formatLocalDate(value)}. Change date` : 'Choose a deadline'}
        >
          <CalendarDays size={20} color={colors.primary[600]} />
          <Typography variant="body" color={value ? colors.textPrimary : colors.textSecondary}>
            {value ? formatLocalDate(value) : 'Choose a date'}
          </Typography>
        </TouchableOpacity>
        {value !== '' && (
          <TouchableOpacity
            testID={testID && `${testID}-clear`}
            style={styles.clear}
            onPress={() => onChange('')}
            accessibilityRole="button"
            accessibilityLabel="Remove the deadline"
          >
            <X size={18} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>
      {inlinePicker}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { borderWidth: 1, flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, minHeight: 52, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  clear: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
