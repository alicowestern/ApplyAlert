import type { Opportunity } from '@applyalert/contracts';

export function matchesSearch({ title, organization }: Opportunity, query: string): boolean {
  const wanted = query.trim().toLowerCase();
  return title.toLowerCase().includes(wanted) || !!organization?.toLowerCase().includes(wanted);
}
