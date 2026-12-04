// Password storage (DEF-SEC-06): scrypt with a salt of its own, compared in constant time.
// Never stored or returned in plain text.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const deriveKey = (password: string, salt: Buffer, length: number): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(password, salt, length, (error, key) => (error ? reject(error) : resolve(key)));
  });
const SALT_BYTES = 16;
const KEY_BYTES = 64;
const SCHEME = 'scrypt';
const SEPARATOR = '$';

/** `scrypt$<salt>$<key>`, both base64. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await deriveKey(password, salt, KEY_BYTES);
  return [SCHEME, salt.toString('base64'), key.toString('base64')].join(SEPARATOR);
}

/** Whether the password is the one the hash was made of; false for a hash of another shape. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, key] = stored.split(SEPARATOR);
  if (scheme !== SCHEME || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await deriveKey(password, Buffer.from(salt, 'base64'), expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
