/**
 * Decides when to remind the user about each opportunity.
 *
 * Pure function of the saved opportunities, so the full plan can be recomputed
 * at any time and compared with what is scheduled on the device.
 */

import type { Deadline, Opportunity } from '@applyalert/contracts';
import { parseLocalDate } from './deadline-utils';

const DAYS_BEFORE = [30, 14, 7, 3, 1, 0] as const;
/** iOS allows 64 pending notifications per app; the soonest ones matter most. */
export const MAX_PLANNED = 60;
const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

export interface ReminderPreferences {
  enabled: boolean;
  /** Local hour of day (0-23) for reminders. */
  hour: number;
}

export interface PlannedReminder {
  /** Stable, so rescheduling replaces instead of duplicating. */
  id: string;
  opportunityId: string;
  timestamp: number;
  title: string;
  body: string;
}

export function planReminders(
  opportunities: readonly Opportunity[],
  preferences: ReminderPreferences,
  now: Date = new Date(),
): PlannedReminder[] {
  if (!preferences.enabled) return [];

  return opportunities
    .filter((o) => (o.status === 'SAVED' || o.status === 'PREPARING') && o.deadline.userConfirmed)
    .flatMap((o) =>
      DAYS_BEFORE.flatMap((days) => {
        const timestamp = reminderTime(o.deadline, days, preferences.hour);
        if (timestamp === null || timestamp <= now.getTime()) return [];
        return [
          { id: `${o.id}:${days}`, opportunityId: o.id, timestamp, title: titleFor(days), body: bodyFor(o) },
        ];
      }),
    )
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(0, MAX_PLANNED);
}

function reminderTime(deadline: Deadline, daysBefore: number, hour: number): number | null {
  let day: Date | null = null;
  let instant: number | null = null;

  if (deadline.kind === 'DATE_ONLY' && deadline.localDate) {
    day = parseLocalDate(deadline.localDate);
  } else if (deadline.kind === 'EXACT_INSTANT' && deadline.utcInstant) {
    // The calendar day on this phone, which may differ from the source's timezone
    day = new Date(deadline.utcInstant);
    instant = day.getTime();
  }
  if (!day) return null;

  // Calendar arithmetic in local time keeps the hour right across clock changes
  const time = new Date(day.getFullYear(), day.getMonth(), day.getDate() - daysBefore, hour).getTime();
  // On the last day, leave time to act when the deadline is early in the day
  return instant !== null && daysBefore === 0 ? Math.min(time, instant - TWO_HOURS_MS) : time;
}

function titleFor(days: number): string {
  if (days === 0) return 'Deadline today';
  return days === 1 ? 'Deadline tomorrow' : `${days} days left to apply`;
}

function bodyFor({ title, organization }: Opportunity): string {
  return organization ? `${title} – ${organization}` : title;
}
