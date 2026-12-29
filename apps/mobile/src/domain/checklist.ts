/**
 * What the user still has to do for an opportunity.
 *
 * The documents and conditions the AI found are kept inside the summary (see
 * summaryWithChecklists), which is synced. The list starts from those; ticks and
 * the user's own items are stored on the phone.
 */

import type { Opportunity } from '@applyalert/contracts';

export const DOCUMENTS_HEADING = 'Documents to prepare';
export const ELIGIBILITY_HEADING = 'Who can apply';

export interface ChecklistItem {
  title: string;
  note?: string;
  done: boolean;
}

export interface SummaryParts {
  text: string;
  documents: string[];
  eligibility: string[];
}

export function parseSummary(summary: string | null): SummaryParts {
  const parts: SummaryParts = { text: '', documents: [], eligibility: [] };
  const text: string[] = [];
  for (const block of (summary ?? '').split('\n\n')) {
    const [heading, ...lines] = block.split('\n');
    const items = lines.filter((line) => line.startsWith('• ')).map((line) => line.slice(2).trim());
    if (heading === DOCUMENTS_HEADING && items.length > 0) parts.documents.push(...items);
    else if (heading === ELIGIBILITY_HEADING && items.length > 0) parts.eligibility.push(...items);
    else text.push(block);
  }
  parts.text = text.join('\n\n').trim();
  return parts;
}

/** "CV (2 pages at most)" reads better as a title with a note below it. */
export function toItem(text: string): ChecklistItem {
  const match = /^([^(:]{2,60}?)\s*(?:\(([^()]+)\)\.?|:\s+(.+))$/.exec(text);
  const note = match?.[2] ?? match?.[3];
  return match && note ? { title: match[1]!, note: note[0]!.toUpperCase() + note.slice(1), done: false } : { title: text, done: false };
}

export function startingChecklist({ summary }: Pick<Opportunity, 'summary'>): ChecklistItem[] {
  const { documents, eligibility } = parseSummary(summary);
  return [
    ...(eligibility.length > 0 ? [{ title: 'Eligibility', note: 'Read who can apply', done: false }] : []),
    ...documents.map(toItem),
    { title: 'Submit the application', done: false },
  ];
}

export const itemsLeft = (items: readonly ChecklistItem[]) => items.filter((item) => !item.done).length;

export function leftToDo(count: number): string {
  return count === 1 ? '1 thing left to do' : `${count} things left to do`;
}
