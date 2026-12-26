import React, { useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import type { SettingsStackScreenProps } from '../../../app/navigation/types';
import { setReminderPreferences, useReminderStore } from '../../../data/reminders/reminderStore';
import {
  areNotificationsAllowed,
  openNotificationSettings,
} from '../../../services/notifications/NotificationScheduler';

const HOURS = [7, 8, 9, 12, 15, 18, 20];
const label = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

export function ReminderSettingsScreen({ navigation }: SettingsStackScreenProps<'ReminderSettings'>) {
  const theme = useAppTheme();
  const { enabled, hour } = useReminderStore((s) => s.preferences);
  const [allowed, setAllowed] = useState(true);

  useEffect(() => {
    const check = () => {
      areNotificationsAllowed().then(setAllowed, () => undefined);
    };
    check();
    // The user may come back from the system settings
    const subscription = AppState.addEventListener('change', check);
    return () => subscription.remove();
  }, []);

  return (
    <ScreenContainer testID="reminder-settings-screen">
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity style={styles.back} onPress={() => navigation.goBack()} accessibilityRole="button">
          <ChevronLeft size={20} color={theme.colors.primary[500]} />
          <Typography variant="body" color={theme.colors.primary[500]}>Back</Typography>
        </TouchableOpacity>
        <Typography variant="heading1">Reminders</Typography>
        <Typography variant="body" color={theme.colors.textSecondary} style={styles.description}>
          We remind you 30, 14, 7, 3 and 1 day before each deadline, and on the day itself. Reminders stop when
          you mark an opportunity as applied.
        </Typography>

        {enabled && !allowed && (
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.warning, { borderColor: theme.colors.error[500] }]}
            onPress={() => { openNotificationSettings(); }}
          >
            <Typography variant="body" color={theme.colors.error[500]}>
              Notifications are blocked for ApplyAlert, so reminders can't be shown. Tap to open settings.
            </Typography>
          </TouchableOpacity>
        )}

        <View style={styles.switchRow}>
          <Typography variant="body">Deadline reminders</Typography>
          <Switch
            accessibilityLabel="Deadline reminders"
            value={enabled}
            onValueChange={(value) => setReminderPreferences({ enabled: value })}
          />
        </View>

        {enabled && (
          <>
            <Typography variant="label" style={styles.timeLabel}>Time of day</Typography>
            <View style={styles.hours}>
              {HOURS.map((value) => {
                const selected = value === hour;
                return (
                  <TouchableOpacity
                    key={value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={[
                      styles.hour,
                      {
                        borderColor: selected ? theme.colors.primary[600] : theme.colors.border,
                        backgroundColor: selected ? theme.colors.primary[600] : theme.colors.surfaceElevated,
                      },
                    ]}
                    onPress={() => setReminderPreferences({ hour: value })}
                  >
                    <Typography variant="body" color={selected ? '#FFFFFF' : theme.colors.textPrimary}>
                      {label(value)}
                    </Typography>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: 16 },
  back: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  description: { marginTop: 8, marginBottom: 24 },
  warning: { borderWidth: 1, borderRadius: 8, padding: 12, marginBottom: 16 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 },
  timeLabel: { marginTop: 24, marginBottom: 8 },
  hours: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hour: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 16, minHeight: 48, justifyContent: 'center' },
});
