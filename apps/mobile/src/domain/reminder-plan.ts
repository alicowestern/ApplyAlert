/**
 * Decides when to remind the user about each opportunity.
 *
 * Pure function of the saved opportunities, so the full plan can be recomputed
 * at any time and compared with what is scheduled on the device.
 */

import type { Deadline, Opportunity } from '@applyalert/contracts';
import type { AllExtras } from '../data/extras/extrasStore';
import { itemsLeft, leftToDo, startingChecklist } from './checklist';
import { shortDate, weekday } from './deadline-display';
import { parseLocalDate } from './deadline-utils';

/** The days to choose from. All of them are on until the user picks some. */
export const REMINDER_DAYS: readonly number[] = [14, 7, 3, 1];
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
  /** Whether there is a checklist worth opening from the notification. */
  hasChecklist: boolean;
}

export function planReminders(
  opportunities: readonly Opportunity[],
  preferences: ReminderPreferences,
  now: Date = new Date(),
  extras: AllExtras = {},
): PlannedReminder[] {
  if (!preferences.enabled) return [];

  return opportunities
    .filter((o) => (o.status === 'SAVED' || o.status === 'PREPARING') && o.deadline.userConfirmed)
    .flatMap((o) => {
      const { checklist = startingChecklist(o), reminderDays = REMINDER_DAYS, snoozedUntil } = extras[o.id] ?? {};
      const left = itemsLeft(checklist);
      const plan = (key: number | 'tonight', timestamp: number | null, days: number): PlannedReminder[] =>
        timestamp === null || timestamp <= now.getTime()
          ? []
          : [{
              id: `${o.id}:${key}`,
              opportunityId: o.id,
              timestamp,
              title: titleFor(days),
              body: bodyFor(o, days, left),
              hasChecklist: left > 0,
            }];

      // The last day is always included: it is the final chance to apply
      const planned = [...reminderDays, 0].flatMap((days) =>
        plan(days, reminderTime(o.deadline, days, preferences.hour), days));
      const daysLeft = snoozedUntil ? daysFrom(new Date(snoozedUntil), o.deadline) : null;
      if (snoozedUntil && daysLeft !== null && daysLeft >= 0) planned.push(...plan('tonight', snoozedUntil, daysLeft));
      return planned;
    })
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(0, MAX_PLANNED);
}

/** The deadline's calendar day on this phone, which may differ from the source's timezone. */
function dayAndInstant(deadline: Deadline): { day: Date | null; instant: number | null } {
  if (deadline.kind === 'DATE_ONLY' && deadline.localDate) {
    return { day: parseLocalDate(deadline.localDate), instant: null };
  }
  if (deadline.kind === 'EXACT_INSTANT' && deadline.utcInstant) {
    const day = new Date(deadline.utcInstant);
    return { day, instant: day.getTime() };
  }
  return { day: null, instant: null };
}

function daysFrom(date: Date, deadline: Deadline): number | null {
  const { day, instant } = dayAndInstant(deadline);
  if (!day || (instant !== null && instant <= date.getTime())) return null;
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const end = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  return Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000));
}

/**
 * When "Remind me tonight" should fire: 20:00, or in two hours when it is
 * already evening, but always before the deadline itself.
 */
export function tonight(deadline: Deadline, now: Date = new Date()): number {
  const evening = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20).getTime();
  const wanted = evening - now.getTime() > 30 * 60 * 1000 ? evening : now.getTime() + TWO_HOURS_MS;
  const { day, instant } = dayAndInstant(deadline);
  if (!day) return wanted;
  const end = instant ?? new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime();
  return Math.min(wanted, end - 30 * 60 * 1000);
}

function reminderTime(deadline: Deadline, daysBefore: number, hour: number): number | null {
  const { day, instant } = dayAndInstant(deadline);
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

function bodyFor({ title, deadline }: Opportunity, days: number, left: number): string {
  const { day } = dayAndInstant(deadline);
  let when = 'soon';
  if (days === 0) when = 'today';
  else if (day) when = days <= 6 ? weekday(day) : shortDate(day);
  const closes = `${title} closes ${when}.`;
  return left > 0 ? `${closes} You have ${leftToDo(left)}.` : closes;
}
