import { CREDENTIALS_CONFIG } from '@shared/config/credentials.config';

/**
 * The points of the strength meter (DEF-FLD-05): one per requirement met, one per long length
 * reached and one when the password has none of the common patterns; 0 for an empty password.
 */
export function calculatePasswordScore(password: string): number {
  if (!password) return 0;
  const { passwordRequirements, passwordStrength } = CREDENTIALS_CONFIG;
  const requirements = Object.values(passwordRequirements).filter(rule => rule.test(password));
  const { longLength, longestLength } = passwordStrength;
  const lengths = [longLength, longestLength].filter(length => password.length >= length);
  const isUncommon = !passwordStrength.commonPatterns.some(pattern => pattern.test(password));
  return requirements.length + lengths.length + Number(isUncommon);
}
