/**
 * Turns the AI's findings into what the review screen shows and saves.
 */

import type { ExtractionConfidenceLevel, ExtractionWarningCode } from '@applyalert/contracts';

const SUMMARY_MAX = 2000; // API limit

const WARNINGS: Partial<Record<ExtractionWarningCode, string>> = {
  NO_DEADLINE_FOUND: 'No deadline was found. Add one below to get reminders.',
  DEADLINE_PASSED: 'This deadline has already passed.',
  DEADLINE_YEAR_UNCLEAR: 'The exact date or year is not stated clearly. Please check it.',
  DEADLINE_TIMEZONE_UNCLEAR: 'The source gives a time but no time zone, so only the date is used.',
  DEADLINE_EVIDENCE_WEAK: 'We could not match this deadline to the exact words in the source. Please check it.',
  MULTIPLE_DEADLINES: 'There is more than one date. Tap the one that applies to you.',
};

export function warningMessages(warnings: readonly ExtractionWarningCode[]): string[] {
  return warnings.flatMap((code) => WARNINGS[code] ?? []);
}

export function confidenceLabel(level: ExtractionConfidenceLevel | null): string {
  if (level === 'HIGH') return 'Looks right';
  return level === 'MEDIUM' ? 'Quick check needed' : 'Please check carefully';
}

/** Keeps the checklists with the opportunity, where the details screen shows them. */
export function summaryWithChecklists(
  summary: string | null,
  eligibility: readonly string[],
  documents: readonly string[],
): string | null {
  const list = (heading: string, items: readonly string[]) =>
    items.length > 0 ? `${heading}\n${items.map((item) => `• ${item}`).join('\n')}` : null;
  const text = [summary?.trim(), list('Documents to prepare', documents), list('Who can apply', eligibility)]
    .filter(Boolean)
    .join('\n\n');
  return text.length > SUMMARY_MAX ? `${text.slice(0, SUMMARY_MAX - 1)}…` : text || null;
}
