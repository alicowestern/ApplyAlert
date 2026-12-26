import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'crypto';

// OWASP-recommended scrypt cost (~64 MB per hash).
const PARAMS: ScryptOptions = { N: 2 ** 16, r: 8, p: 2, maxmem: 128 * 1024 * 1024 };
const KEY_LENGTH = 32;

function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, PARAMS, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

/**
 * With no stored hash this still does the full work, so response time
 * doesn't reveal whether an email address has an account.
 */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const [, salt, key] = stored?.split('$') ?? [];
  const actual = await derive(password, salt ? Buffer.from(salt, 'base64') : Buffer.alloc(16));
  return !!key && timingSafeEqual(actual, Buffer.from(key, 'base64'));
}
