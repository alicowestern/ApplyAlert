# 6. Reminders are planned and scheduled on the device

Date: 2026-12-26

## Status

Accepted. Replaces the server-side reminder schedule described in [task8_summary.md](../task8_summary.md).

## Context

Reminder rows were generated on the server, but the server doesn't know the user's timezone, so date-only deadlines were computed in UTC. The rows also had to be synced to the phone before anything could be scheduled, which fails offline.

## Decision

- `planReminders` (`apps/mobile/src/domain/reminder-plan.ts`) derives all reminders from the opportunities stored on the phone.
- After every change, `NotificationScheduler` makes the phone's scheduled notifications match that plan.
- Notifee is no longer maintained; we use its maintained fork, `react-native-notify-kit`.
- We use inexact alarms, which need no special permission and may arrive up to an hour late.

## Consequences

- Reminders work offline and follow the phone's timezone.
- Each signed-in phone reminds separately.
- Only the soonest 60 are scheduled at a time; more are added whenever the app is opened or data changes.
