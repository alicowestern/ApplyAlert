/**
 * HTML text extraction using cheerio.
 *
 * Extracts meaningful human-readable text from HTML pages:
 * - Title, meta description, canonical URL
 * - Article/main content preferred
 * - Headings, paragraphs, lists preserved as sections
 * - Scripts, styles, nav, cookie banners removed
 * - Links collected as metadata
 */

import * as cheerio from 'cheerio';
import type { ContentSection, DiscoveredLink } from '@applyalert/contracts';

export interface HtmlExtractionResult {
  title: string | null;
  metaDescription: string | null;
  canonicalUrl: string | null;
  sections: ContentSection[];
  links: DiscoveredLink[];
  /** Every link, menus included. Deadlines are often on a page that only the menu leads to. */
  siteLinks: DiscoveredLink[];
  hasPasswordField: boolean;
  fullText: string;
}

/** Tags to completely remove (including content) */
const REMOVE_TAGS = ['script', 'style', 'noscript', 'iframe', 'svg', 'canvas'];

/** Tags considered navigation/noise */
const NOISE_SELECTORS = [
  'nav', 'header', 'footer',
  '[role="navigation"]', '[role="banner"]', '[role="contentinfo"]',
  '.cookie-banner', '.cookie-consent', '#cookie-banner',
  '.navbar', '.nav-bar', '.site-header', '.site-footer',
  '.sidebar', 'aside',
];

export function extractHtml(html: string, baseUrl?: string): HtmlExtractionResult {
  const $ = cheerio.load(html);

  // Extract metadata first
  const title = $('title').first().text().trim() || null;
  const metaDescription =
    $('meta[name="description"]').attr('content')?.trim() ||
    $('meta[property="og:description"]').attr('content')?.trim() ||
    null;
  const canonicalUrl =
    $('link[rel="canonical"]').attr('href')?.trim() ||
    $('meta[property="og:url"]').attr('content')?.trim() ||
    null;

  // Remove noise
  for (const tag of REMOVE_TAGS) {
    $(tag).remove();
  }
  const siteLinks = collectLinks($, $('body'), baseUrl);
  const hasPasswordField = $('input[type="password"]').length > 0;
  for (const selector of NOISE_SELECTORS) {
    $(selector).remove();
  }

  // Remove hidden elements
  $('[style*="display:none"], [style*="display: none"], [hidden], [aria-hidden="true"]').remove();

  // Try to find main content area
  const mainContent = $('main, article, [role="main"], .content, .main-content, #content, #main').first();
  const contentRoot = mainContent.length ? mainContent : $('body');

  // Extract sections from headings
  const sections: ContentSection[] = [];
  const headings = contentRoot.find('h1, h2, h3, h4, h5, h6');

  if (headings.length > 0) {
    headings.each((_, el) => {
      const heading = $(el).text().trim();
      // Collect text until next heading
      let text = '';
      let next = $(el).next();
      while (next.length && !next.is('h1, h2, h3, h4, h5, h6')) {
        const blockText = next.text().trim();
        if (blockText) {
          text += blockText + '\n';
        }
        next = next.next();
      }

      if (heading || text.trim()) {
        sections.push({
          heading: heading || null,
          text: text.trim(),
          sourceRef: baseUrl || null,
        });
      }
    });
  }

  // If no heading-based sections, create a single section from full content
  if (sections.length === 0) {
    const bodyText = extractCleanText($, contentRoot);
    if (bodyText.trim()) {
      sections.push({
        heading: title,
        text: bodyText.trim(),
        sourceRef: baseUrl || null,
      });
    }
  }

  // Build full text from sections
  const sectionText = sections
    .map(s => [s.heading, s.text].filter(Boolean).join('\n'))
    .join('\n\n')
    .trim();
  // Sections miss text before the first heading and beside wrapped headings
  const allText = extractCleanText($, contentRoot);
  const fullText = sectionText.length < allText.length * 0.9 ? allText : sectionText;

  return {
    title,
    metaDescription,
    canonicalUrl,
    sections,
    links: collectLinks($, contentRoot, baseUrl),
    siteLinks,
    hasPasswordField,
    fullText,
  };
}

function extractCleanText($: cheerio.CheerioAPI, root: cheerio.Cheerio<any>): string {
  const lines: string[] = [];

  const blocks = 'h1, h2, h3, h4, h5, h6, p, li, td, th, dt, dd, blockquote, pre, div, section, article';
  root.find(blocks).each((_, el) => {
    const text = $(el)
      .clone()
      .children(blocks)
      .remove()
      .end()
      .text()
      .trim();
    if (text) {
      lines.push(text);
    }
  });

  if (lines.length === 0) {
    return root.text().trim();
  }

  return lines.join('\n');
}

/** Buttons made of a picture have no text, but can be the only link to the application form. */
const NO_LINK_TEXT = '(link without text)';

function collectLinks($: cheerio.CheerioAPI, root: cheerio.Cheerio<any>, baseUrl?: string): DiscoveredLink[] {
  const links = new Map<string, DiscoveredLink>();
  root.find('a[href]').each((_, el) => {
    const raw = $(el).attr('href')?.trim() ?? '';
    if (!raw || raw.startsWith('#') || !URL.canParse(raw, baseUrl)) return;
    const url = new URL(raw, baseUrl);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

    // An absolute address stays exactly as the page wrote it
    const href = /^https?:/i.test(raw) ? raw : url.toString();
    const text =
      [$(el).text(), $(el).attr('aria-label'), $(el).attr('title'), $(el).find('img[alt]').attr('alt')]
        .map((value) => value?.trim())
        .find(Boolean) ?? NO_LINK_TEXT;
    const known = links.get(href);
    if (!known || known.text === NO_LINK_TEXT) links.set(href, { text, href });
  });
  return [...links.values()];
}
