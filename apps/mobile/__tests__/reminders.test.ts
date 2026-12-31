import notifee, { EventType } from 'react-native-notify-kit';
import type { Deadline, Opportunity } from '@applyalert/contracts';
import { zonedTimeToUtc } from '../src/domain/deadline-utils';
import { MAX_PLANNED, planReminders, tonight, type PlannedReminder, type ReminderPreferences } from '../src/domain/reminder-plan';
import { opportunityRepository } from '../src/data/repository';
import { setReminderPreferences } from '../src/data/reminders/reminderStore';
import { handleNotificationEvent, refreshReminders, showTestReminder } from '../src/services/notifications/NotificationScheduler';

const now = new Date(2026, 9, 1, 12); // Local time, so results don't depend on the test machine
const prefs: ReminderPreferences = { enabled: true, hour: 9, sound: 'voice' };
/** The question on the day after has its own test. */
const beforeDeadline = (plan: PlannedReminder[]) => plan.filter((r) => r.kind === 'deadline');
const at = (month: number, day: number, hour = 9) => new Date(2026, month - 1, day, hour).getTime();

function opportunity(n: number, deadline: Partial<Deadline>, extra: Partial<Opportunity> = {}): Opportunity {
  const created = '2026-10-01T00:00:00.000Z';
  return {
    id: `7f1f1c7e-3c55-4c39-9a1c-${String(n).padStart(12, '0')}`, title: `Grant ${n}`, organization: null,
    opportunityType: 'GRANT', summary: null, location: null, funding: null, applicationUrl: null, status: 'SAVED',
    source: { type: 'MANUAL', url: null, rawText: null, fileName: null, mimeType: null, fileRef: null, importedAt: created },
    deadline: {
      kind: 'DATE_ONLY', originalText: null, localDate: '2026-12-01', localTime: null, timezone: null,
      utcInstant: null, confidence: 1, userConfirmed: true, evidence: null, alternativeCandidates: [], ...deadline,
    },
    createdAt: created, updatedAt: created, appliedAt: null, archivedAt: null, ...extra,
  };
}

describe('planReminders', () => {
  it('uses the local hour on calendar days before the deadline', () => {
    expect(planReminders([opportunity(1, {})], prefs, now).map((r) => [r.timestamp, r.loudDays, r.kind])).toEqual([
      [at(11, 17), null, 'deadline'], [at(11, 24), null, 'deadline'], [at(11, 26), 5, 'deadline'],
      [at(11, 28), 3, 'deadline'], [at(11, 30), 1, 'deadline'], [at(12, 1), null, 'deadline'], [at(12, 2), null, 'after'],
    ]);
  });

  it('lets only the most urgent of several reminders sound at the same moment', () => {
    const plan = planReminders([opportunity(1, { localDate: '2026-12-03' }), opportunity(2, {})], prefs, now);
    expect(plan.filter((r) => r.timestamp === at(11, 28)).map((r) => [r.loudDays, r.quiet])).toEqual([[3, false], [5, true]]);
  });

  it('asks a few times about a missing date, and quotes what the page said', () => {
    const vague = (extra: Partial<Deadline>) =>
      planReminders([opportunity(1, { kind: 'NONE_STATED', localDate: null, ...extra })], prefs, now);
    const plan = vague({ evidence: 'early December or early January' });
    const saved = new Date('2026-10-01T00:00:00.000Z');
    const inWeeks = (weeks: number) => new Date(saved.getFullYear(), saved.getMonth(), saved.getDate() + weeks * 7, 9).getTime();
    expect(plan.map((r) => r.timestamp)).toEqual([2, 4, 8].map(inWeeks));
    expect(plan[0]).toMatchObject({ kind: 'check', title: 'Is the deadline known now?' });
    expect(plan[0]!.body).toContain('“early December or early January”');
    expect(vague({ kind: 'ROLLING' })).toEqual([]);
  });

  it('uses the days chosen for an opportunity, and always the last day', () => {
    const item = opportunity(1, {});
    const plan = planReminders([item], prefs, now, { [item.id]: { reminderDays: [7] } });
    expect(beforeDeadline(plan).map((r) => r.timestamp)).toEqual([at(11, 24), at(12, 1)]);
  });

  it('says when it closes and what is left to do', () => {
    const item = opportunity(1, {}, { summary: 'Documents to prepare\n• CV' });
    const bodies = (checklist?: { title: string; done: boolean }[]) =>
      planReminders([item], prefs, now, { [item.id]: { checklist } }).map((r) => r.body);
    expect(bodies()[3]).toBe('Grant 1 closes Tuesday. You have 2 things left to do.');
    expect(bodies([{ title: 'CV', done: true }])).toContain('Grant 1 closes today.');
  });

  it('adds a reminder for tonight, before the deadline itself', () => {
    const item = opportunity(1, { localDate: '2026-10-01' });
    const snoozed = (time: number) => planReminders([item], prefs, now, { [item.id]: { snoozedUntil: time } });
    expect(tonight(item.deadline, now)).toBe(at(10, 1, 20));
    expect(beforeDeadline(snoozed(at(10, 1, 20))).map((r) => [r.timestamp, r.title])).toEqual([[at(10, 1, 20), 'Deadline today']]);
    expect(beforeDeadline(snoozed(at(10, 2, 1)))).toEqual([]);
    expect(tonight(item.deadline, new Date(2026, 9, 1, 23))).toBe(at(10, 1, 23) + 30 * 60 * 1000);
  });

  it('skips times that have passed', () => {
    const plan = planReminders([opportunity(1, { localDate: '2026-10-02' })], prefs, now);
    expect(plan.map((r) => r.title)).toEqual(['Deadline today', 'Did you apply?']);
  });

  it('moves the last reminder before an early exact deadline', () => {
    const exact = (hour: number) =>
      beforeDeadline(planReminders(
        [opportunity(1, { kind: 'EXACT_INSTANT', utcInstant: new Date(at(12, 1, hour)).toISOString() })], prefs, now,
      )).at(-1)?.timestamp;
    expect(exact(17)).toBe(at(12, 1, 9));
    expect(exact(8)).toBe(at(12, 1, 6));
  });

  it.each([
    ['applied', opportunity(1, {}, { status: 'APPLIED' })],
    ['skipped', opportunity(1, {}, { status: 'SKIPPED' })],
    ['archived', opportunity(1, {}, { status: 'ARCHIVED' })],
    ['unconfirmed', opportunity(1, { userConfirmed: false })],
    ['rolling', opportunity(1, { kind: 'ROLLING', localDate: null })],
    ['impossible date', opportunity(1, { localDate: '2026-02-31' })],
  ])('plans nothing when %s', (_name, item) => expect(planReminders([item], prefs, now)).toEqual([]));

  it('keeps the soonest reminders within the device limit', () => {
    const plan = planReminders(Array.from({ length: 30 }, (_, i) => opportunity(i, {})), prefs, now);
    expect(plan).toHaveLength(MAX_PLANNED);
    expect(plan[0]!.timestamp).toBe(at(11, 17));
  });
});

describe('scheduling on the device', () => {
  const scheduled = async () => (await notifee.getTriggerNotifications()).length;
  const future = (n: number) => opportunity(n, { localDate: `${new Date().getFullYear() + 2}-06-15` });

  it('follows edits, status changes and settings without rescheduling needlessly', async () => {
    const item = future(1);
    await opportunityRepository.create(item);
    await refreshReminders();
    expect(await scheduled()).toBe(7);

    jest.mocked(notifee.createTriggerNotification).mockClear();
    await refreshReminders();
    expect(notifee.createTriggerNotification).not.toHaveBeenCalled();

    setReminderPreferences({ hour: 18 });
    await refreshReminders();
    expect(notifee.createTriggerNotification).toHaveBeenCalledTimes(7);
    expect(await scheduled()).toBe(7);

    // A sound belongs to a channel, so choosing another one reschedules only the loud days
    jest.mocked(notifee.createTriggerNotification).mockClear();
    setReminderPreferences({ sound: 'ring' });
    await refreshReminders();
    const channels = jest.mocked(notifee.createTriggerNotification).mock.calls.map(([n]) => n.android?.channelId);
    expect(channels).toEqual(['reminders-ring', 'reminders-ring', 'reminders-ring']);
    expect(notifee.createChannel).toHaveBeenCalledWith(expect.objectContaining({ id: 'reminders-ring', sound: 'reminder_ring' }));
    setReminderPreferences({ sound: 'voice' });

    await opportunityRepository.update({ ...item, status: 'APPLIED' });
    await refreshReminders();
    expect(await scheduled()).toBe(0);
  });

  it('keeps reminders when storage cannot be read', async () => {
    await opportunityRepository.create(future(2));
    await refreshReminders();
    jest.spyOn(opportunityRepository, 'listAll').mockResolvedValueOnce({ ok: false, error: new Error('x') });
    await refreshReminders();
    expect(await scheduled()).toBe(7);
  });

  it('schedules one more when "Remind me tonight" is tapped', async () => {
    const item = future(3);
    await opportunityRepository.create(item);
    await refreshReminders();
    const before = await scheduled();
    const notification = { id: `${item.id}:7`, data: { opportunityId: item.id } };
    await handleNotificationEvent({ type: EventType.ACTION_PRESS, detail: { notification, pressAction: { id: 'tonight' } } } as any);
    expect(await scheduled()).toBe(before + 1);
    expect(notifee.cancelDisplayedNotification).toHaveBeenCalledWith(notification.id);
  });
});

describe('answers from a notification', () => {
  const press = (id: string, button: string) =>
    handleNotificationEvent({
      type: EventType.ACTION_PRESS,
      detail: { notification: { id: `${id}:3`, data: { opportunityId: id } }, pressAction: { id: button } },
    } as any);
  const statusOf = async (id: string) => {
    const stored = await opportunityRepository.getById(id);
    return stored.ok ? stored.value?.status : null;
  };

  it('marks it as applied and stops its reminders', async () => {
    const item = opportunity(7, { localDate: `${new Date().getFullYear() + 2}-06-15` });
    await opportunityRepository.create(item);
    await refreshReminders();
    await press(item.id, 'applied');
    expect(await statusOf(item.id)).toBe('APPLIED');
    const left = (await notifee.getTriggerNotifications()).filter(({ notification }) => notification.id?.startsWith(item.id));
    expect(left).toEqual([]);
  });

  it('moves it to the past list after "No"', async () => {
    const item = opportunity(8, { localDate: '2026-01-01' });
    await opportunityRepository.create(item);
    await press(item.id, 'not-applied');
    expect(await statusOf(item.id)).toBe('SKIPPED');
  });

  it('plays the chosen sound in a test, and says when notifications are blocked', async () => {
    expect(await showTestReminder('voice')).toBe(true);
    expect(jest.mocked(notifee.displayNotification).mock.calls[0]![0].android?.channelId).toBe('reminders-voice-3');
    jest.mocked(notifee.requestPermission).mockResolvedValueOnce({ authorizationStatus: 0 } as any);
    expect(await showTestReminder('voice')).toBe(false);
  });
});

describe('zonedTimeToUtc', () => {
  it.each([
    ['2027-01-15', '23:59:00', 'America/New_York', '2027-01-16T04:59:00.000Z'],
    ['2027-07-15', '23:59:00', 'America/New_York', '2027-07-16T03:59:00.000Z'],
    ['2027-03-14', '03:30:00', 'America/New_York', '2027-03-14T07:30:00.000Z'],
    ['2027-01-15', '00:00:00', 'Asia/Kolkata', '2027-01-14T18:30:00.000Z'],
  ])('converts %s %s %s', (date, time, zone, expected) => expect(zonedTimeToUtc(date, time, zone)).toBe(expected));

  it('returns null for unknown zones', () => expect(zonedTimeToUtc('2027-01-15', '12:00:00', 'Nowhere')).toBeNull());
});
