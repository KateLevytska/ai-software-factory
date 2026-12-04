import { CREDENTIALS_CONFIG } from '@shared/config/credentials.config';
import { PasswordStrength } from '@shared/models/password-strength.enum';

/** The level the meter names for a score (DEF-FLD-05): weak ≤ 2, medium 3–6, strong ≥ 7. */
export function findPasswordStrength(score: number): PasswordStrength {
  const { mediumFrom, strongFrom } = CREDENTIALS_CONFIG.passwordStrength;
  if (score >= strongFrom) return PasswordStrength.Strong;
  return score >= mediumFrom ? PasswordStrength.Medium : PasswordStrength.Weak;
}
