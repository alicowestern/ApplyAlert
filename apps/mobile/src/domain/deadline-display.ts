/** How deadlines are worded and coloured on screen, in notifications and in widgets. */

import type { Deadline, Opportunity } from '@applyalert/contracts';
import { classifyDeadline } from './deadline-classification';
import { getLocalToday, parseLocalDate } from './deadline-utils';
import { typeLabel } from './opportunity-type';

export type DeadlineTone = 'urgent' | 'soon' | 'later' | 'neutral';

export function deadlineTone(deadline: Deadline, now: Date = new Date()): DeadlineTone {
  switch (classifyDeadline(deadline, now)) {
    case 'OVERDUE':
    case 'TODAY':
    case 'URGENT':
      return 'urgent';
    case 'SOON':
      return 'soon';
    case 'UPCOMING':
      return 'later';
    default:
      return 'neutral';
  }
}

/** The deadline's calendar day on this phone, or null when it has none. */
export function deadlineDay(deadline: Deadline): Date | null {
  const iso = deadline.localDate ?? (deadline.utcInstant && getLocalToday(new Date(deadline.utcInstant)));
  return iso ? parseLocalDate(iso) : null;
}

export const weekday = (date: Date) => date.toLocaleDateString([], { weekday: 'long' });
export const shortDate = (date: Date) => date.toLocaleDateString([], { month: 'short', day: 'numeric' });
export const monthName = (date: Date) => date.toLocaleDateString([], { month: 'short' });

/** "Job at Riverside Health" */
export function kindAndOrganization({ opportunityType, organization }: Opportunity): string {
  if (opportunityType === 'OTHER') return organization ?? 'Other';
  return organization ? `${typeLabel(opportunityType)} at ${organization}` : typeLabel(opportunityType);
}

export function daysLabel(days: number): string {
  if (days === 0) return 'Today';
  if (days < 0) return 'Passed';
  return days === 1 ? '1 day' : `${days} days`;
}

/** "4 deadlines ahead, 2 of them this week" */
export function deadlinesAhead(days: readonly number[]): string {
  if (days.length === 0) return 'No deadlines ahead';
  const thisWeek = days.filter((d) => d <= 7).length;
  const total = days.length === 1 ? '1 deadline ahead' : `${days.length} deadlines ahead`;
  if (thisWeek === 0) return total;
  if (thisWeek === days.length) return `${total}, ${days.length === 1 ? '' : 'all '}this week`;
  return `${total}, ${thisWeek} of them this week`;
}
