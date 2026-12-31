import type { ExtractionResult } from '@applyalert/contracts';
import { verifyExtraction } from './verify-extraction';

const deadline = {
  date: '2027-03-15', time: null, timezone: null, kind: 'DATE_ONLY' as const, label: null,
  confidence: 0.95, evidence: 'Apply by 15 March 2027',
};
const result: ExtractionResult = {
  title: 'Grant', organization: null, opportunityType: 'GRANT', summary: null, location: null, funding: null,
  applicationUrl: null, primaryDeadline: deadline, alternativeDeadlines: [], eligibility: [], requiredDocuments: [],
};
const text = 'The Grant.\nApply  by 15 March, 2027!\nApply: https://example.org/apply';
const verify = (change: Partial<ExtractionResult>, source = {}) =>
  verifyExtraction({ ...result, ...change }, { text, pageUrl: null, today: '2026-12-26', ...source });

describe('verifyExtraction', () => {
  it('trusts a deadline that is quoted from the source', () => {
    expect(verify({})).toMatchObject({ warnings: [], confidenceLevel: 'HIGH', result: { primaryDeadline: deadline } });
  });

  it('flags a quote the source does not contain', () => {
    const primaryDeadline = { ...deadline, evidence: 'Closes 15 March 2027' };
    expect(verify({ primaryDeadline })).toMatchObject({ warnings: ['DEADLINE_EVIDENCE_WEAK'], confidenceLevel: 'LOW' });
    // Images have no text to compare with
    expect(verify({ primaryDeadline }, { text: null }).warnings).toEqual([]);
  });

  it('flags a year that was inferred, and a date that has passed', () => {
    const primaryDeadline = { ...deadline, date: '2026-03-15', evidence: 'Apply by 15 March' };
    expect(verify({ primaryDeadline }).warnings).toEqual(['DEADLINE_YEAR_UNCLEAR', 'DEADLINE_PASSED']);
  });

  it('drops impossible dates and times', () => {
    expect(verify({ primaryDeadline: { ...deadline, date: '2027-02-30' } }).result.primaryDeadline?.date).toBeNull();
    expect(verify({ primaryDeadline: { ...deadline, time: '25:00' } }).result.primaryDeadline?.time).toBeNull();
  });

  it('keeps only links that appear in the source, and falls back to the imported page', () => {
    expect(verify({ applicationUrl: 'https://example.org/apply' }).result.applicationUrl).toBe('https://example.org/apply');
    expect(verify({ applicationUrl: 'https://evil.example/apply' })).toMatchObject({
      warnings: ['APPLICATION_URL_UNCERTAIN'], result: { applicationUrl: null },
    });
    expect(verify({}, { pageUrl: 'https://example.org' }).result.applicationUrl).toBe('https://example.org');
  });

  it('reports a missing deadline, but not for rolling admissions', () => {
    expect(verify({ primaryDeadline: null }).warnings).toEqual(['NO_DEADLINE_FOUND']);
    const rolling = { ...deadline, kind: 'ROLLING' as const, date: null };
    expect(verify({ primaryDeadline: rolling }).warnings).toEqual([]);
  });

  it('asks for a check when the deadline comes from another page', () => {
    expect(verify({}, { fromOtherPage: true })).toMatchObject({ warnings: ['DEADLINE_FROM_OTHER_PAGE'], confidenceLevel: 'MEDIUM' });
  });

  it('ignores alternatives that repeat the primary deadline', () => {
    const early = { ...deadline, date: '2027-02-01', label: 'Early round' };
    const checked = verify({ alternativeDeadlines: [deadline, early] });
    expect(checked.result.alternativeDeadlines).toEqual([early]);
    expect(checked.warnings).toEqual(['MULTIPLE_DEADLINES']);
  });
});
