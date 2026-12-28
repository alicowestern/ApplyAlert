import type { OpportunityType } from '@applyalert/contracts';

const LABELS: Record<OpportunityType, string> = {
  SCHOLARSHIP: 'Scholarship',
  INTERNSHIP: 'Internship',
  FELLOWSHIP: 'Fellowship',
  JOB: 'Job',
  GRANT: 'Grant',
  CONFERENCE: 'Conference',
  HACKATHON: 'Hackathon',
  COMPETITION: 'Competition',
  EXCHANGE: 'Exchange',
  OTHER: 'Other',
};

/** Falls back to "Other" for types added by a newer server. */
export function typeLabel(type: OpportunityType): string {
  return LABELS[type] ?? LABELS.OTHER;
}
