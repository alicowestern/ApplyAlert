import type { DiscoveredLink } from '@applyalert/contracts';

const MAX_RELATED = 3;

/** What a page with the deadline is usually called, best first. Common languages only. */
const SIGNS: readonly (readonly [RegExp, number])[] = [
  [/deadline|timeline|\bdates?\b|closing|plazo|fechas?|prazo|date limite|calendrier|frist/i, 3],
  [/appl(y|ying|ication)|admission|calendar|schedule|convocatoria|candidatur|bewerb/i, 2],
  [/\bfaqs?\b|frequently asked/i, 1],
];
const NOT_A_PAGE = /\.(pdf|docx?|xlsx?|pptx?|zip|jpe?g|png|webp|gif|mp4)$/i;
const ACCOUNT_PAGE = /log-?in|sign-?(in|up)|register|account|password/i;

const host = (url: URL) => url.hostname.replace(/^www\./, '');
const folder = (url: URL) => url.pathname.split('/')[1] ?? '';
const address = (url: URL) => `${host(url)}${url.pathname.replace(/\/$/, '')}${url.search}`;

/** The pages of the same website that are most likely to state the deadline. */
export function pickRelatedLinks(links: readonly DiscoveredLink[], pageUrl: string): string[] {
  const page = new URL(pageUrl);
  const seen = new Set([address(page)]);
  const found: { href: string; score: number }[] = [];

  for (const link of links) {
    if (!URL.canParse(link.href)) continue;
    const url = new URL(link.href);
    url.hash = '';
    const sameSite = host(url) === host(page) || host(url).endsWith(`.${host(page)}`);
    if (!sameSite || seen.has(address(url)) || NOT_A_PAGE.test(url.pathname) || ACCOUNT_PAGE.test(url.pathname)) continue;

    const words = `${link.text} ${url.pathname.replace(/[-_/]+/g, ' ')}`;
    const sign = SIGNS.find(([pattern]) => pattern.test(words));
    if (!sign) continue;
    seen.add(address(url));
    // Pages in the same folder are more likely to be about the same opportunity
    const near = folder(page) !== '' && folder(url) === folder(page);
    found.push({ href: url.toString(), score: sign[1] + (near ? 1.5 : 0) });
  }

  return found.sort((a, b) => b.score - a.score).slice(0, MAX_RELATED).map(({ href }) => href);
}
