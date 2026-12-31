import type { ExtractionResult } from '@applyalert/contracts';
import type { RelatedPage } from '../imports/processors/url-processor';
import { isQuoted } from './verify-extraction';

/** Together they stay below the limit of what the AI is sent, so no page is cut off entirely. */
const FIRST_PAGE_CHARS = 25_000;
const OTHER_PAGE_CHARS = 10_000;

/** Rolling and closed applications have no date either, but that is an answer. */
export function needsDeadline({ primaryDeadline }: ExtractionResult): boolean {
  return !primaryDeadline || (!primaryDeadline.date && !['ROLLING', 'CLOSED'].includes(primaryDeadline.kind));
}

export function withOtherPages(text: string, pages: readonly RelatedPage[]): string {
  return [
    text.slice(0, FIRST_PAGE_CHARS),
    ...pages.map((page) => `=== OTHER PAGE: ${page.url} ===\n${page.text.slice(0, OTHER_PAGE_CHARS)}`),
  ].join('\n\n');
}

/**
 * The first answer, completed with the deadline from the second. Null if the
 * second one adds nothing, or if the pages do not contain the words it quotes.
 */
export function takeDeadline(first: ExtractionResult, second: ExtractionResult, text: string): ExtractionResult | null {
  const deadline = second.primaryDeadline;
  if (!deadline || deadline.kind === 'NONE_STATED' || !isQuoted(deadline.evidence, text)) return null;
  const firstWasVague = first.primaryDeadline !== null && first.primaryDeadline.kind !== 'NONE_STATED';
  if (firstWasVague && needsDeadline(second)) return null;

  return {
    ...first,
    primaryDeadline: deadline,
    alternativeDeadlines: second.alternativeDeadlines.filter((other) => isQuoted(other.evidence, text)),
    applicationUrl: first.applicationUrl ?? second.applicationUrl,
    eligibility: first.eligibility.length > 0 ? first.eligibility : second.eligibility,
    requiredDocuments: first.requiredDocuments.length > 0 ? first.requiredDocuments : second.requiredDocuments,
  };
}
