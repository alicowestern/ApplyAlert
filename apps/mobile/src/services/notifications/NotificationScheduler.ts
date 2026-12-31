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
import { planReminders, tonight, type PlannedReminder, type ReminderSound } from '../../domain/reminder-plan';
import { opportunityKeys } from '../../data/hooks/queryKeys';
import { queryClient } from '../../data/queryClient';
import { opportunityService } from '../../data/services/OpportunityService';

const TONIGHT = 'tonight';
const APPLIED = 'applied';
const NOT_APPLIED = 'not-applied';
/** Shown at once, to hear the sound. It belongs to no opportunity. */
const TEST_ID = 'test-reminder';

/**
 * Android fixes a channel's sound when it is created, so each sound has its own.
 * A new recording needs a new channel ID. The files are in android/.../res/raw
 * and are all shorter than 30 seconds; Android plays them once.
 */
const CHANNELS = {
  // Without vibration too: Android allows one alert per second, and this one must not use it up
  quiet: { id: 'reminders-quiet', name: 'More reminders at the same time', sound: undefined },
  normal: { id: 'reminders-normal', name: 'Reminders', sound: 'default' },
  ring: { id: 'reminders-ring', name: 'Last days: ring', sound: 'reminder_ring' },
  voice5: { id: 'reminders-voice-5', name: 'Voice: 5 days left', sound: 'reminder_voice_5' },
  voice3: { id: 'reminders-voice-3', name: 'Voice: 3 days left', sound: 'reminder_voice_3' },
  voice1: { id: 'reminders-voice-1', name: 'Voice: last day tomorrow', sound: 'reminder_voice_1' },
} as const;
/** From before version 4. It had no sound at all. */
const OLD_CHANNEL = 'opportunity-reminders';
type Channel = (typeof CHANNELS)[keyof typeof CHANNELS];

function channelFor({ quiet, loudDays }: Pick<PlannedReminder, 'quiet' | 'loudDays'>, sound: ReminderSound): Channel {
  if (quiet) return CHANNELS.quiet;
  if (loudDays === null || sound === 'normal') return CHANNELS.normal;
  if (sound === 'ring') return CHANNELS.ring;
  return CHANNELS[`voice${loudDays}` as 'voice5' | 'voice3' | 'voice1'] ?? CHANNELS.ring;
}

async function createChannels(channels: Iterable<Channel>): Promise<void> {
  for (const { id, name, sound } of new Set(channels)) {
    await notifee.createChannel({ id, name, sound, vibration: sound !== undefined, importance: AndroidImportance.HIGH });
  }
}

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

  const { preferences } = useReminderStore.getState();
  const plan = planReminders(
    stored.value,
    preferences,
    new Date(),
    useExtrasStore.getState().extras,
  );
  if (plan.length > 0) await askForPermissionOnce();

  const scheduled = new Map(
    (await notifee.getTriggerNotifications()).map(({ notification, trigger }) => [
      notification.id ?? '',
      signature((trigger as TimestampTrigger).timestamp, notification.title, notification.body, notification.android?.channelId),
    ]),
  );
  const planned = new Set(plan.map((r) => r.id));
  const obsolete = [...scheduled.keys()].filter((id) => !planned.has(id));
  if (obsolete.length > 0) await notifee.cancelTriggerNotifications(obsolete);

  const changed = plan
    .map((reminder) => ({ reminder, channel: channelFor(reminder, preferences.sound) }))
    .filter(({ reminder: r, channel }) => scheduled.get(r.id) !== signature(r.timestamp, r.title, r.body, channel.id));
  await createChannels(changed.map(({ channel }) => channel));
  for (const { reminder, channel } of changed) await schedule(reminder, channel);
  // Every reminder now uses another channel, so this one would only clutter the phone's settings
  if (changed.length > 0) await notifee.deleteChannel(OLD_CHANNEL);
}

function signature(timestamp: number, title?: string, body?: string, channelId?: string): string {
  return JSON.stringify([timestamp, title, body, channelId]);
}

const button = (title: string, id: string) => ({ title, pressAction: { id } });

function buttonsFor({ kind, hasChecklist }: PlannedReminder) {
  if (kind === 'after') return [button('Yes, I applied', APPLIED), button('No', NOT_APPLIED)];
  const open = { title: hasChecklist ? 'Open checklist' : 'Open', pressAction: { id: 'open', launchActivity: 'default' } };
  if (kind === 'check') return [open];
  return [open, button('Tonight', TONIGHT), button('I applied', APPLIED)];
}

const LOOK = { smallIcon: 'ic_notification', color: '#0B7462' };

async function schedule(reminder: PlannedReminder, channel: Channel): Promise<void> {
  await notifee.createTriggerNotification(
    {
      id: reminder.id,
      title: reminder.title,
      body: reminder.body,
      data: { opportunityId: reminder.opportunityId },
      android: {
        ...LOOK,
        channelId: channel.id,
        pressAction: { id: 'default' },
        style: { type: AndroidStyle.BIGTEXT, text: reminder.body },
        actions: buttonsFor(reminder),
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

/** Shows a reminder now, the way it looks and sounds 3 days before a deadline. False if the phone blocks it. */
export async function showTestReminder(sound: ReminderSound): Promise<boolean> {
  const { authorizationStatus } = await notifee.requestPermission();
  if (authorizationStatus !== AuthorizationStatus.AUTHORIZED) return false;
  const channel = channelFor({ quiet: false, loudDays: 3 }, sound);
  await createChannels([channel]);
  // Showing it again with the same ID would not always ring again
  await notifee.cancelDisplayedNotification(TEST_ID);
  await notifee.displayNotification({
    id: TEST_ID,
    title: '3 days left to apply',
    body: 'This is a test. Your reminders will look and sound like this.',
    android: { ...LOOK, channelId: channel.id, pressAction: { id: 'default' } },
  });
  return true;
}

/** Settings that let a phone hold reminders back to save battery. */
export async function batteryLimits(): Promise<{ optimized: boolean; hasOwnManager: boolean }> {
  const [optimized, manager] = await Promise.all([notifee.isBatteryOptimizationEnabled(), notifee.getPowerManagerInfo()]);
  return { optimized, hasOwnManager: !!manager.activity };
}
export const openBatterySettings = () => notifee.openBatteryOptimizationSettings();
export const openPhoneManager = () => notifee.openPowerManagerSettings();

export const openNotificationSettings = () => notifee.openNotificationSettings();

export async function handleNotificationEvent({ type, detail }: Event): Promise<void> {
  const id = detail.notification?.data?.opportunityId;
  if (typeof id !== 'string') return;
  const pressed = type === EventType.ACTION_PRESS ? detail.pressAction?.id : undefined;
  if (pressed === TONIGHT) {
    await remindTonight(id, detail.notification?.id);
  } else if (pressed === APPLIED || pressed === NOT_APPLIED) {
    await answer(id, pressed === APPLIED ? 'APPLIED' : 'SKIPPED', detail.notification?.id);
  } else if (type === EventType.PRESS || type === EventType.ACTION_PRESS) {
    useReminderStore.setState({ openedOpportunityId: id });
    // Android removes a notification when it is tapped, but not when its button is
    if (type === EventType.ACTION_PRESS && detail.notification?.id) {
      await notifee.cancelDisplayedNotification(detail.notification.id);
    }
  }
}

/** Changing the status also cancels the reminders that are left. */
async function answer(id: string, status: 'APPLIED' | 'SKIPPED', notificationId: string | undefined): Promise<void> {
  const changed = await opportunityService.updateStatus(id, status);
  if (!changed.ok) console.warn('Could not save the answer', changed.error);
  await refreshReminders();
  // The app may be open behind the notification
  queryClient.invalidateQueries({ queryKey: opportunityKeys.all });
  if (notificationId) await notifee.cancelDisplayedNotification(notificationId);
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
