import { PRODUCT_CONFIG } from './product.ts';

/**
 * The agreed e-mail format. The same expression lives in the frontend
 * (frontend/src/app/core/validation/email.ts); QA checks both sides.
 * A local part of letters, digits and . _ % + -, a domain of labels separated by dots
 * and a top-level domain of at least two letters.
 */
export const EMAIL_PATTERN =
  '^[A-Za-z0-9._%+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\\.[A-Za-z]{2,}$';
export const EMAIL_REGEX = new RegExp(EMAIL_PATTERN);
export const EMAIL_MAX_LENGTH = 254;

export function isValidEmail(value: string): boolean {
  return value.length <= EMAIL_MAX_LENGTH && EMAIL_REGEX.test(value);
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Password rules: length within the configured bounds, at least one letter and one digit. */
export function passwordProblem(password: string): string | null {
  const { minLength, maxLength } = PRODUCT_CONFIG.accounts.password;
  if (password.length < minLength) return `Пароль має містити щонайменше ${minLength} символів`;
  if (password.length > maxLength) return `Пароль має містити не більше ${maxLength} символів`;
  if (!/\p{L}/u.test(password) || !/\p{N}/u.test(password)) {
    return 'Пароль має містити щонайменше одну літеру та одну цифру';
  }
  return null;
}

export const PHONE_REGEX = new RegExp(PRODUCT_CONFIG.fields.phonePattern);

export function normalizePhone(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}
