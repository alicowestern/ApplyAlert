import type { ExtractionInput, ExtractionResult } from '@applyalert/contracts';
import { ExtractionsService } from './extractions.service';
import type { ExtractionContext } from './providers/extraction-provider.interface';

const page = 'https://fund.example/apply';
const none: ExtractionResult = {
  title: 'Grant', organization: null, opportunityType: 'GRANT', summary: null, location: null, funding: null,
  applicationUrl: `${page}/form`, primaryDeadline: null, alternativeDeadlines: [], eligibility: [], requiredDocuments: [],
};
const deadline = {
  date: '2090-03-15', time: null, timezone: null, kind: 'DATE_ONLY' as const, label: null, confidence: 0.95,
  evidence: 'Closes 15 March 2090',
};
const input = { importId: 'i', inputType: 'URL', finalUrl: page, sourceUrl: page, text: `The Grant. Apply: ${page}/form`, sections: [], links: [] } as unknown as ExtractionInput;
const timeline = { url: `${page}/timeline`, text: 'Timeline. Closes 15 March 2090.' };

/** Runs one import, with the AI giving these answers in turn, and returns what is saved. */
async function run(answers: (ExtractionResult | Error)[], pages = [timeline]) {
  const saved: any[] = [];
  let done = () => {};
  const finished = new Promise<void>((resolve) => { done = resolve; });
  const prisma = {
    extraction: {
      findUnique: async () => ({ id: 'e', status: 'PENDING' }),
      update: async ({ data }: any) => {
        saved.push(data);
        if (data.status !== 'PROCESSING') done();
        return { id: 'e', ...data };
      },
    },
  };
  const extract = jest.fn(async (_input: ExtractionInput, _context: ExtractionContext) => {
    const answer = answers.shift();
    if (!answer || answer instanceof Error) throw answer ?? new Error('Unexpected AI request');
    return { result: answer, provider: 'gemini', model: 'm' };
  });
  const readRelatedPages = jest.fn(async () => pages);
  const service = new ExtractionsService(
    prisma as any, { getExtractionInput: async () => input, readRelatedPages } as any, {} as any, { isConfigured: () => true, extract },
  );
  (service as any).logger = { warn: jest.fn(), error: jest.fn() };
  await service.triggerExtraction('i', 'u');
  await finished;
  return { saved: saved.at(-1), extract, readRelatedPages };
}

describe('ExtractionsService: deadlines on other pages', () => {
  it('does not look further when the page states the deadline', async () => {
    const { extract, readRelatedPages } = await run([{ ...none, primaryDeadline: { ...deadline, evidence: 'The Grant' } }]);
    expect(extract).toHaveBeenCalledTimes(1);
    expect(readRelatedPages).not.toHaveBeenCalled();
  });

  it('accepts rolling applications as an answer', async () => {
    const { readRelatedPages } = await run([{ ...none, primaryDeadline: { ...deadline, date: null, kind: 'ROLLING' } }]);
    expect(readRelatedPages).not.toHaveBeenCalled();
  });

  it('takes only the deadline from the other page and asks the user to check it', async () => {
    const { saved, extract } = await run([none, { ...none, title: 'Timeline', applicationUrl: timeline.url, primaryDeadline: deadline }]);
    expect(extract.mock.calls[1][0].text).toContain(`OTHER PAGE: ${timeline.url}`);
    expect(extract.mock.calls[1][1].firstModel).toBe('m');
    expect(saved).toMatchObject({
      status: 'READY_FOR_REVIEW', warnings: ['DEADLINE_FROM_OTHER_PAGE'], confidenceLevel: 'MEDIUM',
      result: { title: 'Grant', applicationUrl: `${page}/form`, primaryDeadline: deadline },
    });
  });

  it('refuses a deadline the pages do not contain', async () => {
    const { saved } = await run([none, { ...none, primaryDeadline: { ...deadline, evidence: 'Closes 1 May 2090' } }]);
    expect(saved).toMatchObject({ warnings: ['NO_DEADLINE_FOUND'], result: { primaryDeadline: null } });
  });

  it('keeps the first answer when there are no other pages or the AI fails', async () => {
    const noPages = await run([none], []);
    expect(noPages.extract).toHaveBeenCalledTimes(1);
    expect(noPages.saved.warnings).toEqual(['NO_DEADLINE_FOUND']);
    const failed = await run([none, new Error('busy')]);
    expect(failed.saved).toMatchObject({ status: 'READY_FOR_REVIEW', warnings: ['NO_DEADLINE_FOUND'] });
  });
});
