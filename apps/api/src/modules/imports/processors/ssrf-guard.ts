/**
 * SSRF (Server-Side Request Forgery) protection for URL imports.
 *
 * Users choose the URL, so without this they could make the server read
 * internal services or cloud credentials.
 *
 * - `validateUrl` checks scheme and host before each request and redirect hop.
 * - `dispatcher` repeats the address check while connecting and connects to
 *   exactly the address it checked. Otherwise a hostname could resolve to a
 *   public address for the check and a private one for the request.
 */

import { Injectable, Logger } from '@nestjs/common';
import { lookup as dnsLookup, type LookupAddress } from 'dns';
import { BlockList, isIP, type LookupFunction } from 'net';
import { Agent } from 'undici';

export interface SsrfValidationResult {
  safe: boolean;
  reason?: string;
  /** The host could not be looked up, which says nothing about its safety. */
  unreachable?: boolean;
}

const blocked = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) {
  blocked.addSubnet(network, prefix, 'ipv4');
}

// Global unicast IPv6 is 2000::/3. These parts of it embed IPv4 addresses or are reserved.
const publicV6 = new BlockList();
publicV6.addSubnet('2000::', 3, 'ipv6');
const blockedV6 = new BlockList();
for (const [network, prefix] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) {
  blockedV6.addSubnet(network, prefix, 'ipv6');
}

export function isPublicAddress(address: string): boolean {
  switch (isIP(address)) {
    case 4:
      return !blocked.check(address, 'ipv4');
    case 6:
      return publicV6.check(address, 'ipv6') && !blockedV6.check(address, 'ipv6');
    default:
      return false;
  }
}

const DNS_ATTEMPTS = 3;
const DNS_RETRY_MS = 700;

/** Retries, because a short network drop looks the same as a host that does not exist. */
function lookupWithRetry(
  hostname: string,
  options: Parameters<LookupFunction>[1],
  callback: (err: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => void,
  attempt = 1,
): void {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (!err || attempt >= DNS_ATTEMPTS) return callback(err, addresses);
    setTimeout(() => lookupWithRetry(hostname, options, callback, attempt + 1), DNS_RETRY_MS);
  });
}

/** Drop-in for dns.lookup that fails if any resolved address is not public. */
export const publicOnlyLookup: LookupFunction = (hostname, options, callback) => {
  lookupWithRetry(hostname, options, (err, addresses) => {
    const bad = addresses?.find(({ address }) => !isPublicAddress(address));
    if (err || bad || !addresses.length) {
      callback(err ?? new Error(`Blocked address for ${hostname}: ${bad?.address ?? 'none'}`), '', 0);
    } else if (options.all) {
      callback(null, addresses);
    } else {
      callback(null, addresses[0].address, addresses[0].family);
    }
  });
};

@Injectable()
export class SsrfGuard {
  private readonly logger = new Logger(SsrfGuard.name);

  /** Must be used for every request to a user-supplied URL. */
  readonly dispatcher = new Agent({
    // The default of 10 seconds is too short for slow connections
    connect: { lookup: publicOnlyLookup, timeout: 30_000 },
  });

  async validateUrl(urlString: string): Promise<SsrfValidationResult> {
    let parsed: URL;
    try {
      parsed = new URL(urlString);
    } catch {
      return { safe: false, reason: 'Invalid URL' };
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { safe: false, reason: `Blocked scheme: ${parsed.protocol}` };
    }

    // URL keeps the brackets around IPv6 hosts
    const host = parsed.hostname.replace(/^\[|\]$/g, '');
    // Connections to IP literals skip DNS lookup, so they must be caught here
    if (isIP(host)) {
      return isPublicAddress(host) ? { safe: true } : { safe: false, reason: `Blocked address: ${host}` };
    }

    return new Promise((resolve) => {
      publicOnlyLookup(host, { all: true }, (err) => {
        if (err) this.logger.warn(`Rejected ${host}: ${err.message}`);
        if (!err) resolve({ safe: true });
        // Only DNS errors have a syscall; a blocked address is our own error
        else if (err.syscall === 'getaddrinfo') resolve({ safe: false, unreachable: true, reason: 'Host not found' });
        else resolve({ safe: false, reason: 'Host is not public' });
      });
    });
  }
}
