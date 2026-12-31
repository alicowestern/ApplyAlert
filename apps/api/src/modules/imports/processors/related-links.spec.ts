import { pickRelatedLinks } from './related-links';

const pick = (page: string, ...links: [string, string][]) =>
  pickRelatedLinks(links.map(([text, href]) => ({ text, href })), page);

describe('pickRelatedLinks', () => {
  it('prefers pages about dates, then about applying, then questions', () => {
    expect(
      pick('https://www.fund.example/apply/eligibility',
        ['FAQ', 'https://www.fund.example/faq'],
        ['How to apply', 'https://www.fund.example/apply/how-apply'],
        ['News', 'https://www.fund.example/news'],
        ['Timeline', 'https://www.fund.example/apply/application-process-timeline'],
        ['Dates', 'https://www.fund.example/other/dates']),
    ).toEqual([
      'https://www.fund.example/apply/application-process-timeline',
      'https://www.fund.example/apply/how-apply',
      'https://www.fund.example/other/dates',
    ]);
  });

  it('skips other websites, the page itself, files and account pages', () => {
    expect(
      pick('https://fund.example/apply',
        ['Deadlines', 'https://elsewhere.example/deadlines'],
        ['Deadlines', 'https://notfund.example/deadlines'],
        ['Apply', 'https://www.fund.example/apply/#deadline'],
        ['Deadlines', 'https://fund.example/deadlines.pdf'],
        ['Log in to apply', 'https://fund.example/account/login'],
        ['Deadlines', 'https://help.fund.example/deadlines#top'],
        ['Deadlines again', 'https://help.fund.example/deadlines/']),
    ).toEqual(['https://help.fund.example/deadlines']);
  });

  it('ranks the same folder above another programme', () => {
    expect(
      pick('https://lab.example/research/phd',
        ['Application 2027', 'https://lab.example/award/application-2027'],
        ['Application', 'https://lab.example/research/phd-application'])[0],
    ).toBe('https://lab.example/research/phd-application');
  });
});
