import React, { useState } from 'react';
import { Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { CalendarDays, X } from 'lucide-react-native';
import { Typography } from './Typography';
import { useAppTheme } from '../hooks/useAppTheme';
import { formatLocalDate, getLocalToday, parseLocalDate } from '../domain/deadline-utils';

interface DateFieldProps {
  /** YYYY-MM-DD, or empty for no date. */
  value: string;
  onChange: (value: string) => void;
  testID?: string;
}

/** A date chosen from the phone's own calendar, so it is always a real date. */
export function DateField({ value, onChange, testID }: DateFieldProps) {
  const theme = useAppTheme();
  const [showInline, setShowInline] = useState(false); // iOS has no calendar dialog
  const selected = parseLocalDate(value) ?? new Date();

  const pick = (date: Date) => onChange(getLocalToday(date));

  const open = () => {
    if (Platform.OS !== 'android') {
      setShowInline((shown) => !shown);
      return;
    }
    DateTimePickerAndroid.open({
      value: selected,
      mode: 'date',
      onValueChange: (_event, date) => pick(date),
    });
  };

  return (
    <View>
      <View style={[styles.field, { borderColor: theme.colors.border, borderRadius: theme.radius.md, backgroundColor: theme.colors.background }]}>
        <TouchableOpacity
          testID={testID}
          style={styles.main}
          onPress={open}
          accessibilityRole="button"
          accessibilityLabel={value ? `Deadline, ${formatLocalDate(value)}. Change date` : 'Choose a deadline'}
        >
          <CalendarDays size={20} color={theme.colors.primary[600]} />
          <Typography variant="body" color={value ? theme.colors.textPrimary : theme.colors.textSecondary}>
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
            <X size={18} color={theme.colors.textSecondary} />
          </TouchableOpacity>
        )}
      </View>
      {showInline && (
        <DateTimePicker value={selected} mode="date" display="inline" onValueChange={(_event, date) => pick(date)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  main: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  clear: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
