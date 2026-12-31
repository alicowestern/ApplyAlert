import type { HtmlExtractionResult } from './html-extractor';

/** Sign-in pages say little else. Longer pages are worth reading even if they have a sign-in form. */
const MAX_LOGIN_PAGE_CHARS = 1000;

const LOGIN_WORDS = /^(log ?in|sign ?in|log ?on)\b/i;
const LOGIN_PATH = /\/(log-?in|sign-?in|logon|sso)(\/|\.|$)/i;
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
const DATE = new RegExp(
  `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b|\\b${MONTH}\\s+\\d{1,2}\\b|\\b\\d{1,4}[./-]\\d{1,2}[./-]\\d{1,4}\\b|\\p{L}\\s+20\\d\\d\\b`,
  'iu',
);

/** Whether the server was shown a sign-in page instead of the opportunity. */
export function isLoginPage(page: HtmlExtractionResult, url: string): boolean {
  if (page.fullText.length > MAX_LOGIN_PAGE_CHARS || DATE.test(page.fullText)) return false;
  return (
    page.hasPasswordField ||
    LOGIN_PATH.test(new URL(url).pathname) ||
    page.links.some((link) => LOGIN_WORDS.test(link.text) && LOGIN_PATH.test(new URL(link.href).pathname))
  );
}
