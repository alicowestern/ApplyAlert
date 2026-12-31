import { UrlProcessor, UrlProcessingError, type UrlProcessingResult } from './url-processor';

const page = 'https://fund.example/grant';
const related = ['timeline', 'how-to-apply'].map((name) => ({ text: name, href: `https://fund.example/${name}` }));
const result = (url: string) =>
  ({ finalUrl: url, normalizedText: `Text of ${url}`, siteLinks: related }) as UrlProcessingResult;

describe('UrlProcessor.readRelatedPages', () => {
  it('tries a page that hangs once more, and skips one that fails', async () => {
    const processor = new UrlProcessor({} as any);
    let hung = false;
    const processUrl = jest.spyOn(processor, 'processUrl').mockImplementation(async (url) => {
      if (url === page && !hung) {
        hung = true;
        throw new UrlProcessingError('FETCH_TIMEOUT', 'slow');
      }
      if (url.endsWith('how-to-apply')) throw new UrlProcessingError('FETCH_FAILED', '404');
      return result(url);
    });

    expect(await processor.readRelatedPages(page)).toEqual([
      { url: related[0].href, text: `Text of ${related[0].href}` },
    ]);
    expect(processUrl.mock.calls.map(([url]) => url)).toEqual([page, page, related[0].href, related[1].href]);
  });
});
