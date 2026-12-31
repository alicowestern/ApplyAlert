/** What happens to an opportunity after its deadline: a question, then a list, then it is deleted. */

import type { Opportunity } from '@applyalert/contracts';
import { isActionableDeadline, isExpired } from './deadline-utils';

/** How long Home keeps asking "Did you apply?". */
export const ASK_DAYS = 7;
export const DELETE_AFTER_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export const isWaiting = ({ status }: Opportunity) => status === 'SAVED' || status === 'PREPARING';

/** Missed or skipped. Applied and archived ones are never "past", so they are never deleted. */
export function isPast(opportunity: Opportunity, now: Date = new Date()): boolean {
  return opportunity.status === 'SKIPPED' || (isWaiting(opportunity) && isExpired(opportunity.deadline, now));
}

/** @param pastSince When this phone first saw that the deadline had passed. */
export function asksIfApplied(opportunity: Opportunity, pastSince: number | undefined, now: Date = new Date()): boolean {
  if (!isWaiting(opportunity) || !isPast(opportunity, now)) return false;
  return pastSince === undefined || now.getTime() - pastSince < ASK_DAYS * DAY_MS;
}

/** Null when it stays: not past, or without a date that proves it is over. */
export function daysUntilDeleted(opportunity: Opportunity, pastSince: number | undefined, now: Date = new Date()): number | null {
  const over = isActionableDeadline(opportunity.deadline) && isExpired(opportunity.deadline, now);
  if (!over || !isPast(opportunity, now)) return null;
  if (pastSince === undefined) return DELETE_AFTER_DAYS;
  return Math.max(0, DELETE_AFTER_DAYS - Math.floor((now.getTime() - pastSince) / DAY_MS));
}
