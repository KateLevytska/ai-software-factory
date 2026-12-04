import type { PasswordRequirement } from './password-requirement.enum';

/** One line of the list under a password: what is required, in words, and whether the password has it. */
export interface PasswordLine {
  requirement: PasswordRequirement;
  text: string;
  met: boolean;
}
