import { PASSWORD_STRENGTH_CONFIG } from '@shared/config/password-strength.config';
import { PasswordStrengthLevel } from '@shared/models/password-strength-level.enum';

/** The word for a score of the meter (DEF-FLD-05): weak up to 2, medium 3–6, strong from 7. */
export function findPasswordStrength(score: number): PasswordStrengthLevel {
  if (score >= PASSWORD_STRENGTH_CONFIG.strongFrom) return PasswordStrengthLevel.Strong;
  if (score >= PASSWORD_STRENGTH_CONFIG.mediumFrom) return PasswordStrengthLevel.Medium;
  return PasswordStrengthLevel.Weak;
}
