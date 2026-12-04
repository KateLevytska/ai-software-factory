/**
 * The agreed e-mail format. The same expression lives in the backend
 * (backend/src/core/validation.ts); QA checks both sides.
 * A local part of letters, digits and . _ % + -, a domain of labels separated by dots
 * and a top-level domain of at least two letters.
 */
export const EMAIL_PATTERN =
  /^[A-Za-z0-9._%+-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;
export const EMAIL_MAX_LENGTH = 254;

export function isValidEmail(value: string): boolean {
  return value.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(value);
}
