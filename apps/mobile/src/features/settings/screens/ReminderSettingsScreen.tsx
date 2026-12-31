import React, { useEffect, useState } from 'react';
import { Alert, AppState, ScrollView, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';
import { BellRing } from 'lucide-react-native';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { ScreenHeader } from '../../../components/ScreenHeader';
import { SegmentedControl } from '../../../components/SegmentedControl';
import { Typography } from '../../../components/Typography';
import { useAppTheme } from '../../../hooks/useAppTheme';
import type { SettingsStackScreenProps } from '../../../app/navigation/types';
import { setReminderPreferences, useReminderStore } from '../../../data/reminders/reminderStore';
import type { ReminderSound } from '../../../domain/reminder-plan';
import {
  areNotificationsAllowed,
  batteryLimits,
  openBatterySettings,
  openNotificationSettings,
  openPhoneManager,
  showTestReminder,
} from '../../../services/notifications/NotificationScheduler';

const HOURS = [7, 8, 9, 12, 15, 18, 20];
const SOUNDS: readonly { key: ReminderSound; label: string; note: string }[] = [
  { key: 'voice', label: 'Voice', note: 'A ring and a voice that says how many days are left. It stops by itself in less than 20 seconds.' },
  { key: 'ring', label: 'Ring', note: 'A ring that stops by itself after 15 seconds.' },
  { key: 'normal', label: 'Normal', note: "Your phone's normal notification sound." },
];
const label = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

export function ReminderSettingsScreen({ navigation }: SettingsStackScreenProps<'ReminderSettings'>) {
  const theme = useAppTheme();
  const { enabled, hour, sound } = useReminderStore((s) => s.preferences);
  const [allowed, setAllowed] = useState(true);
  const [battery, setBattery] = useState({ optimized: false, hasOwnManager: false });

  useEffect(() => {
    const check = () => {
      areNotificationsAllowed().then(setAllowed, () => undefined);
      batteryLimits().then(setBattery, () => undefined);
    };
    check();
    // The user may come back from the system settings
    const subscription = AppState.addEventListener('change', check);
    return () => subscription.remove();
  }, []);

  const test = async () => {
    const shown = await showTestReminder(sound).catch(() => false);
    setAllowed(shown);
    if (!shown) Alert.alert('Could not show it', 'Allow notifications for ApplyAlert in your phone settings, then try again.');
  };

  return (
    <ScreenContainer testID="reminder-settings-screen">
      <ScrollView contentContainerStyle={styles.content}>
        <ScreenHeader
          title="Reminders"
          description="We remind you 14, 7, 5, 3 and 1 days before each deadline, and on the day itself. You can choose other days on each opportunity. Reminders stop when you mark it as applied."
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

            <Typography variant="heading3" style={styles.timeLabel}>Sound for the last 5, 3 and 1 days</Typography>
            <SegmentedControl
              options={SOUNDS.map(({ key, label: text }) => ({ key, label: text, testID: `sound-${key}` }))}
              value={sound}
              onChange={(key) => setReminderPreferences({ sound: key })}
            />
            <Typography variant="bodySmall" color={theme.colors.textSecondary} style={styles.note}>
              {`${SOUNDS.find(({ key }) => key === sound)?.note} On silent, your phone stays silent.`}
            </Typography>
            <Button testID="test-reminder" variant="outline" title="Test a reminder now" Icon={BellRing} onPress={test} />

            {(battery.optimized || battery.hasOwnManager) && (
              <Card style={styles.battery}>
                <Typography variant="subtitle">Reminders come late or not at all?</Typography>
                <Typography variant="body" color={theme.colors.textSecondary}>
                  {battery.optimized
                    ? 'Some phones hold reminders back to save battery. In the battery settings, find ApplyAlert and choose "Don\'t optimize" or "Unrestricted".'
                    : 'Some phones stop apps in the background. Allow ApplyAlert to start by itself.'}
                </Typography>
                {battery.optimized && <Button compact variant="secondary" title="Open battery settings" onPress={() => { openBatterySettings(); }} />}
                {battery.hasOwnManager && <Button compact variant="secondary" title="Allow it to start by itself" onPress={() => { openPhoneManager(); }} />}
              </Card>
            )}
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
  note: { paddingHorizontal: 6, paddingTop: 10, paddingBottom: 14 },
  battery: { marginTop: 24, gap: 12 },
  hour: { borderRadius: 16, paddingHorizontal: 18, minHeight: 48, justifyContent: 'center' },
});
