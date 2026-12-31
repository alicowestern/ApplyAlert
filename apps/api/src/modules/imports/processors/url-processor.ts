import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { fetch, type Response } from 'undici';
import type { ContentSection, DiscoveredLink, ImportErrorCode } from '@applyalert/contracts';
import { SsrfGuard } from './ssrf-guard';
import { extractHtml, type HtmlExtractionResult } from './html-extractor';
import { isLoginPage } from './login-page';
import { pickRelatedLinks } from './related-links';

export interface UrlProcessingResult {
  finalUrl: string;
  normalizedText: string;
  contentHash: string;
  title: string | null;
  metaDescription: string | null;
  sections: ContentSection[];
  links: DiscoveredLink[];
  siteLinks: DiscoveredLink[];
}

export interface RelatedPage {
  url: string;
  text: string;
}

export class UrlProcessingError extends Error {
  constructor(
    public readonly code: ImportErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'UrlProcessingError';
  }
}

/** For the whole download, redirects included. Generous, because some sites and connections are slow. */
const DEFAULT_TIMEOUT_MS = 45_000;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_REDIRECTS = 5;
/** Related pages are a bonus, so a slow one is skipped instead of keeping the user waiting. */
const RELATED_TIMEOUT_MS = 12_000;

const ALLOWED_CONTENT_TYPES = [
  'text/html',
  'application/xhtml+xml',
  'text/plain',
];

const APPLY_LINK = /appl/i;
const FORM_ADDRESS = /docs\.google\.com\/forms|forms\.gle|forms\.(office|cloud\.microsoft)|typeform\.com|jotform\.com|airtable\.com|submittable\.com|smapply\./i;

/** The stored text is all the AI sees, so it also needs the title and the links to apply. */
function describePage({ title, metaDescription, fullText, links }: HtmlExtractionResult): string {
  const parts = [title, metaDescription, fullText].filter((part) => part?.trim());
  if (links.length > 0) {
    const isApply = (link: DiscoveredLink) => Number(APPLY_LINK.test(link.text) || FORM_ADDRESS.test(link.href));
    const list = [...links].sort((a, b) => isApply(b) - isApply(a)).slice(0, 40).map((link) => `${link.text.replace(/\s+/g, ' ').slice(0, 100)}: ${link.href}`);
    // Kept before the page text, which is cut off when it is very long
    parts.splice(-1, 0, `Links on this page:\n${list.join('\n')}`);
  }
  return parts.join('\n\n');
}

@Injectable()
export class UrlProcessor {
  private readonly logger = new Logger(UrlProcessor.name);

  constructor(private readonly ssrfGuard: SsrfGuard) {}

  /**
   * Acquire and extract content from a URL with SSRF protection,
   * redirect safety, timeouts, and size limits.
   */
  async processUrl(
    initialUrl: string,
    options?: { timeoutMs?: number; maxBytes?: number },
  ): Promise<UrlProcessingResult> {
    const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const maxBytes = options?.maxBytes ?? MAX_RESPONSE_BYTES;

    this.logger.debug(`Processing URL: ${initialUrl}`);

    const signal = AbortSignal.timeout(timeoutMs);
    let currentUrl = initialUrl.trim();
    let redirectCount = 0;
    let response: Response | null = null;

    while (redirectCount <= MAX_REDIRECTS) {
      // 1. SSRF check before every request
      const validation = await this.ssrfGuard.validateUrl(currentUrl);
      if (validation.unreachable) {
        throw new UrlProcessingError('FETCH_FAILED', `Could not look up the host of ${currentUrl}`);
      }
      if (!validation.safe) {
        throw new UrlProcessingError(
          'URL_NOT_ALLOWED',
          `URL access denied: ${validation.reason ?? 'Blocked target'}`,
        );
      }

      // 2. Fetch with manual redirect handling. The signal also covers the body.
      try {
        response = await fetch(currentUrl, {
          method: 'GET',
          redirect: 'manual',
          signal,
          dispatcher: this.ssrfGuard.dispatcher,
          headers: {
            'User-Agent': 'ApplyAlert-Bot/1.0 (+https://applyalert.app)',
            Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
          },
        });
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'TimeoutError') {
          throw new UrlProcessingError('FETCH_TIMEOUT', `Request timed out after ${timeoutMs}ms`);
        }
        const message = err instanceof Error ? err.message : 'Unknown fetch error';
        throw new UrlProcessingError('FETCH_FAILED', `Failed to fetch URL: ${message}`);
      }

      // 3. Handle redirects manually to validate each target against SSRF
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get('location');
        if (!location) {
          throw new UrlProcessingError('FETCH_FAILED', 'Redirect response missing location header');
        }

        try {
          currentUrl = new URL(location, currentUrl).toString();
          await response.body?.cancel();
        } catch {
          throw new UrlProcessingError('INVALID_URL', 'Invalid redirect target URL');
        }

        redirectCount++;
        if (redirectCount > MAX_REDIRECTS) {
          throw new UrlProcessingError('FETCH_FAILED', `Too many redirects (limit: ${MAX_REDIRECTS})`);
        }
        continue;
      }

      break;
    }

    if (!response || !response.ok) {
      const status = response ? response.status : 'No response';
      throw new UrlProcessingError(
        'FETCH_FAILED',
        `Remote server returned error status: ${status}`,
      );
    }

    // 4. Validate Content-Type
    const contentTypeHeader = response.headers.get('content-type') || '';
    const mimeType = contentTypeHeader.split(';')[0].trim().toLowerCase();

    const isAllowed = ALLOWED_CONTENT_TYPES.some((allowed) =>
      mimeType.includes(allowed),
    );

    if (!isAllowed) {
      throw new UrlProcessingError(
        'UNSUPPORTED_CONTENT_TYPE',
        `Unsupported content type: ${mimeType || 'unknown'}. Expected HTML or text.`,
      );
    }

    // 5. Enforce response body size limit while reading
    const contentLength = response.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > maxBytes) {
      throw new UrlProcessingError(
        'CONTENT_TOO_LARGE',
        `Content-Length exceeds maximum size of ${maxBytes} bytes`,
      );
    }

    const rawBody = await this.readBody(response, maxBytes);

    if (!rawBody.trim()) {
      throw new UrlProcessingError('EMPTY_CONTENT', 'Fetched page contains no content');
    }

    // 6. Extract structured text from HTML or Plain Text
    let extraction: HtmlExtractionResult;
    if (mimeType.includes('text/plain')) {
      extraction = {
        title: null,
        metaDescription: null,
        canonicalUrl: null,
        sections: [
          {
            heading: null,
            text: rawBody.trim(),
            sourceRef: currentUrl,
          },
        ],
        links: [],
        siteLinks: [],
        hasPasswordField: false,
        fullText: rawBody.trim(),
      };
    } else {
      extraction = extractHtml(rawBody, currentUrl);
    }

    if (!extraction.fullText || !extraction.fullText.trim()) {
      throw new UrlProcessingError(
        'EMPTY_CONTENT',
        'Could not extract any readable text from this page',
      );
    }

    if (isLoginPage(extraction, currentUrl)) {
      throw new UrlProcessingError('LOGIN_REQUIRED', 'The page asks people to sign in');
    }

    const contentHash = crypto
      .createHash('sha256')
      .update(extraction.fullText, 'utf8')
      .digest('hex');

    return {
      finalUrl: currentUrl,
      normalizedText: describePage(extraction),
      contentHash,
      title: extraction.title,
      metaDescription: extraction.metaDescription,
      sections: extraction.sections,
      links: extraction.links,
      siteLinks: extraction.siteLinks,
    };
  }

  /** Reads the pages of the same website that may state a deadline the page itself does not. */
  async readRelatedPages(pageUrl: string): Promise<RelatedPage[]> {
    // A second try, because some sites leave a request hanging now and then
    const read = (url: string) => {
      const options = { timeoutMs: RELATED_TIMEOUT_MS };
      return this.processUrl(url, options).catch((err: unknown) => {
        if (err instanceof UrlProcessingError && err.code === 'FETCH_TIMEOUT') return this.processUrl(url, options);
        throw err;
      });
    };
    const { finalUrl, siteLinks } = await read(pageUrl);
    const pages = await Promise.allSettled(pickRelatedLinks(siteLinks, finalUrl).map(read));
    return pages.flatMap((page) =>
      page.status === 'fulfilled' ? [{ url: page.value.finalUrl, text: page.value.normalizedText }] : [],
    );
  }

  /** Stops at the limit instead of loading an endless response into memory. */
  private async readBody(response: Response, maxBytes: number): Promise<string> {
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for await (const chunk of response.body ?? []) {
        size += chunk.byteLength;
        if (size > maxBytes) {
          throw new UrlProcessingError('CONTENT_TOO_LARGE', `Content body exceeds maximum size of ${maxBytes} bytes`);
        }
        chunks.push(chunk);
      }
    } catch (err: unknown) {
      if (err instanceof UrlProcessingError) throw err;
      if (err instanceof Error && err.name === 'TimeoutError') {
        throw new UrlProcessingError('FETCH_TIMEOUT', 'Request timed out while reading the page');
      }
      throw new UrlProcessingError('FETCH_FAILED', 'Connection failed while reading the page');
    }
    return Buffer.concat(chunks).toString('utf8');
  }
}
