import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { opportunityRepository } from '../../data/repository';
import { useExtrasStore } from '../../data/extras/extrasStore';
import { useReminderStore } from '../../data/reminders/reminderStore';
import { checkInitialNotification, refreshReminders } from './NotificationScheduler';

/** Reschedules reminders when anything relevant changes and opens tapped ones. */
export function ReminderCoordinator() {
  const navigation = useNavigation<any>();
  const preferences = useReminderStore((s) => s.preferences);
  const extras = useExtrasStore((s) => s.extras);
  const openedId = useReminderStore((s) => s.openedOpportunityId);

  useEffect(() => {
    refreshReminders();
  }, [preferences, extras]);

  useEffect(() => {
    checkInitialNotification().catch(() => undefined);
    const unsubscribe = opportunityRepository.onChange(() => {
      refreshReminders();
    });
    // Covers timezone changes and reminders beyond the scheduling limit
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshReminders();
    });
    return () => {
      unsubscribe();
      appState.remove();
    };
  }, []);

  useEffect(() => {
    if (!openedId) return;
    useReminderStore.setState({ openedOpportunityId: null });
    navigation.navigate('Home', { screen: 'OpportunityDetail', params: { id: openedId }, initial: false });
  }, [openedId, navigation]);

  return null;
}
