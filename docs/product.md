# ApplyAlert â€” Product Specification

## Problem

People discover valuable opportunities â€” scholarships, internships, fellowships, jobs, grants, conferences, hackathons, competitions, exchange programs â€” but:

1. They think "I'll apply later"
2. They save it somewhere and forget
3. They remember after the deadline

ApplyAlert bridges the gap between **discovering an opportunity** and **applying before the deadline**.

## Core Flow

```
Opportunity discovered
â†’ Share/paste/upload into ApplyAlert
â†’ AI analyzes the source
â†’ Important details extracted
â†’ Deadline detected
â†’ User reviews and validates
â†’ Opportunity saved
â†’ Smart reminders scheduled
â†’ User progresses: Saved â†’ Preparing â†’ Applied
â†’ Remaining reminders cancelled on Applied
```

## Product Principles

1. **Not a discovery platform** â€” users bring their own opportunities
2. **Deadline reliability is paramount** â€” the most important product requirement
3. **AI must never silently invent a deadline** â€” ambiguous dates require user confirmation
4. **Evidence preservation** â€” always retain the original text from which deadlines were extracted
5. **Mobile-first** â€” Android first, future iOS support

## Opportunity Types

- Scholarship
- Internship
- Fellowship
- Job
- Grant
- Conference
- Hackathon
- Competition
- Exchange Program
- Other

## Application Status Tracking

| Status | Meaning |
|---|---|
| Saved | Opportunity captured, not started |
| Preparing | Actively working on application |
| Applied | Application submitted |
| Skipped | Decided not to apply |
| Archived | Deadline passed or no longer relevant |

## Import Methods (Future)

- Paste URL
- Paste text
- Android Sharesheet (URL, text, image, PDF)
- Manual image selection
- Manual PDF selection

## Reminder Strategy

Reminders come 14, 7, 5, 3 and 1 days before the deadline, and on the day itself, at an hour the user chooses (09:00 by default, local time). When the exact deadline time is known and early, the last one moves to two hours before it. Users can choose which days to be reminded for each opportunity; the last day is always included. "Tonight" on a notification adds one more at 20:00.

The reminders 5, 3 and 1 days before ring with a spoken message (or only a ring, or the normal sound; Settings → Reminders has a test button). The recordings are in `apps/mobile/android/app/src/main/res/raw`, are shorter than 20 seconds and play once. The voice was made with Piper and its public domain LJ Speech voice. Android may deliver a reminder up to an hour late. Something saved without a date is asked about after 2, 4 and 8 weeks.

After a deadline the app asks "Did you apply?". "Yes" moves it to Applied; without a yes it is in Applications → Past and is deleted 30 days after the phone first saw that it had passed. That only happens right after a sync. "Keep it" moves it to Archived. Applied and archived opportunities, and those without a date, are never deleted automatically.

Reminder choices and checklist ticks are stored only on the phone for now. The checklist itself starts from the documents the AI found, which are synced as part of the summary.

Marking an opportunity **Applied** cancels all future reminders.

## Design Direction

The product should feel:
- âœ… Calm
- âœ… Trustworthy
- âœ… Modern
- âœ… Minimal
- âœ… Action-oriented

The product should NOT look like:
- âŒ A social network
- âŒ A news feed
- âŒ A crypto dashboard
- âŒ An overly colorful AI demo

Deadlines should have **strong visual hierarchy** â€” the most important information is always visible.
