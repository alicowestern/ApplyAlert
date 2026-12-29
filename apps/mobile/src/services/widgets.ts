import { NativeModules } from 'react-native';
import type { Opportunity } from '@applyalert/contracts';
import { deadlineDay } from '../domain/deadline-display';
import { getLocalToday, isActionableDeadline } from '../domain/deadline-utils';

/** Android only; missing elsewhere. */
const native = NativeModules.ApplyAlertWidgets as { setDeadlines(json: string): void } | undefined;

/** Gives the home screen widgets the deadlines to show. They count the days themselves. */
export function updateWidgets(opportunities: readonly Opportunity[]): void {
  native?.setDeadlines(JSON.stringify(widgetDeadlines(opportunities)));
}

export function widgetDeadlines(opportunities: readonly Opportunity[], now: Date = new Date()) {
  const today = getLocalToday(now);
  return opportunities
    .filter((o) => (o.status === 'SAVED' || o.status === 'PREPARING') && isActionableDeadline(o.deadline))
    .flatMap((o) => {
      const day = deadlineDay(o.deadline);
      return day ? [{ id: o.id, title: o.title, date: getLocalToday(day) }] : [];
    })
    .filter(({ date }) => date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 20); // Enough to stay useful when the app isn't opened for a while
}
