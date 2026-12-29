import React, { useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { Card } from '../../../components/Card';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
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
        <ScreenHeader
          title="Reminders"
          description="We remind you 2 weeks, 1 week, 3 days and 1 day before each deadline, and on the day itself. You can choose other days on each opportunity. Reminders stop when you mark it as applied."
          onBack={() => navigation.goBack()}
        />

        {enabled && !allowed && (
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.warning, { backgroundColor: theme.colors.errorSurface }]}
            onPress={() => { openNotificationSettings(); }}
          >
            <Typography variant="body" color={theme.colors.error}>
              Notifications are blocked for ApplyAlert, so reminders can't be shown. Tap to open settings.
            </Typography>
          </TouchableOpacity>
        )}

        <Card style={styles.switchRow}>
          <Typography variant="subtitle">Deadline reminders</Typography>
          <Switch
            accessibilityLabel="Deadline reminders"
            value={enabled}
            onValueChange={(value) => setReminderPreferences({ enabled: value })}
            trackColor={{ true: theme.colors.primary[300], false: theme.colors.track }}
            thumbColor={enabled ? theme.colors.primary[600] : theme.colors.control}
          />
        </Card>

        {enabled && (
          <>
            <Typography variant="heading3" style={styles.timeLabel}>Time of day</Typography>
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
                        backgroundColor: selected ? theme.colors.selected : theme.colors.surfaceElevated,
                      },
                    ]}
                    onPress={() => setReminderPreferences({ hour: value })}
                  >
                    <Typography variant="subtitle" color={selected ? theme.colors.onSelected : theme.colors.textPrimary}>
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
  content: { paddingBottom: 24 },
  warning: { borderRadius: 16, padding: 16, marginBottom: 16 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timeLabel: { marginTop: 24, marginBottom: 10, paddingHorizontal: 6 },
  hours: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hour: { borderRadius: 16, paddingHorizontal: 18, minHeight: 48, justifyContent: 'center' },
});
