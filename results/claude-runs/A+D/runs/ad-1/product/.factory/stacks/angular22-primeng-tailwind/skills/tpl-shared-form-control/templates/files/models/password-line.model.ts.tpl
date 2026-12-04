import { PasswordRequirement } from './password-requirement.enum';

/**
 * One line under a password field: a requirement of BKG-AUTH-003 (DEF-FLD-04), or, with no
 * requirement, the match of a confirm field with the new password (DEF-ACC-04).
 */
export interface PasswordLine {
  readonly requirement: PasswordRequirement | null;
  readonly met: boolean;
}
