import { createMMKV } from 'react-native-mmkv';
import { create } from 'zustand';
import type { ReminderPreferences } from '../../domain/reminder-plan';

const KEY = 'preferences';
const storage = createMMKV({ id: 'applyalert-reminders' });

function load(): ReminderPreferences {
  try {
    const saved = storage.getString(KEY);
    if (saved) return JSON.parse(saved) as ReminderPreferences;
  } catch {
    // Fall through to defaults
  }
  return { enabled: true, hour: 9 };
}

interface ReminderState {
  preferences: ReminderPreferences;
  /** Set when a notification is tapped, until the app has navigated there. */
  openedOpportunityId: string | null;
}

export const useReminderStore = create<ReminderState>(() => ({
  preferences: load(),
  openedOpportunityId: null,
}));

export function setReminderPreferences(changes: Partial<ReminderPreferences>): void {
  const preferences = { ...useReminderStore.getState().preferences, ...changes };
  storage.set(KEY, JSON.stringify(preferences));
  useReminderStore.setState({ preferences });
}
