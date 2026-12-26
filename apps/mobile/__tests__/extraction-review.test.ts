import { confidenceLabel, summaryWithChecklists, warningMessages } from '../src/domain/extraction-review';

describe('extraction review', () => {
  it('keeps documents and eligibility with the summary', () => {
    expect(summaryWithChecklists('A grant.', ['Students'], ['CV', 'Essay'])).toBe(
      'A grant.\n\nDocuments to prepare\n• CV\n• Essay\n\nWho can apply\n• Students',
    );
    expect(summaryWithChecklists(' ', [], [])).toBeNull();
    expect(summaryWithChecklists('x'.repeat(3000), [], [])).toHaveLength(2000);
  });

  it('explains warnings and skips those the user cannot act on', () => {
    expect(warningMessages(['DEADLINE_PASSED', 'APPLICATION_URL_UNCERTAIN'])).toEqual(['This deadline has already passed.']);
    expect(confidenceLabel(null)).toBe('Please check carefully');
  });
});
