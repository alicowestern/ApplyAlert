/**
 * Keeps the phone's scheduled notifications equal to the reminder plan.
 *
 * Android's AlarmManager (via the library) fires them without the app running,
 * offline, and after a reboot. Inexact alarms avoid the special exact-alarm
 * permission; Android may deliver up to an hour late.
 */

import notifee, {
  AlarmType,
  AndroidImportance,
  AndroidStyle,
  AuthorizationStatus,
  EventType,
  TriggerType,
  type Event,
  type TimestampTrigger,
} from 'react-native-notify-kit';
import { updateWidgets } from '../widgets';
import { opportunityRepository } from '../../data/repository';
import { useReminderStore } from '../../data/reminders/reminderStore';
import { updateExtras, useExtrasStore } from '../../data/extras/extrasStore';
import { planReminders, tonight, type PlannedReminder } from '../../domain/reminder-plan';

const CHANNEL_ID = 'opportunity-reminders';
const TONIGHT = 'tonight';

let running: Promise<void> | null = null;
let rerun = false;

/** Safe to call often; overlapping calls collapse into one more run. */
export function refreshReminders(): Promise<void> {
  if (running) {
    rerun = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        rerun = false;
        await reconcile();
      } while (rerun);
    } catch (e) {
      console.warn('Could not update reminders', e);
    } finally {
      running = null;
    }
  })();
  return running;
}

async function reconcile(): Promise<void> {
  const stored = await opportunityRepository.listAll();
  // A failed read must not look like "no opportunities" and cancel everything
  if (!stored.ok) return;

  // The widgets show the same opportunities, so they change at the same moments
  updateWidgets(stored.value);

  const plan = planReminders(
    stored.value,
    useReminderStore.getState().preferences,
    new Date(),
    useExtrasStore.getState().extras,
  );
  if (plan.length > 0) await askForPermissionOnce();

  const scheduled = new Map(
    (await notifee.getTriggerNotifications()).map(({ notification, trigger }) => [
      notification.id ?? '',
      signature((trigger as TimestampTrigger).timestamp, notification.title, notification.body),
    ]),
  );
  const planned = new Set(plan.map((r) => r.id));
  const obsolete = [...scheduled.keys()].filter((id) => !planned.has(id));
  if (obsolete.length > 0) await notifee.cancelTriggerNotifications(obsolete);

  const changed = plan.filter((r) => scheduled.get(r.id) !== signature(r.timestamp, r.title, r.body));
  if (changed.length === 0) return;
  await notifee.createChannel({
    id: CHANNEL_ID,
    name: 'Deadline reminders',
    description: 'Reminders before your application deadlines',
    importance: AndroidImportance.HIGH,
  });
  for (const reminder of changed) await schedule(reminder);
}

function signature(timestamp: number, title?: string, body?: string): string {
  return JSON.stringify([timestamp, title, body]);
}

async function schedule(reminder: PlannedReminder): Promise<void> {
  await notifee.createTriggerNotification(
    {
      id: reminder.id,
      title: reminder.title,
      body: reminder.body,
      data: { opportunityId: reminder.opportunityId },
      android: {
        channelId: CHANNEL_ID,
        smallIcon: 'ic_notification',
        color: '#0B7462',
        pressAction: { id: 'default' },
        style: { type: AndroidStyle.BIGTEXT, text: reminder.body },
        actions: [
          {
            title: reminder.hasChecklist ? 'Open checklist' : 'Open',
            pressAction: { id: 'open', launchActivity: 'default' },
          },
          { title: 'Remind me tonight', pressAction: { id: TONIGHT } },
        ],
      },
    },
    {
      type: TriggerType.TIMESTAMP,
      timestamp: reminder.timestamp,
      alarmManager: { type: AlarmType.SET_AND_ALLOW_WHILE_IDLE },
    },
  );
}

/** Asked when the first reminder is planned, so the reason is obvious. */
async function askForPermissionOnce(): Promise<void> {
  const { authorizationStatus } = await notifee.getNotificationSettings();
  if (authorizationStatus !== AuthorizationStatus.AUTHORIZED && !askedThisSession) {
    askedThisSession = true;
    await notifee.requestPermission(); // Android itself stops showing this after two refusals
  }
}
let askedThisSession = false;

export async function areNotificationsAllowed(): Promise<boolean> {
  const { authorizationStatus } = await notifee.getNotificationSettings();
  return authorizationStatus === AuthorizationStatus.AUTHORIZED;
}

export const openNotificationSettings = () => notifee.openNotificationSettings();

export async function handleNotificationEvent({ type, detail }: Event): Promise<void> {
  const id = detail.notification?.data?.opportunityId;
  if (typeof id !== 'string') return;
  if (type === EventType.ACTION_PRESS && detail.pressAction?.id === TONIGHT) {
    await remindTonight(id, detail.notification?.id);
  } else if (type === EventType.PRESS || type === EventType.ACTION_PRESS) {
    useReminderStore.setState({ openedOpportunityId: id });
    // Android removes a notification when it is tapped, but not when its button is
    if (type === EventType.ACTION_PRESS && detail.notification?.id) {
      await notifee.cancelDisplayedNotification(detail.notification.id);
    }
  }
}

async function remindTonight(id: string, notificationId: string | undefined): Promise<void> {
  const stored = await opportunityRepository.getById(id);
  if (stored.ok && stored.value) {
    updateExtras(id, { snoozedUntil: tonight(stored.value.deadline) });
    await refreshReminders();
  }
  if (notificationId) await notifee.cancelDisplayedNotification(notificationId);
}

/** Must run at startup, outside React: Android may start only the JS for this. */
export function registerNotificationHandlers(): void {
  notifee.onBackgroundEvent(handleNotificationEvent);
  notifee.onForegroundEvent((event) => {
    handleNotificationEvent(event).catch((e) => console.warn('Could not handle a notification', e));
  });
}

/** For a tap that started the app from scratch. */
export async function checkInitialNotification(): Promise<void> {
  const initial = await notifee.getInitialNotification();
  if (initial) await handleNotificationEvent({ type: EventType.PRESS, detail: { notification: initial.notification } });
}
