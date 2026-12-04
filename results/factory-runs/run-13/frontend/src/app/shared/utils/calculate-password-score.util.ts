import { ACCOUNT_RULES } from '@shared/config/account-rules.config';
import { PASSWORD_STRENGTH_CONFIG } from '@shared/config/password-strength.config';
import { checkPasswordRequirements } from './check-password-requirements.util';

const REPEATED_RUN = new RegExp(`(.)\\1{${PASSWORD_STRENGTH_CONFIG.repeatedRun - 1}}`, 'u');

function hasWeakPattern(password: string): boolean {
  const lower = password.toLowerCase();
  return (
    PASSWORD_STRENGTH_CONFIG.weakWords.some(word => lower.includes(word)) ||
    REPEATED_RUN.test(password)
  );
}

/**
 * The points of a password on the meter of DEF-FLD-05, 0 to 8: one for each of lowercase, uppercase,
 * digit, special character, the length of DEF-ACC-02, 12 characters or more, the longest length and
 * none of the weak patterns. An empty password has none.
 */
export function calculatePasswordScore(password: string): number {
  if (!password) return 0;
  const length = [...password].length;
  const points = [
    ...Object.values(checkPasswordRequirements(password)),
    length >= PASSWORD_STRENGTH_CONFIG.longLength,
    length >= ACCOUNT_RULES.password.maxLength,
    !hasWeakPattern(password),
  ];
  return points.filter(Boolean).length;
}
