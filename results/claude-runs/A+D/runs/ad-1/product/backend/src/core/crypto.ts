// Secrets the API keeps (DEF-SEC-06, DEF-ACC-07): passwords as slow salted hashes, refresh tokens and
// one-time codes as SHA-256 digests; randomness only from node:crypto (BE-CQ-09).
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const runScrypt = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  length: number
) => Promise<Buffer>;

const SALT_BYTES = 16;
const KEY_BYTES = 64;
const TOKEN_BYTES = 32;
const DECIMAL_BASE = 10;
const SCHEME = 'scrypt';

/** `scrypt$<salt>$<key>`, both base64url. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await runScrypt(password, salt, KEY_BYTES);
  return [SCHEME, salt.toString('base64url'), key.toString('base64url')].join('$');
}

/** Compares in constant time; a malformed hash never matches. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, key] = stored.split('$');
  if (scheme !== SCHEME || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64url');
  const given = await runScrypt(password, Buffer.from(salt, 'base64url'), expected.length);
  return timingSafeEqual(expected, given);
}

/** The digest a token or a code is stored as. */
export const hashSecret = (secret: string): string =>
  createHash('sha256').update(secret).digest('base64url');

/** A random opaque token (a refresh token). */
export const generateToken = (): string => randomBytes(TOKEN_BYTES).toString('base64url');

/** A random code of `digits` digits, leading zeros kept (DEF-ACC-07). */
export const generateCode = (digits: number): string =>
  String(randomInt(0, DECIMAL_BASE ** digits)).padStart(digits, '0');

/** A random file key with its extension. */
export const generateFileKey = (extension: string): string =>
  `${randomBytes(TOKEN_BYTES / 2).toString('hex')}.${extension}`;
