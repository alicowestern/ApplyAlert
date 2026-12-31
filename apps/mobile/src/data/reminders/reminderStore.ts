import { createMMKV } from 'react-native-mmkv';
import { create } from 'zustand';
import type { ReminderPreferences } from '../../domain/reminder-plan';

const KEY = 'preferences';
const storage = createMMKV({ id: 'applyalert-reminders' });

const DEFAULTS: ReminderPreferences = { enabled: true, hour: 9, sound: 'voice' };

function load(): ReminderPreferences {
  try {
    const saved = storage.getString(KEY);
    if (saved) return { ...DEFAULTS, ...(JSON.parse(saved) as Partial<ReminderPreferences>) };
  } catch {
    // Fall through to defaults
  }
  return DEFAULTS;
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
