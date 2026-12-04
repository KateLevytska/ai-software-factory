import { CREDENTIALS_CONFIG } from '@shared/config/credentials.config';
import { PasswordRequirement } from '@shared/models/password-requirement.enum';

/** One line of the requirements list under a new password. */
export interface PasswordRequirementState {
  readonly requirement: PasswordRequirement;
  readonly met: boolean;
}

/** Which requirements of BKG-AUTH-003 a password meets, in the order of the list (DEF-FLD-04). */
export function listPasswordRequirements(password: string): PasswordRequirementState[] {
  return Object.values(PasswordRequirement).map(requirement => ({
    requirement,
    met: CREDENTIALS_CONFIG.passwordRequirements[requirement].test(password),
  }));
}
