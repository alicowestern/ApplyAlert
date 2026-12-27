import { once } from 'events';
import { createServer } from 'http';
import type { AddressInfo } from 'net';
import { fetch } from 'undici';
import { isPublicAddress, SsrfGuard } from './ssrf-guard';

describe('SsrfGuard', () => {
  let guard: SsrfGuard;

  beforeEach(() => {
    guard = new SsrfGuard();
  });

  describe('Protocol validation', () => {
    it('rejects unsupported protocols', async () => {
      const invalidUrls = [
        'ftp://example.com/file.txt',
        'file:///etc/passwd',
        'gopher://gopher.floodgap.com',
        'javascript:alert(1)',
        'data:text/plain;base64,SGVsbG8=',
      ];

      for (const url of invalidUrls) {
        const result = await guard.validateUrl(url);
        expect(result.safe).toBe(false);
      }
    });

    it('rejects malformed URLs', async () => {
      const result = await guard.validateUrl('not-a-url');
      expect(result.safe).toBe(false);
      expect(result.reason).toContain('Invalid URL');
    });
  });

  describe('IP & Hostname blocking', () => {
    it('blocks localhost and loopback IPv4', async () => {
      const loopbackUrls = [
        'http://localhost/admin',
        'http://localhost:3000',
        'http://127.0.0.1/metrics',
        'http://127.0.0.2:8080',
        'https://127.1.2.3',
      ];

      for (const url of loopbackUrls) {
        const result = await guard.validateUrl(url);
        expect(result.safe).toBe(false);
      }
    });

    it('blocks private 10.x.x.x addresses', async () => {
      const private10Urls = [
        'http://10.0.0.1',
        'http://10.254.0.1:8080',
        'https://10.1.2.3/secret',
      ];

      for (const url of private10Urls) {
        const result = await guard.validateUrl(url);
        expect(result.safe).toBe(false);
      }
    });

    it('blocks private 172.16.x.x - 172.31.x.x addresses', async () => {
      const private172Urls = [
        'http://172.16.0.1',
        'http://172.20.10.5',
        'http://172.31.255.255',
      ];

      for (const url of private172Urls) {
        const result = await guard.validateUrl(url);
        expect(result.safe).toBe(false);
      }
    });

    it('blocks private 192.168.x.x addresses', async () => {
      const private192Urls = [
        'http://192.168.1.1',
        'http://192.168.0.100:8000',
        'https://192.168.254.1',
      ];

      for (const url of private192Urls) {
        const result = await guard.validateUrl(url);
        expect(result.safe).toBe(false);
      }
    });

    it('blocks link-local and cloud metadata endpoints', async () => {
      const metadataUrls = [
        'http://169.254.169.254/latest/meta-data/',
        'http://169.254.170.2/v2/credentials',
        'http://169.254.1.1',
      ];

      for (const url of metadataUrls) {
        const result = await guard.validateUrl(url);
        expect(result.safe).toBe(false);
      }
    });
  });

  describe('Public domain names', () => {
    it('allows valid public domain names', async () => {
      const publicUrls = [
        'https://example.com/fellowship',
        'https://www.google.com',
        'http://example.org',
      ];

      for (const url of publicUrls) {
        const result = await guard.validateUrl(url);
        expect(result.safe).toBe(true);
      }
    });
  });
});

describe('isPublicAddress', () => {
  it.each([
    '127.0.0.1', '100.64.0.1', '198.18.0.1', '224.0.0.1', '255.255.255.255',
    '::1', '::', '::ffff:169.254.169.254', '::ffff:a9fe:a9fe', '64:ff9b::a9fe:a9fe', '2002:7f00:1::',
    'fd12:3456::1', 'fc00::1', 'fe80::1', 'fe90::1', 'ff02::1', 'fd00:ec2::254', 'not-an-ip',
  ])('blocks %s', (address) => expect(isPublicAddress(address)).toBe(false));

  it.each(['8.8.8.8', '172.32.0.1', '2606:4700:4700::1111'])('allows %s', (address) =>
    expect(isPublicAddress(address)).toBe(true));
});

describe('connection-time protection', () => {
  it('rejects bracketed IPv6 and encoded IPv4 hosts', async () => {
    const guard = new SsrfGuard();
    for (const url of ['http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://2130706433/', 'http://0x7f.1/']) {
      expect((await guard.validateUrl(url)).safe).toBe(false);
    }
  });

  it('tells a host that cannot be found from a blocked one', async () => {
    const guard = new SsrfGuard();
    expect(await guard.validateUrl('https://no-such-host.invalid/')).toMatchObject({ safe: false, unreachable: true });
    const blocked = await guard.validateUrl('http://localhost/');
    expect(blocked.safe).toBe(false);
    expect(blocked.unreachable).toBeUndefined();
  });

  it('refuses to connect when a hostname resolves to a private address', async () => {
    const server = createServer((_req, res) => res.end('internal')).listen(0);
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    // Skips validateUrl on purpose: this is what DNS rebinding looks like
    await expect(
      fetch(`http://localhost:${port}/`, { dispatcher: new SsrfGuard().dispatcher }),
    ).rejects.toMatchObject({ cause: { message: expect.stringContaining('Blocked address') } });
    server.close();
  });
});
