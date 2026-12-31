/**
 * Turns the AI's findings into what the review screen shows and saves.
 */

import type { ExtractionConfidenceLevel, ExtractionWarningCode } from '@applyalert/contracts';
import { DOCUMENTS_HEADING, ELIGIBILITY_HEADING } from './checklist';

const SUMMARY_MAX = 2000; // API limit

const WARNINGS: Partial<Record<ExtractionWarningCode, string>> = {
  NO_DEADLINE_FOUND: 'No deadline was found. Add one below to get reminders.',
  DEADLINE_FROM_OTHER_PAGE: 'We found this on another page of the same website. Please check that it is for this opportunity.',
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
  const text = [summary?.trim(), list(DOCUMENTS_HEADING, documents), list(ELIGIBILITY_HEADING, eligibility)]
    .filter(Boolean)
    .join('\n\n');
  return text.length > SUMMARY_MAX ? `${text.slice(0, SUMMARY_MAX - 1)}…` : text || null;
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/** Splits a quote around the date it mentions, so that part can be highlighted. */
export function splitAtDate(quote: string, iso: string): { before: string; date: string; after: string } | null {
  const [year, month, day] = iso.split('-').map(Number);
  const name = MONTHS[(month ?? 0) - 1];
  if (!year || !day || !name) return null;
  const monthText = name === 'may' ? 'may' : `(?:${name}|${name.slice(0, 3)}t?\\.?)`;
  const dayText = `0?${day}(?:st|nd|rd|th)?`;
  const yearText = `(?:,?\\s+${year})?`;
  const m = `0?${month}`;
  const d = `0?${day}`;
  const pattern = new RegExp(
    `\\b(?:${monthText}\\s+${dayText}${yearText}|${dayText}\\s+(?:of\\s+)?${monthText}${yearText}|${iso}|${d}[./-]${m}[./-]${year}|${m}[./-]${d}[./-]${year})(?![\\w])`,
    'i',
  );
  const match = pattern.exec(quote);
  if (!match) return null;
  const end = match.index + match[0].length;
  return { before: quote.slice(0, match.index), date: match[0], after: quote.slice(end) };
}
