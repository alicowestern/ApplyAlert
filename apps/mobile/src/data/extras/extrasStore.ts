/**
 * Things about an opportunity that are kept only on this phone: its checklist
 * and when to be reminded. The server does not store these yet.
 */

import { createMMKV } from 'react-native-mmkv';
import { create } from 'zustand';
import type { Opportunity } from '@applyalert/contracts';
import { startingChecklist, type ChecklistItem } from '../../domain/checklist';

export interface OpportunityExtras {
  /** Missing until the user changes something; see startingChecklist. */
  checklist?: ChecklistItem[];
  /** Days before the deadline. Missing means the default days. */
  reminderDays?: number[];
  /** From "Tonight" on a notification. */
  snoozedUntil?: number;
  /** When this phone first saw that the deadline had passed. */
  pastSince?: number;
}

export type AllExtras = Readonly<Record<string, OpportunityExtras>>;

const KEY = 'extras';
const storage = createMMKV({ id: 'applyalert-extras' });

/** Before 5 days could be chosen, "all days" was saved as this list. */
const OLD_ALL_DAYS = '[14,7,3,1]';
const DAYS_UPDATED = 'days-updated';

function load(): AllExtras {
  try {
    const saved = storage.getString(KEY);
    const extras = (saved ? JSON.parse(saved) : {}) as Record<string, OpportunityExtras>;
    if (!storage.getString(DAYS_UPDATED)) {
      for (const item of Object.values(extras)) {
        if (JSON.stringify(item.reminderDays) === OLD_ALL_DAYS) delete item.reminderDays;
      }
      storage.set(KEY, JSON.stringify(extras));
      storage.set(DAYS_UPDATED, 'yes');
    }
    return extras;
  } catch {
    // Fall through to nothing saved
  }
  return {};
}

export const useExtrasStore = create<{ extras: AllExtras }>(() => ({ extras: load() }));

function save(extras: AllExtras): void {
  storage.set(KEY, JSON.stringify(extras));
  useExtrasStore.setState({ extras });
}

export function updateExtras(id: string, changes: OpportunityExtras): void {
  const { extras } = useExtrasStore.getState();
  save({ ...extras, [id]: { ...extras[id], ...changes } });
}

export function removeExtras(id: string): void {
  const { [id]: removed, ...rest } = useExtrasStore.getState().extras;
  if (removed) save(rest);
}

export const clearExtras = () => save({});

export function checklistOf(opportunity: Opportunity, extras: OpportunityExtras | undefined): ChecklistItem[] {
  return extras?.checklist ?? startingChecklist(opportunity);
}
