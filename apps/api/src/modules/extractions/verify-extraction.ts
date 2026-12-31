import type {
  ExtractedDeadlineCandidate,
  ExtractionConfidenceLevel,
  ExtractionResult,
  ExtractionWarningCode,
} from '@applyalert/contracts';
import { isValid, parseISO } from 'date-fns';

export interface VerificationSource {
  /** Null for images, whose text we cannot check against. */
  readonly text: string | null;
  readonly pageUrl: string | null;
  /** YYYY-MM-DD */
  readonly today: string;
  /** The deadline was found on another page of the same website. */
  readonly fromOtherPage?: boolean;
}

/** Ignores differences in case, spacing and punctuation, which models often change when quoting. */
const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Whether the source really contains the quote. Very short quotes prove nothing. */
export function isQuoted(quote: string | null, text: string): boolean {
  const words = normalize(quote ?? '');
  return words.length >= 5 && normalize(text).includes(words);
}

const isHttpUrl = (value: string) => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

function cleanDeadline(deadline: ExtractedDeadlineCandidate): ExtractedDeadlineCandidate {
  const date = deadline.date?.trim() ?? '';
  const time = deadline.time?.trim() ?? '';
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && isValid(parseISO(date));
  return {
    ...deadline,
    date: validDate ? date : null,
    time: validDate && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time) ? time : null,
  };
}

/**
 * Checks the AI's answer against the source with plain code. The model's own
 * confidence is not enough: it can be sure of something the source never says.
 */
export function verifyExtraction(raw: ExtractionResult, source: VerificationSource) {
  const warnings: ExtractionWarningCode[] = [];
  let score = 1;
  const warn = (code: ExtractionWarningCode, penalty: number) => {
    warnings.push(code);
    score -= penalty;
  };

  const primary = raw.primaryDeadline && cleanDeadline(raw.primaryDeadline);
  const alternatives = raw.alternativeDeadlines
    .map(cleanDeadline)
    .filter((d) => d.date !== null && !(d.date === primary?.date && d.time === primary?.time));

  if (!primary || primary.kind === 'NONE_STATED') {
    warn('NO_DEADLINE_FOUND', 0.4);
  } else {
    // An image has no text to compare with, so there only the quote itself is needed
    if (!isQuoted(primary.evidence, source.text ?? primary.evidence ?? '')) {
      warn('DEADLINE_EVIDENCE_WEAK', 0.4);
    }
    if (primary.date) {
      if (!primary.evidence?.includes(primary.date.slice(0, 4))) warn('DEADLINE_YEAR_UNCLEAR', 0.2);
      if (primary.date < source.today) warn('DEADLINE_PASSED', 0);
      if (primary.time && !primary.timezone) warn('DEADLINE_TIMEZONE_UNCLEAR', 0.1);
    } else if (primary.kind !== 'ROLLING' && primary.kind !== 'CLOSED') {
      warn('DEADLINE_YEAR_UNCLEAR', 0.5);
    }
    if (source.fromOtherPage) warn('DEADLINE_FROM_OTHER_PAGE', 0.15);
    if (primary.confidence < 0.7) score -= 0.2;
  }
  if (alternatives.length > 0) warn('MULTIPLE_DEADLINES', 0.2);

  // An address the source does not contain is invented, so it must not become a link
  let applicationUrl = raw.applicationUrl?.trim() || null;
  if (applicationUrl) {
    const known = source.text === null || source.text.includes(applicationUrl) || applicationUrl === source.pageUrl;
    if (!isHttpUrl(applicationUrl) || !known) {
      applicationUrl = null;
      warn('APPLICATION_URL_UNCERTAIN', 0);
    }
  }

  let confidenceLevel: ExtractionConfidenceLevel = 'HIGH';
  if (score < 0.5) confidenceLevel = 'NEEDS_CONFIRMATION';
  else if (score < 0.7) confidenceLevel = 'LOW';
  else if (score < 0.9) confidenceLevel = 'MEDIUM';

  return {
    result: {
      ...raw,
      applicationUrl: applicationUrl ?? source.pageUrl,
      primaryDeadline: primary,
      alternativeDeadlines: alternatives,
    } satisfies ExtractionResult,
    warnings,
    confidenceLevel,
  };
}
